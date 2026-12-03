import { describe, expect, it, vi } from "vite-plus/test";
import {
  checkPublicSite,
  PUBLIC_PROBES,
  reportUptime,
  SCHEDULED_MEDIA_PROBES,
  validUptimePing,
} from "../uptime";

const ping = "https://hc-ping.com/00000000-0000-0000-0000-000000000000";
function healthy(input: RequestInfo | URL): Response {
  const url = new URL(String(input));
  if (url.pathname === "/admin")
    return new Response(null, { status: 307, headers: { location: "/admin/login" } });
  if (url.hostname.startsWith("fhfs-media")) {
    const bytes = new Uint8Array(64);
    bytes.set([255, 216]);
    return new Response(bytes, {
      status: 206,
      headers: {
        "content-type": url.pathname.endsWith(".jpg") ? "image/jpeg" : "audio/mp4",
        "content-range": "bytes 0-63/1000",
      },
    });
  }
  if (url.pathname.endsWith("search.json")) return Response.json([]);
  return new Response(
    url.pathname === "/admin/login" ? '<input name="password">' : "<main>Healthy</main>",
    { headers: { "content-type": "text/html" } },
  );
}
const fakeFetch = (handler = healthy) =>
  vi.fn(async (input: RequestInfo | URL) => handler(input)) as unknown as typeof fetch;

