"use client";

import { animate, motion, useInView, useMotionValue, useTransform } from "framer-motion";
import { Star } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import type { Friend } from "@/lib/types";
import { cn, initials } from "@/lib/util";

/* ------------------------------------------------------------- numbers */

export function AnimatedNumber({ value, className, duration = 1.4, decimals = 0, format }: { value: number; className?: string; duration?: number; decimals?: number; format?: (n: number) => string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, margin: "-40px" });
  const mv = useMotionValue(0);
  const text = useTransform(mv, (v) => (format ? format(v) : v.toLocaleString(undefined, { minimumFractionDigits: decimals, maximumFractionDigits: decimals })));
  useEffect(() => {
    if (!inView) return;
    const c = animate(mv, value, { duration, ease: [0.16, 1, 0.3, 1] });
    return () => c.stop();
  }, [inView, value, duration, mv]);
  return (
    <motion.span ref={ref} className={cn("tabular-nums", className)}>
      {text}
    </motion.span>
  );
}

/* ------------------------------------------------------------- ratings */

export function Stars({ value, size = 14, className }: { value?: number; size?: number; className?: string }) {
  if (!value) return null;
  return (
    <span className={cn("inline-flex items-center gap-0.5", className)} aria-label={`${value} out of 5`}>
      {[1, 2, 3, 4, 5].map((i) => {
        const fill = value >= i ? 1 : value >= i - 0.5 ? 0.5 : 0;
        return (
          <span key={i} className="relative inline-block" style={{ width: size, height: size }}>
            <Star size={size} className="absolute inset-0 text-current opacity-25" strokeWidth={2} />
            {fill > 0 && (
              <span className="absolute inset-0 overflow-hidden" style={{ width: fill === 1 ? size : size / 2 }}>
                <Star size={size} className="fill-current text-current" strokeWidth={2} />
              </span>
            )}
          </span>
        );
      })}
    </span>
  );
}

export function StarInput({ value, onChange, size = 34 }: { value?: number; onChange: (v: number | undefined) => void; size?: number }) {
  const [hover, setHover] = useState<number | null>(null);
  const shown = hover ?? value ?? 0;
  return (
    <div className="flex items-center gap-1" onMouseLeave={() => setHover(null)} role="radiogroup" aria-label="Rating">
      {[1, 2, 3, 4, 5].map((i) => (
        <div key={i} className="relative" style={{ width: size, height: size }}>
          <Star size={size} className={cn("absolute inset-0 transition-colors", shown >= i - 0.5 ? "text-lime" : "text-ink-500")} strokeWidth={1.6} />
          <span className="pointer-events-none absolute inset-0 overflow-hidden transition-all" style={{ width: shown >= i ? size : shown >= i - 0.5 ? size / 2 : 0 }}>
            <Star size={size} className="fill-lime text-lime" strokeWidth={1.6} />
          </span>
          {[i - 0.5, i].map((v, k) => (
            <button
              key={v}
              type="button"
              aria-label={`${v} stars`}
              className={cn("absolute inset-y-0 w-1/2", k === 0 ? "left-0" : "right-0")}
              onMouseEnter={() => setHover(v)}
              onClick={() => onChange(value === v ? undefined : v)}
            />
          ))}
        </div>
      ))}
      <span className="ml-2 font-mono text-sm text-ink-300">{shown ? shown.toFixed(1) : "–"}</span>
    </div>
  );
}

/* ------------------------------------------------------------- decoration */

export function Sticker({ children, color = "lime", rotate = -4, className }: { children: ReactNode; color?: "lime" | "pink" | "lavender" | "cobalt" | "cream" | "tangerine"; rotate?: number; className?: string }) {
  const bg = { lime: "bg-lime text-ink", pink: "bg-pink text-ink", lavender: "bg-lavender text-ink", cobalt: "bg-cobalt text-cream", cream: "bg-cream text-ink", tangerine: "bg-tangerine text-ink" }[color];
  return (
    <span className={cn("inline-block whitespace-nowrap rounded-full px-3 py-1 font-display text-xs font-extrabold uppercase tracking-wide shadow-[0_6px_20px_-6px_rgba(0,0,0,.6)]", bg, className)} style={{ transform: `rotate(${rotate}deg)` }}>
      {children}
    </span>
  );
}

export function Marquee({ items, className }: { items: string[]; className?: string }) {
  const row = [...items, ...items];
  return (
    <div className={cn("relative overflow-hidden whitespace-nowrap", className)} aria-hidden>
      <div className="inline-flex animate-marquee gap-8">
        {row.map((t, i) => (
          <span key={i} className="inline-flex items-center gap-8">
            {t}
            <span className="text-[0.6em] opacity-70">✦</span>
          </span>
        ))}
      </div>
    </div>
  );
}

export function EstBadge({ className }: { className?: string }) {
  return (
    <span title="Estimate based on typical set lengths and straight-line distance from your home city" className={cn("inline-flex items-center rounded-sm border border-current px-1 font-mono text-[10px] uppercase leading-4 tracking-wider opacity-70", className)}>
      est.
    </span>
  );
}

