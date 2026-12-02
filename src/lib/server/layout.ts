import "@tanstack/react-start/server-only";
import { getDefaultMessages, getMessages } from "@/i18n/server";
import { getAllNavItems } from "@/lib/server/content";
import { trackFiles } from "@/lib/server/trackFiles";
import { showDrafts } from "@/lib/server/auth/session";
import { notFound } from "@/lib/navigation";
import { bypassContentCache } from "./cacheScope";
import { HOME_SEARCH_BUDGET_MS, withPublicResponseBudget } from "./publicResponseBudget";
import { snapshotContent } from "./snapshotContent";
import { readLocalPublicSnapshot } from "./snapshotSource";

export async function loadLayout(locale: string, home = false) {
  if (locale !== "zh" && locale !== "en") notFound();
  const homeRead = <T>(live: () => Promise<T>, fallback: () => Promise<T>) =>
    home && !bypassContentCache()
      ? withPublicResponseBudget(live, fallback, { budgetMs: HOME_SEARCH_BUDGET_MS })
      : live();
  const [messages, rows, preview] = await Promise.all([
    homeRead(
      () => getMessages(locale),
      () => getDefaultMessages(locale),
    ),
    homeRead(getAllNavItems, async () => snapshotContent.navItems(await readLocalPublicSnapshot())),
    showDrafts(),
  ]);
  const toLink = (row: (typeof rows)[number]) => ({
    href: row.href,
    labelKey: row.labelKey,
    group: row.group,
    door: row.surfaces.includes("header"),
  });
  return {
    messages,
    files: trackFiles(),
    preview,
    headerLinks: rows.filter((r) => r.surfaces.includes("header")).map(toLink),
    footerLinks: rows.filter((r) => r.surfaces.includes("footer")).map(toLink),
    menuLinks: rows.filter((r) => r.surfaces.includes("fullnav")).map(toLink),
    allLinks: rows.map(toLink),
  };
}
