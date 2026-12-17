"use client";

/**
 * Form pieces shared by "Log a show" and "Edit entry", so both read as one form:
 * small uppercase labels, segmented choices, a tap-to-rate star row, name chips and
 * a photo strip. Styles follow the Figma kit (field, light, dark).
 */
import { useId, useState, type KeyboardEvent, type ReactNode } from "react";
import { fileToDataUrl } from "@/lib/util";

export const fieldLabel = "font-strong text-[11px] font-bold tracking-[.08em] text-muted uppercase";
export const hint = "font-regular font-normal normal-case tracking-normal text-muted";
export const input = "min-h-11 w-full rounded-lg border border-[#22303f] bg-[#121e2b] px-3.5 text-sm text-ink outline-offset-[-2px] placeholder:text-[#6f8090] transition-colors hover:border-[#2f4256] focus:border-[#b8eeef80]";

export function Label({ htmlFor, children, optional }: { htmlFor?: string; children: ReactNode; optional?: boolean }) {
  return (
    <label htmlFor={htmlFor} className={fieldLabel}>
      {children}
      {optional && <span className={`${hint} ms-1.5 text-[11px]`}>Optional</span>}
    </label>
  );
}

/** A labelled field: label above, control below. */
export function FieldBox({ label, optional, htmlFor, children, className = "" }: { label: ReactNode; optional?: boolean; htmlFor?: string; children: ReactNode; className?: string }) {
  return (
    <div className={`grid content-start gap-1.5 ${className}`}>
      <Label htmlFor={htmlFor} optional={optional}>{label}</Label>
      {children}
    </div>
  );
}

/** A titled group inside a form. */
export function FormSection({ title, children, aside }: { title: string; children: ReactNode; aside?: ReactNode }) {
  return (
    <section className="grid gap-4 border-t border-[#22303f] pt-5">
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="font-heavy text-[16px] font-extrabold tracking-[-.02em]">{title}</h3>
        {aside}
      </div>
      {children}
    </section>
  );
}

