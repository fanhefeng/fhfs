import { asset } from "@/lib/asset";

export function plateCover(day: string) {
  if (day === "024") return asset("/lab-previews/nest.webp");
  return asset(`/lab-previews/codevember/${day}.webp`);
}
