import { readdirSync } from "node:fs";
import { describe, expect, it } from "vite-plus/test";
import { directoryOrdinal, labDirectory } from "@/components/lab/directory";
import { LAB_ENTRIES } from "@/components/lab/entries";
import { additionalLabPlates, findPlate, plates } from "@/components/lab/codevember/catalog";
import { plateCover } from "@/components/lab/codevember/cover";
import { serveStudyCover, studyCoverPaths } from "@/lib/server/studyCoverAssets";

const scenes = new URL("../../components/lab/codevember/scenes/", import.meta.url);
const covers = new URL("../../../public/lab-previews/codevember/", import.meta.url);

describe("lab works adapted from Codevember", () => {
  it("publishes each local scene with its own static first frame", () => {
    const assets = (folder: URL, pattern: RegExp) =>
      readdirSync(folder)
        .filter((name) => pattern.test(name))
        .map((name) => name.slice(0, 3))
        .sort();
    expect(additionalLabPlates.map((p) => p.day)).toEqual(assets(scenes, /^\d{3}\.ts$/));
    expect(additionalLabPlates.map((p) => p.day)).toEqual(assets(covers, /^\d{3}\.webp$/));
    for (const { day } of additionalLabPlates) {
      expect(plateCover(day)).toMatch(
        new RegExp(`^/lab-previews/codevember/${day}\\.[a-f0-9]{8}\\.webp$`),
      );
    }
  });
  it("routes only the directory's current hashed covers through the Cloudflare Worker", () => {
    expect(studyCoverPaths.toSorted()).toEqual(
      additionalLabPlates.map(({ day }) => plateCover(day)).sort(),
    );
  });
  it("preserves asset validators and caches only confirmed images or their 304 response", async () => {
    const request = new Request("https://fhfs.example" + plateCover("001"));
    for (const [status, type, cache] of [
      [200, "image/webp", true],
      [206, "image/webp", true],
      [304, "", true],
      [200, "text/html", false],
      [404, "text/html", false],
      [500, "image/webp", false],
    ] as const) {
      const response = await serveStudyCover(request, {
        async fetch(original) {
          expect(original).toBe(request);
          return new Response(null, { status, headers: { etag: '"cover"', "content-type": type } });
        },
      });
      expect(response.status).toBe(status);
      expect(response.headers.get("etag")).toBe('"cover"');
      expect(response.headers.get("cache-control")).toBe(
        cache ? "public, max-age=31536000, immutable" : "no-store",
      );
    }
  });
  it("resolves all legacy numbers to distinct canonical slugs in the single lab directory", () => {
    const nest = findPlate("024");
    expect(plates).toHaveLength(26);
    expect(labDirectory).toHaveLength(64);
    expect(new Set(labDirectory.map((entry) => entry.slug)).size).toBe(labDirectory.length);
    expect(plates.every((plate) => directoryOrdinal(plate.slug))).toBe(true);
    expect(findPlate("025")?.slug).toBe("chiffon-veil");
    expect(labDirectory.some((entry) => entry.slug === "veil")).toBe(true);
    expect(nest?.slug).toBe("nest");
    expect(LAB_ENTRIES.filter((entry) => entry.slug === nest?.slug)).toHaveLength(1);
    expect(additionalLabPlates).not.toContain(nest);
    expect(additionalLabPlates).toContain(findPlate("025"));
    expect(additionalLabPlates).toContain(findPlate("028"));
  });
  it("resolves published day numbers, including the gap before Hive", () => {
    expect(findPlate("025")?.title[1]).toBe("Veil");
    expect(findPlate("026")).toBeUndefined();
    expect(findPlate("028")?.title[1]).toBe("Hive");
    expect(findPlate("001/")).toBeUndefined();
  });
});
