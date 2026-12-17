/**
 * Wrapped exports: the settled state of a slide, drawn on a canvas at full resolution, with no
 * player controls. Drawing directly (rather than screenshotting the DOM) gives the same image in
 * every browser and handles remote photos: they load with CORS, and a photo that can't be read
 * is left out rather than breaking the image.
 */
import { wrappedDisplay, wrappedKicker, wrappedSerif } from "@/components/figma/wrappedFonts";
import { buildFingerprint, drawFingerprint, scoresFrom } from "./dnaArt";
import type { Dna } from "./insights";
import { crowdCount, type LineupArtist, type WrappedPhoto, type YearlyWrappedData } from "./wrapped";
import { MONTHS_LONG } from "./util";

export type PosterFormat = "story" | "square";
const SIZE: Record<PosterFormat, [number, number]> = { story: [1080, 1920], square: [1080, 1080] };

const NIGHT = "#101924";
const INK = "#f0f5f4";
const SOFT = "#b7c8d2";
const ICE = "#b8eeef";

function fonts() {
  const css = getComputedStyle(document.documentElement);
  const v = (name: string) => css.getPropertyValue(name).trim();
  return {
    sans: `${v("--font-manrope") || "system-ui"}, system-ui, sans-serif`,
    serif: `${v("--font-serif") || "Georgia"}, Georgia, serif`,
    /** Wrapped's statistics face (Anton) and memories face (Instrument Serif, with italic). */
    display: `${wrappedDisplay.style.fontFamily}, "Arial Black", sans-serif`, // Unbounded
    editorial: `${wrappedSerif.style.fontFamily}, Georgia, serif`,
    kicker: `${wrappedKicker.style.fontFamily}, sans-serif`,
  };
}

async function setup(format: PosterFormat) {
  const [W, H] = SIZE[format];
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const ctx = c.getContext("2d")!;
  const f = fonts();
  // Make sure the Wrapped faces are loaded before drawing, or the canvas falls back silently
  await Promise.all([document.fonts?.load(`800 100px ${f.display}`), document.fonts?.load(`600 100px ${f.display}`), document.fonts?.load(`400 40px ${f.kicker}`), document.fonts?.load(`400 100px ${f.editorial}`), document.fonts?.load(`italic 400 100px ${f.editorial}`)].map((p) => p?.catch(() => null)));
  await document.fonts?.ready;
  return { c, ctx, W, H, ...f };
}

const done = (c: HTMLCanvasElement) => new Promise<Blob>((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error("Could not make the image"))), "image/png"));