/** Two or three choices as one pill control (a radio group). */
export function Segmented<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: { value: T; label: string; disabled?: boolean }[]; onChange: (v: T) => void }) {
  const move = (e: KeyboardEvent, i: number) => {
    const step = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    for (let k = 1; k <= options.length; k++) {
      const next = options[(i + step * k + options.length * k) % options.length];
      if (!next.disabled) {
        onChange(next.value);
        (e.currentTarget.parentElement?.querySelector(`[data-v="${next.value}"]`) as HTMLElement | null)?.focus();
        return;
      }
    }
  };
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex rounded-full bg-[#121e2b] p-1 ring-1 ring-[#22303f]">
      {options.map((o, i) => {
        const on = o.value === value;
        return (
          <button key={o.value} type="button" role="radio" aria-checked={on} data-v={o.value} tabIndex={on ? 0 : -1} disabled={o.disabled}
            onClick={() => onChange(o.value)} onKeyDown={(e) => move(e, i)}
            className={`min-h-9 cursor-pointer rounded-full px-4 font-strong text-[13px] font-bold transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${on ? "bg-[#b8eeef] text-[#101924]" : "text-muted hover:text-ink"}`}>
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

const STAR = "M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.3 1.3-6.6-4.9-4.6 6.6-.8z";

/** Tap a star to rate; tap its left half for a half star; tap the same rating again to clear. Arrow keys step by half a star. */
export function StarPicker({ value, onChange, label = "Rating", size = 30 }: { value?: number; onChange: (v: number | undefined) => void; label?: string; size?: number }) {
  const [hover, setHover] = useState<number | null>(null);
  const id = useId();
  const shown = hover ?? value ?? 0;
  const set = (v: number) => onChange(v === value ? undefined : v);
  const keys = (e: KeyboardEvent) => {
    const cur = value ?? 0;
    if (e.key === "ArrowRight" || e.key === "ArrowUp") { e.preventDefault(); onChange(Math.min(5, cur + 0.5)); }
    else if (e.key === "ArrowLeft" || e.key === "ArrowDown") { e.preventDefault(); onChange(cur - 0.5 <= 0 ? undefined : cur - 0.5); }
    else if (e.key === "Backspace" || e.key === "Delete" || e.key === "0") { e.preventDefault(); onChange(undefined); }
  };
  const words = value ? `${value} out of 5 stars` : "Not rated";
  return (
    <div className="flex items-center gap-3">
      <div role="slider" tabIndex={0} aria-label={label} aria-valuemin={0} aria-valuemax={5} aria-valuenow={value ?? 0} aria-valuetext={words}
        onKeyDown={keys} onMouseLeave={() => setHover(null)} className="flex rounded-md outline-offset-4">
        {[1, 2, 3, 4, 5].map((n) => {
          const fill = shown >= n ? 1 : shown >= n - 0.5 ? 0.5 : 0;
          return (
            <span key={n} className="relative" style={{ width: size + 4, height: size }}>
              <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" className="absolute top-0 left-0.5">
                <defs><clipPath id={`${id}-${n}`}><rect x="0" y="0" width={24 * fill} height="24" /></clipPath></defs>
                <path d={STAR} fill="none" stroke={fill ? "#b8eeef" : "#3a4c5e"} strokeWidth="1.5" strokeLinejoin="round" />
                {fill > 0 && <path d={STAR} fill="#b8eeef" clipPath={`url(#${id}-${n})`} />}
              </svg>
              <button type="button" tabIndex={-1} aria-hidden="true" className="absolute inset-y-0 left-0 w-1/2 cursor-pointer" onMouseEnter={() => setHover(n - 0.5)} onClick={() => set(n - 0.5)} />
              <button type="button" tabIndex={-1} aria-hidden="true" className="absolute inset-y-0 right-0 w-1/2 cursor-pointer" onMouseEnter={() => setHover(n)} onClick={() => set(n)} />
            </span>
          );
        })}
      </div>
      <span className="min-w-[64px] text-[12px] text-muted" aria-hidden="true">{shown ? `${String(shown).replace(".5", "½")} / 5` : "Tap to rate"}</span>
    </div>
  );
}

/** A heart toggle for "one of my favourites". */
export function HeartToggle({ on, onChange }: { on: boolean; onChange: (v: boolean) => void }) {
  return (
    <button type="button" aria-pressed={on} onClick={() => onChange(!on)}
      className={`inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-full px-3.5 font-strong text-[12px] font-bold ring-1 transition-colors ${on ? "bg-[#f6dde9] text-[#2b2130] ring-[#f6dde9]" : "text-muted ring-[#2b3a4a] hover:text-ink"}`}>
      <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M12 20.5s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.6a4.3 4.3 0 0 1 7.5 2.7c0 5.6-7.5 10.2-7.5 10.2z" fill={on ? "#c2416d" : "none"} stroke={on ? "#c2416d" : "currentColor"} strokeWidth="1.7" strokeLinejoin="round" /></svg>
      {on ? "Favourite" : "Add to favourites"}
    </button>
  );
}

/** Names as chips: type and press Enter or a comma to add; suggestions come from a datalist. */
export function NameChips({ id, values, onChange, suggestions = [], placeholder = "Add a name" }: { id: string; values: string[]; onChange: (v: string[]) => void; suggestions?: string[]; placeholder?: string }) {
  const [text, setText] = useState("");
  const add = (raw: string) => {
    const names = raw.split(",").map((s) => s.trim()).filter(Boolean);
    const next = [...values];
    for (const n of names) if (!next.some((v) => v.toLowerCase() === n.toLowerCase())) next.push(n);
    onChange(next);
    setText("");
  };
  return (
    <div className={`${input} flex flex-wrap items-center gap-1.5 py-1.5 has-[:focus-visible]:border-[#b8eeef80]`}>
      {values.map((v) => (
        <span key={v} className="inline-flex min-h-8 items-center gap-0.5 rounded-full bg-[#22303f] ps-3 pe-0.5 text-[13px]">
          {v}
          <button type="button" className="grid size-7 cursor-pointer place-items-center rounded-full text-[15px] text-muted hover:bg-[#2d3d4e] hover:text-ink" aria-label={`Remove ${v}`} onClick={() => onChange(values.filter((x) => x !== v))}>×</button>
        </span>
      ))}
      <input id={id} value={text} list={`${id}-list`} placeholder={values.length ? "" : placeholder} autoComplete="off" maxLength={80}
        className="min-h-8 min-w-[120px] flex-1 bg-transparent text-sm outline-none placeholder:text-[#6f8090]"
        onChange={(e) => (e.target.value.endsWith(",") ? add(e.target.value) : setText(e.target.value))}
        onKeyDown={(e) => {
          if (e.key === "Enter" && text.trim()) { e.preventDefault(); add(text); }
          else if (e.key === "Backspace" && !text && values.length) onChange(values.slice(0, -1));
        }}
        onBlur={() => text.trim() && add(text)} />
      <datalist id={`${id}-list`}>{suggestions.filter((s) => !values.includes(s)).map((s) => <option key={s} value={s} />)}</datalist>
    </div>
  );
}

/** Photo thumbnails with an "add" tile; files become data URLs. */
export function PhotoStrip({ value, onChange, max, label = "Add photos" }: { value: string[]; onChange: (v: string[]) => void; max: number; label?: string }) {
  const add = async (files: FileList | null) => {
    if (!files) return;
    const urls = await Promise.all([...files].filter((f) => f.type.startsWith("image/")).slice(0, max - value.length).map((f) => fileToDataUrl(f)));
    onChange([...value, ...urls].slice(0, max));
  };
  return (
    <ul className="flex flex-wrap gap-2.5">
      {value.map((src, i) => (
        <li key={i} className="relative">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={src} alt={`Photo ${i + 1}`} className="size-[84px] rounded-[10px] object-cover" />
          <button type="button" aria-label={`Remove photo ${i + 1}`} onClick={() => onChange(value.filter((_, j) => j !== i))}
            className="absolute -top-2 -right-2 grid size-7 cursor-pointer place-items-center rounded-full bg-[#252027] text-[14px] ring-2 ring-panel hover:bg-[#342a38]">×</button>
        </li>
      ))}
      {value.length < max && (
        <li>
          <label className="grid size-[84px] cursor-pointer place-items-center rounded-[10px] border border-dashed border-[#3a4c5e] text-center text-[11px] leading-tight text-muted transition-colors hover:border-[#b8eeef80] hover:text-ink has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-[#b8eeef]">
            <span><span aria-hidden="true" className="block text-[22px] leading-none">+</span>{label}</span>
            <input type="file" accept="image/*" multiple className="sr-only" onChange={(e) => { void add(e.target.files); e.target.value = ""; }} />
          </label>
        </li>
      )}
    </ul>
  );
}
