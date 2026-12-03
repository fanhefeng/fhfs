import { asset } from "@/lib/asset";

export function plateCover(day: string) {
  return asset(`/lab-previews/codevember/${day}.webp`);
}