function backdrop(ctx: CanvasRenderingContext2D, W: number, H: number) {
  ctx.fillStyle = NIGHT;
  ctx.fillRect(0, 0, W, H);
  const glow = (x: number, y: number, r: number, color: string) => {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color);
    g.addColorStop(1, "rgba(16,25,36,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  };
  glow(W * 0.12, H * 0.04, W * 0.9, "rgba(38,135,138,.55)");
  glow(W * 0.95, H * 0.32, W * 0.8, "rgba(53,107,184,.5)");
}

function grain(ctx: CanvasRenderingContext2D, W: number, H: number, alpha = 0.06, x = 0, y = 0) {
  const tile = document.createElement("canvas");
  tile.width = tile.height = 128;
  const t = tile.getContext("2d")!;
  const img = t.createImageData(128, 128);
  let s = 7;
  for (let i = 0; i < img.data.length; i += 4) {
    s = (s * 16807) % 2147483647;
    const v = s % 255;
    img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
    img.data[i + 3] = 255;
  }
  t.putImageData(img, 0, 0);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.globalCompositeOperation = "overlay";
  ctx.fillStyle = ctx.createPattern(tile, "repeat")!;
  ctx.fillRect(x, y, W, H);
  ctx.restore();
}

/** Loads a photo for drawing. Remote photos need CORS; ones that can't be read come back null. */
export function loadImage(url: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    if (!url.startsWith("data:") && !url.startsWith("blob:")) img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

/** Draws an image to fill a box, cropped from the centre, like object-fit: cover. */
/** Draws img to fill the box, cropping the overflow; fy (0–1) is where the crop sits vertically. */
function cover(ctx: CanvasRenderingContext2D, img: HTMLImageElement, x: number, y: number, w: number, h: number, fy = 0.5) {
  const r = Math.max(w / img.naturalWidth, h / img.naturalHeight);
  const sw = w / r, sh = h / r;
  ctx.drawImage(img, (img.naturalWidth - sw) / 2, (img.naturalHeight - sh) * fy, sw, sh, x, y, w, h);
}

function fit(ctx: CanvasRenderingContext2D, text: string, weight: number, family: string, start: number, maxW: number, min = 28) {
  let size = start;
  while (size > min) {
    ctx.font = `${weight} ${size}px ${family}`;
    if (ctx.measureText(text).width <= maxW) break;
    size -= 4;
  }
  return size;
}

function brand(ctx: CanvasRenderingContext2D, sans: string, x: number, y: number, color = ICE, align: CanvasTextAlign = "left") {
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.font = `800 34px ${sans}`;
  ctx.fillText("AFTERSET.", x, y);
  ctx.textAlign = "left";
}

/* ------------------------------------------------------------------ photo grids and grades */

/** The contact sheet's grid: landscape 3:2 frames. n is always a whole-grid count (see crowdCount). */
export function crowdGrid(n: number, frame: "wide" | "story"): { cols: number; rows: number } {
  const cols = frame === "wide" ? (n === 4 ? 2 : n <= 3 ? n : n === 12 ? 4 : 3) : n <= 3 ? 1 : n <= 6 ? 2 : 3;
  return { cols, rows: Math.ceil(n / cols) };
}

/**
 * Display grades. The originals are never changed: the slide applies these as CSS filters, the
 * posters as the matching per-pixel grades below.
 */
export const CROWD_GRADE = "saturate(.82) contrast(.96) brightness(1.02)";

/**
 * Fits: black and white 35mm. About -0.4 EV under a matched exposure, then a soft tone curve:
 * blacks stop at deep charcoal, whites roll off below paper white, and the gentle S keeps detail
 * in faces, dark clothing and shadows. Grain is added on top.
 */
export const FITS_EV = 0.76;
export function fitsTone(v: number): number {
  const ss = v * v * (3 - 2 * v);
  return 0.075 + 0.8 * (0.62 * v + 0.38 * ss);
}
/** The same curve as an SVG table, for the slide's CSS filter. */
export const FITS_TONE_TABLE = Array.from({ length: 17 }, (_, i) => fitsTone(i / 16).toFixed(4)).join(" ");
export const FITS_FILTER_ID = "afterset-fits-bw";
export const FITS_GRAIN = 0.14;
/** Every photo is brought to a similar brightness first, so the set reads as one series. */
export const fitsGrade = (exposure: number) => `brightness(${(exposure * FITS_EV).toFixed(3)}) url(#${FITS_FILTER_ID})`;

/** Brightness to bring a photo's average towards the others': 0.85 to 1.4. */
export function photoExposure(img: HTMLImageElement): number {
  try {
    const c = document.createElement("canvas");
    c.width = c.height = 24;
    const x = c.getContext("2d", { willReadFrequently: true })!;
    x.drawImage(img, 0, 0, 24, 24);
    const d = x.getImageData(0, 0, 24, 24).data;
    let sum = 0;
    for (let i = 0; i < d.length; i += 4) sum += (0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]) / 255;
    const mean = sum / (d.length / 4);
    return Math.max(0.85, Math.min(1.4, 0.46 / Math.max(0.05, mean)));
  } catch {
    return 1;
  }
}

/** Per-pixel grade of a region already drawn on the canvas. */
function grade(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, kind: "crowd" | "fits", exposure = 1) {
  const X = Math.round(x), Y = Math.round(y), Wd = Math.round(w), Hd = Math.round(h);
  let img: ImageData;
  try {
    img = ctx.getImageData(X, Y, Wd, Hd);
  } catch {
    return; // a canvas that can't be read is left ungraded
  }
  const d = img.data;
  const shoulder = (v: number) => (v > 0.78 ? 0.78 + (v - 0.78) * 0.55 : v); // softens harsh highlights
  for (let i = 0; i < d.length; i += 4) {
    let r = d[i] / 255, g = d[i + 1] / 255, b = d[i + 2] / 255;
    if (kind === "crowd") {
      // Muted 35mm colour film
      const l = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      const sat = Math.max(r, g, b) - Math.min(r, g, b);
      r = l + (r - l) * 0.82; g = l + (g - l) * 0.82; b = l + (b - l) * 0.82; // about 18% less saturation
      r = (r - 0.5) * 0.96 + 0.5; g = (g - 0.5) * 0.96 + 0.5; b = (b - 0.5) * 0.96 + 0.5;
      // Lift the shadows: most at black, nothing by the midtones
      const lift = (v: number) => v + Math.pow(Math.max(0, 1 - v), 4) * 0.07;
      r = lift(r); g = lift(g); b = lift(b);
      // Warmth in the midtones only, and less where the colour is a saturated stage light
      const warm = 4 * l * (1 - l) * (1 - Math.min(1, sat * 1.4));
      r += 0.028 * warm; g += 0.008 * warm; b -= 0.022 * warm;
      r = shoulder(r); g = shoulder(g); b = shoulder(b);
    } else {
      // Black and white: luminance, then the fits tone curve
      const l = Math.min(1, (0.2126 * r + 0.7152 * g + 0.0722 * b) * exposure * FITS_EV);
      r = g = b = fitsTone(l);
    }
    d[i] = Math.max(0, Math.min(255, r * 255));
    d[i + 1] = Math.max(0, Math.min(255, g * 255));
    d[i + 2] = Math.max(0, Math.min(255, b * 255));
  }
  ctx.putImageData(img, X, Y);
}

/** The photos that load, paired with their records. A photo that can't be read is left out. */
async function loaded(photos: WrappedPhoto[]) {
  const imgs = await Promise.all(photos.map((p) => loadImage(p.url)));
  const ok = photos.map((p, i) => ({ p, img: imgs[i] })).filter((x): x is { p: WrappedPhoto; img: HTMLImageElement } => !!x.img);
  if (!ok.length) throw new Error("Your photos couldn’t be loaded for the image.");
  return ok;
}

function auraEdges(ctx: CanvasRenderingContext2D, W: number, H: number, base: string, a: string, b: string) {
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, W, H);
  const glow = (x: number, y: number, r: number, color: string) => {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color);
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  };
  glow(W * 0.05, H * 0.02, W * 0.95, a);
  glow(W * 1, H * 0.95, W * 1.05, b);
}

