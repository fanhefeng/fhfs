import { LAB_ENTRIES } from "./entries";
import { additionalLabPlates } from "./codevember/catalog";

export const labDirectory = [...LAB_ENTRIES, ...additionalLabPlates];

export function directoryNeighbours(slug: string) {
  const at = labDirectory.findIndex((work) => work.slug === slug);
  if (at < 0) return {};
  return { previous: labDirectory[at - 1], next: labDirectory[at + 1] };
}

export function directoryOrdinal(slug: string) {
  const position = labDirectory.findIndex((work) => work.slug === slug);
  return position < 0 ? undefined : String(position + 1).padStart(3, "0");
}
