import {
  bypassContentCache,
  publicTransportSignal,
  recordSnapshotMiss,
  sharePendingRead,
} from "./cacheScope";
import { PublicReadError, withPublicRead } from "./publicRead";
import { withPublicResponseBudget } from "./publicResponseBudget";
import { type PublicSnapshot, readLocalPublicSnapshot, readPublicSnapshot } from "./snapshotSource";

type Entry = { value: unknown; expires: number; tags: string[]; order: number };
const entries = new Map<string, Entry>();
let revision = 0;
let readOrder = 0;
export const SHARED_CONTENT_TTL_SECONDS = 30;

/** Cache completed values only: Worker I/O promises belong to their initiating request. */
export function unstable_cache<A extends unknown[], R>(
  read: (...args: A) => Promise<R>,
  keys: string[] = [],
  options: { tags?: string[]; revalidate?: number | false; publicRead?: boolean } = {},
  fromSnapshot?: (snapshot: PublicSnapshot, ...args: A) => NoInfer<R> | undefined,
) {
  return async (...args: A): Promise<R> => {
    if (bypassContentCache()) return read(...args);
    const key = JSON.stringify([keys, args]);
    const existing = entries.get(key);
    if (existing && existing.expires > Date.now()) return existing.value as R;
    const projectSnapshot = async (load: () => Promise<PublicSnapshot>) => {
      const fallback = fromSnapshot?.(await load(), ...args);
      if (fallback === undefined) {
        recordSnapshotMiss();
        throw new PublicReadError(true);
      }
      return fallback;
    };
    const readAndCache = async () => {
      const started = Date.now();
      const order = ++readOrder;
      const atRevision = revision;
      let value: R;
      try {
        value = options.publicRead
          ? await withPublicRead(keys[0] ?? "content", () => read(...args))
          : await read(...args);
      } catch (error) {
        if (
          publicTransportSignal()?.aborted ||
          !(error instanceof PublicReadError) ||
          !error.snapshotEligible ||
          !fromSnapshot
        )
          throw error;
        return projectSnapshot(readPublicSnapshot);
      }
      const lifetime = Math.max(
        0,
        Math.min(
          typeof options.revalidate === "number" ? options.revalidate : SHARED_CONTENT_TTL_SECONDS,
          SHARED_CONTENT_TTL_SECONDS,
        ),
      );
      const expires = started + lifetime * 1000;
      // A save during this read must not repopulate the cache with pre-save data.
      // A transport can ignore abort and return after its snapshot response was sent.
      if (publicTransportSignal()?.aborted || revision !== atRevision || expires <= Date.now())
        return value;
      if ((entries.get(key)?.order ?? -Infinity) > order) return value;
      if (entries.size >= 512) entries.delete(entries.keys().next().value!);
      entries.set(key, {
        value,
        expires,
        order,
        tags: options.tags ?? [],
      });
      return value;
    };
    return sharePendingRead(`${revision}:${key}`, () =>
      options.publicRead && fromSnapshot && !publicTransportSignal()
        ? withPublicResponseBudget(readAndCache, () => projectSnapshot(readLocalPublicSnapshot))
        : readAndCache(),
    );
  };
}
export function updateTag(tag: string) {
  revision++;
  for (const [key, entry] of entries) if (entry.tags.includes(tag)) entries.delete(key);
}
export function revalidateTag(tag: string, _options?: { expire: number }) {
  updateTag(tag);
}