describe("public uptime", () => {
  it("limits scheduled checks to two static 64-byte media probes", async () => {
    const fetcher = fakeFetch();
    const results = await checkPublicSite(fetcher, SCHEDULED_MEDIA_PROBES);
    expect(results.map((result) => result.label)).toEqual(["media image", "media audio"]);
    expect(vi.mocked(fetcher).mock.calls).toHaveLength(2);
    for (const [url, init] of vi.mocked(fetcher).mock.calls) {
      expect(new URL(String(url)).hostname).toBe("fhfs-media.fhfs.workers.dev");
      expect(new URL(String(url)).pathname).not.toContain("/uploads/");
      expect(new Headers(init?.headers).get("range")).toBe("bytes=0-63");
    }
    const reporter = fakeFetch(() => new Response("OK"));
    expect(await reportUptime(ping, results, reporter, SCHEDULED_MEDIA_PROBES)).toBe(true);
    expect(
      await reportUptime(ping, results.slice().reverse(), reporter, SCHEDULED_MEDIA_PROBES),
    ).toBe(false);
    expect(await reportUptime(ping, results, reporter)).toBe(false);
  });
  it("distinguishes a deadline, a connection failure and malformed content without private details", async () => {
    const connection = await checkPublicSite(
      fakeFetch(() => {
        throw new Error("PRIVATE-CONNECTION");
      }),
    );
    expect(connection.every((result) => result.reason === "connection")).toBe(true);
    const malformed = await checkPublicSite(
      fakeFetch((input) =>
        String(input).endsWith("search.json")
          ? new Response("PRIVATE-BAD-JSON", { headers: { "content-type": "application/json" } })
          : healthy(input),
      ),
    );
    expect(malformed.find((result) => result.label === "en content")).toMatchObject({
      reason: "content",
      status: 200,
      phase: "validation",
    });
    expect(JSON.stringify([connection, malformed])).not.toMatch(/PRIVATE/);
  });

  it("enforces the same 20 second deadline on hung connections and stalled bodies", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "performance"] });
    try {
      const signals: AbortSignal[] = [];
      const fetcher = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        signals.push(init!.signal!);
        return String(input).endsWith("search.json")
          ? new Response(new ReadableStream({ start() {} }))
          : new Promise<Response>(() => {});
      }) as unknown as typeof fetch;
      const result = checkPublicSite(fetcher);
      await vi.advanceTimersByTimeAsync(20_000);
      const results = await result;
      expect(
        results.every((entry) => entry.reason === "timeout" && entry.elapsedMs === 20_000),
      ).toBe(true);
      expect(results.find((entry) => entry.label === "en content")).toMatchObject({
        status: 200,
        phase: "body",
      });
      expect(signals.every((signal) => signal.aborted)).toBe(true);
      expect(fetcher).toHaveBeenCalledTimes(8);
      expect(vi.getTimerCount()).toBe(0);
    } finally {
      vi.useRealTimers();
    }
  });

  it("does not call a connection failure a timeout in watchdog reports", async () => {
    const reporter = vi.fn(async () => new Response("OK")) as unknown as typeof fetch;
    await reportUptime(
      ping,
      [{ label: "en page", ok: false, reason: "connection", status: null }],
      reporter,
    );
    expect(vi.mocked(reporter).mock.calls[0]![1]!.body).toContain("en page: connection");
    expect(vi.mocked(reporter).mock.calls[0]![1]!.body).not.toContain("timeout");
  });
  it("checks both languages, native authentication and real media ranges without credentials", async () => {
    const fetcher = fakeFetch();
    const results = await checkPublicSite(fetcher);
    expect(results).toHaveLength(8);
    expect(results.every((r) => r.ok)).toBe(true);
    for (const [, options] of vi.mocked(fetcher).mock.calls) {
      expect(options?.method).toBeUndefined();
      expect(options?.redirect).toBe("manual");
      expect(options?.headers).not.toHaveProperty("Authorization");
    }
  });
  it.each([
    [
      "root error boundary",
      () =>
        new Response("<main><h1>This page failed to load</h1></main>", {
          headers: { "content-type": "text/html" },
        }),
    ],
    ["HTTP failure", () => new Response("unavailable", { status: 503 })],
    [
      "error inside a 200 page",
      () => new Response('<main>s:"error"</main>', { headers: { "content-type": "text/html" } }),
    ],
    [
      "unexpected HTML",
      () => new Response("<html>challenge</html>", { headers: { "content-type": "text/html" } }),
    ],
    [
      "network exception",
      () => {
        throw new Error("private connection details");
      },
    ],
  ])("detects %s and does not leak response or exception text", async (_name, handler) => {
    const results = await checkPublicSite(fakeFetch(handler));
    expect(results.every((r) => !r.ok)).toBe(true);
    expect(JSON.stringify(results)).not.toMatch(/private|unavailable|challenge/);
  });
  it("accepts healthy pages that serialize the English error catalogue", async () => {
    const results = await checkPublicSite(
      fakeFetch((input) =>
        String(input).endsWith("/en")
          ? new Response(
              '<main>Welcome</main><script>{"errorTitle":"This page failed to load"}</script>',
              { headers: { "content-type": "text/html" } },
            )
          : healthy(input),
      ),
    );
    expect(results.every((r) => r.ok)).toBe(true);
  });
  it("uses the Workers-supported manual redirect policy for reports", async () => {
    const results = await checkPublicSite(fakeFetch());
    const reporter = vi.fn(async (_input: RequestInfo | URL, options?: RequestInit) => {
      if (options?.redirect !== "manual") throw new TypeError("Unsupported redirect policy");
      return new Response("OK");
    }) as unknown as typeof fetch;
    expect(await reportUptime(ping, results, reporter)).toBe(true);
  });
  it("refuses an admin redirect to the other deployment", async () => {
    const results = await checkPublicSite(
      fakeFetch((input) =>
        String(input).endsWith("/admin")
          ? new Response(null, {
              status: 307,
              headers: { location: "https://fhfs-site.vercel.app/admin/login" },
            })
          : healthy(input),
      ),
    );
    expect(results.find((r) => r.label === "admin session guard")?.ok).toBe(false);
  });
  it("rejects malformed JSON and media servers that ignore Range", async () => {
    const results = await checkPublicSite(
      fakeFetch((input) =>
        String(input).endsWith("search.json")
          ? Response.json({ error: true })
          : String(input).includes("fhfs-media")
            ? new Response("asset", { status: 200 })
            : healthy(input),
      ),
    );
    expect(results.filter((r) => !r.ok).map((r) => r.label)).toEqual([
      "zh content",
      "en content",
      "media image",
      "media audio",
    ]);
  });
  it("bounds response bodies", async () => {
    const results = await checkPublicSite(
      fakeFetch(() => new Response(new Uint8Array(512 * 1024 + 1))),
    );
    expect(results.every((r) => !r.ok)).toBe(true);
  });
  it("reports failure and recovery to the dedicated watchdog", async () => {
    const results = await checkPublicSite(fakeFetch());
    const reporter = vi.fn(async () => new Response("OK")) as unknown as typeof fetch;
    expect(await reportUptime(ping, results, reporter)).toBe(true);
    expect(vi.mocked(reporter).mock.calls[0]?.[0]).toBe(ping);
    results[0]!.ok = false;
    results[0]!.reason = "http";
    expect(await reportUptime(ping, results, reporter)).toBe(false);
    expect(vi.mocked(reporter).mock.calls[1]?.[0]).toBe(ping + "/fail");
    expect(await reportUptime(ping, [], reporter)).toBe(false);
  });
  it("rejects invalid watchdogs and ignored/failed reports", async () => {
    const results = PUBLIC_PROBES.map((p) => ({ label: p.label, ok: true, status: 200 }));
    for (const value of [
      undefined,
      "http://hc-ping.com/anything",
      ping + "/fail",
      ping + "?x=1",
      ping.replace("hc-ping.com", "evil.example"),
    ]) {
      expect(validUptimePing(value)).toBe(false);
      await expect(reportUptime(value, results, fakeFetch())).rejects.toThrow("not configured");
    }
    for (const body of ["OK (not found)", "OK (rate limited)"]) {
      await expect(
        reportUptime(
          ping,
          results,
          fakeFetch(() => new Response(body)),
        ),
      ).rejects.toThrow("did not acknowledge");
    }
    await expect(
      reportUptime(
        ping,
        results,
        fakeFetch(() => {
          throw new Error(ping);
        }),
      ),
    ).rejects.toThrow(/^Uptime watchdog did not acknowledge the report$/);
  });
});
