import { CommentComposer } from "@/components/comments/comment-composer";
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import { ClientOnly, Link, useNavigate } from "@tanstack/react-router";
import { useMutation, useQueries, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ViewSwitcherCard,
  type SwitcherView,
} from "@/components/public/view-switcher-card";
import { CheckCircle2, Loader2, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import type { PendingPin } from "@/components/comments/comment-composer";
import {
  CommentPanel,
  type CommentDrawMode,
  type PublicComment,
} from "@/components/comments/comment-panel";
import {
  getPublishedLayerData,
  listApprovedComments,
  reactToComment,
  replyToComment,

} from "@/lib/publish.functions";
import { CommentCard } from "@/components/comments/comment-card";
import {
  allowCommentPhotos,
  allowCommentReplies,
  categoryColors as buildCategoryColors,

  colorFor,
  commentGeometryTypes,
  initialsFor,
  savedCategoryColors,
  showCommentSource,
  visitorId,
} from "@/lib/comment-style";

import { flattenLayerOrder } from "@/components/map/layer-panel";
import { useIsMobile } from "@/hooks/use-mobile";
import { MobileMapNav, type MobileSheet } from "@/components/public/mobile-map-nav";
import { AddressSearchCard } from "@/components/public/address-search-card";
import type { PlaceResult } from "@/lib/geocode.functions";
import { DEFAULT_NO_MATCH, findContainingFeature, parseLookup } from "@/lib/address-lookup";
import { filterCollection, parseFilterConfig } from "@/lib/layer-filter";
import {
  MapLegend,
  MapTitleCard,
  type LegendEntry,
  type LegendGroup,
} from "@/components/map/map-legend";
import type { CommentGeometry, MapHandle, RenderLayer, ScaleUnits } from "@/components/map/map-canvas";
import {
  geometryKind,
  resolveLayerStyle,
  styleRowFromRelation,
  type StyleRelation,
} from "@/lib/layer-style";
import { isRasterLayer, rasterSpecFor } from "@/lib/raster-style";
import type { Bbox, FeatureCollection } from "@/lib/geo";

import type { Tables } from "@/integrations/supabase/types";

const MapCanvas = lazy(() => import("@/components/map/map-canvas"));

export const SITE = "https://openfield.nu";

type ViewerLayer = Tables<"layers"> & { layer_styles: StyleRelation };
type ViewerFolder = Tables<"layer_folders">;

export type ViewerSearch = { legend?: false; title?: false; views?: false; search?: false };

/** Per-view settings bundled with the initial load, for instant switching. */
export type ViewConfig = {
  id: string;
  name: string;
  slug: string;
  is_main: boolean;
  title: string;
  description: string | null;
  map_center: unknown;
  map_zoom: number | null;
  map_pitch: number | null;
  map_bearing: number | null;
  basemap: string | null;
  show_legend: boolean | null;
  scale_units: string | null;
  viewNav: boolean;
  addressSearch: boolean;
  addressLookup: unknown;
  overrides: Record<
    string,
    { visible: boolean; opacity: number; sort_order: number; filter_config: unknown }
  >;
};

/** Shape returned by the published-map loader. */
export type PublishedMapData = {
  project: Tables<"projects">;
  view?: { id: string; name: string; slug: string; is_main: boolean };
  /** Every published view of this project, Main first. */
  views?: SwitcherView[];
  /** Settings and layer overrides for every published view. */
  viewConfigs?: ViewConfig[];
  /** True when the project wants the view switcher shown on this view. */
  viewNav?: boolean;
  /** True when this view enables the address-search card. */
  addressSearch?: boolean;
  /** Optional address-to-feature lookup settings for this view. */
  addressLookup?: unknown;
  layers: unknown[];
  /** Layers before any view override is applied. */
  baseLayers?: unknown[];
  folders: unknown[];
};


/** Only "off" flags are kept, so canonical URLs stay clean. */
export const off = (value: unknown) => value === false || value === "0" || value === "false";

export function ViewerMessage({ title }: { title: string }) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-background px-6 text-center">
      <h1 className="text-xl font-semibold">{title}</h1>
      <p className="max-w-md font-secondary text-sm text-muted-foreground">
        The link may be private, unpublished or mistyped.
      </p>
      <Button asChild variant="outline" size="sm">
        <Link to="/">Open Field home</Link>
      </Button>
    </div>
  );
}