export async function crowdPoster(w: YearlyWrappedData): Promise<Blob> {
  const { c, ctx, W, H, sans, display } = await setup("story");
  const all = await loaded(w.crowd!.photos);
  const shots = all.slice(0, crowdCount(all.length));
  auraEdges(ctx, W, H, "#0e1219", "rgba(27,47,92,.75)", "rgba(185,138,62,.45)");
  const { cols, rows } = crowdGrid(shots.length, "story");
  // Frames 3:2 with a label row; the sheet keeps inside the space above the title
  const gut = 10, labelH = 30, padX = 40, padY = 56, maxGridW = W - 80 - padX * 2, maxGridH = 1260;
  let cw = (maxGridW - gut * (cols - 1)) / cols;
  cw = Math.min(cw, ((maxGridH - rows * labelH - gut * (rows - 1)) / rows) * 1.5);
  const ch = cw / 1.5;
  const gridW = cols * cw + gut * (cols - 1), gridH = rows * (ch + labelH) + gut * (rows - 1);
  const sheetW = gridW + padX * 2, sheetH = gridH + padY * 2;
  const sx = (W - sheetW) / 2, sy = 150 + (maxGridH + padY * 2 - sheetH) / 2;
  ctx.fillStyle = "#000000";
  ctx.shadowColor = "rgba(0,0,0,.6)";
  ctx.shadowBlur = 60;
  ctx.shadowOffsetY = 30;
  ctx.fillRect(sx, sy, sheetW, sheetH);
  ctx.shadowColor = "transparent";
  ctx.fillStyle = "#151515";
  for (let x = sx + padX; x < sx + sheetW - padX - 16; x += 30) {
    ctx.fillRect(x, sy + 18, 16, 10);
    ctx.fillRect(x, sy + sheetH - 26, 16, 10);
  }
  shots.forEach(({ p, img }, i) => {
    const col = i % cols, row = Math.floor(i / cols);
    const x = sx + padX + col * (cw + gut), y = sy + padY + row * (ch + labelH + gut);
    cover(ctx, img, x, y, cw, ch);
    grade(ctx, x, y, cw, ch, "crowd");
    ctx.strokeStyle = "#000000";
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 1, y + 1, cw - 2, ch - 2);
    // Frame number, then the date, both under their own frame
    ctx.font = `700 ${Math.round(Math.min(20, 12 + cw / 40))}px ${sans}`;
    ctx.textAlign = "left";
    const num = String(i + 1).padStart(2, "0");
    ctx.fillStyle = "rgba(241,237,228,.7)";
    ctx.fillText(num, x, y + ch + 22);
    ctx.fillStyle = "rgba(241,237,228,.45)";
    ctx.fillText(new Date(p.date + "T12:00:00").toLocaleDateString("en-GB", { day: "numeric", month: "short" }).toUpperCase(), x + ctx.measureText(num).width + 14, y + ch + 22);
  });
  grain(ctx, W, H, 0.05);
  ctx.fillStyle = "#f1ede4";
  const head = `${w.year}, IN THE CROWD.`;
  ctx.font = `600 ${fit(ctx, head, 600, display, 72, W - 140, 24)}px ${display}`;
  ctx.fillText(head, 70, 1700);
  ctx.fillStyle = "rgba(241,237,228,.65)";
  ctx.font = `800 30px ${sans}`;
  ctx.fillText(`${w.shows} ${w.shows === 1 ? "SHOW" : "SHOWS"}. COUNTLESS MEMORIES.`, 72, 1756);
  brand(ctx, sans, 72, H - 70, "#f1ede4");
  return done(c);
}

