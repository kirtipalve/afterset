/**
 * Wrapped exports: the settled state of a slide, drawn on a canvas at full resolution, with no
 * player controls. Drawing directly (rather than screenshotting the DOM) gives the same image in
 * every browser and handles remote photos: they load with CORS, and a photo that can't be read
 * is left out rather than breaking the image.
 */
import type { Dna } from "./insights";
import type { WrappedPhoto, YearlyWrappedData } from "./wrapped";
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
  return { sans: `${v("--font-manrope") || "system-ui"}, system-ui, sans-serif`, serif: `${v("--font-serif") || "Georgia"}, Georgia, serif` };
}

async function setup(format: PosterFormat) {
  const [W, H] = SIZE[format];
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const ctx = c.getContext("2d")!;
  await document.fonts?.ready;
  return { c, ctx, W, H, ...fonts() };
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
function cover(ctx: CanvasRenderingContext2D, img: HTMLImageElement, x: number, y: number, w: number, h: number) {
  const r = Math.max(w / img.naturalWidth, h / img.naturalHeight);
  const sw = w / r, sh = h / r;
  ctx.drawImage(img, (img.naturalWidth - sw) / 2, (img.naturalHeight - sh) / 2, sw, sh, x, y, w, h);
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

/** The grid a contact sheet uses for n photos: columns, rows. Shared with the slide. */
export function sheetGrid(n: number, portrait = false): { cols: number; rows: number } {
  const cols = portrait ? (n <= 4 ? 2 : n <= 9 ? 3 : 4) : n <= 2 ? 1 : n <= 6 ? 2 : n <= 12 ? 3 : 4;
  return { cols, rows: Math.ceil(n / cols) };
}

async function images(photos: WrappedPhoto[]) {
  const imgs = await Promise.all(photos.map((p) => loadImage(p.url)));
  const ok = imgs.filter((i): i is HTMLImageElement => !!i);
  if (!ok.length) throw new Error("Your photos couldn’t be loaded for the image.");
  return ok;
}

/* ------------------------------------------------------------------ posters */

export async function crowdPoster(w: YearlyWrappedData): Promise<Blob> {
  const { c, ctx, W, H, sans } = await setup("story");
  const imgs = await images(w.crowd!.photos);
  ctx.fillStyle = "#0b1118";
  ctx.fillRect(0, 0, W, H);
  // Film-strip sheet
  const pad = 56, top = 120, bottom = 1480;
  const { cols, rows } = sheetGrid(imgs.length);
  const gut = 10, labelH = 26;
  const cw = (W - pad * 2 - gut * (cols - 1)) / cols;
  const ch = Math.min(cw * (2 / 3), (bottom - top - rows * labelH - gut * (rows - 1)) / rows);
  const sheetH = rows * (ch + labelH) + gut * (rows - 1);
  const y0 = top + (bottom - top - sheetH) / 2;
  ctx.fillStyle = "#151c25";
  ctx.fillRect(pad - 24, y0 - 40, W - pad * 2 + 48, sheetH + 80);
  ctx.fillStyle = "#0b1118";
  for (let x = pad; x < W - pad; x += 34) {
    ctx.fillRect(x, y0 - 30, 16, 12);
    ctx.fillRect(x, y0 + sheetH + 18, 16, 12);
  }
  imgs.forEach((img, i) => {
    const col = i % cols, row = Math.floor(i / cols);
    const x = pad + col * (cw + gut), y = y0 + row * (ch + labelH + gut);
    cover(ctx, img, x, y, cw, ch);
    ctx.fillStyle = "#e8b04a";
    ctx.font = `700 18px ui-monospace, monospace`;
    ctx.fillText(`${i + 1}${i % 2 ? "A" : ""}  ▸`, x + 2, y + ch + 19);
  });
  grain(ctx, W, H, 0.08);
  ctx.fillStyle = INK;
  const head = `${w.year}, IN THE CROWD.`;
  ctx.font = `800 ${fit(ctx, head, 800, sans, 108, W - 140)}px ${sans}`;
  ctx.fillText(head, 70, 1620);
  ctx.fillStyle = SOFT;
  ctx.font = `800 40px ${sans}`;
  ctx.fillText(`${w.shows} ${w.shows === 1 ? "SHOW" : "SHOWS"}. COUNTLESS MEMORIES.`, 72, 1690);
  brand(ctx, sans, 72, H - 90);
  return done(c);
}

export async function fitsPoster(w: YearlyWrappedData): Promise<Blob> {
  const { c, ctx, W, H, sans, serif } = await setup("story");
  const imgs = await images(w.fits!.photos);
  ctx.fillStyle = "#f2efe9";
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = "#101924";
  ctx.font = `700 26px ${sans}`;
  ctx.fillText(`AFTERSET · THE ${w.year} LOOKBOOK`, 70, 110);
  ctx.fillRect(70, 132, W - 140, 2);
  const pad = 70, top = 180, bottom = 1500, gut = 16;
  const { cols, rows } = sheetGrid(imgs.length, true);
  const cw = (W - pad * 2 - gut * (cols - 1)) / cols;
  const ch = Math.min(cw * (4 / 3), (bottom - top - gut * (rows - 1) - rows * 30) / rows);
  const ew = ch * 0.75;
  const totalW = cols * ew + gut * (cols - 1);
  const x0 = (W - totalW) / 2;
  imgs.forEach((img, i) => {
    const col = i % cols, row = Math.floor(i / cols);
    const x = x0 + col * (ew + gut), y = top + row * (ch + 30 + gut);
    cover(ctx, img, x, y, ew, ch);
    ctx.fillStyle = "#101924";
    ctx.font = `700 18px ${sans}`;
    ctx.fillText(`LOOK ${String(i + 1).padStart(2, "0")}`, x, y + ch + 22);
  });
  ctx.fillStyle = "#101924";
  const head = `${w.year}, in fits.`;
  ctx.font = `400 ${fit(ctx, head, 400, serif, 150, W - 140)}px ${serif}`;
  ctx.fillText(head, 66, 1700);
  brand(ctx, sans, 72, H - 90, "#101924");
  return done(c);
}

/** Lineup tiers: the headliner, the next two, then everyone else. Shared with the slide. */
export function lineupTiers(w: YearlyWrappedData) {
  const all = w.lineup.slice(0, 24);
  return { head: all[0], second: all.slice(1, 3), rest: all.slice(3) };
}

export async function lineupPoster(w: YearlyWrappedData, username: string): Promise<Blob> {
  const { c, ctx, W, H, sans } = await setup("story");
  backdrop(ctx, W, H);
  const { head, second, rest } = lineupTiers(w);
  ctx.textAlign = "center";
  ctx.fillStyle = ICE;
  ctx.font = `800 34px ${sans}`;
  ctx.fillText(`@${username.toUpperCase()} PRESENTS`, W / 2, 170);
  ctx.fillStyle = INK;
  ctx.font = `800 150px ${sans}`;
  ctx.fillText(`${w.year}`, W / 2, 330);
  ctx.fillStyle = SOFT;
  ctx.font = `700 30px ${sans}`;
  ctx.fillText(w.repeats ? "THE ARTISTS YOU KEPT COMING BACK TO" : "YOUR LIVE LINEUP", W / 2, 400);
  let y = 620;
  if (head) {
    ctx.fillStyle = INK;
    ctx.font = `800 ${fit(ctx, head.artist.name.toUpperCase(), 800, sans, 160, W - 120)}px ${sans}`;
    ctx.fillText(head.artist.name.toUpperCase(), W / 2, y);
    ctx.fillStyle = ICE;
    ctx.font = `800 40px ${sans}`;
    ctx.fillText(`${head.count} ${head.count === 1 ? "TIME" : "TIMES"}`, W / 2, y + 66);
    y += 220;
  }
  for (const a of second) {
    ctx.fillStyle = INK;
    const t = `${a.artist.name.toUpperCase()}${a.count > 1 ? ` ×${a.count}` : ""}`;
    ctx.font = `800 ${fit(ctx, t, 800, sans, 86, W - 160)}px ${sans}`;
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
  const { c, ctx, W, H, sans } = await setup("story");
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
  ctx.font = `800 ${fit(ctx, head, 800, sans, 92, W - 140)}px ${sans}`;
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
  const { c, ctx, W, H, sans } = await setup("story");
  backdrop(ctx, W, H);
  const dna: Dna = w.dna;
  ctx.fillStyle = ICE;
  ctx.font = `800 34px ${sans}`;
  ctx.fillText(`YOUR ${w.year} MUSIC DNA`, 70, 170);
  ctx.fillStyle = INK;
  const name = (dna.archetype?.name ?? "Still forming").toUpperCase();
  ctx.font = `800 ${fit(ctx, name, 800, sans, 128, W - 140)}px ${sans}`;
  ctx.fillText(name, 66, 310);
  if (dna.archetype) {
    ctx.fillStyle = SOFT;
    ctx.font = `700 38px ${sans}`;
    ctx.fillText(dna.archetype.tagline, 70, 375);
  }
  const S = 820, ox = (W - S) / 2, oy = 470;
  const p = (i: number, v: number) => {
    const [x, y] = axisPoint(i, v);
    return [ox + x * S, oy + y * S] as const;
  };
  ctx.strokeStyle = "rgba(240,245,244,.18)";
  ctx.lineWidth = 2;
  for (const r of [0.25, 0.5, 0.75, 1]) {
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
  ctx.lineWidth = 5;
  ctx.stroke();
  ctx.textAlign = "center";
  dna.dimensions.forEach((d, i) => {
    const [x, y] = p(i, 1.2);
    ctx.fillStyle = INK;
    ctx.font = `800 32px ${sans}`;
    ctx.fillText(d.label.toUpperCase(), x, y);
    ctx.fillStyle = ICE;
    ctx.font = `800 40px ${sans}`;
    ctx.fillText(String(Math.round(d.value * 100)), x, y + 46);
  });
  ctx.textAlign = "left";
  if (!dna.ready) {
    ctx.fillStyle = SOFT;
    ctx.font = `700 32px ${sans}`;
    ctx.fillText(`Based on ${w.shows} ${w.shows === 1 ? "show" : "shows"}: too few to call a type yet.`, 70, 1480);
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
  const { c, ctx, W, H, sans } = await setup(format);
  backdrop(ctx, W, H);
  const sq = format === "square";
  ctx.fillStyle = ICE;
  ctx.font = `800 ${sq ? 26 : 34}px ${sans}`;
  ctx.fillText("AFTERSET WRAPPED", 70, sq ? 92 : 150);
  ctx.fillStyle = INK;
  ctx.font = `800 ${sq ? 190 : 300}px ${sans}`;
  ctx.fillText(String(w.year), sq ? 58 : 52, sq ? 270 : 420);
  const persona = w.dna.ready && w.dna.archetype ? w.dna.archetype.name.toUpperCase() : `${w.shows} ${w.shows === 1 ? "NIGHT" : "NIGHTS"} OUT`;
  ctx.fillStyle = ICE;
  ctx.font = `800 ${fit(ctx, persona, 800, sans, sq ? 64 : 92, W - 140)}px ${sans}`;
  ctx.fillText(persona, 66, sq ? 350 : 540);
  const rows = summaryRows(w);
  const colW = (W - 140) / 2;
  const startY = sq ? 430 : 700, rowH = sq ? 150 : 210;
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
