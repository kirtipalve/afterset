/**
 * Draws an Instagram Story share card (1080×1920) on a canvas. This avoids a
 * DOM screenshot library and gives the same result in every browser.
 */
export interface CardSpec {
  bg: [string, string];
  fg: string;
  accent: string;
  kicker: string;
  big: string;
  lines?: string[];
  list?: { label: string; value?: string }[];
  footer: string;
}

function cssFont(varName: string, fallback: string) {
  if (typeof window === "undefined") return fallback;
  const v = getComputedStyle(document.documentElement).getPropertyValue(varName).trim();
  return v ? `${v}, ${fallback}` : fallback;
}

function wrap(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let cur = "";
  for (const w of words) {
    const test = cur ? `${cur} ${w}` : w;
    if (ctx.measureText(test).width > maxWidth && cur) {
      lines.push(cur);
      cur = w;
    } else cur = test;
  }
  if (cur) lines.push(cur);
  return lines;
}

/** Shrinks the font until the text fits in at most `maxLines` lines. */
function fitText(ctx: CanvasRenderingContext2D, text: string, family: string, start: number, maxWidth: number, maxLines: number) {
  let size = start;
  let lines: string[] = [];
  while (size > 40) {
    ctx.font = `800 ${size}px ${family}`;
    lines = wrap(ctx, text, maxWidth);
    if (lines.length <= maxLines && lines.every((l) => ctx.measureText(l).width <= maxWidth)) break;
    size -= 8;
  }
  return { size, lines };
}

export async function renderCard(spec: CardSpec): Promise<Blob> {
  const W = 1080;
  const H = 1920;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const ctx = c.getContext("2d")!;
  await document.fonts?.ready;
  const display = cssFont("--font-display", "system-ui, sans-serif");
  const serif = cssFont("--font-serif", "Georgia, serif");
  const mono = cssFont("--font-mono", "ui-monospace, monospace");

  // Background
  const g = ctx.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, spec.bg[0]);
  g.addColorStop(1, spec.bg[1]);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  // Glow blobs
  const blob = (x: number, y: number, r: number, color: string) => {
    const rg = ctx.createRadialGradient(x, y, 0, x, y, r);
    rg.addColorStop(0, color);
    rg.addColorStop(1, "transparent");
    ctx.fillStyle = rg;
    ctx.fillRect(0, 0, W, H);
  };
  ctx.globalAlpha = 0.55;
  blob(W * 0.9, H * 0.12, 520, spec.accent);
  blob(W * 0.05, H * 0.85, 600, spec.accent);
  ctx.globalAlpha = 1;

  // Concentric rings
  ctx.strokeStyle = spec.fg;
  ctx.globalAlpha = 0.08;
  for (let i = 0; i < 8; i++) {
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(W * 0.85, H * 0.18, 80 + i * 70, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  const pad = 90;
  ctx.fillStyle = spec.fg;
  ctx.textBaseline = "alphabetic";

  // Header
  ctx.font = `800 54px ${display}`;
  ctx.fillText("afterset", pad, 150);
  ctx.fillStyle = spec.accent;
  ctx.beginPath();
  ctx.arc(pad + ctx.measureText("afterset").width + 20, 132, 12, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = spec.fg;
  ctx.globalAlpha = 0.75;
  ctx.font = `500 30px ${mono}`;
  ctx.fillText(spec.kicker.toUpperCase(), pad, 420);
  ctx.globalAlpha = 1;

  // Big text
  const { size, lines } = fitText(ctx, spec.big, display, 260, W - pad * 2, 4);
  ctx.font = `800 ${size}px ${display}`;
  let y = 420 + size * 1.0;
  for (const l of lines) {
    ctx.fillText(l, pad, y);
    y += size * 0.9;
  }

  // Serif lines
  y += 40;
  ctx.font = `italic 400 64px ${serif}`;
  for (const t of spec.lines ?? []) {
    for (const l of wrap(ctx, t, W - pad * 2)) {
      ctx.fillText(l, pad, y);
      y += 74;
    }
    y += 10;
  }

  // List
  if (spec.list?.length) {
    y += 30;
    for (const [i, item] of spec.list.entries()) {
      ctx.globalAlpha = 0.25;
      ctx.fillRect(pad, y - 62, W - pad * 2, 2);
      ctx.globalAlpha = 1;
      ctx.font = `500 30px ${mono}`;
      ctx.fillText(String(i + 1).padStart(2, "0"), pad, y);
      ctx.font = `800 58px ${display}`;
      const label = item.label.length > 22 ? item.label.slice(0, 21) + "…" : item.label;
      ctx.fillText(label, pad + 80, y);
      if (item.value) {
        const w = ctx.measureText(item.value).width;
        ctx.fillText(item.value, W - pad - w, y);
      }
      y += 96;
    }
  }

  // Footer
  ctx.globalAlpha = 0.8;
  ctx.font = `500 28px ${mono}`;
  ctx.fillText(spec.footer.toUpperCase(), pad, H - 150);
  ctx.globalAlpha = 0.55;
  ctx.fillText("THE MUSIC ENDS. THE MEMORIES DON'T.", pad, H - 100);
  ctx.globalAlpha = 1;

  return new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error("Could not render card"))), "image/png"));
}

export async function shareOrDownload(blob: Blob, filename: string): Promise<"shared" | "downloaded"> {
  const file = new File([blob], filename, { type: "image/png" });
  const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
  if (nav.canShare?.({ files: [file] }) && /Mobi|Android|iPhone/i.test(navigator.userAgent)) {
    try {
      await navigator.share({ files: [file], title: "My Afterset Wrapped" });
      return "shared";
    } catch {
      /* fall through to download */
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
  return "downloaded";
}
