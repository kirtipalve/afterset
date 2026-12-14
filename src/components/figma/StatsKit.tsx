"use client";

/**
 * Shared Stats pieces: archetype looks and motifs, chart palettes, a hover/focus tooltip.
 * Colours come from the Figma palette: the aura blues and teals, ice, and the pastel
 * title colours of the Figma artwork frames.
 */
import { useRef, useState, type CSSProperties, type FocusEvent, type MouseEvent, type ReactNode } from "react";
import type { ArchetypeKey } from "@/lib/insights";

/** Categorical series (validated for colour-vision deficiency on the night surface, adjacent pairs). */
export const SERIES = ["#36abab", "#4a72d0", "#7f9f32", "#c4568c", "#d07f35"];
export const SERIES_OTHER = "#5d6878";
/** Sequential, one hue: fewest to most (validated against panel and night). */
export const RAMP = ["#2f6d76", "#3d9296", "#5bb7b8", "#b8eeef"];
export const EMPTY_CELL = "#1f2d3d";

export type Look = { bg: string; ink: string; soft: string; line: string };

/** Card colourways. Text colours keep at least 4.5:1 against every part of their background. */
export const LOOKS = {
  ice: { bg: "#b8eeef", ink: "#101924", soft: "#2d4450", line: "#10192433" },
  blush: { bg: "#f6dde9", ink: "#2b2130", soft: "#5a4660", line: "#2b213033" },
  lime: { bg: "#ddf090", ink: "#101924", soft: "#34421a", line: "#10192433" },
  peach: { bg: "#ffc5a6", ink: "#2b2130", soft: "#5a3d36", line: "#2b213033" },
  butter: { bg: "#fde6a9", ink: "#2b2130", soft: "#5a4a2a", line: "#2b213033" },
  sky: { bg: "#c7d9ff", ink: "#101924", soft: "#2f3d5c", line: "#10192433" },
  blue: { bg: "linear-gradient(135deg,#356bb8 0%,#1f6f72 100%)", ink: "#f0f5f4", soft: "#dce9ef", line: "#f0f5f433" },
  plum: { bg: "linear-gradient(160deg,#342a38 0%,#1c2230 100%)", ink: "#f0f5f4", soft: "#c9d3db", line: "#f0f5f42b" },
  panel: { bg: "#182432", ink: "#f0f5f4", soft: "#b7c8d2", line: "#f0f5f41f" },
} satisfies Record<string, Look>;

export const ARCHETYPE_LOOK: Record<ArchetypeKey, Look> = {
  nomad: LOOKS.blue,
  loyalist: { ...LOOKS.blush, bg: "linear-gradient(135deg,#f6dde9 0%,#efc0d6 100%)" },
  hopper: { ...LOOKS.lime, bg: "linear-gradient(135deg,#ddf090 0%,#b8eeef 100%)" },
  festival: { ...LOOKS.peach, bg: "linear-gradient(135deg,#ffc5a6 0%,#fde6a9 100%)" },
  underground: LOOKS.plum,
};

export const lookStyle = (look: Look): CSSProperties => ({ background: look.bg, color: look.ink });

/** Staggered rise-in for cards. */
export const rise = (i: number): CSSProperties => ({ animation: "stats-rise .7s cubic-bezier(.2,.7,.2,1) both", animationDelay: `${80 + i * 70}ms` });

export const kicker = "font-strong text-[10px] font-bold tracking-[.7px] uppercase";