/** The lookbook story: a white page, small equal 3:4 photos in three columns, numbers, quiet black type. */
export async function fitsPoster(w: YearlyWrappedData): Promise<Blob> {
  const { c, ctx, W, H, sans, editorial } = await setup("story");
  const looks = (await loaded(w.fits!.photos)).slice(0, 9);
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = "#111111";
  ctx.textAlign = "center";
  ctx.font = `800 22px ${sans}`;
  spaced(ctx, `AFTERSET / ${w.year}`, W / 2, 190, 7);
  // Small tiles with generous margins; a short last row is centred
  const cols = 3, rows = Math.ceil(looks.length / cols);
  const gapX = 34, gapY = 70, tw = 232, th = tw / 0.75;
  const gridH = rows * th + (rows - 1) * gapY;
  const y0 = 330 + (1060 - gridH) / 2;
  looks.forEach(({ img }, i) => {
    const row = Math.floor(i / cols), inRow = Math.min(cols, looks.length - row * cols), col = i % cols;
    const rowW = inRow * tw + (inRow - 1) * gapX;
    const x = (W - rowW) / 2 + col * (tw + gapX), y = y0 + row * (th + gapY);
    cover(ctx, img, x, y, tw, th, 0.3);
    grade(ctx, x, y, tw, th, "fits", photoExposure(img));
    grain(ctx, tw, th, FITS_GRAIN, x, y);
    ctx.fillStyle = "rgba(17,17,17,.7)";
    ctx.font = `800 18px ${sans}`;
    spaced(ctx, String(i + 1).padStart(2, "0"), x + tw / 2, y + th + 34, 3);
  });
  ctx.fillStyle = "#111111";
  ctx.font = `400 ${fit(ctx, `${w.year}, IN FITS.`, 400, editorial, 96, W - 200)}px ${editorial}`;
  ctx.fillText(`${w.year}, IN FITS.`, W / 2, 1580);
  ctx.fillStyle = "rgba(17,17,17,.65)";
  ctx.font = `800 22px ${sans}`;
  spaced(ctx, "A YEAR OF SHOWING UP IN STYLE.", W / 2, 1650, 6);
  ctx.textAlign = "left";
  return done(c);
}

/** Centred text with extra letter spacing (canvas letterSpacing isn't available everywhere). */
function spaced(ctx: CanvasRenderingContext2D, text: string, cx: number, y: number, track: number) {
  const chars = [...text];
  const widths = chars.map((ch) => ctx.measureText(ch).width);
  const total = widths.reduce((a, b) => a + b, 0) + track * (chars.length - 1);
  const align = ctx.textAlign;
  ctx.textAlign = "left";
  let x = cx - total / 2;
  chars.forEach((ch, i) => {
    ctx.fillText(ch, x, y);
    x += widths[i] + track;
  });
  ctx.textAlign = align;
}

export const LINEUP_MAX = 20;
/** Lineup type size at rel 1, as a share of the lineup's width (the slide and the poster use the same ratio). */
export const LINEUP_BASE = 0.085;
/** Gap between lineup columns, as a share of the width. */
export const LINEUP_COL_GAP = 0.06;
/** A lower tier is never more than this share of the tier above it, even after long names shrink a tier. */
export const LINEUP_STEP = 0.88;

/**
 * One billing tier: everyone in it shares one type size and one layout.
 * rel: size relative to the headline size (restrained: never below 0.5).
 * cols: names per row (1 = stacked); rows are centred, so a short last row sits in the middle.
 * caption: under the tier (seen-count billing); marks: a small ×N after names seen more than once (fan billing).
 */
export interface LineupTier { key: string; artists: LineupArtist[]; rel: number; cols: number; caption?: string; marks: boolean }

const byName = (a: LineupArtist, b: LineupArtist) => a.artist.name.localeCompare(b.artist.name, undefined, { sensitivity: "base" }) || a.artist.id.localeCompare(b.artist.id);
const colsFor = (n: number, rel: number) => (rel >= 0.95 ? (n <= 3 ? 1 : 2) : rel >= 0.65 ? Math.min(2, n) : n <= 2 ? n : n <= 4 ? 2 : 3);

/**
 * The lineup, shared by the slide and the poster: at most 20 names, billed like a festival.
 * With Deezer fan counts the biggest artists headline, then a second tier, then everyone else;
 * artists with no known count go to the bottom tier. Without any counts it bills by how many shows
 * you saw each artist at, where equal counts get equal billing.
 */
