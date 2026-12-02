import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { createHash } from "node:crypto";
import { DrizzleQueryError } from "drizzle-orm/errors";
import bundled from "../../../backup/db.json";
import { unstable_cache, updateTag } from "../server/cache";
import {
  publicSnapshotMissed,
  withContentCacheBypass,
  withPublicTransportSignal,
} from "../server/cacheScope";
import { isNeonUnavailable } from "../server/neonAvailability";
import { snapshotContent } from "../server/snapshotContent";
import { parsePublicSnapshot, readPublicSnapshot } from "../server/snapshotSource";

const publishedAt = "2026-10-19T01:26:53Z";
const outage = new DrizzleQueryError(
  "SELECT PRIVATE-SQL",
  [],
  Object.assign(new Error("Server error (HTTP status 402): quota exceeded"), {
    name: "NeonDbError",
  }),
);

vi.mock("../server/snapshotSource", async (original) => ({
  ...(await original<typeof import("../server/snapshotSource")>()),
  readPublicSnapshot: vi.fn(),
}));

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(readPublicSnapshot).mockResolvedValue(parsePublicSnapshot(publishedAt, bundled));
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("published snapshot", () => {
  it("rejects partial exports and any export containing draft rows", () => {
    expect(() => parsePublicSnapshot(publishedAt, { posts: [] })).toThrow("Incomplete");
    expect(() =>
      parsePublicSnapshot(publishedAt, {
        ...bundled,
        posts: [{ ...bundled.posts[0], draft: true }],
      }),
    ).toThrow("Unpublished");
  });

  it("keeps the last verified copy when GitHub returns mismatched data", async () => {
    const { readPublicSnapshot: read } = await vi.importActual<
      typeof import("../server/snapshotSource")
    >("../server/snapshotSource");
    const data = JSON.stringify(bundled);
    const sha256 = createHash("sha256").update(data).digest("hex");
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(Response.json({ publishedAt, sha256 }))
      .mockResolvedValueOnce(new Response(data))
      .mockResolvedValueOnce(Response.json({ publishedAt: "2026-11-20T00:00:00Z", sha256 }))
      .mockResolvedValueOnce(Response.json({ ...bundled, posts: [] }));
    vi.stubGlobal("fetch", fetch);
    vi.useFakeTimers({ toFake: ["Date"] });

    const verified = await read();
    expect(verified.publishedAt).toBe(publishedAt);
    vi.setSystemTime(Date.now() + 30_001);
    await expect(read()).resolves.toBe(verified);
    expect(fetch).toHaveBeenCalledTimes(4);
    expect(fetch.mock.calls.map(([url]) => url)).toEqual([
      "https://raw.githubusercontent.com/fanhefeng/fhfs/db-snapshots/backup/snapshot-version.json",
      "https://raw.githubusercontent.com/fanhefeng/fhfs/db-snapshots/backup/db.json",
      "https://raw.githubusercontent.com/fanhefeng/fhfs/db-snapshots/backup/snapshot-version.json",
      "https://raw.githubusercontent.com/fanhefeng/fhfs/db-snapshots/backup/db.json",
    ]);
  });

  it("uses published locale editions and excludes article bodies from the index", () => {
    const snapshot = parsePublicSnapshot(publishedAt, bundled);
    const first = snapshotContent.posts(snapshot, "en")[0]!;
    const post = snapshotContent.post(snapshot, first.slug, "en");
    expect(first).toMatchObject({ snapshotAt: publishedAt, slug: post?.slug });
    expect(first).not.toHaveProperty("bodyHtml");
    expect(first).not.toHaveProperty("html");
    expect(post?.html).toBeTruthy();
    expect(snapshotContent.post(snapshot, first.slug, "en", true)).toBeUndefined();
    expect(snapshotContent.post(snapshot, "missing-from-this-copy", "en")).toBeUndefined();
  });

  it("recognizes driver availability errors but leaves application and SQL failures visible", () => {
    expect(isNeonUnavailable(outage)).toBe(true);
    expect(isNeonUnavailable(new Error("Server error (HTTP status 402): unrelated"))).toBe(false);
    expect(
      isNeonUnavailable(
        Object.assign(new Error("syntax error"), {
          name: "NeonDbError",
          code: "42601",
        }),
      ),
    ).toBe(false);
  });
});

