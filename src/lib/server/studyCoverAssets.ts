import { resolveAsset } from "../../config/immutable.ts";
import manifest from "../assets.gen.json" with { type: "json" };

// Cloudflare's asset router and the request handler must allow the same exact URLs.
export const studyCoverPaths = Object.keys(manifest.files)
  .filter((path) => /^\/lab-previews\/codevember\/\d{3}\.webp$/.test(path))
  .map((path) => resolveAsset(manifest, path));

export async function serveStudyCover(
  request: Request,
  assets: { fetch(request: Request): Promise<Response> },
) {
  const asset = await assets.fetch(request);
  const isImage =
    (asset.status === 200 || asset.status === 206) &&
    asset.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase() === "image/webp";
  const response = new Response(asset.body, asset);
  response.headers.set(
    "cache-control",
    isImage || asset.status === 304 ? "public, max-age=31536000, immutable" : "no-store",
  );
  return response;
}