export function lineupTiers(w: YearlyWrappedData) {
  const unique = w.lineup.length;
  const known = (a: LineupArtist) => typeof a.fans === "number";
  if (w.lineup.some(known)) {
    const shown = [...w.lineup].sort((a, b) => (b.fans ?? -1) - (a.fans ?? -1) || b.count - a.count || byName(a, b)).slice(0, LINEUP_MAX);
    const n = shown.length, k = shown.filter(known).length;
    const heads = Math.max(1, Math.min(k, n >= 8 ? 3 : n >= 4 ? 2 : 1));
    const rest = n - heads;
    const seconds = Math.min(k - heads, rest <= 3 ? rest : n >= 12 ? 6 : Math.ceil(rest / 2));
    const groups = [shown.slice(0, heads), shown.slice(heads, heads + seconds), shown.slice(heads + seconds)].filter((g) => g.length);
    const rels = groups.length === 3 ? [1, 0.7, 0.52] : groups.length === 2 ? [1, 0.62] : [1];
    const tiers: LineupTier[] = groups.map((g, i) => ({ key: `fans-${i}`, artists: g, rel: rels[i], cols: colsFor(g.length, rels[i]), marks: true }));
    return { tiers, byFans: true, more: unique - n, unique };
  }
  const shown = w.lineup.slice(0, LINEUP_MAX);
  const groups: LineupArtist[][] = [];
  for (const a of shown) {
    const last = groups[groups.length - 1];
    if (last && last[0].count === a.count) last.push(a);
    else groups.push([a]);
  }
  if (groups.length === 1) {
    // Everyone seen equally: one size for all, sized by how many names there are
    const n = shown.length, rel = n <= 3 ? 0.8 : n <= 8 ? 0.62 : 0.5;
    return { tiers: [{ key: "even", artists: shown, rel, cols: n <= 3 ? 1 : n <= 8 ? 2 : 3, marks: false }], byFans: false, more: unique - shown.length, unique };
  }
  const tiers: LineupTier[] = groups.map((g, i) => {
    const rel = 1 - (0.5 * i) / (groups.length - 1);
    return { key: `count-${g[0].count}`, artists: g, rel, cols: colsFor(g.length, rel), caption: g[0].count > 1 ? `${g[0].count} times` : undefined, marks: false };
  });
  return { tiers, byFans: false, more: unique - shown.length, unique };
}

/**
 * Columns and type size for one tier. fitAt(cols) gives the size the tier fits at with that many
 * columns (its longest word within a column). Fewer columns are tried before small type: the first
 * layout within 80% of the target size wins, else whichever gives the biggest type.
 */
export function lineupFit(target: number, maxCols: number, fitAt: (cols: number) => number) {
  let best = { cols: maxCols, size: fitAt(maxCols) };
  for (let c = maxCols; c >= 1; c--) {
    const size = c === maxCols ? best.size : fitAt(c);
    if (size >= target * 0.8) return { cols: c, size };
    if (size > best.size) best = { cols: c, size };
  }
  return best;
}

/** A name's words for the lineup; the ×N mark (when shown) stays glued to the last word. */
export function lineupMark(t: LineupTier, a: LineupArtist) {
  return t.marks && a.count > 1 ? `×${a.count}` : "";
}

