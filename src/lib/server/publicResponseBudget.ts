import { withinDeadline } from "../deadline";
import { contentRequestStartedAt, withPublicTransportSignal } from "./cacheScope";
import { readPublicSnapshot } from "./snapshotSource";

// Other public getters can still complete an 18s live read.
export const PUBLIC_RESPONSE_BUDGET_MS = 18_500;
// The public probe also needs time to receive the entire HTML or JSON body.
export const HOME_SEARCH_BUDGET_MS = 12_000;

export async function withPublicResponseBudget<T>(
  live: (signal: AbortSignal) => Promise<T>,
  onDeadline: () => Promise<T>,
  {
    requestSignal,
    budgetMs = PUBLIC_RESPONSE_BUDGET_MS,
  }: {
    requestSignal?: AbortSignal;
    budgetMs?: number;
  } = {},
): Promise<T> {
  requestSignal?.throwIfAborted();
  const started = contentRequestStartedAt() ?? performance.now();
  const deadline = started + budgetMs;
  const remaining = deadline - performance.now();
  if (remaining <= 0) return onDeadline();
  const finished = new AbortController();
  const parent = requestSignal
    ? AbortSignal.any([requestSignal, finished.signal])
    : finished.signal;
  // Give the existing 2.5s verified snapshot refresh time to finish on slow requests.
  const refresh = setTimeout(
    () => {
      void readPublicSnapshot().catch(() => {});
    },
    Math.max(0, remaining - 3_000),
  );
  let liveSignal: AbortSignal | undefined;
  try {
    return await withinDeadline(
      (signal) => {
        liveSignal = signal;
        return withPublicTransportSignal(signal, () => live(signal));
      },
      deadline,
      parent,
    );
  } catch (error) {
    if (!parent.aborted && liveSignal?.aborted && error === liveSignal.reason) return onDeadline();
    throw error;
  } finally {
    clearTimeout(refresh);
    finished.abort();
  }
}
