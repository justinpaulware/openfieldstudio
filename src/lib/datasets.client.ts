import type { FeatureCollection } from "geojson";
import { loadArcgisLayerJson, loadCsvLayerJson } from "./datasets.functions";

import type { RemoteSummary as Summary } from "./datasets.server";

export async function loadCsvLayer(args: {
  data: { url: string; latField: string; lonField: string };
}): Promise<{ featureCollection: FeatureCollection; summary: Summary }> {
  return JSON.parse(await loadCsvLayerJson(args));
}

export async function loadArcgisLayer(args: { data: { url: string } }): Promise<{
  featureCollection: FeatureCollection;
  summary: Summary;
  truncated: boolean;
  serverType: string;
}> {
  return JSON.parse(await loadArcgisLayerJson(args));
}