export async function lineupPoster(w: YearlyWrappedData): Promise<Blob> {
  const { c, ctx, W, H, sans, display, kicker } = await setup("story");
  backdrop(ctx, W, H);
  const { tiers, more, unique } = lineupTiers(w);
  ctx.textAlign = "center";
  ctx.fillStyle = ICE;
  ctx.font = `400 26px ${kicker}`;
  spaced(ctx, `AFTERSET / ${w.year}`, W / 2, 170, 6);
  ctx.fillStyle = INK;
  const heading = `YOUR ${w.year} LINEUP`;
  ctx.font = `800 ${fit(ctx, heading, 800, display, 84, W - 200)}px ${display}`;
  ctx.fillText(heading, W / 2, 290);

  const maxW = W - 160, X0 = 80, top = 400, bottom = H - 250;
  const gap = maxW * LINEUP_COL_GAP, tierGap = 64;
  const fontOf = (t: LineupTier, size: number) => `${t.rel >= 0.95 ? 800 : 700} ${size}px ${display}`;
  const markFont = (size: number) => `800 ${Math.max(16, Math.round(size * 0.42))}px ${sans}`;
  const markW = (mark: string, size: number) => {
    if (!mark) return 0;
    const f = ctx.font;
    ctx.font = markFont(size);
    const wd = ctx.measureText(mark).width + size * 0.12;
    ctx.font = f;
    return wd;
  };
  type Placed = { lines: string[]; mark: string };
  const plan = (base: number) => {
    let h = 0, prev = Infinity;
    const blocks = tiers.map((t) => {
      const target = Math.min(base * t.rel, prev * LINEUP_STEP);
      const words = (a: LineupArtist) => a.artist.name.toUpperCase().split(/\s+/).filter(Boolean);
      const colOf = (cols: number) => (maxW - gap * (cols - 1)) / cols;
      // Shrink the whole tier until its longest single word (with any mark) fits a column: names break between words, never inside one
      const fitAt = (cols: number) => {
        let size = target;
        for (let i = 0; i < 60; i++) {
          ctx.font = fontOf(t, size);
          const widest = Math.max(...t.artists.map((a) => {
            const ws = words(a), mark = lineupMark(t, a);
            return Math.max(...ws.map((wd, j) => ctx.measureText(wd).width + (j === ws.length - 1 ? markW(mark, size) : 0)));
          }));
          if (widest <= colOf(cols)) break;
          size *= 0.95;
        }
        return size;
      };
      const chosen = lineupFit(target, t.cols, fitAt);
      const size = chosen.size, cols = chosen.cols, colW = colOf(cols);
      prev = size;
      ctx.font = fontOf(t, size);
      const space = ctx.measureText(" ").width;
      const placed: Placed[] = t.artists.map((a) => {
        const ws = words(a), mark = lineupMark(t, a);
        const widths = ws.map((wd, j) => ctx.measureText(wd).width + (j === ws.length - 1 ? markW(mark, size) : 0));
        const wrap = (limit: number) => {
          const lines: string[] = [];
          let line = "", lw = 0;
          ws.forEach((wd, j) => {
            if (line && lw + space + widths[j] > limit) {
              lines.push(line);
              line = wd;
              lw = widths[j];
            } else {
              lw += (line ? space : 0) + widths[j];
              line = line ? `${line} ${wd}` : wd;
            }
          });
          if (line) lines.push(line);
          return lines;
        };
        // Balanced like the slide's text-wrap: balance — the narrowest width that keeps the same number of lines
        const lines = wrap(colW);
        let lo = Math.max(...widths), hi = colW;
        for (let i = 0; i < 12 && lines.length > 1; i++) {
          const mid = (lo + hi) / 2;
          if (wrap(mid).length === lines.length) hi = mid;
          else lo = mid;
        }
        return { lines: lines.length > 1 ? wrap(hi) : lines, mark };
      });
      const lh = Math.round(size * 1.1), rowGap = Math.round(size * 0.32);
      const rows: Placed[][] = [];
      for (let i = 0; i < placed.length; i += cols) rows.push(placed.slice(i, i + cols));
      const rowH = rows.map((r) => Math.max(...r.map((p) => p.lines.length)) * lh);
      const cap = t.caption ? 48 : 0;
      const bh = rowH.reduce((s2, x) => s2 + x, 0) + rowGap * (rows.length - 1) + cap;
      h += bh;
      return { t, size, colW, rows, rowH, lh, rowGap, cap, bh };
    });
    h += tierGap * (blocks.length - 1);
    return { blocks, h };
  };
  let base = maxW * LINEUP_BASE, laid = plan(base);
  while (laid.h > bottom - top && base > 20) laid = plan((base *= 0.95));
  let y = top + Math.max(0, (bottom - top - laid.h) / 2);
  laid.blocks.forEach((b, bi) => {
    const colour = b.t.rel >= 0.65 ? INK : SOFT;
    b.rows.forEach((row, ri) => {
      const rowW = row.length * b.colW + (row.length - 1) * gap;
      row.forEach((p, ci) => {
        const cx = X0 + (maxW - rowW) / 2 + ci * (b.colW + gap) + b.colW / 2;
        p.lines.forEach((ln, li) => {
          const base2 = y + b.size * 0.92 + li * b.lh;
          ctx.font = fontOf(b.t, b.size);
          const last = li === p.lines.length - 1 && !!p.mark;
          const lw = ctx.measureText(ln).width + (last ? markW(p.mark, b.size) : 0);
          ctx.textAlign = "left";
          ctx.fillStyle = colour;
          ctx.fillText(ln, cx - lw / 2, base2);
          if (last) {
            ctx.fillStyle = ICE;
            ctx.font = markFont(b.size);
            ctx.fillText(p.mark, cx - lw / 2 + lw - markW(p.mark, b.size) + b.size * 0.12, base2 - b.size * 0.4);
          }
        });
      });
      y += b.rowH[ri] + (ri < b.rows.length - 1 ? b.rowGap : 0);
    });
    ctx.textAlign = "center";
    if (b.cap) {
      ctx.fillStyle = ICE;
      ctx.font = `800 24px ${sans}`;
      spaced(ctx, b.t.caption!.toUpperCase(), W / 2, y + 34, 4);
      y += b.cap;
    }
    if (bi < laid.blocks.length - 1) {
      // A short hairline between tiers, at the same spacing every time
      ctx.fillStyle = "rgba(184,238,239,.35)";
      ctx.fillRect(W / 2 - 28, y + tierGap / 2, 56, 2);
    }
    y += tierGap;
  });
  ctx.textAlign = "center";
  ctx.fillStyle = SOFT;
  ctx.font = `800 26px ${sans}`;
  const foot = [more > 0 ? `+ ${more} MORE ${more === 1 ? "ARTIST" : "ARTISTS"}` : "", `${unique} ${unique === 1 ? "ARTIST" : "ARTISTS"} SEEN LIVE`].filter(Boolean).join("   ·   ");
  spaced(ctx, foot, W / 2, H - 180, 3);
  brand(ctx, sans, W / 2, H - 90, ICE, "center");
  return done(c);
}

