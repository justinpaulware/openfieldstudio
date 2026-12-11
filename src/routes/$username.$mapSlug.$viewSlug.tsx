import { createFileRoute, notFound, redirect } from "@tanstack/react-router";

import { ViewerMessage, off, type ViewerSearch } from "@/components/public/public-map";
import { getMovedMap, getPublishedMap } from "@/lib/publish.functions";

const SITE = "https://openfield.nu";

export const Route = createFileRoute("/$username/$mapSlug/$viewSlug")({
  validateSearch: (search: Record<string, unknown>): ViewerSearch => ({
    ...(off(search["legend"]) ? { legend: false as const } : {}),
    ...(off(search["title"]) ? { title: false as const } : {}),
    ...(off(search["views"]) ? { views: false as const } : {}),
    ...(off(search["search"]) ? { search: false as const } : {}),
  }),
  loader: async ({ params }) => {
    const data = await getPublishedMap({
      data: { username: params.username, slug: params.mapSlug, viewSlug: params.viewSlug },
    });
    if (!data) {
      const moved = await getMovedMap({ data: { username: params.username, slug: params.mapSlug } });
      if (moved) throw redirect({ to: "/$username/$mapSlug/$viewSlug", params: { username: moved.username, mapSlug: moved.slug, viewSlug: params.viewSlug }, statusCode: 301 });
      throw notFound();
    }
    return data;
  },
  head: ({ params, loaderData }) => {
    const title = loaderData?.project.title
      ? `${loaderData.project.title} — Open Field`
      : "Map view — Open Field";
    const description =
      loaderData?.project.description?.slice(0, 155) ??
      "An interactive webmap view published with Open Field.";
    const url = `${SITE}/${params.username}/${params.mapSlug}/${params.viewSlug}`;
    const thumb = loaderData?.project.thumbnail_url;
    const version = thumb?.split("?v=")[1] ?? "";
    const image =
      thumb && loaderData?.project.id
        ? `${SITE}/api/public/og/${loaderData.project.id}.jpg${version ? `?v=${version}` : ""}`
        : null;
    return {
      meta: [
        { title },
        { name: "description", content: description },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:type", content: "article" },
        { property: "og:url", content: url },
        { name: "twitter:card", content: "summary_large_image" },
        ...(image
          ? [
              { property: "og:image", content: image },
              { name: "twitter:image", content: image },
            ]
          : []),
      ],
      links: [{ rel: "canonical", href: url }],
    };
  },
  errorComponent: () => <ViewerMessage title="This view could not be loaded." />,
  notFoundComponent: () => <ViewerMessage title="This view is not published." />,
  // The viewer itself is rendered once by the parent route with this route's
  // loader payload, so the map never remounts when switching views.
  component: () => null,
});

