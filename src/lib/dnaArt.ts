/**
 * Music DNA fingerprint: a generative drawing made only from the five Music DNA scores.
 * Same scores and same VERSION give the same drawing, line for line. Randomness comes from a
 * generator seeded by the scores themselves, so it only decides the fine detail; every visible
 * property is set by a score, within fixed bounds:
 *
 * | Score       | What it controls                                                     |
 * | ----------- | -------------------------------------------------------------------- |
 * | Exploration | Branching: 0–3 branches per strand, and how much strands curl       |
 * | Diversity   | Colour families: 1–5, from the Afterset palette                      |
 * | Travel      | Reach: strands end between 38% and 92% of the radius                  |
 * | Loyalty     | Symmetry: 1–6 fold rotation, and 0–4 recurring rings                  |
 * | Frequency   | Density: 14–48 strands per symmetry sector set (before branching)     |
 *
 * Geometry is in unit space (centre 0,0, radius 1), so the slide and the poster draw the same
 * picture at any size. drawFingerprint(…, 1) is exactly the settled frame of the animation.
 */

export const DNA_ART_VERSION = 1;

export interface DnaScores {
  exploration: number;
  diversity: number;
  travel: number;
  loyalty: number;
  frequency: number;
}

interface Strand {
  pts: [number, number][];
  color: string;
  width: number;
  alpha: number;
  /** When it starts and how long it takes to grow, as fractions of the whole animation. */
  start: number;
  dur: number;
}
interface Ring {
  r: number;
  color: string;
  start: number;
}
export interface Fingerprint {
  strands: Strand[];
  rings: Ring[];
  /** The colour of the point of light at the centre. */
  core: string;
}

/** Families in the order they are added as Diversity rises: teal, cyan, indigo, then restrained accents. */
const FAMILIES = ["#36c2bf", "#7fe7f0", "#6f7dff", "#b59cff", "#e49ac0"];

const clamp01 = (x: number) => Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0));

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

export function scoresFrom(dims: { key: string; value: number }[]): DnaScores {
  const v = (k: string) => clamp01(dims.find((d) => d.key === k)?.value ?? 0);
  return { exploration: v("exploration"), diversity: v("diversity"), travel: v("travel"), loyalty: v("loyalty"), frequency: v("frequency") };
}

export function buildFingerprint(raw: DnaScores): Fingerprint {
  // Scores are rounded to whole points, as shown on the chart, so equal charts give equal art
  const s = Object.fromEntries(Object.entries(raw).map(([k, v]) => [k, Math.round(clamp01(v) * 100) / 100])) as unknown as DnaScores;
  const rand = mulberry32(hash(`v${DNA_ART_VERSION}:${s.exploration}:${s.diversity}:${s.travel}:${s.loyalty}:${s.frequency}`));

  const fold = 1 + Math.round(s.loyalty * 5); // 1–6
  const families = FAMILIES.slice(0, 1 + Math.round(s.diversity * 4)); // 1–5
  const reach = 0.38 + s.travel * 0.54; // 0.38–0.92
  const base = 14 + Math.round(s.frequency * 34); // 14–48
  const perSector = Math.max(2, Math.round(base / fold));
  const curl = 0.35 + s.exploration * 1.5;
  const branches = Math.round(s.exploration * 3); // 0–3
  const STEPS = 64;

  const strands: Strand[] = [];
  const grow = (x: number, y: number, angle: number, length: number, phase: number, freq: number, bend: number, steps: number) => {
    const pts: [number, number][] = [[x, y]];
    const step = length / steps;
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      // A smooth, slowly wandering heading: two sines, so curves never kink
      angle += (Math.sin(phase + t * freq) * 0.6 + Math.sin(phase * 1.7 + t * freq * 2.3) * 0.4) * bend * step * 2.2;
      x += Math.cos(angle) * step;
      y += Math.sin(angle) * step;
      pts.push([x, y]);
    }
    return { pts, angle };
  };

  // One sector's strands, then the same strands turned for each fold of symmetry
  const sector: { pts: [number, number][]; family: number; width: number; alpha: number; order: number; depth: number }[] = [];
  for (let i = 0; i < perSector; i++) {
    const a = (i / perSector) * ((Math.PI * 2) / fold) + (rand() - 0.5) * 0.25;
    const start = 0.02 + rand() * 0.06;
    const len = reach * (0.55 + rand() * 0.45);
    const phase = rand() * Math.PI * 2;
    const freq = 2 + rand() * 4;
    const trunk = grow(Math.cos(a) * start, Math.sin(a) * start, a + (rand() - 0.5) * 0.5, len, phase, freq, curl, STEPS);
    const family = Math.floor(rand() * families.length);
    const order = i / perSector;
    sector.push({ pts: trunk.pts, family, width: 0.9 + rand() * 0.8, alpha: 0.45 + rand() * 0.35, order, depth: 0 });
    for (let b = 0; b < branches; b++) {
      const at = Math.floor(STEPS * (0.3 + rand() * 0.5));
      const [bx, by] = trunk.pts[at];
      const dir = Math.atan2(trunk.pts[at][1] - trunk.pts[at - 1][1], trunk.pts[at][0] - trunk.pts[at - 1][0]);
      const off = (rand() < 0.5 ? -1 : 1) * (0.35 + rand() * 0.6);
      const room = Math.max(0.08, reach - Math.hypot(bx, by));
      const twig = grow(bx, by, dir + off, room * (0.5 + rand() * 0.5), phase + 1.3 * (b + 1), freq * 1.4, curl * 1.3, 32);
      sector.push({ pts: twig.pts, family: (family + 1 + b) % families.length, width: 0.6 + rand() * 0.5, alpha: 0.35 + rand() * 0.3, order: order + (at / STEPS) * 0.3, depth: 1 });
    }
  }
  for (let k = 0; k < fold; k++) {
    const rot = (k * Math.PI * 2) / fold;
    const cos = Math.cos(rot), sin = Math.sin(rot);
    for (const st of sector) {
      // Trunks grow first, in order round the circle; branches follow from where they sprout
      const start = st.depth === 0 ? 0.08 + st.order * 0.38 + (k / fold) * 0.08 : 0.3 + st.order * 0.4 + (k / fold) * 0.06;
      strands.push({
        pts: st.pts.map(([x, y]) => [x * cos - y * sin, x * sin + y * cos]),
        color: families[st.family],
        width: st.width,
        alpha: st.alpha,
        start: Math.min(start, 0.78),
        dur: st.depth === 0 ? 0.34 : 0.22,
      });
    }
  }

  // Loyalty's recurring motif: faint rings at the same radii every time
  const ringCount = Math.round(s.loyalty * 4);
  const rings: Ring[] = Array.from({ length: ringCount }, (_, i) => ({ r: reach * (0.28 + (i / Math.max(1, ringCount)) * 0.68), color: families[i % families.length], start: 0.55 + i * 0.07 }));

  return { strands, rings, core: families[0] };
}

