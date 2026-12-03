import type { Copy } from "./types";

export type Plate = {
  day: string;
  title: Copy;
  accent: string;
  slug: string;
  key: string;
};
export const sourceCommit = "97836874fff048b2c3718f2b90f397f1c1044310";

function plate(
  day: string,
  slug: string,
  zh: string,
  en: string,
  accent: string,
  key = slug,
): Plate {
  return { day, slug, key, title: [zh, en], accent };
}
export const plates: readonly Plate[] = [
  plate("001", "fold", "布球折叠", "Fold", "#3880a8"),
  plate("002", "shatter", "玻璃之泪", "Shatter", "#dfddd6"),
  plate("003", "melt", "冰与柠檬", "Melt", "#d0c16f"),
  plate("004", "tangle", "线绳缠结", "Tangle", "#4f4a42"),
  plate("005", "moss", "苔石", "Moss", "#70822f"),
  plate("006", "orrery", "机械天体仪", "Orrery", "#8c826a"),
  plate("007", "hollow", "木中洞穴", "Hollow", "#795239"),
  plate("008", "tesseract", "超立方体", "Tesseract", "#aca5aa"),
  plate("009", "membrane", "干涉薄膜", "Membrane", "#613c6e"),
  plate("010", "caustic", "折射焦散", "Caustic", "#abd8b5"),
  plate("011", "rust", "钢的锈蚀", "Rust", "#a24924"),
  plate("012", "feather", "落羽", "Feather", "#7b6f5e"),
  plate("013", "labyrinth", "砂庭迷宫", "Labyrinth", "#606346"),
  plate("014", "tension", "弦的张力", "Tension", "#d5ad6f"),
  plate("015", "mirage", "热浪蜃景", "Mirage", "#e9bd8c"),
  plate("016", "spore", "马勃与孢子", "Spore", "#957b4e"),
  plate("017", "kelp", "水下海带", "Kelp", "#a29148"),
  plate("018", "pendulum", "水晶摆", "Pendulum", "#a8cad5"),
  plate("019", "erosion", "陨石烧蚀", "Erosion", "#c0503e"),
  plate("020", "cocoon", "蚕茧", "Cocoon", "#c7c2b6"),
  plate("021", "bolt", "莴苣抽薹", "Bolt", "#798848"),
  plate("022", "echo", "回声定位", "Echo", "#49787f"),
  plate("023", "magma", "熔岩", "Magma", "#edb02d"),
  plate("024", "nest", "草编悬巢", "Nest", "#817a3b"),
  plate("025", "chiffon-veil", "半透明丝巾", "Veil", "#d3c6b4", "chiffonVeil"),
  plate("028", "hive", "蜂蜡巢房", "Hive", "#e18929"),
];

// The original Nest study already has its own player and canonical lab entry.
export const additionalLabPlates = plates.filter((entry) => entry.slug !== "nest");

export function inLanguage(copy: Copy, locale: string) {
  return copy[locale === "en" ? 1 : 0];
}

export function findPlate(day: string) {
  return plates.find((entry) => entry.day === day);
}
