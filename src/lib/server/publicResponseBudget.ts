import { withinDeadline } from "../deadline";
import { withPublicTransportSignal } from "./cacheScope";
import { readPublicSnapshot } from "./snapshotSource";

// Keep 18s live reads, with time left for rendering before the 20s public probe.
export const PUBLIC_RESPONSE_BUDGET_MS = 18_500;

export async function withPublicResponseBudget<T>(
  live: (signal: AbortSignal) => Promise<T>,
  onDeadline: () => Promise<T>,
  requestSignal?: AbortSignal,
): Promise<T> {
  const finished = new AbortController();
  const parent = requestSignal
    ? AbortSignal.any([requestSignal, finished.signal])
    : finished.signal;
  // Give the existing 2.5s verified snapshot refresh time to finish on slow requests.
  const refresh = setTimeout(() => {
    void readPublicSnapshot().catch(() => {});
  }, PUBLIC_RESPONSE_BUDGET_MS - 3_000);
  let liveSignal: AbortSignal | undefined;
  try {
    return await withinDeadline(
      (signal) => {
        liveSignal = signal;
        return withPublicTransportSignal(signal, () => live(signal));
      },
      performance.now() + PUBLIC_RESPONSE_BUDGET_MS,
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
