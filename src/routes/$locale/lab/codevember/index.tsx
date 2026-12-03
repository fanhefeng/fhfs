import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/$locale/lab/codevember/")({
  beforeLoad: ({ params, search, location }) => {
    throw redirect({
      to: "/$locale/lab",
      params: { locale: params.locale },
      search,
      hash: location.hash,
      statusCode: 308,
      replace: true,
    });
  },
});
