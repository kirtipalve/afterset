"use client";

import "maplibre-gl/dist/maplibre-gl.css";
import type { ExpressionSpecification, Map as MLMap, MapLayerMouseEvent } from "maplibre-gl";
import { useEffect, useRef, useState } from "react";
import { flag } from "@/lib/geo";
import type { CityStat } from "@/lib/stats";
import { cn } from "@/lib/util";

export interface MapPoint {
  city: string;
  countryCode: string;
  lat: number;
  lng: number;
  count: number;
  planned?: boolean;
}

export function toPoints(cities: CityStat[]): MapPoint[] {
  return cities.map((c) => ({ city: c.city, countryCode: c.countryCode, lat: c.lat, lng: c.lng, count: c.count }));
}

// Free basemap with no API key. If it can't load, the SVG fallback stays visible.
const STYLE = "https://basemaps.cartocdn.com/gl/dark-matter-nolabels-gl-style/style.json";

export function CityMap({ points, className, interactive = true }: { points: MapPoint[]; className?: string; interactive?: boolean }) {
  const el = useRef<HTMLDivElement>(null);
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!el.current || !points.length) return;
    let map: MLMap | undefined;
    let cancelled = false;
    const timeout = setTimeout(() => !cancelled && !map?.loaded() && setFailed(true), 8000);

    import("maplibre-gl")
      .then(({ default: maplibregl }) => {
        if (cancelled || !el.current) return;
        map = new maplibregl.Map({
          container: el.current,
          style: STYLE,
          center: [0, 30],
          zoom: 1,
          attributionControl: { compact: true },
          interactive,
          cooperativeGestures: true,
          dragRotate: false,
          pitchWithRotate: false,
        });
        map.on("error", () => !map?.loaded() && setFailed(true));
        map.on("load", () => {
          if (!map) return;
          const fc: GeoJSON.FeatureCollection = {
            type: "FeatureCollection",
            features: points.map((p) => ({ type: "Feature", properties: { ...p, label: `${p.city} ${flag(p.countryCode)}` }, geometry: { type: "Point", coordinates: [p.lng, p.lat] } })),
          };
          map.addSource("cities", { type: "geojson", data: fc });
          const radius: ExpressionSpecification = ["interpolate", ["linear"], ["get", "count"], 1, 5, 10, 16];
          map.addLayer({ id: "glow", type: "circle", source: "cities", filter: ["!", ["get", "planned"]], paint: { "circle-radius": ["*", radius, 2.6], "circle-color": "#D4FF3A", "circle-opacity": 0.18, "circle-blur": 1 } });
          map.addLayer({ id: "dots", type: "circle", source: "cities", filter: ["!", ["get", "planned"]], paint: { "circle-radius": radius, "circle-color": "#D4FF3A", "circle-stroke-color": "#09090C", "circle-stroke-width": 2 } });
          map.addLayer({ id: "planned", type: "circle", source: "cities", filter: ["==", ["get", "planned"], true], paint: { "circle-radius": 6, "circle-color": "rgba(0,0,0,0)", "circle-stroke-color": "#B9A6FF", "circle-stroke-width": 2 } });

          const bounds = new maplibregl.LngLatBounds();
          points.forEach((p) => bounds.extend([p.lng, p.lat]));
          map.fitBounds(bounds, { padding: 50, maxZoom: 6, duration: 0 });

          const popup = new maplibregl.Popup({ closeButton: false, offset: 12 });
          const show = (e: MapLayerMouseEvent) => {
            const f = e.features?.[0];
            if (!f || !map) return;
            const p = f.properties as MapPoint & { label: string };
            popup
              .setLngLat((f.geometry as GeoJSON.Point).coordinates as [number, number])
              .setHTML(`<strong style="font-family:var(--font-display);font-size:16px">${p.label}</strong><br/><span style="font-family:var(--font-mono);font-size:11px">${p.planned ? "Coming up" : `${p.count} night${p.count > 1 ? "s" : ""}`}</span>`)
              .addTo(map);
          };
          for (const layer of ["dots", "planned"]) {
            map.on("click", layer, show);
            map.on("mouseenter", layer, (e) => {
              map!.getCanvas().style.cursor = "pointer";
              show(e);
            });
            map.on("mouseleave", layer, () => {
              map!.getCanvas().style.cursor = "";
              popup.remove();
            });
          }
          setLoaded(true);
        });
      })
      .catch(() => setFailed(true));

    return () => {
      cancelled = true;
      clearTimeout(timeout);
      map?.remove();
    };
  }, [points, interactive]);

  return (
    <div className={cn("relative w-full min-w-0 overflow-hidden bg-ink-800", className)}>
      {!loaded && <ConstellationMap points={points} />}
      <div ref={el} className={cn("absolute inset-0 transition-opacity duration-700", loaded && !failed ? "opacity-100" : "opacity-0")} />
      {failed && <div className="absolute bottom-2 right-3 font-mono text-[10px] uppercase tracking-widest text-ink-300">offline map</div>}
    </div>
  );
}

/** Map drawn in SVG (equirectangular projection), used before and instead of the tile map. */
export function ConstellationMap({ points, className }: { points: MapPoint[]; className?: string }) {
  const W = 1000;
  const H = 500;
  const lngs = points.map((p) => p.lng);
  const lats = points.map((p) => p.lat);
  const pad = 18;
  const minX = Math.max(-180, Math.min(...lngs) - pad);
  const maxX = Math.min(180, Math.max(...lngs) + pad);
  const minY = Math.max(-80, Math.min(...lats) - pad);
  const maxY = Math.min(85, Math.max(...lats) + pad);
  const sx = (lng: number) => ((lng - minX) / (maxX - minX || 1)) * W;
  const sy = (lat: number) => H - ((lat - minY) / (maxY - minY || 1)) * H;
  const sorted = [...points].sort((a, b) => a.lng - b.lng);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid slice" className={cn("absolute inset-0 h-full w-full", className)} aria-label="Map of cities">
      <defs>
        <pattern id="dotgrid" width="16" height="16" patternUnits="userSpaceOnUse">
          <circle cx="2" cy="2" r="1.2" fill="#34343F" />
        </pattern>
      </defs>
      <rect width={W} height={H} fill="url(#dotgrid)" />
      <polyline points={sorted.map((p) => `${sx(p.lng)},${sy(p.lat)}`).join(" ")} fill="none" stroke="#B9A6FF" strokeOpacity=".35" strokeDasharray="4 6" />
      {points.map((p) => (
        <g key={p.city + p.countryCode} transform={`translate(${sx(p.lng)},${sy(p.lat)})`}>
          <circle r={10 + p.count * 3} fill="#D4FF3A" opacity=".15" />
          <circle r={4 + p.count} fill={p.planned ? "none" : "#D4FF3A"} stroke={p.planned ? "#B9A6FF" : "#09090C"} strokeWidth="2" />
          <text x={10 + p.count} y={4} fill="#F4F1EA" fontSize="15" fontFamily="var(--font-mono)">
            {p.city}
          </text>
        </g>
      ))}
    </svg>
  );
}