/** Top genres: a Swiss editorial ranking, red on paper. Ranks and genre names only. */
export async function genrePoster(w: YearlyWrappedData): Promise<Blob> {
  const { c, ctx, W, H, sans, display, kicker } = await setup("story");
  const RED = "#B3262E", X = 96, maxW = W - X * 2;
  ctx.fillStyle = "#F8F7F3";
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = RED;
  ctx.textAlign = "left";
  ctx.font = `800 24px ${sans}`;
  ctx.fillText(`AFTERSET / ${w.year}`, X, 200);
  ctx.font = `800 132px ${display}`;
  ctx.fillText("YOUR TOP", X, 400);
  ctx.fillText("GENRES.", X, 540);
  ctx.fillRect(X, 640, maxW, 3);
  const top = w.topGenres ?? [];
  const nameX = X + 130, nameW = W - X - nameX;
  let y = 640;
  top.forEach((g, i) => {
    const weight = i === 0 ? 800 : 600;
    const name = g.genre.toUpperCase();
    // Shrink to fit; a name that still won't fit on one line wraps at its spaces
    const size = fit(ctx, name, weight, display, i === 0 ? 92 : 76, nameW, 44);
    ctx.font = `${weight} ${size}px ${display}`;
    const lines: string[] = [];
    for (const word of name.split(" ")) {
      const last = lines[lines.length - 1];
      if (last && ctx.measureText(`${last} ${word}`).width <= nameW) lines[lines.length - 1] = `${last} ${word}`;
      else lines.push(word);
    }
    const lh = size * 1.08, rowH = Math.max(190, lines.length * lh + 90);
    const base = y + (rowH - lines.length * lh) / 2 + size * 0.8;
    lines.forEach((l, k) => ctx.fillText(l, nameX, base + k * lh));
    ctx.font = `400 30px ${kicker}`;
    ctx.fillText(String(i + 1).padStart(2, "0"), X, base);
    y += rowH;
    ctx.globalAlpha = 0.4;
    ctx.fillRect(X, y, maxW, 2);
    ctx.globalAlpha = 1;
  });
  brand(ctx, sans, X, H - 110, RED, "left");
  return done(c);
}

/** A Music DNA score in words, or null when there's no data to judge by. Shared with the slide. */
export function dnaLevel(d: { value: number; available: boolean }): "Low" | "Moderate" | "High" | "Very High" | null {
  if (!d.available) return null;
  return d.value < 0.25 ? "Low" : d.value < 0.5 ? "Moderate" : d.value < 0.75 ? "High" : "Very High";
}

export async function dnaPoster(w: YearlyWrappedData): Promise<Blob> {
  const { c, ctx, W, H, sans, display, kicker } = await setup("story");
  backdrop(ctx, W, H);
  const dna: Dna = w.dna;
  ctx.fillStyle = ICE;
  ctx.font = `400 26px ${kicker}`;
  ctx.fillText(`YOUR ${w.year} MUSIC DNA`, 70, 150);
  // The fingerprint, exactly as the slide settles (progress 1)
  const art = 900;
  drawFingerprint(ctx, buildFingerprint(scoresFrom(dna.dimensions)), W / 2, 200 + art / 2, art, 1);
  ctx.fillStyle = INK;
  const name = (dna.archetype?.name ?? "Still forming").toUpperCase();
  ctx.font = `800 ${fit(ctx, name, 800, display, 96, W - 140, 24)}px ${display}`;
  ctx.fillText(name, 68, 1250);
  if (dna.archetype) {
    ctx.fillStyle = SOFT;
    ctx.font = `700 36px ${sans}`;
    ctx.fillText(dna.archetype.tagline, 70, 1312);
  }
  // Five bars: length from the score, no numbers or words
  const bx = 70, bw = W - 140;
  dna.dimensions.forEach((d, i) => {
    const y = 1420 + i * 66;
    const level = dnaLevel(d);
    ctx.textAlign = "left";
    ctx.fillStyle = SOFT;
    ctx.font = `400 22px ${kicker}`;
    ctx.fillText(d.label.toUpperCase(), bx, y);
    if (!level) {
      // No data: a dotted track, so it never reads as a low score
      ctx.fillStyle = "rgba(240,245,244,.3)";
      for (let x = bx; x < bx + bw; x += 14) ctx.fillRect(x, y + 18, 5, 5);
      return;
    }
    ctx.fillStyle = "rgba(240,245,244,.14)";
    ctx.fillRect(bx, y + 18, bw, 5);
    {
      ctx.fillStyle = ICE;
      ctx.fillRect(bx, y + 18, Math.max(10, bw * d.value), 5);
    }
  });
  ctx.textAlign = "left";
  if (!dna.ready) {
    ctx.fillStyle = SOFT;
    ctx.font = `700 28px ${sans}`;
    ctx.fillText(`Based on ${w.shows} ${w.shows === 1 ? "show" : "shows"}: too few to call a type yet.`, 70, 1760);
  }
  brand(ctx, sans, 72, H - 90);
  return done(c);
}

