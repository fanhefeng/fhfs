// Bundled static first frames are shared by the index and each scene's fallback.
const covers = import.meta.glob<string>("./covers/*.webp", {
  eager: true,
  query: "?url&no-inline",
  import: "default",
});
export const plateCover = (day: string) => covers[`./covers/${day}.webp`];
