import { afterEach, expect, it, vi } from "vite-plus/test";
import { site } from "@/config/site";
import { withContentCacheBypass } from "../server/cacheScope";
import { readLocalPublicSnapshot } from "../server/snapshotSource";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

it("serves the published sitemap when Neon stalls and returns to live reads on recovery", async () => {
  vi.stubEnv(
    "DATABASE_URL",
    "postgresql://fixture:fixture@example.invalid/fixture?sslmode=require",
  );
  const snapshot = await readLocalPublicSnapshot();
  const { Route } = await import("@/routes/sitemap[.]xml");
  const { GET } = Route.options.server!.handlers as {
    GET: (context: { request: Request }) => Promise<Response>;
  };
  const sitemap = () => GET({ request: new Request("https://site.invalid/sitemap.xml") });
  const started = Promise.withResolvers<void>();
  const requests: (AbortSignal | null | undefined)[] = [];
  const transport = vi.fn<typeof fetch>(async (input, init) => {
    if (new URL(String(input)).hostname === "raw.githubusercontent.com") {
      return new Response(null, { status: 503 });
    }
    requests.push(init?.signal);
    started.resolve();
    return new Promise<Response>(() => {});
  });
  vi.stubGlobal("fetch", transport);
  vi.useFakeTimers();
  const completed = vi.fn();
  const pending = withContentCacheBypass(false, sitemap).then((result) => {
    completed();
    return result;
  });
  await started.promise;
  await vi.advanceTimersByTimeAsync(19_000);
  expect(completed).toHaveBeenCalledOnce();
  const response = await pending;
  expect(response.status).toBe(200);
  expect(response.headers.get("Content-Type")).toContain("application/xml");
  const xml = await response.text();
  expect(requests.length).toBeGreaterThan(0);
  expect(requests.every((signal) => signal?.aborted)).toBe(true);
  const post = snapshot.tables.posts[0]!;
  const tag = post.tags[0]!;
  expect(xml).toContain(`<loc>${site.url}/${post.locale}/blog/${post.slug}</loc>`);
  expect(xml).toContain(
    `<loc>${site.url}/${post.locale}/blog/tags/${encodeURIComponent(tag)}</loc>`,
  );
  expect(xml).toContain(`<loc>${site.url}/zh/blog</loc>`);

  const empty = { fields: [], rows: [], rowCount: 0, command: "SELECT", rowAsArray: true };
  transport.mockImplementation(async (_input, init) => {
    const payload = JSON.parse(String(init?.body));
    return Response.json(payload.queries ? { results: payload.queries.map(() => empty) } : empty);
  });
  const live = await withContentCacheBypass(false, sitemap);
  expect(await live.text()).not.toContain(`<loc>${site.url}/zh/blog</loc>`);
});
