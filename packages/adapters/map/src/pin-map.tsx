"use client";

// The one file that knows MapLibre GL. The page hands it pins and how to draw
// each one; it hands back nothing but a map. Swap the library here, behind the
// same props, and no page changes.
import "maplibre-gl/dist/maplibre-gl.css";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import type { Map as MapLibreMap, Marker } from "maplibre-gl";
import { boundsOf, mapCredits, type MapPin, type MapTiles } from "./index.ts";

export interface PinMapProps<P extends MapPin> {
  tiles: MapTiles;
  pins: readonly P[];
  /** Draws one pin. It is a normal React element, so it can be a button with its own label. */
  renderPin: (pin: P) => ReactNode;
  /** The pin to bring into view, as when a row beside the map is chosen. */
  focus?: string | null | undefined;
  /** Names the map for screen readers. */
  label: string;
  className?: string | undefined;
  /** Where the map looks when there are no pins. */
  home?: { lat: number; lng: number; zoom: number } | undefined;
  /**
   * A small map inside a page that scrolls: the scroll wheel and one finger move the page,
   * not the map. Zoom with Ctrl (or two fingers on a phone), or with the + and - buttons.
   */
  cooperative?: boolean | undefined;
}

const WHOLE_COUNTRY = { lat: 39.8, lng: -98.6, zoom: 3 };
const PIN_ZOOM = 14;

let pmtilesReady: Promise<void> | null = null;

/** pmtiles:// addresses read one file from our own storage, a range at a time. Registered once. */
function registerPmtiles(maplibre: typeof import("maplibre-gl")): Promise<void> {
  pmtilesReady ??= import("pmtiles").then(({ Protocol }) => {
    maplibre.addProtocol("pmtiles", new Protocol().tile);
  });
  return pmtilesReady;
}

export function PinMap<P extends MapPin>({ tiles, pins, renderPin, focus, label, className, home = WHOLE_COUNTRY, cooperative = false }: PinMapProps<P>) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<MapLibreMap | null>(null);
  const lib = useRef<typeof import("maplibre-gl") | null>(null);
  const markers = useRef(new Map<string, { marker: Marker; el: HTMLDivElement }>());
  const [ready, setReady] = useState(false);
  const [, redraw] = useState(0);

  // The map itself: made once, gone when the page goes.
  useEffect(() => {
    let gone = false;
    const placed = markers.current;
    void import("maplibre-gl").then(async (maplibre) => {
      // MapLibre 6 draws tiles in a worker file; the bundler copies it beside our own scripts, and this says where.
      maplibre.setWorkerUrl(new URL("maplibre-gl/dist/maplibre-gl-worker.mjs", import.meta.url).toString());
      if (tiles.styleUrl.includes("pmtiles://")) await registerPmtiles(maplibre);
      if (gone || !box.current) return;
      const m = new maplibre.Map({
        container: box.current,
        style: tiles.styleUrl,
        center: [home.lng, home.lat],
        zoom: home.zoom,
        // REQUIRED: the OpenStreetMap credit (OSM_CREDIT in index.ts).
        attributionControl: { compact: true, customAttribution: mapCredits(tiles) },
        cooperativeGestures: cooperative,
      });
      m.addControl(new maplibre.NavigationControl({ showCompass: false }), "top-right");
      // MapLibre opens the compact credit on load, and on a small map it covers half of it.
      // Start it closed: the (i) button still shows the credit, as OpenStreetMap asks.
      m.once("load", () => box.current?.querySelector(".maplibregl-ctrl-attrib")?.classList.remove("maplibregl-compact-show"));
      map.current = m;
      lib.current = maplibre;
      setReady(true);
    });
    return () => {
      gone = true;
      for (const { marker } of placed.values()) marker.remove();
      placed.clear();
      map.current?.remove();
      map.current = null;
    };
    // The style and starting view are read once; a new style is a new page.
  }, []);

  // Pins: add new ones, move kept ones, take away the rest, then fit them all in view.
  useEffect(() => {
    const m = map.current;
    const maplibre = lib.current;
    if (!ready || !m || !maplibre) return;
    const keep = new Set(pins.map((p) => p.id));
    for (const [id, { marker }] of markers.current) {
      if (!keep.has(id)) {
        marker.remove();
        markers.current.delete(id);
      }
    }
    for (const p of pins) {
      const had = markers.current.get(p.id);
      if (had) {
        had.marker.setLngLat([p.lng, p.lat]);
        continue;
      }
      const el = document.createElement("div");
      const marker = new maplibre.Marker({ element: el, anchor: "bottom" }).setLngLat([p.lng, p.lat]).addTo(m);
      // MapLibre makes the holder a button named "Map marker". The pin inside is the real button with its own
      // name, so the holder stays a plain box: no button in a button, and the name a person hears is the one they see.
      el.removeAttribute("role");
      el.removeAttribute("aria-label");
      markers.current.set(p.id, { marker, el });
    }
    const b = boundsOf(pins);
    if (b) {
      m.fitBounds(
        [
          [b[0], b[1]],
          [b[2], b[3]],
        ],
        { padding: 56, maxZoom: PIN_ZOOM, duration: 0 },
      );
    }
    redraw((n) => n + 1);
  }, [ready, pins]);

  // A chosen row brings its pin into view.
  useEffect(() => {
    const m = map.current;
    const p = focus ? pins.find((x) => x.id === focus) : undefined;
    if (!ready || !m || !p) return;
    m.easeTo({ center: [p.lng, p.lat], zoom: Math.max(m.getZoom(), 12), duration: 400 });
  }, [ready, focus, pins]);

  return (
    <div ref={box} role="region" aria-label={label} className={className}>
      {pins.map((p) => {
        const el = markers.current.get(p.id)?.el;
        return el ? createPortal(renderPin(p), el, p.id) : null;
      })}
    </div>
  );
}
