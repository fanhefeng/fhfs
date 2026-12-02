import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { loadPageData } from "@/app/[locale]/page.server";
import { getMessages } from "@/i18n/server";
import { loadLayout } from "../server/layout";
import { getAllNavItems, getApps, getLatestTextMoment, getPosts } from "../server/content";
import { getLatestReleases } from "../server/github";
import { withContentCacheBypass } from "../server/cacheScope";
import { parsePublicSnapshot, readPublicSnapshot } from "../server/snapshotSource";
import bundle from "../../../backup/db.json";

vi.mock("../server/content", () => ({
  getAllNavItems: vi.fn(),
  getPosts: vi.fn(),
  getApps: vi.fn(),
  getLatestTextMoment: vi.fn(),
}));
vi.mock("../server/github", () => ({ getLatestReleases: vi.fn() }));
vi.mock("../server/auth/session", () => ({ showDrafts: async () => false }));
vi.mock("@/i18n/server", () => ({
  getMessages: vi.fn(),
  getDefaultMessages: async (locale: string) => ({ lang: locale }),
}));
vi.mock("../server/snapshotSource", async (load) => ({
  ...(await load<typeof import("../server/snapshotSource")>()),
  readPublicSnapshot: vi.fn(),
  readLocalPublicSnapshot: () => readPublicSnapshot(),
}));

const snapshot = parsePublicSnapshot("2026-10-19T01:26:53Z", bundle);
const stuck = () => new Promise<never>(() => {});
const page = (locale: string) => loadPageData({ params: { locale }, searchParams: {} });

beforeEach(() => {
  vi.useFakeTimers();
  vi.mocked(readPublicSnapshot).mockResolvedValue(snapshot);
  vi.mocked(getMessages).mockResolvedValue({ live: "copy" });
  vi.mocked(getAllNavItems).mockResolvedValue([]);
  vi.mocked(getPosts).mockResolvedValue([]);
  vi.mocked(getApps).mockResolvedValue([]);
  vi.mocked(getLatestTextMoment).mockResolvedValue(null);
  vi.mocked(getLatestReleases).mockResolvedValue(new Map());
});
afterEach(() => {
  vi.resetAllMocks();
  vi.useRealTimers();
});

describe("public homepage response deadline", () => {
  it.each(["zh", "en"])(
    "renders the %s home and its navigation when Neon never responds",
    async (locale) => {
      vi.mocked(getPosts).mockImplementation(stuck);
      vi.mocked(getAllNavItems).mockImplementation(stuck);
      vi.mocked(getMessages).mockImplementation(stuck);
      const done = vi.fn();
      const request = withContentCacheBypass(false, () =>
        Promise.all([page(locale), loadLayout(locale, true)]).then((value) => {
          done();
          return value;
        }),
      );
      await vi.advanceTimersByTimeAsync(12_000);
      expect(done).toHaveBeenCalledOnce();
      const [home, layout] = await request;
      expect(home.snapshotAt).toBe(snapshot.publishedAt);
      expect(home.allPosts.length).toBeGreaterThan(0);
      expect(home.allApps.length).toBeGreaterThan(0);
      expect(layout.headerLinks.length).toBeGreaterThan(0);
      expect(layout.messages).toEqual({ lang: locale });
      expect(getLatestReleases).not.toHaveBeenCalled();

      vi.mocked(getPosts).mockResolvedValue([]);
      vi.mocked(getAllNavItems).mockResolvedValue([]);
      vi.mocked(getMessages).mockResolvedValue({ live: "restored" });
      const [next, header] = await Promise.all([page(locale), loadLayout(locale, true)]);
      expect(next.snapshotAt).toBeUndefined();
      expect(header.messages).toEqual({ live: "restored" });
    },
  );

  it("keeps slow live content when optional releases are still pending", async () => {
    const text = { content: "live text", postedAt: "2026-12-02T00:00:00Z" };
    vi.mocked(getLatestTextMoment).mockImplementation(
      () => new Promise((resolve) => setTimeout(() => resolve(text), 11_500)),
    );
    vi.mocked(getLatestReleases).mockImplementation(stuck);
    vi.mocked(getMessages).mockImplementation(stuck);
    const done = vi.fn();
    const request = Promise.all([page("zh"), loadLayout("zh", true)]).then((value) => {
      done();
      return value;
    });
    await vi.advanceTimersByTimeAsync(12_000);
    expect(done).toHaveBeenCalledOnce();
    const [home, layout] = await request;
    expect(home.moments).toEqual([text]);
    expect(home.releases.size).toBe(0);
    expect(home.snapshotAt).toBeUndefined();
    expect(layout.headerLinks).toEqual([]);
    expect(layout.messages).toEqual({ lang: "zh" });
  });

  it("leaves previews and other pages on their live reads past the homepage deadline", async () => {
    const copy = Promise.withResolvers<{ live: string }>();
    const release = Promise.withResolvers<Awaited<ReturnType<typeof getLatestReleases>>>();
    vi.mocked(getMessages).mockReturnValue(copy.promise);
    vi.mocked(getLatestReleases).mockReturnValue(release.promise);
    const done = vi.fn();
    const preview = withContentCacheBypass(true, () =>
      Promise.all([page("en"), loadLayout("en", true)]),
    );
    const other = withContentCacheBypass(false, () => loadLayout("zh"));
    const request = Promise.all([preview, other]).then((value) => {
      done();
      return value;
    });
    await vi.advanceTimersByTimeAsync(21_000);
    expect(done).not.toHaveBeenCalled();
    expect(readPublicSnapshot).not.toHaveBeenCalled();
    copy.resolve({ live: "slow" });
    release.resolve(new Map());
    const [[home, header], otherHeader] = await request;
    expect(home.snapshotAt).toBeUndefined();
    expect(header.messages).toEqual({ live: "slow" });
    expect(otherHeader.messages).toEqual({ live: "slow" });
  });
});
