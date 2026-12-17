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
/** Artists seen the same number of times share a tier; level runs from 0 (seen most) to 1. */
export interface LineupTier { count: number; artists: LineupArtist[]; level: number }

/**
 * The lineup poster, shared with the slide: at most 20 names, grouped by how many shows you saw
 * them at. Equal counts get equal billing; when everyone was seen equally there's no headliner.
 */
export function lineupTiers(w: YearlyWrappedData) {
  const shown = w.lineup.slice(0, LINEUP_MAX);
  const tiers: LineupTier[] = [];
  for (const a of shown) {
    const last = tiers[tiers.length - 1];
    if (last && last.count === a.count) last.artists.push(a);
    else tiers.push({ count: a.count, artists: [a], level: 0 });
  }
  tiers.forEach((t, i) => (t.level = tiers.length === 1 ? 1 : i / (tiers.length - 1)));
  return { tiers, equal: tiers.length === 1, more: w.lineup.length - shown.length, unique: w.lineup.length };
}

/** Lineup type size at full scale: bigger for artists seen more; one size for everyone when all are equal. */
export function lineupSize(t: LineupTier, equal: boolean, top: number, bottom: number, even: number) {
  return equal ? even : Math.round(top - (top - bottom) * t.level);
}

export async function lineupPoster(w: YearlyWrappedData, username: string): Promise<Blob> {
  const { c, ctx, W, H, sans, display, kicker } = await setup("story");
  backdrop(ctx, W, H);
  const { tiers, equal, more, unique } = lineupTiers(w);
  ctx.textAlign = "center";
  ctx.fillStyle = ICE;
  ctx.font = `400 26px ${kicker}`;
  ctx.fillText(`@${username.toUpperCase()} PRESENTS`, W / 2, 170);
  ctx.fillStyle = INK;
  ctx.font = `800 120px ${display}`;
  ctx.fillText(`${w.year}`, W / 2, 330);
  ctx.fillStyle = SOFT;
  ctx.font = `700 30px ${sans}`;
  ctx.fillText(w.repeats ? "THE ARTISTS YOU KEPT COMING BACK TO" : "YOUR LIVE LINEUP", W / 2, 400);

  // Lay the tiers out at a scale that fits between the title and the footer; names wrap, never clip
  const maxW = W - 160, top = 490, bottom = H - 250;
  const fontOf = (t: LineupTier, size: number) => `${!equal && t.level === 0 ? 800 : 600} ${size}px ${display}`;
  const caption = (t: LineupTier) => (!equal && t.count > 1 ? `${t.count} TIMES` : "");
  const layout = (scale: number) => {
    let h = 0;
    const blocks = tiers.map((t) => {
      let size = Math.round(lineupSize(t, equal, 112, 46, 58) * scale);
      ctx.font = fontOf(t, size);
      // A single name wider than the page shrinks its whole tier, so ties stay equal
      const widest = Math.max(...t.artists.map((a) => ctx.measureText(a.artist.name.toUpperCase()).width));
      if (widest > maxW) {
        size = Math.floor((size * maxW) / widest);
        ctx.font = fontOf(t, size);
      }
      const lines: string[] = [];
      let line = "";
      for (const a of t.artists) {
        const name = a.artist.name.toUpperCase();
        const next = line ? `${line}  ·  ${name}` : name;
        if (line && ctx.measureText(next).width > maxW) {
          lines.push(line);
          line = name;
        } else line = next;
      }
      if (line) lines.push(line);
      const lh = Math.round(size * 1.18), cap = caption(t) ? 52 : 0;
      const bh = lines.length * lh + cap;
      h += bh;
      return { t, size, lines, lh, cap, bh };
    });
    h += (blocks.length - 1) * 34;
    return { blocks, h };
  };
  let scale = 1, plan = layout(1);
  while (plan.h > bottom - top && scale > 0.3) plan = layout((scale -= 0.04));
  let y = top + Math.max(0, (bottom - top - plan.h) / 2);
  for (const b of plan.blocks) {
    ctx.fillStyle = b.t.level === 0 || equal ? INK : b.t.level < 0.6 ? INK : SOFT;
    ctx.font = fontOf(b.t, b.size);
    b.lines.forEach((l, i) => ctx.fillText(l, W / 2, y + b.size + i * b.lh));
    y += b.lines.length * b.lh;
    if (b.cap) {
      ctx.fillStyle = ICE;
      ctx.font = `800 26px ${sans}`;
      spaced(ctx, caption(b.t), W / 2, y + 30, 4);
    }
    y += b.cap + 34;
  }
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
