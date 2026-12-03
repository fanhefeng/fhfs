import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it } from "vite-plus/test";
import { parse } from "yaml";

type Step = {
  if?: string;
  name?: string;
  run?: string;
  uses?: string;
  with?: Record<string, unknown>;
  "continue-on-error"?: boolean;
  "timeout-minutes"?: number;
};
type Workflow = {
  name: string;
  on: {
    schedule?: { cron: string }[];
    workflow_run?: { workflows: string[]; types: string[]; branches: string[] };
  };
  jobs: Record<string, { if?: string; steps: Step[] }>;
};
const root = fileURLToPath(new URL("../../../", import.meta.url));
const workflow = (name: string) =>
  parse(readFileSync(path.join(root, ".github/workflows", name), "utf8")) as Workflow;
const monitor = workflow("monitor.yml").jobs.audit!;
const backup = workflow("private-backup.yml").jobs.backup!;
const step = (steps: Step[], name: string) => steps.find((entry) => entry.name === name)!;
const temporary: string[] = [];
afterEach(() => {
  for (const dir of temporary.splice(0)) rmSync(dir, { recursive: true, force: true });
});

function harness() {
  const dir = mkdtempSync(path.join(tmpdir(), "fhfs-monitor-workflow-"));
  temporary.push(dir);
  const bin = path.join(dir, "bin");
  mkdirSync(bin);
  const calls = path.join(dir, "calls");
  writeFileSync(calls, "");
  const executable = (name: string, body: string) =>
    writeFileSync(path.join(bin, name), `#!/bin/bash\nset -eu\n${body}\n`, { mode: 0o755 });
  // Reproduce the failed apt prerequisite without networking or waiting twelve minutes.
  executable("sudo", 'echo "apt mirror unavailable" >&2; exit 71');
  executable("pnpm", 'printf "pnpm %s\\n" "$*" >> "$CALLS"; exit "${HEALTH_EXIT:-0}"');
  executable("curl", 'printf "%s\\n" "$@" >> "$CALLS"');
  const execute = (body: string, extra: Record<string, string> = {}) =>
    spawnSync("/bin/bash", ["-e", "-o", "pipefail", "-c", body], {
      cwd: dir,
      env: { ...process.env, PATH: `${bin}:${process.env.PATH}`, CALLS: calls, ...extra },
      encoding: "utf8",
      timeout: 5000,
    });
  return { dir, execute, executable, calls: () => readFileSync(calls, "utf8") };
}

describe("cloud monitor workflow execution", () => {
  it("audits completed upstream work during a gap in scheduled monitor runs", () => {
    expect(workflow("monitor.yml").on.workflow_run).toEqual({
      workflows: ["private-backup.yml", "backup.yml"].map((name) => workflow(name).name),
      types: ["completed"],
      branches: ["main"],
    });
    expect(monitor.if).toContain(
      "github.event.workflow_run.head_repository.full_name == github.repository",
    );
    expect(monitor.if).toContain(
      "github.event.workflow_run.head_branch == github.event.repository.default_branch",
    );
    const checkout = monitor.steps.find((entry) => entry.uses?.startsWith("actions/checkout@"));
    expect(checkout?.with?.ref).toBe("${{ github.sha }}");
  });

  it("bounds dependency setup and audit separately while retaining the watchdog", () => {
    for (const job of [monitor, backup]) {
      const dependencies = job.steps.find(
        (s) => s.run === "pnpm install --frozen-lockfile --ignore-scripts",
      )!;
      expect(dependencies["timeout-minutes"]).toBe(3);
      expect(dependencies["continue-on-error"]).not.toBe(true);
    }
    expect(
      step(monitor.steps, "Audit workflow state and actual execution")["timeout-minutes"],
    ).toBe(4);
    expect(step(monitor.steps, "Report to independent watchdog").if).toBe("always()");
    const native = step(backup.steps, "Install native backup clients");
    expect(native["timeout-minutes"]).toBe(8);
    expect(native.if).toBe("steps.operation.outputs.value != 'health'");
    expect(native.run).toContain("Acquire::http::Timeout=20");
    expect(native.run).toContain("Acquire::https::Timeout=20");
    expect(native.run).toContain("Acquire::Retries=2");
  });

  it("keeps scheduled backup creation but does not run separate archive checks", () => {
    expect(workflow("private-backup.yml").on.schedule).toEqual([{ cron: "17 20 * * *" }]);
    expect(workflow("e2e.yml").on.schedule).toBeUndefined();
    expect(JSON.stringify(monitor.steps)).not.toMatch(/RESTIC_|BACKUP_AWS_|backup:private/);
    const fixture = harness();
    const command = step(backup.steps, "Run backup operation and verify freshness").run!;
    let result = fixture.execute(command, { OPERATION: "create", EVENT_NAME: "schedule" });
    expect(result.status, result.stderr).toBe(0);
    expect(fixture.calls()).toBe("pnpm backup:private create\n");
    result = fixture.execute(command, { OPERATION: "verify", EVENT_NAME: "workflow_dispatch" });
    expect(result.status, result.stderr).toBe(0);
    expect(fixture.calls()).toContain("pnpm backup:private verify\npnpm backup:private health");
  });

  it("does not access apt for the independent health operation", () => {
    const fixture = harness();
    const result = fixture.execute(step(backup.steps, "Install native backup clients").run!, {
      OPERATION: "health",
    });
    expect(result.status, result.stderr).toBe(0);
  });

  it.each(["success", "failure", "cancelled"])(
    "reports %s without hiding non-success outcomes",
    (status) => {
      const fixture = harness();
      const url = "https://hc-ping.com/11111111-2222-3333-4444-555555555555";
      const result = fixture.execute(step(monitor.steps, "Report to independent watchdog").run!, {
        AUDIT_RESULT: status,
        HEALTHCHECKS_PING_URL: url,
      });
      expect(result.status, result.stderr).toBe(0);
      expect(fixture.calls().trim().split("\n").at(-1)).toBe(
        url + (status === "success" ? "" : "/fail"),
      );
    },
  );
});