describe("public reads during a Neon outage", () => {
  it("keeps the homepage, count and search consistent with the verified public moments", async () => {
    vi.stubEnv("DATABASE_URL", "postgresql://fixture:fixture@example.invalid/fixture");
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("quota exceeded", { status: 402 })),
    );
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { getLatestTextMoment, getPublishedMomentCount } = await import("../server/content");
    const sample = bundled.moments[0]!;
    const postedAt = "2026-12-04T00:00:00.000Z";
    const mediaOnly = { ...sample, content: "", postedAt: "2026-12-05T00:00:00.000Z" };
    const snapshot = parsePublicSnapshot(publishedAt, {
      ...bundled,
      moments: [
        mediaOnly,
        { ...sample, key: "text", content: "latest words", postedAt, pinned: false },
        { ...sample, key: "pin", content: "older words", pinned: true },
      ],
    });
    vi.mocked(readPublicSnapshot).mockResolvedValue(snapshot);
    updateTag("moments");
    await expect(getLatestTextMoment()).resolves.toEqual({ content: "latest words", postedAt });
    await expect(getPublishedMomentCount()).resolves.toBe(3);
    expect(snapshotContent.search(snapshot, "zh").moments).toEqual([
      { key: "pin", content: "older words", postedAt: sample.postedAt },
      { key: "text", content: "latest words", postedAt },
    ]);

    vi.mocked(readPublicSnapshot).mockResolvedValue(
      parsePublicSnapshot(publishedAt, { ...bundled, moments: [mediaOnly] }),
    );
    await expect(getLatestTextMoment()).resolves.toBeNull();
    await expect(getPublishedMomentCount()).resolves.toBe(1);
  });

  it("serves the copy once Neon fails and returns live results as soon as it recovers", async () => {
    const read = vi
      .fn<() => Promise<string>>()
      .mockRejectedValueOnce(outage)
      .mockResolvedValue("live");
    const getter = unstable_cache(
      read,
      ["outage-recovery"],
      { publicRead: true },
      (snapshot) => snapshot.publishedAt,
    );
    await expect(getter()).resolves.toBe(publishedAt);
    await expect(getter()).resolves.toBe("live");
    await expect(getter()).resolves.toBe("live");
    expect(read).toHaveBeenCalledTimes(2);
    expect(readPublicSnapshot).toHaveBeenCalledTimes(1);
  });

  it("never caches a deadline snapshot or a late live result from an aborted read", async () => {
    vi.useFakeTimers();
    const late = Promise.withResolvers<string>();
    const read = vi
      .fn<() => Promise<string>>()
      .mockReturnValueOnce(late.promise)
      .mockResolvedValue("fresh");
    const getter = unstable_cache(
      read,
      ["outage-late-cache"],
      { publicRead: true },
      () => "snapshot",
    );
    const settled = vi.fn();
    const first = withContentCacheBypass(false, getter).then(settled);
    await vi.advanceTimersByTimeAsync(19_000);
    expect(settled).toHaveBeenCalledWith("snapshot");
    await first;
    late.resolve("late");
    await vi.advanceTimersByTimeAsync(0);
    await expect(withContentCacheBypass(false, getter)).resolves.toBe("fresh");
    await expect(withContentCacheBypass(false, getter)).resolves.toBe("fresh");
    expect(read).toHaveBeenCalledTimes(2);
  });

  it("uses the remaining request time for sequential getters and skips new I/O after expiry", async () => {
    vi.useFakeTimers();
    const read = vi.fn((_key: string) => new Promise<string>(() => {}));
    const getter = unstable_cache(read, ["sequential"], { publicRead: true }, () => "snapshot");
    const completed = vi.fn();
    const pending = withContentCacheBypass(false, async () => {
      await new Promise((resolve) => setTimeout(resolve, 10_000));
      const first = await getter("one");
      completed(first, await getter("two"));
    });
    await vi.advanceTimersByTimeAsync(18_501);
    expect(completed).toHaveBeenCalledWith("snapshot", "snapshot");
    expect(read.mock.calls).toEqual([["one"]]);
    await pending;
  });

  it("marks missing snapshot rows at the deadline and leaves preview and parent budgets in control", async () => {
    vi.useFakeTimers();
    const late = Promise.withResolvers<string>();
    const read = vi.fn(() => late.promise);
    const getter = unstable_cache(
      read,
      ["outage-deadline-miss"],
      { publicRead: true },
      () => undefined,
    );
    const miss = vi.fn();
    const missing = withContentCacheBypass(false, async () => {
      await expect(getter()).rejects.toThrow("Public content temporarily unavailable");
      miss(publicSnapshotMissed());
    });
    const protectedRead = withContentCacheBypass(true, getter);
    const parentRead = withContentCacheBypass(false, () =>
      withPublicTransportSignal(new AbortController().signal, getter),
    );
    await vi.advanceTimersByTimeAsync(21_000);
    expect(miss).toHaveBeenCalledWith(true);
    await missing;
    late.resolve("live");
    await expect(protectedRead).resolves.toBe("live");
    await expect(parentRead).resolves.toBe("live");
  });

  it("fails closed for snapshot misses and keeps protected reads on Neon", async () => {
    const read = vi.fn<() => Promise<string>>().mockRejectedValue(outage);
    const getter = unstable_cache(
      read,
      ["outage-protected"],
      { publicRead: true },
      () => undefined,
    );
    await expect(getter()).rejects.toThrow("Public content temporarily unavailable");
    vi.mocked(readPublicSnapshot).mockClear();
    await expect(withContentCacheBypass(true, getter)).rejects.toBe(outage);
    expect(readPublicSnapshot).not.toHaveBeenCalled();
  });
});
