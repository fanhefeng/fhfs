/** Read-only GitHub audit; signal sends only a fixed status to Healthchecks.io. */
import {
  assessRuns,
  mergeRunAttempts,
  monitorChecks,
  validHealthchecksUrl,
  type MonitorRun,
} from "../src/lib/monitor";

import { withConnectionRetry } from "../src/lib/retryFetch";
import {
  JOB_EVIDENCE_WINDOW_MS,
  MonitorEvidenceError,
  readJobEvidence,
} from "../src/lib/node/monitorEvidence";

class MonitorError extends Error {}
const [command, repository, branch = "main"] = process.argv.slice(2);
const readFetch = withConnectionRetry(fetch, [500, 1500]);

async function github(path: string, signal?: AbortSignal): Promise<Response> {
  const token = process.env.GITHUB_TOKEN;
  if (!token) throw new MonitorError("GITHUB_TOKEN is missing");
  const response = await readFetch(`https://api.github.com/repos/${repository}/${path}`, {
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
    },
    redirect: "manual",
    signal: AbortSignal.any([AbortSignal.timeout(30_000), ...(signal ? [signal] : [])]),
  });
  if (!response.ok && response.status !== 302)
    throw new MonitorError(`GitHub verification unavailable (HTTP ${response.status})`);
  return response;
}

async function json<T>(path: string, signal?: AbortSignal): Promise<T> {
  const response = await github(path, signal);
  if (response.status === 302) throw new MonitorError("Unexpected GitHub metadata redirect");
  return (await response.json()) as T;
}

async function runPages(workflow: string, filters: Record<string, string>): Promise<MonitorRun[]> {
  const result: MonitorRun[] = [];
  const query = new URLSearchParams({
    branch,
    per_page: "100",
    ...filters,
  });
  for (let page = 1; page <= 10; page++) {
    const data = await json<{ workflow_runs: MonitorRun[]; total_count: number }>(
      `actions/workflows/${workflow}/runs?${query}&page=${page}`,
    );
    if (!Array.isArray(data.workflow_runs)) throw new MonitorError("Invalid workflow history");
    if (data.total_count > 1000)
      throw new MonitorError(
        "Workflow history exceeds the bounded API search; narrower queries are required",
      );
    result.push(...data.workflow_runs);
    if (data.workflow_runs.length < 100) return result;
  }
  throw new MonitorError("Workflow history exceeds the bounded audit window");
}

async function runs(workflow: string, now: number): Promise<MonitorRun[]> {
  // Retain recent creation evidence. Fetch failures without a created cutoff:
  // rerunning an old run changes run_started_at, not created_at.
  const days = 36;
  const groups = await Promise.all([
    runPages(workflow, { created: `>=${new Date(now - days * 86_400_000).toISOString()}` }),
    ...[
      "failure",
      "timed_out",
      "cancelled",
      "action_required",
      "neutral",
      "skipped",
      "stale",
      "queued",
      "in_progress",
      "waiting",
      "pending",
      "requested",
    ].map((status) => runPages(workflow, { status })),
  ]);
  return mergeRunAttempts(groups.flat());
}

async function audit() {
  if (!repository || !/^[\w.-]+\/[\w.-]+$/.test(repository) || !/^[\w./-]+$/.test(branch))
    throw new MonitorError("Usage: monitor.mts audit owner/repository default-branch");
  const now = Date.now();
  const problems: string[] = [];
  const flags = JSON.parse(process.env.MONITOR_FLAGS ?? "{}") as Record<string, string>;
  for (const name of ["PUBLIC_BACKUP_ENABLED", "PRIVATE_BACKUP_ENABLED"])
    if (flags[name] !== "true") problems.push(`${name} is not true`);
  const files = ["private-backup.yml", "backup.yml"];
  for (const file of files) {
    const workflow = await json<{ state: string }>(`actions/workflows/${file}`);
    if (workflow.state !== "active") problems.push(`${file} is not active`);
  }
  const [privateRuns, publicRuns] = await Promise.all(files.map((file) => runs(file, now)));
  const specifications = monitorChecks(privateRuns!, [], publicRuns!, now).filter((check) =>
    ["create", "natural create", "public snapshot"].includes(check.label),
  );
  const assessments = specifications.map((spec) => {
    const assessment = assessRuns(spec.runs, now, spec.hours, branch, {
      freshnessRuns: spec.freshnessRuns,
    });
    problems.push(...assessment.problems.map((problem) => `${spec.label}: ${problem}`));
    return { spec, assessment };
  });
  // Known workflow failures or stale backups do not wait for metadata retries.
  if (problems.length) throw new MonitorError(problems.join("\n"));
  const verified = new Set<number>();
  const evidenceDeadline = Date.now() + JOB_EVIDENCE_WINDOW_MS;
  for (const { spec, assessment } of assessments) {
    const run = assessment.successful;
    if (!run || verified.has(run.id)) continue;
    try {
      await readJobEvidence(run, spec.step, json, { deadline: evidenceDeadline });
    } catch (error) {
      if (!(error instanceof MonitorEvidenceError)) throw error;
      throw new MonitorError(
        `${spec.label}: ${error.message} (run ${run.id}, attempt ${run.run_attempt})`,
      );
    }
    console.log(`${spec.label}: actual successful ${run.event} run ${run.id}`);
    verified.add(run.id);
  }
  // Waiting for metadata never extends the age of the accepted backup evidence.
  for (const spec of specifications) {
    const final = assessRuns(spec.runs, Date.now(), spec.hours, branch, {
      freshnessRuns: spec.freshnessRuns,
    });
    for (const problem of final.problems) {
      const message = `${spec.label}: ${problem}`;
      if (!problems.includes(message)) problems.push(message);
    }
  }
  if (problems.length) throw new MonitorError(problems.join("\n"));
  console.log("GitHub backup workflow audit passed; archive bytes were not accessed.");
}

async function signal() {
  const status = repository;
  const url = process.env.HEALTHCHECKS_PING_URL ?? "";
  if (!validHealthchecksUrl(url) || !["success", "failure"].includes(status ?? ""))
    throw new MonitorError("A valid HEALTHCHECKS_PING_URL and success/failure status are required");
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const response = await fetch(url + (status === "failure" ? "/fail" : ""), {
        method: "POST",
        body: `fhfs cloud audit: ${status}`,
        redirect: "error",
        signal: AbortSignal.timeout(10_000),
      });
      if (response.ok) {
        console.log(`Independent monitor received ${status}`);
        return;
      }
    } catch {
      /* URLs and native fetch errors contain the secret; never log them. */
    }
    if (attempt < 2) await new Promise((resolve) => setTimeout(resolve, 1000 * (attempt + 1)));
  }
  throw new MonitorError("Independent monitor could not receive status");
}

try {
  if (command === "audit") await audit();
  else if (command === "signal") await signal();
  else throw new MonitorError("Expected audit or signal");
} catch (error) {
  console.error(
    error instanceof MonitorError
      ? error.message
      : "Cloud monitor could not verify external evidence; private response details withheld.",
  );
  process.exitCode = 1;
}
