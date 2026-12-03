import { createFileRoute, notFound, redirect } from "@tanstack/react-router";
import { findPlate } from "@/components/lab/codevember/catalog";

export const Route = createFileRoute("/$locale/lab/codevember/$day")({
  beforeLoad: ({ params, search, location }) => {
    const plate = findPlate(params.day);
    if (!plate) throw notFound();
    throw redirect({
      to: "/$locale/lab/$slug",
      params: { locale: params.locale, slug: plate.slug },
      search,
      hash: location.hash,
      statusCode: 308,
      replace: true,
    });
  },
});