export function PublicMapViewer({
  username,
  slug,
  search,
  data: loaderData,
}: {
  username: string;
  slug: string;
  search: ViewerSearch;
  data: PublishedMapData;
}) {
  const folders = loaderData.folders as unknown as ViewerFolder[];
  const navigate = useNavigate();

  const views = loaderData.views ?? [];
  const viewConfigs = loaderData.viewConfigs ?? [];
  const loaderSlug = loaderData.view?.slug ?? null;

  // Switching views applies straight away from the settings already loaded; the
  // URL catches up afterwards, so the map never waits on a server round-trip.
  const [pendingSlug, setPendingSlug] = useState<string | null>(null);
  // The view the loader was showing when the visitor last clicked the switcher.
  const clickedFromRef = useRef<string | null>(null);
  useEffect(() => {
    setPendingSlug((current) =>
      current === null || current === loaderSlug || loaderSlug !== clickedFromRef.current
        ? null
        : current,
    );
  }, [loaderSlug]);

  const activeViewSlug = pendingSlug ?? loaderSlug;
  const activeConfig = viewConfigs.find((config) => config.slug === activeViewSlug) ?? null;

  const baseLayers = (loaderData.baseLayers ?? loaderData.layers) as unknown as ViewerLayer[];
  const layers = useMemo(() => {
    if (!activeConfig) return loaderData.layers as unknown as ViewerLayer[];
    return baseLayers
      .map((layer) => {
        const override = activeConfig.overrides?.[layer.id];
        return override
          ? {
              ...layer,
              visible: override.visible,
              opacity: override.opacity,
              sort_order: override.sort_order,
              filter_config: override.filter_config as ViewerLayer["filter_config"],
            }
          : layer;
      })
      .sort((a, b) => a.sort_order - b.sort_order);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [baseLayers, activeConfig, loaderData.layers]);

  const project = useMemo(
    () =>
      activeConfig
        ? ({
            ...loaderData.project,
            title: activeConfig.title,
            description: activeConfig.description,
            map_center: activeConfig.map_center,
            map_zoom: activeConfig.map_zoom,
            map_pitch: activeConfig.map_pitch,
            map_bearing: activeConfig.map_bearing,
            basemap: activeConfig.basemap,
            show_legend: activeConfig.show_legend,
            scale_units: activeConfig.scale_units,
          } as Tables<"projects">)
        : loaderData.project,
    [activeConfig, loaderData.project],
  );

  const showViews =
    search.views !== false &&
    Boolean(activeConfig ? activeConfig.viewNav : loaderData.viewNav) &&
    views.length > 1;


  const [hidden, setHidden] = useState<Record<string, boolean>>({});
  const [commentMode, setCommentMode] = useState(false);
  const [pin, setPin] = useState<PendingPin | null>(null);
  const [drawMode, setDrawMode] = useState<CommentDrawMode>("point");
  const [vertices, setVertices] = useState<[number, number][]>([]);
  const [commentsVisible, setCommentsVisible] = useState(true);
  const [selectedComment, setSelectedComment] = useState<string | null>(null);
  const [submitNotice, setSubmitNotice] = useState<"pending" | "posted" | null>(null);
  useEffect(() => {
    if (!submitNotice) return;
    const t = window.setTimeout(() => setSubmitNotice(null), 10000);
    return () => window.clearTimeout(t);
  }, [submitNotice]);
  const [searchPin, setSearchPin] = useState<[number, number] | null>(null);
  const showSearch =
    search.search !== false &&
    Boolean(activeConfig ? activeConfig.addressSearch : loaderData.addressSearch);
  const lookup = parseLookup(
    activeConfig ? activeConfig.addressLookup : loaderData.addressLookup,
  );

  const [highlight, setHighlight] = useState<unknown | null>(null);
  const [featurePopup, setFeaturePopup] = useState<{
    layerId: string;
    properties: Record<string, unknown>;
    key: number;
  } | null>(null);
  const [searchNotice, setSearchNotice] = useState<string | null>(null);
  const clearSearch = () => {
    setSearchPin(null);
    setHighlight(null);
    setFeaturePopup(null);
    setSearchNotice(null);
  };
  const mapRef = useRef<MapHandle | null>(null);
  const commentsEnabled = project.comments_enabled;
  const commentCategories = project.comment_categories ?? [];
  // Authors decide whether visitors see where each comment came from.
  const sourceVisible = showCommentSource(project.embed_config);
  // Authors decide whether visitors may reply to each other's comments.
  const repliesEnabled = allowCommentReplies(project.embed_config);

  // Which shapes visitors may draw, chosen per project in the Engagement tab.
  const geometryTypes = useMemo(
    () =>
      commentGeometryTypes(
        project.embed_config,
        Boolean((project as { comments_allow_shapes?: boolean }).comments_allow_shapes),
      ),
    [project],
  );
  // Start on the first shape the author actually allows.
  useEffect(() => {
    if (!geometryTypes[drawMode === "area" ? "area" : drawMode]) {
      const first = (["point", "line", "area"] as const).find((key) => geometryTypes[key]);
      if (first) setDrawMode(first);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [geometryTypes]);


  const queryClient = useQueryClient();

  // A stable per-browser id lets anonymous visitors vote once per comment.
  const [visitor, setVisitor] = useState<string | null>(null);
  useEffect(() => setVisitor(visitorId()), []);

  const commentsQuery = useQuery({
    queryKey: ["approved-comments", username, slug, visitor],
    queryFn: () => listApprovedComments({ data: { username, slug, visitorId: visitor } }),
    enabled: commentsEnabled,
  });
  const comments = (commentsQuery.data ?? []) as PublicComment[];

  // Each category gets a color from the standard palette unless the author picked one.
  const categoryColors = useMemo(
    () => buildCategoryColors(commentCategories, savedCategoryColors(project.embed_config)),
    [commentCategories, project.embed_config],
  );

  // Patch the cached comment in place instead of refetching the whole list,
  // so the tally the visitor sees settles without a second round trip.
  const voteMutation = useMutation({
    mutationFn: (input: { commentId: string; vote: -1 | 0 | 1 }) =>
      reactToComment({ data: { ...input, visitorId: visitor ?? "" } }),
    onSuccess: (result, input) => {
      if (!result?.ok) return;
      queryClient.setQueryData(
        ["approved-comments", username, slug, visitor],
        (current: PublicComment[] | undefined) =>
          (current ?? []).map((comment) =>
            comment.id === input.commentId
              ? {
                  ...comment,
                  upvotes: result.upvotes,
                  downvotes: result.downvotes,
                  myVote: result.myVote,
                }
              : comment,
          ),
      );
    },
  });

  const handleVote = (commentId: string, vote: -1 | 0 | 1) => {
    if (!visitor) return;
    voteMutation.mutate({ commentId, vote });
  };

  const replyMutation = useMutation({
    mutationFn: (input: { commentId: string; body: string; authorName: string | null }) =>
      replyToComment({ data: input }),
    onSuccess: (result) => {
      if (!result?.ok) return;
      void queryClient.invalidateQueries({
        queryKey: ["approved-comments", username, slug, visitor],
      });
    },
  });

  const handleReply = (commentId: string, body: string, authorName: string | null) =>
    replyMutation.mutateAsync({ commentId, body, authorName });


  // Approved lines and areas render as a GeoJSON overlay; every comment also
  // gets an initialled marker at its anchor point. Both lists are memoized so
  // the map does not rebuild its markers on unrelated re-renders.
  const commentShapes = useMemo(
    () =>
      commentsEnabled && commentsVisible
        ? comments.flatMap((comment) => {
            const geometry = (comment as { geometry?: CommentGeometry | null }).geometry;
            if (!geometry || geometry.type === "Point") return [];
            return [{ id: comment.id, geometry, color: colorFor(categoryColors, comment.category) }];
          })
        : [],
    [comments, commentsEnabled, commentsVisible, categoryColors],
  );
  const commentMarkers = useMemo(
    () =>
      commentsEnabled && commentsVisible
        ? comments.map((comment) => ({
            id: comment.id,
            lng: comment.lng,
            lat: comment.lat,
            color: colorFor(categoryColors, comment.category),
            initials: initialsFor(comment.author_name),
            photoUrl: comment.photo_url ?? null,
          }))
        : [],
    [comments, commentsEnabled, commentsVisible, categoryColors],
  );


  const selected = commentsEnabled
    ? (comments.find((comment) => comment.id === selectedComment) ?? null)
    : null;

  // Completed geometry for the shape being drawn, plus a live preview.
  const draftShape: CommentGeometry | null =
    drawMode === "line" && vertices.length >= 2
      ? { type: "LineString", coordinates: vertices }
      : drawMode === "area" && vertices.length >= 3
        ? { type: "Polygon", coordinates: [[...vertices, vertices[0]!]] }
        : drawMode !== "point" && vertices.length === 2
          ? { type: "LineString", coordinates: vertices }
          : null;
  const readyGeometry: CommentGeometry | null =
    drawMode === "line" && vertices.length >= 2
      ? { type: "LineString", coordinates: vertices }
      : drawMode === "area" && vertices.length >= 3
        ? { type: "Polygon", coordinates: [[...vertices, vertices[0]!]] }
        : null;
  const centroid = vertices.length
    ? ({
        lng: vertices.reduce((sum, v) => sum + v[0], 0) / vertices.length,
        lat: vertices.reduce((sum, v) => sum + v[1], 0) / vertices.length,
      } as PendingPin)
    : null;

  const [draftCategory, setDraftCategory] = useState("");
  const resetDraft = () => {
    setPin(null);
    setVertices([]);
    setDraftCategory("");
  };
  const draftAnchor = drawMode === "point" ? pin : readyGeometry ? centroid : null;

  useEffect(() => {
    if (!commentMode) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setCommentMode(false);
        resetDraft();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [commentMode]);


  // Credit sits right after the scale bar, so it shifts as the scale bar resizes.
  const [creditLeft, setCreditLeft] = useState(150);
  const isMobile = useIsMobile();
  const [mobileSheet, setMobileSheet] = useState<MobileSheet | null>(null);

  useEffect(() => {
    let frame = 0;
    const measure = () => {
      const scale = document.querySelector<HTMLElement>(".maplibregl-ctrl-scale");
      const map = document.querySelector<HTMLElement>(".maplibregl-map");
      if (scale && map) {
        const gap = 10;
        setCreditLeft(
          scale.getBoundingClientRect().right - map.getBoundingClientRect().left + gap,
        );
      }
      frame = window.setTimeout(measure, 500);
    };
    measure();
    return () => window.clearTimeout(frame);
  }, []);

  const ordered = useMemo(
    () => flattenLayerOrder(layers, folders) as ViewerLayer[],
    [layers, folders],
  );

  // Queries are keyed to a stable, id-sorted layer list so that changing the
  // per-view display order can never shuffle one layer's data onto another.
  const queryLayers = useMemo(
    () => [...baseLayers].sort((a, b) => a.id.localeCompare(b.id)),
    [baseLayers],
  );

  const results = useQueries({
    queries: queryLayers.map((layer) => ({
      queryKey: ["published-layer-data", username, slug, layer.id, layer.updated_at],
      // Raster layers stream tiles from their service — there is nothing to fetch.
      queryFn: () =>
        isRasterLayer(layer)
          ? Promise.resolve(null)
          : getPublishedLayerData({ data: { username, slug, layerId: layer.id } }).then(
              (json) => JSON.parse(json) as FeatureCollection | null,
            ),
      staleTime: 5 * 60 * 1000,
      retry: 0,
    })),
  });

  const rawById = useMemo(() => {
    const map: Record<string, FeatureCollection | null> = {};
    queryLayers.forEach((layer, index) => {
      map[layer.id] = (results[index]?.data as FeatureCollection | null) ?? null;
    });
    return map;
  }, [queryLayers, results]);

  const dataById = useMemo(() => {
    const map: Record<string, FeatureCollection | null> = {};
    ordered.forEach((layer) => {
      // Saved attribute filters apply to the public map too.
      map[layer.id] = filterCollection(
        rawById[layer.id] ?? null,
        parseFilterConfig(layer.filter_config),
      );
    });
    return map;
  }, [ordered, rawById]);


  const loading = results.some((result) => result.isLoading);

  const styleFor = useMemo(
    () => (layer: ViewerLayer) => resolveLayerStyle(styleRowFromRelation(layer.layer_styles)),
    [],
  );

  /** Viewer-local category filtering: layerId -> { categoryKey: true }. */
  const [categoryHidden, setCategoryHidden] = useState<Record<string, Record<string, boolean>>>({});

  const renderStyleFor = useMemo(
    () => (layer: ViewerLayer) => {
      const style = styleFor(layer);
      const off = categoryHidden[layer.id];
      if (!off || !Object.keys(off).length) return style;
      const next = { ...style };
      if (style.categories) {
        next.categories = {
          ...style.categories,
          entries: style.categories.entries.map((entry) =>
            off[`cat:${entry.value}`] ? { ...entry, visible: false } : entry,
          ),
          otherVisible: off["other"] ? false : style.categories.otherVisible,
        };
      }
      if (style.graduated) {
        next.graduated = {
          ...style.graduated,
          classes: style.graduated.classes.map((cls, index) =>
            off[`cls:${index}`] ? { ...cls, visible: false } : cls,
          ),
          otherVisible: off["other"] ? false : style.graduated.otherVisible,
        };
      }
      return next;
    },
    [styleFor, categoryHidden],
  );

  const isVisible = (layer: ViewerLayer) => layer.visible && !hidden[layer.id];

  const renderLayers: RenderLayer[] = useMemo(
    () =>
      ordered.map((layer) => ({
        id: layer.id,
        name: layer.name,
        visible: isVisible(layer),
        opacity: layer.opacity,
        geometryType: layer.geometry_type,
        data: dataById[layer.id] ?? null,
        style: renderStyleFor(layer),
        raster: rasterSpecFor(layer),
      })),

    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ordered, dataById, renderStyleFor, hidden],
  );

  const legendGroups: LegendGroup[] = useMemo(() => {
    const toEntry = (layer: ViewerLayer): LegendEntry => ({
      id: layer.id,
      name: layer.name,
      kind: geometryKind(layer.geometry_type),
      opacity: layer.opacity,
      style: styleFor(layer),
    });
    // Hidden layers stay listed (dimmed) so they can be toggled back on.
    const inFolder = (folderId: string | null) =>
      ordered.filter((layer) => layer.visible && layer.folder_id === folderId).map(toEntry);

    const groups: LegendGroup[] = [];
    const ungrouped = inFolder(null);
    if (ungrouped.length) groups.push({ id: "ungrouped", name: null, depth: 0, entries: ungrouped });
    const walk = (parentId: string | null, depth: number) => {
      folders
        .filter((folder) => folder.parent_id === parentId)
        .sort((a, b) => a.sort_order - b.sort_order || a.name.localeCompare(b.name))
        .forEach((folder) => {
          const entries = inFolder(folder.id);
          if (entries.length) groups.push({ id: folder.id, name: folder.name, depth, entries });
          walk(folder.id, depth + 1);
        });
    };
    walk(null, 0);
    return groups;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ordered, folders, styleFor, hidden]);

  const allBbox = useMemo<Bbox | null>(() => {
    let out: Bbox | null = null;
    for (const layer of layers) {
      const bbox = layer.bbox as Bbox | null;
      if (!bbox || bbox.length !== 4 || bbox.some((n) => !Number.isFinite(n))) continue;
      out = out
        ? [
            Math.min(out[0], bbox[0]),
            Math.min(out[1], bbox[1]),
            Math.max(out[2], bbox[2]),
            Math.max(out[3], bbox[3]),
          ]
        : bbox;
    }
    return out;
  }, [layers]);

  const initialView = {
    center: [project.map_center?.[0] ?? 0, project.map_center?.[1] ?? 20] as [number, number],
    zoom: project.map_zoom ?? 2,
    pitch: project.map_pitch ?? 0,
    bearing: project.map_bearing ?? 0,
  };


  // Switching views: move the camera to the new framing and clear session-only UI state.
  const firstView = useRef(true);
  useEffect(() => {
    if (firstView.current) {
      firstView.current = false;
      return;
    }
    setHidden({});
    setCategoryHidden({});
    setSelectedComment(null);
    mapRef.current?.setView({
      center: [project.map_center?.[0] ?? 0, project.map_center?.[1] ?? 20],
      zoom: project.map_zoom,
      pitch: project.map_pitch,
      bearing: project.map_bearing,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeViewSlug]);

  const showLegend = search.legend !== false && project.show_legend;
  const showTitle = search.title !== false;

  const titleCard = showTitle && <MapTitleCard title={project.title} description={project.description} iconUrl={(loaderData as { iconUrl?: string | null }).iconUrl ?? null} /> ;
  const searchCard = (showSearch && (
            <AddressSearchCard
              hasMarker={searchPin !== null}
              getViewbox={() => mapRef.current?.getBounds() ?? null}
              notice={searchNotice}
              onClear={clearSearch}
              onSelect={(result: PlaceResult) => {
                setSearchPin([result.lng, result.lat]);
                setHighlight(null);
                setFeaturePopup(null);
                setSearchNotice(null);
                const goToResult = () => {
                  if (result.bbox && result.kind !== "address") {
                    mapRef.current?.fitBbox(result.bbox, 64);
                  } else {
                    mapRef.current?.flyTo(result.lng, result.lat, result.kind === "address" ? 16 : 13);
                  }
                };
                const lookupLayers =
                  lookup.mode === "feature"
                    ? ordered.filter((l) => lookup.layerIds.includes(l.id) && isVisible(l))
                    : [];
                if (!lookupLayers.length) {
                  goToResult();
                  return;
                }
                let layer = lookupLayers[0]!;
                let hit: ReturnType<typeof findContainingFeature> = null;
                for (const candidate of lookupLayers) {
                  const found = findContainingFeature(dataById[candidate.id] ?? null, result.lng, result.lat);
                  if (found && (!hit || found.area < hit.area)) {
                    hit = found;
                    layer = candidate;
                  }
                }
                if (!hit) {
                  goToResult();
                  setSearchNotice(lookup.noMatchMessage.trim() || DEFAULT_NO_MATCH);
                  return;
                }
                if (lookup.zoomTo === "feature") mapRef.current?.fitBbox(hit.bbox, 64);
                else goToResult();
                if (lookup.highlight) setHighlight(hit.geometry);
                if (lookup.openPopup) {
                  setFeaturePopup({ layerId: layer.id, properties: hit.properties, key: Date.now() });
                }
              }}
            />
          ));
  const viewsCard = (showViews && (
            <ViewSwitcherCard
              views={views}
              activeSlug={activeViewSlug}
              onSelect={(view) => {
                // Apply the view right away, then let the URL follow.
                clickedFromRef.current = loaderSlug;
                setPendingSlug(view.slug);

                if (view.is_main) {
                  void navigate({
                    to: "/$username/$mapSlug",
                    params: { username, mapSlug: slug },
                    search,
                  });
                } else {
                  void navigate({
                    to: "/$username/$mapSlug/$viewSlug",
                    params: { username, mapSlug: slug, viewSlug: view.slug },
                    search,
                  });
                }
              }}

            />
          ));
  const legendCard = (showLegend && (
            <MapLegend
              groups={legendGroups}
              hidden={hidden}
              onToggle={(id) => setHidden((prev) => ({ ...prev, [id]: !prev[id] }))}
              categoryHidden={categoryHidden}
              onToggleCategory={(layerId, key) =>
                setCategoryHidden((prev) => {
                  const forLayer = { ...(prev[layerId] ?? {}) };
                  if (forLayer[key]) delete forLayer[key];
                  else forLayer[key] = true;
                  return { ...prev, [layerId]: forLayer };
                })
              }
            />
          ));
  const commentPanel = commentsEnabled ? (
                  <CommentPanel
                    mobile={isMobile}
                    username={username}
                    slug={slug}
                    comments={comments}
                    categories={commentCategories}
                    visible={commentsVisible}
                    onToggleVisible={() => setCommentsVisible((value) => !value)}
                    adding={commentMode}
                    onToggleAdding={() => {
                      resetDraft();
                      setCommentMode((value) => !value);
                    }}
                    pin={drawMode === "point" ? pin : centroid}
                    geometry={drawMode === "point" ? null : readyGeometry}
                    geometryTypes={geometryTypes}
                    mode={drawMode}
                    onModeChange={(next) => {
                      setDrawMode(next);
                      resetDraft();
                    }}
                    vertexCount={vertices.length}
                    onUndo={() => setVertices((current) => current.slice(0, -1))}
                    colors={categoryColors}
                    composer={
                      draftAnchor ? (
                        <CommentComposer
                          inline
                          username={username}
                          slug={slug}
                          pin={draftAnchor}
                          geometry={drawMode === "point" ? null : readyGeometry}
                          categories={commentCategories}
                          allowPhoto={allowCommentPhotos(project.embed_config)}
                          onCategoryChange={setDraftCategory}
                          onClose={() => {
                            resetDraft();
                            setCommentMode(false);
                          }}
                          onSubmitted={(pending: boolean) => {
                      setSubmitNotice(pending ? "pending" : "posted");
                            void commentsQuery.refetch();
                            resetDraft();
                            setCommentMode(false);
                          }}
                        />
                      ) : null
                    }
                    showSource={sourceVisible}
                    allowReplies={repliesEnabled}
                    onReply={handleReply}
                    onVote={handleVote}

                    selectedId={selectedComment}
                    onSelect={(id) => {
                      setSelectedComment(id);
                      setMobileSheet(null);
                      const found = comments.find((comment) => comment.id === id);
                      // Zoom in close enough to read the surroundings, but never
                      // pull the visitor back out if they are already closer.
                      if (found) {
                        const current = mapRef.current?.getView()?.zoom ?? 0;
                        mapRef.current?.flyTo(found.lng, found.lat, Math.max(current, 16));

                      }
                    }}

                    onSubmitted={(pending: boolean) => {
                      setSubmitNotice(pending ? "pending" : "posted");
                      void commentsQuery.refetch();
                      resetDraft();
                      setCommentMode(false);
                    }}
                  />

  ) : null;

  return (
    <div className="fixed inset-0 flex h-dvh w-full overflow-hidden bg-background">
      {submitNotice && (
        <div
          role="status"
          className="fixed left-1/2 top-20 z-50 w-[22rem] max-w-[calc(100vw-2rem)] -translate-x-1/2 rounded-lg border border-map-overlay-border bg-map-overlay p-3 text-map-overlay-foreground shadow-[var(--shadow-lift)]"
        >
          <div className="flex items-start gap-2">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold">
                {submitNotice === "pending" ? "Comment received" : "Comment posted"}
              </p>
              <p className="mt-1 font-secondary text-xs">
                {submitNotice === "pending"
                  ? "Thanks! Your comment has been submitted and is being reviewed by the map creator. It will appear on the public map once approved."
                  : "Thanks! Your comment is now on the map."}
              </p>
              <button type="button" onClick={() => setSubmitNotice(null)} className="mt-2 rounded-md border border-map-overlay-border px-2.5 py-1 text-xs font-medium hover:bg-black/5">
                Done
              </button>
            </div>
            <button type="button" onClick={() => setSubmitNotice(null)} aria-label="Close" className="rounded p-0.5 opacity-60 hover:bg-black/5 hover:opacity-100">
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      <main className="relative min-w-0 flex-1">
        <ClientOnly fallback={<MapFallback />}>
          <Suspense fallback={<MapFallback />}>
            <MapCanvas
              basemap={project.basemap}
              layers={renderLayers}
              initialView={initialView}
              scaleUnits={(project.scale_units as ScaleUnits) ?? "imperial"}
              pickMode={commentMode}
              draftColor={colorFor(categoryColors, draftCategory || null)}
              onPick={(lng, lat) => {
                if (drawMode === "point") setPin({ lng, lat });
                else setVertices((current) => [...current, [lng, lat]]);
              }}
              pin={drawMode === "point" && pin ? [pin.lng, pin.lat] : null}
              searchPin={searchPin}
              commentPins={commentMarkers}
              commentShapes={commentShapes}
              draftShape={draftShape}
              draftVertices={commentMode && drawMode !== "point" ? vertices : []}
              selectedCommentId={selectedComment}
              onCommentClick={(id) => setSelectedComment(id)}
              commentPopup={
                !commentMode && selected && commentsVisible
                  ? {
                      id: selected.id,
                      lng: selected.lng,
                      lat: selected.lat,
                      content: (
                        <CommentCard
                          comment={selected}
                          colors={categoryColors}
                          showSource={sourceVisible}
                          allowReplies={repliesEnabled}
                          onReply={(body, authorName) =>
                            handleReply(selected.id, body, authorName)
                          }
                          onVote={(vote) => handleVote(selected.id, vote)}

                          onClose={() => setSelectedComment(null)}
                          className="w-[248px]"
                        />
                      ),
                    }
                  : null
              }
              handleRef={mapRef}
              highlight={highlight}
              featurePopup={featurePopup}
              onMapClick={() => {
                setHighlight(null);
                setSelectedComment(null);
              }}
              rightSlot={
                isMobile ? null : commentPanel
              }
            />
          </Suspense>
        </ClientOnly>

        {!isMobile && (
        <div className="pointer-events-auto absolute left-2.5 top-2.5 z-10 flex max-h-[calc(100%-20px)] flex-col items-start gap-2 overflow-y-auto">
          {titleCard}
          {searchCard}
          {viewsCard}
          {legendCard}
        </div>
        )}
        {isMobile && (
          <MobileMapNav
            title={project.title}
            search={showSearch && !commentMode ? searchCard : null}
            sheet={mobileSheet}
            onSheet={setMobileSheet}
            adding={commentMode}
            onAddComment={commentsEnabled ? () => {
              resetDraft();
              setSelectedComment(null);
              setCommentMode(true);
            } : null}
            commentCount={comments.length}
            about={showTitle ? titleCard : null}
            legend={showLegend ? legendCard : null}
            views={showViews ? viewsCard : null}
            comments={commentPanel}
          />
        )}



        <a
          href={SITE}
          target="_blank"
          rel="noreferrer"
          style={{ left: creditLeft }}
          className="absolute bottom-[7px] z-10 font-secondary text-[11px] text-map-overlay-foreground/80 hover:text-map-overlay-foreground"
        >
          Made with <span className="font-semibold">Open Field</span>.
        </a>


        {loading && (
          <div className="absolute bottom-12 left-2.5 z-10 flex items-center gap-2 rounded-md bg-map-overlay px-3 py-1.5 text-xs text-map-overlay-foreground shadow-[var(--shadow-lift)]">
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
            Loading data
          </div>
        )}
        {allBbox === null && !loading && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <p className="rounded-md bg-map-overlay px-3 py-2 text-xs text-map-overlay-foreground shadow-[var(--shadow-lift)]">
              This map has no data layers yet.
            </p>
          </div>
        )}
      </main>
    </div>
  );
}


function MapFallback() {
  return (
    <div className="flex h-full items-center justify-center bg-muted/20">
      <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
    </div>
  );
}
