import { asset } from "@/lib/asset";
import manifest from "@/lib/assets.gen.json";
import type { LabSlug } from "./entries";

const directory = "/lab-previews";

/** Choose the translated still when one exists, otherwise use the shared artwork. */
export function getLabPreview(slug: LabSlug, locale: string) {
  if (slug === "glasshouse-on-vinyl") return asset("/lab/glasshouse-on-vinyl/poster.jpg");
  const base = `${directory}/${slug}.webp`;
  const english = `${directory}/en/${slug}.webp`;
  if (locale === "en" && Object.hasOwn(manifest.files, english)) return asset(english);
  return Object.hasOwn(manifest.files, base) ? asset(base) : undefined;
}