export function Kicker({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <span className={`${kicker} block opacity-80 ${className}`}>{children}</span>;
}

/** Decorative pattern for each personality. */
export function Motif({ kind, className = "" }: { kind: ArchetypeKey; className?: string }) {
  const common = { "aria-hidden": true, viewBox: "0 0 280 280", fill: "none", className } as const;
  switch (kind) {
    case "nomad":
      return (
        <svg {...common}>
          {[["M24 214 Q120 20 256 150", 0], ["M40 250 Q150 110 262 238", 0.4], ["M18 120 Q130 -20 230 60", 0.8], ["M60 268 Q60 120 200 40", 1.2]].map(([d, delay]) => (
            <path key={d as string} d={d as string} stroke="currentColor" strokeWidth="1.6" strokeDasharray="2 7" strokeLinecap="round" opacity=".75"
              style={{ animation: "stats-drift 6s linear infinite", animationDelay: `${delay}s` }} />
          ))}
          {[[24, 214], [256, 150], [40, 250], [262, 238], [18, 120], [230, 60], [60, 268], [200, 40]].map(([x, y]) => <circle key={`${x}${y}`} cx={x} cy={y} r="4" fill="currentColor" />)}
        </svg>
      );
    case "loyalist":
      return (
        <svg {...common} style={{ animation: "stats-breathe 5s ease-in-out infinite", transformOrigin: "50% 50%" }}>
          {[22, 44, 66, 88, 110, 132].map((r, i) => <circle key={r} cx="140" cy="140" r={r} stroke="currentColor" strokeWidth={i === 2 ? 3 : 1.4} opacity={0.25 + i * 0.1} />)}
          <circle cx="140" cy="140" r="7" fill="currentColor" />
          <circle cx="206" cy="140" r="5" fill="currentColor" />
        </svg>
      );
    case "hopper":
      return (
        <svg {...common}>
          {[0, 1, 2, 3, 4, 5, 6].map((i) => (
            <rect key={i} x={30 + (i % 3) * 18} y={34 + i * 31} width={[150, 190, 120, 210, 140, 170, 100][i]} height="20" rx="10" fill={[...SERIES, "#101924", SERIES[0]][i]} opacity=".9"
              style={{ animation: "stats-rise .9s ease-out both", animationDelay: `${300 + i * 90}ms` }} />
          ))}
        </svg>
      );
    case "festival":
      return (
        <svg {...common}>
          <g style={{ animation: "stats-spin 60s linear infinite", transformOrigin: "140px 150px" }}>
            {Array.from({ length: 18 }, (_, i) => <path key={i} d="M140 150 L134 20 L146 20 Z" fill="currentColor" opacity=".16" transform={`rotate(${i * 20} 140 150)`} />)}
          </g>
          <circle cx="140" cy="150" r="38" fill="currentColor" opacity=".85" />
          <path d="M0 58 Q140 110 280 58" stroke="currentColor" strokeWidth="1.5" />
          {Array.from({ length: 9 }, (_, i) => {
            const x = 16 + i * 31, y = 58 + Math.sin((x / 280) * Math.PI) * 26;
            return <path key={i} d={`M${x - 10} ${y} L${x + 10} ${y} L${x} ${y + 22} Z`} fill={SERIES[i % SERIES.length]} />;
          })}
        </svg>
      );
    case "underground":
      return (
        <svg {...common}>
          {Array.from({ length: 6 }, (_, row) => Array.from({ length: 6 - row }, (_, col) => (
            <rect key={`${row}-${col}`} x={40 + (col + row) * 34} y={40 + row * 34} width="24" height="24" rx="4"
              fill={row === 5 ? "#b8eeef" : "currentColor"} opacity={row === 5 ? 1 : 0.14 + row * 0.12} />
          )))}
        </svg>
      );
  }
}

/** A small tooltip for chart marks: hover with a mouse, or focus with the keyboard. */
export function useTip() {
  const box = useRef<HTMLDivElement>(null);
  const [tip, setTip] = useState<{ text: string; x: number; y: number } | null>(null);
  const place = (target: Element, text: string) => {
    const outer = box.current?.getBoundingClientRect();
    const r = target.getBoundingClientRect();
    if (outer) setTip({ text, x: r.left + r.width / 2 - outer.left, y: r.top - outer.top });
  };
  const bind = (text: string, focusable = false) => ({
    onMouseEnter: (e: MouseEvent<Element>) => place(e.currentTarget, text),
    onMouseLeave: () => setTip(null),
    ...(focusable ? { tabIndex: 0, role: "img", "aria-label": text, onFocus: (e: FocusEvent<Element>) => place(e.currentTarget, text), onBlur: () => setTip(null) } : {}),
  });
  const node = tip && (
    <span role="tooltip" className="pointer-events-none absolute z-20 -translate-x-1/2 -translate-y-[calc(100%+6px)] rounded-md bg-ink px-2 py-1 font-strong text-[11px] font-bold whitespace-nowrap text-night shadow-lg" style={{ left: tip.x, top: tip.y }}>
      {tip.text}
    </span>
  );
  return { box, bind, node };
}

/** Content for screen readers that stands in for a chart. */
export function SrTable({ caption, rows }: { caption: string; rows: [string, string | number][] }) {
  return (
    <table className="sr-only">
      <caption>{caption}</caption>
      <tbody>{rows.map(([k, v]) => <tr key={k}><th scope="row">{k}</th><td>{v}</td></tr>)}</tbody>
    </table>
  );
}
