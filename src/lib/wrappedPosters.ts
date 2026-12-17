/**
 * Wrapped exports: the settled state of a slide, drawn on a canvas at full resolution, with no
 * player controls. Drawing directly (rather than screenshotting the DOM) gives the same image in
 * every browser and handles remote photos: they load with CORS, and a photo that can't be read
 * is left out rather than breaking the image.
 */
import { wrappedDisplay, wrappedKicker, wrappedSerif } from "@/components/figma/wrappedFonts";
import { buildFingerprint, drawFingerprint, scoresFrom } from "./dnaArt";
import type { Dna } from "./insights";
import { crowdCount, type WrappedPhoto, type YearlyWrappedData } from "./wrapped";
import { MONTHS_LONG } from "./util";

export type PosterFormat = "story" | "square";
const SIZE: Record<PosterFormat, [number, number]> = { story: [1080, 1920], square: [1080, 1080] };

const NIGHT = "#101924";
const INK = "#f0f5f4";
const SOFT = "#b7c8d2";
const ICE = "#b8eeef";
export const GENRE_COLOURS = ["#36abab", "#4a72d0", "#7f9f32", "#c4568c", "#d07f35", "#5d6878"];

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

function grain(ctx: CanvasRenderingContext2D, W: number, H: number, alpha = 0.06) {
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
  ctx.fillRect(0, 0, W, H);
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

type Frame = "wide" | "story";
/** The contact sheet's grid. n is always a whole-grid count (see crowdCount). */
export function crowdGrid(n: number, frame: Frame): { cols: number; rows: number } {
  const cols = frame === "wide" ? (n === 4 ? 2 : n <= 3 ? n : n === 12 ? 4 : 3) : n <= 3 ? 1 : n <= 6 ? 2 : 3;
  return { cols, rows: Math.ceil(n / cols) };
}
/** The lookbook's grid: two columns in a 9:16 story, wider rows on a desktop slide. */
export function fitsGrid(n: number, frame: Frame): { cols: number; rows: number } {
  const cols = frame === "wide" ? (n === 4 ? 2 : 3) : 2;
  return { cols, rows: Math.ceil(n / cols) };
}

/**
 * Display grades. The originals are never changed: the slide applies these as CSS filters, the
 * posters as the matching per-pixel grades below.
 */
export const CROWD_GRADE = "saturate(.82) contrast(.96) brightness(1.02)";
export const fitsGrade = (exposure: number) => `brightness(${exposure.toFixed(2)}) sepia(.12) saturate(.9) contrast(.9)`;

/** How much to lift a photo so very dark ones stay visible: 1 (as is) to 1.6. */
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
    return Math.max(1, Math.min(1.6, 0.4 / Math.max(0.05, mean)));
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
      r *= exposure; g *= exposure; b *= exposure;
      const l = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      r = l + (r - l) * 0.88; g = l + (g - l) * 0.88; b = l + (b - l) * 0.88;
      r = (r - 0.5) * 0.9 + 0.5; g = (g - 0.5) * 0.9 + 0.5; b = (b - 0.5) * 0.9 + 0.5;
      // Warmth that grows with brightness, so skin in shadow isn't turned orange
      r += 0.04 * l; g += 0.012 * l; b -= 0.035 * l;
      // Faded blacks
      r = 0.05 + r * 0.95; g = 0.045 + g * 0.955; b = 0.04 + b * 0.96;
      r = shoulder(r); g = shoulder(g); b = shoulder(b);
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

/** Lineup tiers: the headliner, the next two, then everyone else. Shared with the slide. */
export function lineupTiers(w: YearlyWrappedData) {
  const all = w.lineup.slice(0, 24);
  return { head: all[0], second: all.slice(1, 3), rest: all.slice(3) };
}

export async function lineupPoster(w: YearlyWrappedData, username: string): Promise<Blob> {
  const { c, ctx, W, H, sans, display, kicker } = await setup("story");
  backdrop(ctx, W, H);
  const { head, second, rest } = lineupTiers(w);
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
  let y = 620;
  if (head) {
    ctx.fillStyle = INK;
    ctx.font = `800 ${fit(ctx, head.artist.name.toUpperCase(), 800, display, 110, W - 120)}px ${display}`;
    ctx.fillText(head.artist.name.toUpperCase(), W / 2, y);
    ctx.fillStyle = ICE;
    ctx.font = `800 40px ${sans}`;
    ctx.fillText(`${head.count} ${head.count === 1 ? "TIME" : "TIMES"}`, W / 2, y + 66);
    y += 220;
  }
  for (const a of second) {
    ctx.fillStyle = INK;
    const t = `${a.artist.name.toUpperCase()}${a.count > 1 ? ` ×${a.count}` : ""}`;
    ctx.font = `600 ${fit(ctx, t, 600, display, 62, W - 160)}px ${display}`;
    ctx.fillText(t, W / 2, y);
    y += 112;
  }
  if (rest.length) {
    y += 30;
    ctx.fillStyle = SOFT;
    ctx.font = `800 44px ${sans}`;
    let line = "";
    const lines: string[] = [];
    for (const a of rest) {
      const t = a.artist.name.toUpperCase();
      const next = line ? `${line}  ·  ${t}` : t;
      if (ctx.measureText(next).width > W - 160 && line) {
        lines.push(line);
        line = t;
      } else line = next;
    }
    if (line) lines.push(line);
    for (const l of lines.slice(0, 7)) {
      ctx.fillText(l, W / 2, y);
      y += 66;
    }
  }
  brand(ctx, sans, W / 2, H - 90, ICE, "center");
  return done(c);
}

/** Deterministic pseudo-random numbers, so the constellation looks the same every time. */
export function seeded(seed: number) {
  let s = seed % 2147483647 || 1;
  return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
}

/** Cluster centres and dot positions for the genre constellation (0–1 space). Shared with the slide. */
export function constellation(w: YearlyWrappedData, maxDots = 90) {
  const g = w.genres!;
  const slices = [...g.slices.map((s, i) => ({ label: s.genre as string, sets: s.sets, share: s.share, colour: GENRE_COLOURS[i] })), ...(g.others ? [{ label: "Other genres", sets: g.others, share: g.others / g.knownSets, colour: GENRE_COLOURS[5] }] : [])];
  const scale = Math.min(1, maxDots / g.knownSets);
  const centres = [[0.5, 0.42], [0.22, 0.2], [0.78, 0.24], [0.24, 0.72], [0.76, 0.7], [0.5, 0.86]];
  const rand = seeded(w.year * 31 + g.knownSets);
  return slices.map((s, i) => {
    const [cx, cy] = centres[i];
    const n = Math.max(1, Math.round(s.sets * scale));
    const r = 0.05 + 0.16 * Math.sqrt(s.share);
    const dots = Array.from({ length: n }, () => {
      const a = rand() * Math.PI * 2, d = Math.sqrt(rand()) * r;
      return { x: cx + Math.cos(a) * d, y: cy + Math.sin(a) * d * 0.9, from: { x: rand(), y: rand() } };
    });
    return { ...s, cx, cy, r, dots };
  });
}

export async function genrePoster(w: YearlyWrappedData): Promise<Blob> {
  const { c, ctx, W, H, sans, display } = await setup("story");
  backdrop(ctx, W, H);
  const clusters = constellation(w);
  const box = { x: 60, y: 330, w: W - 120, h: 1120 };
  for (const cl of clusters) {
    for (const d of cl.dots) {
      ctx.fillStyle = cl.colour;
      ctx.globalAlpha = 0.9;
      ctx.beginPath();
      ctx.arc(box.x + d.x * box.w, box.y + d.y * box.h, cl === clusters[0] ? 11 : 8, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = INK;
    ctx.textAlign = "center";
    ctx.font = `800 ${cl === clusters[0] ? 44 : 30}px ${sans}`;
    ctx.fillText(cl.label.toUpperCase(), box.x + cl.cx * box.w, box.y + (cl.cy + cl.r) * box.h + 54);
    ctx.fillStyle = SOFT;
    ctx.font = `700 26px ${sans}`;
    ctx.fillText(`${Math.round(cl.share * 100)}%`, box.x + cl.cx * box.w, box.y + (cl.cy + cl.r) * box.h + 90);
  }
  ctx.textAlign = "left";
  ctx.fillStyle = INK;
  const top = w.genres!.slices[0].genre.toUpperCase();
  const head = w.genres!.evenness >= 0.75 ? "YOUR YEAR HAD RANGE." : `${top} HAD YOUR HEART.`;
  ctx.font = `600 ${fit(ctx, head, 600, display, 64, W - 140, 22)}px ${display}`;
  ctx.fillText(head, 70, 200);
  ctx.fillStyle = SOFT;
  ctx.font = `700 28px ${sans}`;
  ctx.fillText(`${w.year} · share of ${w.genres!.knownSets} sets with a known genre`, 72, 258);
  brand(ctx, sans, 72, H - 90);
  return done(c);
}

/** Point on the five-axis fingerprint (0–1 space). Shared with the slide. */
export const axisPoint = (i: number, v: number, n = 5) => {
  const a = -Math.PI / 2 + (i * 2 * Math.PI) / n;
  return [0.5 + Math.cos(a) * 0.36 * v, 0.5 + Math.sin(a) * 0.36 * v] as const;
};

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
  // A small radar with the five scores beside it
  const S = 330, ox = 70, oy = 1390;
  const p = (i: number, v: number) => {
    const [x, y] = axisPoint(i, v);
    return [ox + x * S, oy + y * S] as const;
  };
  ctx.strokeStyle = "rgba(240,245,244,.2)";
  ctx.lineWidth = 2;
  for (const r of [0.5, 1]) {
    ctx.beginPath();
    dna.dimensions.forEach((_, i) => (i ? ctx.lineTo(...p(i, r)) : ctx.moveTo(...p(i, r))));
    ctx.closePath();
    ctx.stroke();
  }
  ctx.beginPath();
  dna.dimensions.forEach((d, i) => (i ? ctx.lineTo(...p(i, Math.max(0.04, d.value))) : ctx.moveTo(...p(i, Math.max(0.04, d.value)))));
  ctx.closePath();
  ctx.fillStyle = "rgba(184,238,239,.25)";
  ctx.fill();
  ctx.strokeStyle = ICE;
  ctx.lineWidth = 4;
  ctx.stroke();
  const lx = 470, lw = W - 70 - lx;
  dna.dimensions.forEach((d, i) => {
    const y = 1420 + i * 62;
    ctx.fillStyle = SOFT;
    ctx.font = `800 28px ${sans}`;
    ctx.textAlign = "left";
    ctx.fillText(d.label.toUpperCase(), lx, y);
    ctx.fillStyle = ICE;
    ctx.font = `800 34px ${sans}`;
    ctx.textAlign = "right";
    ctx.fillText(String(Math.round(d.value * 100)), lx + lw, y);
    ctx.fillStyle = "rgba(240,245,244,.14)";
    ctx.fillRect(lx, y + 16, lw, 2);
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
  return [
    ["Shows", String(w.shows)],
    ["Artists", String(f.artists.length)],
    ...(w.lineup[0] ? [["Most seen", `${w.lineup[0].artist.name}${w.lineup[0].count > 1 ? ` ×${w.lineup[0].count}` : ""}`] as [string, string]] : []),
    ...(w.genres ? [["Top genre", w.genres.slices[0].genre] as [string, string]] : []),
    ["Cities", String(f.cities.length)],
    ...(w.festivals.length ? [["Festivals", String(w.festivals.length)] as [string, string]] : []),
    ...(w.months ? [["Busiest month", w.months.busiest.length > 2 ? `${w.months.busiest.length} months tied` : w.months.busiest.map((m) => MONTHS_LONG[m]).join(" & ")] as [string, string]] : []),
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
