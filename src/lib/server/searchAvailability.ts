import "@tanstack/react-start/server-only";
import { getDefaultMessages, getMessages } from "@/i18n/server";
import type { Locale } from "@/i18n/routing";
import { bypassContentCache } from "./cacheScope";
import { getSearchContent } from "./content";
import { PublicReadError } from "./publicRead";
import { HOME_SEARCH_BUDGET_MS, withPublicResponseBudget } from "./publicResponseBudget";
import { snapshotContent } from "./snapshotContent";
import { readLocalPublicSnapshot, readPublicSnapshot, type PublicSnapshot } from "./snapshotSource";

type SearchResponse = {
  content: Awaited<ReturnType<typeof getSearchContent>>;
  messages: Awaited<ReturnType<typeof getMessages>>;
  snapshotAt?: string;
};

async function fromSnapshot(
  locale: Locale,
  read: () => Promise<PublicSnapshot>,
): Promise<SearchResponse | null> {
  // If even the bundled public export is unavailable, the route returns a retryable 503.
  const snapshot = await read().catch(() => null);
  if (!snapshot) return null;
  return {
    content: snapshotContent.search(snapshot, locale),
    messages: await getDefaultMessages(locale),
    snapshotAt: snapshot.publishedAt,
  };
}

export async function loadSearchResponse(
  locale: Locale,
  requestSignal: AbortSignal,
): Promise<SearchResponse | null> {
  if (bypassContentCache()) {
    const [content, messages] = await Promise.all([getSearchContent(locale), getMessages(locale)]);
    return { content, messages };
  }

  let liveContent: SearchResponse["content"] | undefined;
  return withPublicResponseBudget(
    async (signal) => {
      try {
        const [content, messages] = await Promise.all([
          getSearchContent(locale).then((content) => (liveContent = content)),
          getMessages(locale),
        ]);
        return { content, messages };
      } catch (error) {
        if (signal.aborted || !(error instanceof PublicReadError) || !error.snapshotEligible)
          throw error;
        return fromSnapshot(locale, readPublicSnapshot);
      }
    },
    async () =>
      liveContent
        ? { content: liveContent, messages: await getDefaultMessages(locale) }
        : fromSnapshot(locale, readLocalPublicSnapshot),
    { requestSignal, budgetMs: HOME_SEARCH_BUDGET_MS },
  );
}
