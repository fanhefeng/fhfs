import type { Metadata } from "@/lib/metadata";
import { hasLocale } from "use-intl";

import { routing } from "@/i18n/routing";
import { pageLocale } from "@/i18n/page";
import { localeAlternates } from "@/lib/server/seo";

import { getPosts, getApps, getLatestTextMoment } from "@/lib/server/content";
import { getLatestReleases } from "@/lib/server/github";
import { appGithubRepo } from "@/lib/githubData";

export async function loadPageData(input: PageProps<"/[locale]">) {
  const { params } = input;
  const locale = await pageLocale(params);

  const [allPosts, allApps, latestTextMoment] = await Promise.all([
    getPosts(locale),
    getApps(),
    getLatestTextMoment(),
  ]);
  const releases = await getLatestReleases(allApps.map(appGithubRepo));
  // Tabs opened before a deploy still iterate this list to find the latest text.
  const moments = latestTextMoment ? [latestTextMoment] : [];
  return { locale, allPosts, allApps, moments, releases };
}

export async function generateMetadata({ params }: PageProps<"/[locale]">): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) return {};
  return { alternates: localeAlternates("", locale) };
}