/** The rows of the final poster. Shared with the slide. */
export function summaryRows(w: YearlyWrappedData): [string, string][] {
  const f = w.facts;
  const top = w.lineup[0];
  const label = (n: number, one: string, many: string) => (n === 1 ? one : many);
  return [
    [label(w.shows, "Show", "Shows"), String(w.shows)],
    [label(f.artists.length, "Unique artist", "Unique artists"), String(f.artists.length)],
    // Only a clear leader: seen at more shows than every other artist this year, and more than once
    ...(top && top.count >= 2 && top.count > (w.lineup[1]?.count ?? 0) ? [["Most seen", `${top.artist.name} ×${top.count}`] as [string, string]] : []),
    ...(w.topGenres ? [["Top genre", w.topGenres[0].genre] as [string, string]] : []),
    [label(f.cities.length, "City", "Cities"), String(f.cities.length)],
    ...(w.festivals.length ? [[label(w.festivals.length, "Festival", "Festivals"), String(w.festivals.length)] as [string, string]] : []),
    // Short month names when two months tie, so "Nov & Dec" fits its column
    ...(w.months ? [[w.months.busiest.length > 1 ? "Busiest months" : "Busiest month", w.months.busiest.length > 2 ? `${w.months.busiest.length} tied` : w.months.busiest.length === 2 ? w.months.busiest.map((m) => MONTHS_LONG[m].slice(0, 3)).join(" & ") : MONTHS_LONG[w.months.busiest[0]]] as [string, string]] : []),
  ];
}

export async function summaryPoster(w: YearlyWrappedData, username: string, format: PosterFormat): Promise<Blob> {
  const { c, ctx, W, H, sans, display, kicker } = await setup(format);
  backdrop(ctx, W, H);
  const sq = format === "square";
  ctx.fillStyle = ICE;
  ctx.font = `400 ${sq ? 20 : 26}px ${kicker}`;
  ctx.fillText("AFTERSET WRAPPED", 70, sq ? 92 : 150);
  ctx.fillStyle = INK;
  ctx.font = `800 ${fit(ctx, String(w.year), 800, display, sq ? 150 : 210, W - 140)}px ${display}`;
  ctx.fillText(String(w.year), 66, sq ? 270 : 420);
  ctx.font = `600 ${sq ? 26 : 34}px ${display}`;
  ctx.fillText("A YEAR WORTH REMEMBERING.", 70, sq ? 330 : 510);
  const persona = w.dna.ready && w.dna.archetype ? w.dna.archetype.name.toUpperCase() : `${w.shows} ${w.shows === 1 ? "NIGHT" : "NIGHTS"} OUT`;
  ctx.fillStyle = ICE;
  ctx.font = `800 ${fit(ctx, persona, 800, display, sq ? 48 : 70, W - 140, 22)}px ${display}`;
  ctx.fillText(persona, 68, sq ? 410 : 630);
  const rows = summaryRows(w);
  const colW = (W - 140) / 2;
  const startY = sq ? 478 : 760, rowH = sq ? 138 : 205;
  rows.forEach(([k, v], i) => {
    const x = 70 + (i % 2) * colW, y = startY + Math.floor(i / 2) * rowH;
    ctx.fillStyle = SOFT;
    ctx.font = `700 ${sq ? 22 : 28}px ${sans}`;
    ctx.fillText(k.toUpperCase(), x, y);
    ctx.fillStyle = INK;
    const size = fit(ctx, v, 800, sans, sq ? 64 : 88, colW - 30, 26);
    ctx.font = `800 ${size}px ${sans}`;
    ctx.fillText(v, x, y + size + 6);
  });
  ctx.fillStyle = SOFT;
  ctx.font = `700 ${sq ? 24 : 30}px ${sans}`;
  ctx.fillText(`@${username}`, 70, H - (sq ? 60 : 90));
  ctx.fillStyle = ICE;
  ctx.textAlign = "right";
  ctx.font = `800 ${sq ? 28 : 34}px ${sans}`;
  ctx.fillText("AFTERSET.", W - 70, H - (sq ? 60 : 90));
  ctx.textAlign = "left";
  return done(c);
}
