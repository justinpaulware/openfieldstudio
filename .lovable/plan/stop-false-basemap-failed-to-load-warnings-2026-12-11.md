# Stop false "Basemap failed to load" warnings

## What's happening
The warning appears whenever the map reports any problem at all, not just when the basemap is actually broken. A single map tile that times out or is cancelled while you pan, a hiccup loading one of your own data layers, or a missing label icon all trigger the same "Basemap failed to load" banner, even though the map recovers on its own a moment later. There is also an 8-second timer after the map opens that shows the warning if any tile is still loading, which happens on slow connections or busy maps.

## What will change
- The warning only appears when the basemap genuinely can't be shown: its style can't be fetched at all, or no basemap tiles have appeared after a reasonable wait.
- Brief tile hiccups while panning or zooming are ignored, since the map retries them automatically.
- Problems with one of your data layers no longer show as a basemap problem. In the map editor they are logged quietly; published maps stay clean for visitors.
- When a real outage clears, the warning disappears on its own.
- Wording becomes calmer and clearer, e.g. "The background map is having trouble loading. Your data is unaffected."

Applies to both the map editor and published maps (they share the same map). Live maps get it after publishing.

## Technical details
- `src/components/map/map-canvas.tsx` `map.on("error")`: inspect `event.sourceId` / `event.tile`. Ignore AbortError and tile errors from user layers; for basemap sources, count failures and only flag after repeated failures with zero loaded basemap tiles. Style-load errors (no `sourceId`, before `load`) still flag immediately.
- Watchdog: after ~15s, flag only if no basemap source tiles are loaded (`map.isSourceLoaded` / style sources check), not `areTilesLoaded()` across everything.
- Clear on `idle` / `sourcedata` once basemap tiles load.
- Verify in the browser by throttling network and blocking a single tile request (no banner) vs. blocking the style URL (banner shown).