describe("verified restic setup", () => {
  it("requires a bounded installation before archive operations", () => {
    const install = step(backup.steps, "Install verified restic");
    expect(install.run).toContain("bash scripts/install-restic.sh");
    expect(install["timeout-minutes"]).toBe(3);
    expect(install["continue-on-error"]).not.toBe(true);
    expect(backup.steps.indexOf(install)).toBeLessThan(
      backup.steps.indexOf(step(backup.steps, "Run backup operation and verify freshness")),
    );
    const cache = step(backup.steps, "Cache verified restic archive");
    expect(cache["continue-on-error"]).toBe(true);
    expect(cache["timeout-minutes"]).toBe(1);
  });

  it.each([false, true])(
    "rejects unverified downloads with a bounded request (corrupt cache: %s)",
    (corruptCache) => {
      const fixture = harness();
      fixture.executable("uname", 'if [ "$1" = -s ]; then echo Linux; else echo x86_64; fi');
      fixture.executable(
        "curl",
        'printf "%s\\n" "$@" >> "$CALLS"; while [ "$#" -gt 0 ]; do if [ "$1" = --output ]; then printf untrusted > "$2"; break; fi; shift; done',
      );
      const cache = path.join(fixture.dir, "cache");
      mkdirSync(cache);
      if (corruptCache) writeFileSync(path.join(cache, "restic_0.19.1_linux_amd64.bz2"), "corrupt");
      const result = fixture.execute('bash "$INSTALL_SCRIPT" "$PWD/cache" "$PWD/installed"', {
        INSTALL_SCRIPT: path.join(root, "scripts/install-restic.sh"),
        GITHUB_PATH: path.join(fixture.dir, "github-path"),
      });
      expect(result.status).toBe(1);
      expect(result.stderr).toContain("checksum verification failed");
      expect(existsSync(path.join(fixture.dir, "installed/restic"))).toBe(false);
      expect(existsSync(path.join(cache, "restic_0.19.1_linux_amd64.bz2"))).toBe(false);
      expect(fixture.calls()).toContain("--connect-timeout\n10\n--max-time\n30\n--retry\n2");
      expect(fixture.calls()).toContain(
        "https://github.com/restic/restic/releases/download/v0.19.1/",
      );
    },
  );

  it("fails installation when the download times out rather than publishing a tool path", () => {
    const fixture = harness();
    fixture.executable("uname", 'if [ "$1" = -s ]; then echo Linux; else echo x86_64; fi');
    fixture.executable("curl", "exit 28");
    const githubPath = path.join(fixture.dir, "github-path");
    const result = fixture.execute('bash "$INSTALL_SCRIPT" "$PWD/cache" "$PWD/installed"', {
      INSTALL_SCRIPT: path.join(root, "scripts/install-restic.sh"),
      GITHUB_PATH: githubPath,
    });
    expect(result.status).toBe(28);
    expect(existsSync(githubPath)).toBe(false);
  });
});
