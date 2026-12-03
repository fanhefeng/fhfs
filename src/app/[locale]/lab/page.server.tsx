import { pageLocale } from "@/i18n/page";

import { sectionMetadata } from "@/lib/server/seo";

import { labDirectory } from "@/components/lab/directory";

export async function loadPageData(input: PageProps<"/[locale]/lab">) {
  const { params } = input;
  await pageLocale(params);
  return {};
}

export const generateMetadata = sectionMetadata("lab", "/lab", {
  count: labDirectory.length,
});
