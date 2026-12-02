import type { Metadata } from "@/lib/metadata";
import { hasLocale } from "use-intl";

import { routing, type Locale } from "@/i18n/routing";
import { pageLocale } from "@/i18n/page";
import { localeAlternates } from "@/lib/server/seo";

import { getPosts, getApps, getLatestTextMoment } from "@/lib/server/content";
import { bypassContentCache } from "@/lib/server/cacheScope";
import { HOME_SEARCH_BUDGET_MS, withPublicResponseBudget } from "@/lib/server/publicResponseBudget";
import { snapshotContent } from "@/lib/server/snapshotContent";
import { readLocalPublicSnapshot } from "@/lib/server/snapshotSource";
import { getLatestReleases, type Release } from "@/lib/server/github";
import { appGithubRepo } from "@/lib/githubData";

async function readHomeContent(locale: Locale) {
  const [allPosts, allApps, latestTextMoment] = await Promise.all([
    getPosts(locale),
    getApps(),
    getLatestTextMoment(),
  ]);
  // Tabs opened before a deploy still iterate this list to find the latest text.
  const moments = latestTextMoment ? [latestTextMoment] : [];
  return { allPosts, allApps, moments, snapshotAt: allPosts[0]?.snapshotAt };
}

export async function loadPageData(input: PageProps<"/[locale]">) {
  const locale = await pageLocale(input.params);
  let ready: Awaited<ReturnType<typeof readHomeContent>> | undefined;
  const read = async (signal?: AbortSignal) => {
    const content = await readHomeContent(locale);
    ready = content;
    const releases = signal?.aborted
      ? new Map<string, Release>()
      : await getLatestReleases(content.allApps.map(appGithubRepo));
    return { locale, ...content, releases };
  };
  if (bypassContentCache()) return read();
  return withPublicResponseBudget(
    read,
    async () => {
      const releases = new Map<string, Release>();
      // Optional release badges must not hold up already available site content.
      if (ready) return { locale, ...ready, releases };
      const snapshot = await readLocalPublicSnapshot();
      const moment = snapshotContent.latestTextMoment(snapshot);
      return {
        locale,
        allPosts: snapshotContent.posts(snapshot, locale),
        allApps: snapshotContent.apps(snapshot),
        moments: moment ? [moment] : [],
        snapshotAt: snapshot.publishedAt,
        releases,
      };
    },
    { budgetMs: HOME_SEARCH_BUDGET_MS },
  );
}

export async function generateMetadata({ params }: PageProps<"/[locale]">): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) return {};
  return { alternates: localeAlternates("", locale) };
}