export function Kicker({ children, className }: { children: ReactNode; className?: string }) {
  // Only apply the default grey when the caller hasn't chosen a colour
  const hasColor = /(^|\s)text-(?!\[)(?!\d)/.test(className ?? "");
  return <div className={cn("font-mono text-[11px] uppercase tracking-[0.22em]", !hasColor && "text-ink-300", className)}>{children}</div>;
}

export function SectionTitle({ kicker, title, action, className }: { kicker?: string; title: ReactNode; action?: ReactNode; className?: string }) {
  return (
    <div className={cn("mb-5 flex items-end justify-between gap-4", className)}>
      <div>
        {kicker && <Kicker className="mb-2">{kicker}</Kicker>}
        <h2 className="font-display text-3xl font-extrabold leading-[0.9] tracking-tight sm:text-5xl">{title}</h2>
      </div>
      {action}
    </div>
  );
}

export function TextLink({ href, children, className }: { href: string; children: ReactNode; className?: string }) {
  return (
    <Link href={href} className={cn("group inline-flex shrink-0 items-center gap-1 font-mono text-xs uppercase tracking-widest text-ink-300 transition hover:text-lime", className)}>
      {children}
      <span className="transition-transform group-hover:translate-x-1">→</span>
    </Link>
  );
}

/* ------------------------------------------------------------- people */

export function Avatar({ name, hue, src, size = 32, className }: { name: string; hue: number; src?: string; size?: number; className?: string }) {
  return (
    <span
      title={name}
      className={cn("inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full font-display font-bold text-ink ring-2 ring-ink", className)}
      style={{ width: size, height: size, fontSize: size * 0.38, background: `linear-gradient(135deg, hsl(${hue} 95% 72%), hsl(${(hue + 50) % 360} 90% 60%))` }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {src ? <img src={src} alt={name} className="h-full w-full object-cover" /> : initials(name)}
    </span>
  );
}

export function FriendStack({ friends, size = 26, max = 4 }: { friends: Friend[]; size?: number; max?: number }) {
  if (!friends.length) return null;
  return (
    <span className="inline-flex items-center">
      {friends.slice(0, max).map((f, i) => (
        <Avatar key={f.id} name={f.name} hue={f.hue} size={size} className={i ? "-ml-2" : ""} />
      ))}
      {friends.length > max && <span className="ml-1 font-mono text-xs text-ink-300">+{friends.length - max}</span>}
    </span>
  );
}

/* ------------------------------------------------------------- controls */

export function Chip({ active, onClick, children, className }: { active?: boolean; onClick?: () => void; children: ReactNode; className?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "shrink-0 rounded-full border px-3.5 py-1.5 text-sm font-semibold transition active:scale-95",
        active ? "border-lime bg-lime text-ink" : "border-ink-500 text-cream/80 hover:border-cream/60 hover:text-cream",
        className,
      )}
    >
      {children}
    </button>
  );
}

export function Btn({
  children,
  onClick,
  href,
  variant = "lime",
  className,
  type = "button",
  disabled,
}: {
  children: ReactNode;
  onClick?: () => void;
  href?: string;
  variant?: "lime" | "ghost" | "pink" | "cream" | "lavender";
  className?: string;
  type?: "button" | "submit";
  disabled?: boolean;
}) {
  const cls = cn(
    "inline-flex items-center justify-center gap-2 rounded-full px-5 py-3 font-display text-sm font-extrabold uppercase tracking-wide transition active:scale-[0.97] disabled:opacity-40 disabled:pointer-events-none",
    {
      lime: "bg-lime text-ink hover:shadow-[0_0_0_4px_rgba(212,255,58,.25)]",
      pink: "bg-pink text-ink hover:shadow-[0_0_0_4px_rgba(255,79,163,.25)]",
      lavender: "bg-lavender text-ink hover:shadow-[0_0_0_4px_rgba(185,166,255,.25)]",
      cream: "bg-cream text-ink hover:bg-white",
      ghost: "border border-ink-500 text-cream hover:border-cream",
    }[variant],
    className,
  );
  if (href)
    return (
      <Link href={href} className={cls}>
        {children}
      </Link>
    );
  return (
    <button type={type} onClick={onClick} className={cls} disabled={disabled}>
      {children}
    </button>
  );
}

export function Reveal({ children, delay = 0, className }: { children: ReactNode; delay?: number; className?: string }) {
  return (
    <motion.div initial={{ opacity: 0, y: 24 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: "-60px" }} transition={{ duration: 0.7, delay, ease: [0.16, 1, 0.3, 1] }} className={className}>
      {children}
    </motion.div>
  );
}

export function Empty({ title, body, action }: { title: string; body: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-start gap-4 border border-dashed border-ink-500 p-8">
      <div className="font-display text-3xl font-extrabold">{title}</div>
      <p className="max-w-md text-ink-300">{body}</p>
      {action}
    </div>
  );
}
