"use client";

import { memo, useId } from "react";
import { rng } from "@/lib/util";

export type ArtVariant = "stage" | "halo" | "laser" | "sunset";

interface Props {
  seed: number;
  hue: number;
  variant?: ArtVariant;
  className?: string;
  crowd?: boolean;
  /** Real photo URL; shown instead of the generated art when present. */
  src?: string;
  alt?: string;
}

/**
 * Generated concert artwork: haze, beams and a crowd silhouette in SVG.
 * The same seed always gives the same picture, so every event and artist has its own poster.
 */
export const Artwork = memo(function Artwork({ seed, hue, variant, className, crowd = true, src, alt = "" }: Props) {
  const id = useId().replace(/:/g, "");
  if (src) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={src} alt={alt} className={`h-full w-full object-cover ${className ?? ""}`} loading="lazy" />;
  }
  const r = rng(seed * 9973 + hue);
  const v: ArtVariant = variant ?? (["stage", "halo", "laser", "sunset"] as const)[Math.floor(r() * 4)];
  const h2 = (hue + 40 + r() * 80) % 360;
  const h3 = (hue + 180 + r() * 40) % 360;
  const W = 400;
  const H = 500;

  const beams = Array.from({ length: 3 + Math.floor(r() * 4) }, () => {
    const x0 = 60 + r() * 280;
    const spread = 40 + r() * 140;
    const x1 = x0 + (r() - 0.5) * 380;
    return { x0, x1, spread, op: 0.25 + r() * 0.35, h: r() > 0.5 ? hue : h2 };
  });

  const crowdPath = (() => {
    let d = `M0 ${H} L0 ${H - 40}`;
    let x = 0;
    while (x < W) {
      const w = 14 + r() * 16;
      const top = H - 46 - r() * 22;
      d += ` Q${x + w / 2} ${top - 18} ${x + w} ${H - 40 - r() * 8}`;
      x += w;
    }
    return d + ` L${W} ${H} Z`;
  })();
  const arms = Array.from({ length: 4 + Math.floor(r() * 5) }, () => ({ x: r() * W, h: 40 + r() * 50, tilt: (r() - 0.5) * 30 }));
  const rig = Array.from({ length: 7 }, (_, i) => ({ x: 40 + i * 53, on: r() > 0.3 }));

  return (
    <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid slice" className={`h-full w-full ${className ?? ""}`} role="img" aria-label={alt || "Generated concert artwork"}>
      <defs>
        <linearGradient id={`bg${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={`hsl(${hue} 70% 7%)`} />
          <stop offset="0.6" stopColor={`hsl(${h2} 65% 16%)`} />
          <stop offset="1" stopColor={`hsl(${h3} 60% 10%)`} />
        </linearGradient>
        <radialGradient id={`haze${id}`} cx="0.5" cy="0.35" r="0.6">
          <stop offset="0" stopColor={`hsl(${hue} 100% 65%)`} stopOpacity="0.85" />
          <stop offset="1" stopColor={`hsl(${hue} 100% 50%)`} stopOpacity="0" />
        </radialGradient>
        <radialGradient id={`haze2${id}`} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor={`hsl(${h2} 100% 70%)`} stopOpacity="0.7" />
          <stop offset="1" stopColor={`hsl(${h2} 100% 50%)`} stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`beam${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="white" stopOpacity="0.95" />
          <stop offset="1" stopColor="white" stopOpacity="0" />
        </linearGradient>
        <radialGradient id={`sun${id}`} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor={`hsl(${(hue + 30) % 360} 100% 75%)`} />
          <stop offset="1" stopColor={`hsl(${hue} 100% 55%)`} />
        </radialGradient>
      </defs>

      <rect width={W} height={H} fill={`url(#bg${id})`} />
      <ellipse cx={W * (0.3 + r() * 0.4)} cy={H * 0.32} rx={W * 0.7} ry={H * 0.45} fill={`url(#haze${id})`} />
      <ellipse cx={W * r()} cy={H * (0.5 + r() * 0.2)} rx={W * 0.5} ry={H * 0.3} fill={`url(#haze2${id})`} />

      {v === "sunset" && (
        <g>
          <circle cx={W / 2} cy={H * 0.55} r={110} fill={`url(#sun${id})`} />
          {Array.from({ length: 6 }, (_, i) => (
            <rect key={i} x={0} y={H * 0.55 + 10 + i * 14} width={W} height={3 + i * 1.6} fill={`hsl(${h3} 60% 10%)`} />
          ))}
          <path d={`M0 ${H * 0.62} L90 ${H * 0.5} L170 ${H * 0.6} L260 ${H * 0.47} L400 ${H * 0.6} L400 ${H} L0 ${H}Z`} fill={`hsl(${h3} 50% 6%)`} opacity="0.9" />
        </g>
      )}

      {v === "halo" &&
        Array.from({ length: 9 }, (_, i) => (
          <circle key={i} cx={W / 2} cy={H * 0.42} r={30 + i * 26} fill="none" stroke={`hsl(${i % 2 ? hue : h2} 100% 70%)`} strokeOpacity={0.85 - i * 0.08} strokeWidth={i === 0 ? 10 : 2} />
        ))}

      {v === "laser" &&
        Array.from({ length: 22 }, (_, i) => {
          const a = (-80 + i * (160 / 21)) * (Math.PI / 180);
          return <line key={i} x1={W / 2} y1={H * 0.18} x2={Math.round(W / 2 + Math.sin(a) * 700)} y2={Math.round(H * 0.18 + Math.cos(a) * 700)} stroke={`hsl(${i % 3 ? hue : h2} 100% 65%)`} strokeWidth={1.4} strokeOpacity={0.75} />;
        })}

      {(v === "stage" || v === "laser") &&
        beams.map((b, i) => (
          <polygon key={i} points={`${b.x0},-10 ${b.x1 - b.spread},${H} ${b.x1 + b.spread},${H}`} fill={`url(#beam${id})`} opacity={b.op} style={{ mixBlendMode: "screen" }} />
        ))}

      {(v === "stage" || v === "laser") && (
        <g>
          {rig.map((l, i) => (
            <g key={i}>
              <circle cx={l.x} cy={18} r={l.on ? 9 : 5} fill={l.on ? `hsl(${hue} 100% 85%)` : "#222"} />
              {l.on && <circle cx={l.x} cy={18} r={22} fill={`hsl(${hue} 100% 70%)`} opacity="0.25" />}
            </g>
          ))}
        </g>
      )}

      {crowd && (
        <g fill="#050507">
          {arms.map((a, i) => (
            <g key={i} transform={`rotate(${a.tilt} ${a.x} ${H - 40})`}>
              <rect x={a.x - 3} y={H - 40 - a.h} width={6} height={a.h} rx={3} />
              <circle cx={a.x} cy={H - 40 - a.h} r={6} />
            </g>
          ))}
          <path d={crowdPath} />
        </g>
      )}
    </svg>
  );
});
