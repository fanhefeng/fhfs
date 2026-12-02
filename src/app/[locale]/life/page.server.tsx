import { pageLocale } from "@/i18n/page";

import {
  getAllNavItems,
  getFilms,
  getIdols,
  getPublishedMomentCount,
  getSecrets,
} from "@/lib/server/content";
import { sectionMetadata } from "@/lib/server/seo";

export async function loadPageData(input: PageProps<"/[locale]/life">) {
  const { params } = input;
  const locale = await pageLocale(params);

  const rooms = (await getAllNavItems()).filter(
    (row) => row.group === "rooms" && !row.surfaces.includes("header"),
  );
  const [momentCount, secrets, idols, films] = await Promise.all([
    getPublishedMomentCount(),
    getSecrets(locale),
    getIdols(),
    getFilms(),
  ]);
  // The deployed page reads moments.length when navigating from an open tab.
  return { locale, rooms, moments: { length: momentCount }, secrets, idols, films };
}

export const generateMetadata = sectionMetadata("life", "/life");