const ease = (t: number) => 1 - Math.pow(1 - t, 3);

/**
 * Draws the fingerprint at `progress` (0–1) into a square of side `size` centred at (cx, cy).
 * At progress 1 it is the settled image the slide holds and the poster uses.
 */
export function drawFingerprint(ctx: CanvasRenderingContext2D, fp: Fingerprint, cx: number, cy: number, size: number, progress: number) {
  const R = size / 2;
  const unit = size / 600; // line widths are designed for a 600px drawing
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  // The point of light the drawing grows from
  const coreIn = Math.min(1, progress / 0.1);
  if (coreIn > 0) {
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, R * 0.16);
    g.addColorStop(0, `rgba(255,255,255,${0.9 * coreIn})`);
    g.addColorStop(0.18, withAlpha(fp.core, 0.6 * coreIn));
    g.addColorStop(1, withAlpha(fp.core, 0));
    ctx.fillStyle = g;
    ctx.fillRect(cx - R * 0.16, cy - R * 0.16, R * 0.32, R * 0.32);
  }

  for (const ring of fp.rings) {
    const t = clamp01((progress - ring.start) / 0.25);
    if (t <= 0) continue;
    ctx.strokeStyle = withAlpha(ring.color, 0.16 * t);
    ctx.lineWidth = 0.8 * unit;
    ctx.beginPath();
    ctx.arc(cx, cy, ring.r * R, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * ease(t));
    ctx.stroke();
  }

  for (const st of fp.strands) {
    const t = clamp01((progress - st.start) / st.dur);
    if (t <= 0) continue;
    const upto = Math.max(1, Math.floor(ease(t) * (st.pts.length - 1)));
    const path = () => {
      ctx.beginPath();
      ctx.moveTo(cx + st.pts[0][0] * R, cy + st.pts[0][1] * R);
      for (let i = 1; i <= upto; i++) ctx.lineTo(cx + st.pts[i][0] * R, cy + st.pts[i][1] * R);
    };
    // A soft halo, then the fine thread
    path();
    ctx.strokeStyle = withAlpha(st.color, st.alpha * 0.12);
    ctx.lineWidth = st.width * 5 * unit;
    ctx.stroke();
    ctx.strokeStyle = withAlpha(st.color, st.alpha);
    ctx.lineWidth = st.width * unit;
    ctx.stroke();
    // A bright tip while it is still growing
    if (t < 1) {
      const [x, y] = st.pts[upto];
      ctx.fillStyle = withAlpha("#ffffff", 0.7);
      ctx.beginPath();
      ctx.arc(cx + x * R, cy + y * R, 1.6 * unit, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function withAlpha(hex: string, a: number) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${Math.max(0, Math.min(1, a)).toFixed(3)})`;
}
