import { createFileRoute } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import { SketchPage } from "@/components/lab/codevember/Detail";
import Page from "@/app/[locale]/lab/[slug]/page";
import { routeHead } from "@/lib/metadata";
const loadPage = createServerFn({ method: "GET" })
  .validator(
    (input: Parameters<typeof import("@/app/[locale]/lab/[slug]/page.server").loadPageData>[0]) =>
      input,
  )
  .handler(async ({ data }) => {
    const page = await import("@/app/[locale]/lab/[slug]/page.server");
    const payload = await page.loadPageData(data);
    const metadata = await page.generateMetadata(data);
    return { payload, metadata };
  });
export const Route = createFileRoute("/$locale/lab/$slug")({
  validateSearch: (search: Record<string, unknown>) => search as Record<string, string>,
  // Study content depends on the path. The photo scene is a local display choice.
  loader: ({ params }) => loadPage({ data: { params, searchParams: {} } }),
  head: ({ loaderData }) => routeHead(loaderData?.metadata, false),
  component: RoutePage,
});
function RoutePage() {
  const { payload } = Route.useLoaderData();
  return payload.kind === "sketch" ? <SketchPage plate={payload.plate} /> : <Page data={payload} />;
}
