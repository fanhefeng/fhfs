import { readFile, readdir, cp, mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import photoParallax from "img-auto-parallax-cdn/package.json" with { type: "json" };
import { dirname, join } from "node:path";
import { prepareResponsiveImages } from "./responsive-images.mjs";
const source = "public",
  target = ".generated/public";
await mkdir(target, { recursive: true });
await cp(source, target, { recursive: true });
// The lab supplies src-depth. Its same-origin browser build needs the renderer
// and its chunks; the model, inference runtime and WASM are only for raw photos.
const parallaxPackage = dirname(
  fileURLToPath(import.meta.resolve("img-auto-parallax-cdn/package.json")),
);
const rendererDir = join(target, "lab-assets", "photo-parallax", photoParallax.version);
await mkdir(rendererDir, { recursive: true });
for (const name of await readdir(join(parallaxPackage, "dist"))) {
  if (name.endsWith(".mjs") && !name.startsWith("ort"))
    await cp(join(parallaxPackage, "dist", name), join(rendererDir, name));
}
await cp(join(parallaxPackage, "LICENSE.md"), join(rendererDir, "LICENSE.md"));
const manifest = JSON.parse(await readFile("src/lib/assets.gen.json", "utf8"));
for (const [name, info] of Object.entries(manifest.files)) {
  const hash = typeof info === "string" ? info : info.hash;
  if (!hash || name.endsWith("/")) continue;
  const at = name.lastIndexOf(".");
  const hashed = name.slice(0, at) + "." + hash + name.slice(at);
  const dest = join(target, hashed);
  await mkdir(dirname(dest), { recursive: true });
  await cp(join(source, name), dest);
}

for (const [name, hash] of Object.entries(manifest.sets)) {
  await cp(join(source, name), join(target, name, "_" + hash), { recursive: true });
}

await prepareResponsiveImages(process.cwd(), manifest);
