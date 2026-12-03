import { readFile, readdir, copyFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "vite";
import { plates } from "../src/components/lab/codevember/catalog.ts";

const directory = (relative) => fileURLToPath(new URL(relative, import.meta.url));
const root = directory("../vendor/codevember/");
const outDir = directory("../.generated/public/lab-scenes/");
const adapter = directory("../lab-scenes/").replace(/\/$/, "");
const days = (await readdir(root)).filter((name) => /^\d{3}$/.test(name)).sort();
if (
  days.join() !==
  plates
    .map((plate) => plate.day)
    .sort()
    .join()
) {
  throw new Error("The experimental scene folders must match the published lab directory.");
}

// Upstream studies own their window or OffscreenCanvas worker. Install the
// host bridge before each entry while leaving the rendering sources editable.
const bridge = {
  name: "fhfs-lab-scene-entry",
  enforce: "pre",
  transform(code, id) {
    if (!id.startsWith(root)) return;
    const entry = id.slice(root.length);
    if (/^\d{3}\/main\.ts$/.test(entry)) {
      return (
        'import "@fhfs-scene/frame-runtime";\nimport "@fhfs-scene/frame-ui";\n' +
        code +
        '\nimport "@fhfs-scene/frame.css";'
      );
    }
    if (/^\d{3}\/worker\.ts$/.test(entry)) {
      return 'import "@fhfs-scene/frame-worker";\n' + code;
    }
  },
  transformIndexHtml: {
    order: "pre",
    handler(html, ctx) {
      const day = ctx.path.match(/\/(\d{3})\/index\.html$/)?.[1];
      if (!day) return html;
      return html
        .replace('<html lang="en">', `<html lang="en" data-fhfs-frame data-fhfs-day="${day}">`)
        .replace("<head>", '<head><meta name="robots" content="noindex,nofollow">');
    },
  },
};

const accents = {};
for (const day of days) {
  const page = await readFile(join(root, day, "index.html"), "utf8");
  const color = page.match(/--accent:\s*(#[\da-f]+)/i)?.[1];
  if (color) accents[Number(day)] = color;
}

await build({
  configFile: false,
  root,
  base: "/lab-scenes/",
  plugins: [bridge],
  resolve: {
    alias: [
      { find: "@fhfs-scene", replacement: adapter },
      { find: "three", replacement: "codevember-three" },
    ],
  },
  define: {
    __CV_READY__: JSON.stringify(days.map(Number)),
    __CV_ACCENT__: JSON.stringify(accents),
  },
  worker: { format: "es", plugins: () => [bridge] },
  build: {
    outDir,
    emptyOutDir: true,
    rolldownOptions: { input: days.map((day) => join(root, day, "index.html")) },
  },
});
await copyFile(join(root, "LICENSE"), join(outDir, "Codevember-LICENSE.txt"));
await copyFile(
  directory("../node_modules/codevember-three/LICENSE"),
  join(outDir, "Three-LICENSE.txt"),
);
