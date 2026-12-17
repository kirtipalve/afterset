"use client";

import { largeArtistImage } from "@/lib/artistImage";
import { placeholderArt } from "@/lib/placeholderArt";
import Link from "next/link";
import { useState, type KeyboardEvent, type ReactNode } from "react";
import type { Entry, Library, Photo } from "@/lib/types";
import { cn, hashHue, initials, parseDate } from "@/lib/util";

/* ------------------------------------------------------------------ icons */

const paths = {
  search: <><circle cx="10.5" cy="10.5" r="6.5" /><path d="m15.5 15.5 4.5 4.5" /></>,
  home: <><path d="m3 10 9-7 9 7" /><path d="M5 9v11h14V9M9 20v-6h6v6" /></>,
  book: <><path d="M4 4.5A2.5 2.5 0 0 1 6.5 2H11v18H6.5A2.5 2.5 0 0 0 4 22z" /><path d="M20 4.5A2.5 2.5 0 0 0 17.5 2H13v18h4.5A2.5 2.5 0 0 1 20 22z" /></>,
  list: <><path d="M8 6h13M8 12h13M8 18h13" /><path d="M3 6h.01M3 12h.01M3 18h.01" /></>,
  grid: <><rect x="4" y="4" width="6" height="6" rx="1" /><rect x="14" y="4" width="6" height="6" rx="1" /><rect x="4" y="14" width="6" height="6" rx="1" /><rect x="14" y="14" width="6" height="6" rx="1" /></>,
  user: <><circle cx="12" cy="8" r="4" /><path d="M4 21c.7-4 3.4-6 8-6s7.3 2 8 6" /></>,
  plus: <path d="M12 5v14M5 12h14" />,
  heart: <path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8l1.1 1.1L12 21l7.8-7.5 1.1-1.1a5.5 5.5 0 0 0-.1-7.8Z" />,
  star: <path d={"m12 2.8 2.8 5.7 6.3.9-4.6 4.4 1.1 6.3-5.6-3-5.6 3 1.1-6.3-4.6-4.4 6.3-.9Z"} />,
  chevron: <path d="m9 18 6-6-6-6" />,
  down: <path d="m6 9 6 6 6-6" />,
  close: <path d="m6 6 12 12M18 6 6 18" />,
  check: <path d="m5 12 4 4L19 6" />,
  upload: <><path d="M12 16V4m0 0L7 9m5-5 5 5" /><path d="M4 15v5h16v-5" /></>,
  music: <><path d="M9 18V5l11-2v13" /><circle cx="6" cy="18" r="3" /><circle cx="17" cy="16" r="3" /></>,
  note: <><path d="M5 3h14v18H5z" /><path d="M8 8h8M8 12h8" /></>,
  drag: <path d="M8 7h8M8 12h8M8 17h8" />,
  up: <path d="m6 15 6-6 6 6" />,
  pin: <><path d="M12 21s-7-6.2-7-12a7 7 0 0 1 14 0c0 5.8-7 12-7 12Z" /><circle cx="12" cy="9" r="2.5" /></>,
  repeat: <><path d="M17 2l4 4-4 4" /><path d="M3 11V9a3 3 0 0 1 3-3h15" /><path d="M7 22l-4-4 4-4" /><path d="M21 13v2a3 3 0 0 1-3 3H3" /></>,
  share: <><path d="M4 12v7a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7" /><path d="M12 3v12M7 8l5-5 5 5" /></>,
  photo: <><rect x="3" y="4" width="18" height="16" rx="2" /><circle cx="9" cy="10" r="2" /><path d="m21 15-4-4L6 20" /></>,
  trash: <><path d="M4 7h16M10 11v6M14 11v6" /><path d="M6 7l1 13h10l1-13M9 7V4h6v3" /></>,
  edit: <><path d="M4 20h4L19 9l-4-4L4 16z" /><path d="m13.5 6.5 4 4" /></>,
  chart: <path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />,
  settings: <><circle cx="12" cy="12" r="3" /><path d="M12 2v3M12 19v3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M2 12h3M19 12h3M4.9 19.1 7 17M17 7l2.1-2.1" /></>,
} as const;

export type IconName = keyof typeof paths;

export function Icon({ name, size = 18, className }: { name: IconName; size?: number; className?: string }) {
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {paths[name]}
    </svg>
  );
}

export function Logo({ href = "/" }: { href?: string }) {
  return (
    <Link href={href} className="logo" aria-label="Afterset home">
      afterset<span>.</span>
    </Link>
  );
}

/* ---------------------------------------------------------------- buttons */

type BtnProps = {
  children?: ReactNode;
  primary?: boolean;
  icon?: IconName;
  href?: string;
  onClick?: () => void;
  type?: "button" | "submit";
  disabled?: boolean;
  className?: string;
  label?: string;
};

/** Pill button. Renders a link when `href` is given. */
export function Btn({ children, primary, icon, href, onClick, type = "button", disabled, className, label }: BtnProps) {
  const cls = cn("ps-btn", primary && "primary", className);
  const inner = (
    <>
      {icon && <Icon name={icon} size={16} />}
      {children}
    </>
  );
  if (href)
    return (
      <Link href={href} className={cls} aria-label={label}>
        {inner}
      </Link>
    );
  return (
    <button type={type} className={cls} onClick={onClick} disabled={disabled} aria-label={label}>
      {inner}
    </button>
  );
}

/* ----------------------------------------------------------------- covers */

const TONES = ["dusk", "rings", "ember", "night", "wine", "sand"];

export const toneFor = (seed: string) => TONES[hashHue(seed) % TONES.length];

const MON = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
export function monoDate(iso: string) {
  const d = parseDate(iso);
  return `${String(d.getDate()).padStart(2, "0")} ${MON[d.getMonth()]} ${d.getFullYear()}`;
}

/** Background style for a photo: an uploaded image, or a crop of the sample contact sheet. */
export function photoStyle(p: Pick<Photo, "url" | "artSeed">): React.CSSProperties {
  if (p.url) return { backgroundImage: `url(${p.url})`, backgroundSize: "cover", backgroundPosition: "center" };
  const i = Math.abs(p.artSeed ?? 0) % 6;
  return { backgroundImage: "url(/images/contact-sheet.jpg)", backgroundSize: "300% 200%", backgroundPosition: `${(i % 3) * 50}% ${i < 3 ? 0 : 100}%` };
}

export function coverPhoto(e: Entry): Photo | undefined {
  if (e.attendance.coverPhotoId) return e.photos.find((p) => p.id === e.attendance.coverPhotoId);
  return e.photos.find((p) => p.url);
}

export type CoverSize = "xs" | "sm" | "md" | "lg";

/**
 * 2:3 poster. Shows, in order: a real poster image (`poster`, shown as-is), a photo
 * (`photo`, with the title over it), or a typographic poster generated from the title.
 */
export function Cover({ title, date, city, photo, poster, size = "md", className, fluid }: { title: string; date?: string; city?: string; photo?: Pick<Photo, "url" | "artSeed">; poster?: string; size?: CoverSize; className?: string; fluid?: boolean }) {
  if (poster)
    return (
      <div className={cn("ps-cover is-poster", size, fluid && "fluid", className)} role="img" aria-label={title}>
        <div className="ps-cover-photo" style={{ backgroundImage: `url(${poster})`, backgroundSize: "cover", backgroundPosition: "center" }} />
      </div>
    );
  return (
    <div className={cn("ps-cover", size, !photo && `tone-${toneFor(title)}`, fluid && "fluid", className)} role="img" aria-label={title}>
      {photo && <div className="ps-cover-photo" style={photoStyle(photo)} />}
      {photo && <div className="ps-cover-shade" />}
      {date && <span className="ps-cover-kicker">{monoDate(date)}</span>}
      <strong>{title}</strong>
      {city && <small>{city.toUpperCase()}</small>}
    </div>
  );
}

/**
 * Artwork for a diary entry: the cover you picked, then the event's poster, then the
 * headliner's photo, then any photo you uploaded, then the typographic poster.
 * Never invents official art.
 */
export function EntryCover({ entry, size = "md", fluid }: { entry: Entry; size?: CoverSize; fluid?: boolean }) {
  const chosen = entry.attendance.coverPhotoId ? entry.photos.find((p) => p.id === entry.attendance.coverPhotoId) : undefined;
  const common = { title: entry.event.name, date: entry.event.startDate, city: entry.place.city, size, fluid };
  if (chosen) return <Cover {...common} photo={chosen} />;
  if (entry.event.imageUrl) return <Cover {...common} poster={entry.event.imageUrl} />;
  const artistPhoto = entry.artists.find((a) => a.imageUrl)?.imageUrl;
  if (artistPhoto) return <Cover {...common} photo={{ url: largeArtistImage(artistPhoto) }} />;
  const uploaded = entry.photos.find((p) => p.url);
  if (uploaded) return <Cover {...common} photo={uploaded} />;
  // Interim: the Figma frame photographs stand in until real artwork exists (lib/placeholderArt.ts).
  const frame = placeholderArt(entry.event.id);
  if (frame) return <Cover {...common} photo={{ url: frame.image }} />;
  return <Cover {...common} photo={coverPhoto(entry)} />;
}

/* ---------------------------------------------------------------- ratings */

const STAR_D = "m12 2.8 2.8 5.7 6.3.9-4.6 4.4 1.1 6.3-5.6-3-5.6 3 1.1-6.3-4.6-4.4 6.3-.9Z";

function StarGlyph({ fill, size }: { fill: 0 | 0.5 | 1; size: number }) {
  const id = `h${size}`;
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      {fill === 0.5 && (
        <defs>
          <linearGradient id={id}>
            <stop offset="50%" stopColor="currentColor" />
            <stop offset="50%" stopColor="transparent" />
          </linearGradient>
        </defs>
      )}
      <path
        d={STAR_D}
        fill={fill === 1 ? "currentColor" : fill === 0.5 ? `url(#${id})` : "none"}
        stroke={fill === 0 ? "var(--divider)" : "currentColor"}
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** Display stars, half steps. */
export function Stars({ value, compact, showValue }: { value?: number; compact?: boolean; showValue?: boolean }) {
  if (!value) return null;
  const size = compact ? 12 : 15;
  return (
    <span className={cn("ps-stars", compact && "compact")} aria-label={`${value} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <StarGlyph key={n} size={size} fill={value >= n ? 1 : value >= n - 0.5 ? 0.5 : 0} />
      ))}
      {showValue && <b>{value.toFixed(1)}</b>}
    </span>
  );
}

/** Star input: tap the left half of a star for a half star. Tap the same value again to clear. */
export function StarInput({ value, onChange, size = 26, label = "Rating" }: { value?: number; onChange: (v: number | undefined) => void; size?: number; label?: string }) {
  const [hover, setHover] = useState<number | null>(null);
  const shown = hover ?? value ?? 0;
  const set = (v: number) => onChange(v === value ? undefined : v);
  const onKey = (e: KeyboardEvent) => {
    if (e.key === "ArrowRight" || e.key === "ArrowUp") {
      e.preventDefault();
      onChange(Math.min(5, (value ?? 0) + 0.5));
    }
    if (e.key === "ArrowLeft" || e.key === "ArrowDown") {
      e.preventDefault();
      const v = (value ?? 0) - 0.5;
      onChange(v > 0 ? v : undefined);
    }
  };
  return (
    <span className="star-input" role="slider" tabIndex={0} aria-label={label} aria-valuemin={0} aria-valuemax={5} aria-valuenow={value ?? 0} aria-valuetext={value ? `${value} stars` : "No rating"} onKeyDown={onKey} onMouseLeave={() => setHover(null)}>
      {[1, 2, 3, 4, 5].map((n) => (
        <span key={n} className="star-cell">
          <StarGlyph size={size} fill={shown >= n ? 1 : shown >= n - 0.5 ? 0.5 : 0} />
          <button type="button" tabIndex={-1} aria-label={`${n - 0.5} stars`} className="half left" onMouseEnter={() => setHover(n - 0.5)} onClick={() => set(n - 0.5)} />
          <button type="button" tabIndex={-1} aria-label={`${n} stars`} className="half right" onMouseEnter={() => setHover(n)} onClick={() => set(n)} />
        </span>
      ))}
    </span>
  );
}

export function Heart({ on, onClick, big }: { on?: boolean; onClick?: () => void; big?: boolean }) {
  if (!onClick) return on ? <span className="liked" aria-label="Liked"><Icon name="heart" size={big ? 20 : 15} /></span> : null;
  return (
    <button type="button" className={cn("big-heart", on && "on")} onClick={onClick} aria-pressed={!!on} aria-label={on ? "Unlike" : "Like"}>
      <Icon name="heart" size={20} />
    </button>
  );
}

/* ----------------------------------------------------------------- layout */

export function PageHead({ eyebrow, title, count, action, children }: { eyebrow?: string; title: string; count?: string; action?: ReactNode; children?: ReactNode }) {
  return (
    <div className="ps-page-head">
      <div>
        {eyebrow && <span className="ps-kicker">{eyebrow}</span>}
        <h1>{title}</h1>
        {count && <p>{count}</p>}
        {children}
      </div>
      {action}
    </div>
  );
}

export function SectionTitle({ title, href, link }: { title: string; href?: string; link?: string }) {
  return (
    <div className="ps-section-title">
      <h2>{title}</h2>
      {href && link && <Link href={href}>{link} →</Link>}
    </div>
  );
}

export function StatStrip({ values }: { values: [ReactNode, string][] }) {
  return (
    <div className="ps-stats">
      {values.map(([n, l]) => (
        <div key={l}>
          <strong>{n}</strong>
          <span>{l}</span>
        </div>
      ))}
    </div>
  );
}

export function Avatar({ name, url, size = "sm" }: { name: string; url?: string; size?: "sm" | "lg" }) {
  const cls = size === "lg" ? "profile-avatar" : "ps-avatar";
  return (
    <div className={cls} style={url ? { backgroundImage: `url(${url})`, backgroundSize: "cover", backgroundPosition: "center" } : { background: `hsl(${hashHue(name)} 14% 38%)` }} aria-hidden="true">
      {!url && initials(name)}
    </div>
  );
}

export function Empty({ icon = "music", title, body, children }: { icon?: IconName; title: string; body?: string; children?: ReactNode }) {
  return (
    <div className="empty-state">
      <div className="empty-icon">
        <Icon name={icon} size={22} />
      </div>
      <strong>{title}</strong>
      {body && <p>{body}</p>}
      {children && <div className="empty-actions">{children}</div>}
    </div>
  );
}

/* ---------------------------------------------------------------- rows */

/** How many times you'd seen the headliner by this show (1 = first time). */
export function nthTime(lib: Library, entries: Entry[], e: Entry): number {
  const head = e.artists[0];
  if (!head) return 0;
  return entries.filter((x) => x.event.startDate <= e.event.startDate && x.artists.some((a) => a.id === head.id)).length;
}

export function ShowRow({ entry, href, day, repeat, meta }: { entry: Entry; href: string; day?: boolean; repeat?: number; meta?: string }) {
  const d = parseDate(entry.event.startDate);
  return (
    <Link href={href} className={cn("ps-show-row", !day && "no-day")}>
      {day && <time>{String(d.getDate()).padStart(2, "0")}</time>}
      <EntryCover entry={entry} size="xs" />
      <div className="ps-row-copy">
        <strong>{entry.event.name}</strong>
        <span>{meta ?? [entry.venue?.name, entry.place.city].filter(Boolean).join(", ")}</span>
      </div>
      <Stars value={entry.review?.rating} compact />
      <span className="row-heart">{entry.attendance.liked && <Heart on />}</span>
      <i className="repeat" title={repeat && repeat > 1 ? `${repeat}th time seeing ${entry.artists[0]?.name}` : undefined}>
        {repeat && repeat > 1 ? `↻${repeat}` : ""}
      </i>
      <span className="row-icons">{entry.review?.body && <Icon name="note" size={14} />}</span>
    </Link>
  );
}

/* ---------------------------------------------------------------- inputs */

export function Field({ label, value, onChange, placeholder, type = "text", required, autoFocus, list, maxLength }: { label: string; value: string; onChange: (v: string) => void; placeholder?: string; type?: string; required?: boolean; autoFocus?: boolean; list?: string; maxLength?: number }) {
  return (
    <label className="ps-field">
      <span>{label}</span>
      <input type={type} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} required={required} autoFocus={autoFocus} list={list} maxLength={maxLength} />
    </label>
  );
}

export function TextArea({ label, value, onChange, placeholder }: { label: string; value: string; onChange: (v: string) => void; placeholder?: string }) {
  return (
    <label className="ps-field">
      <span>{label}</span>
      <textarea value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} />
    </label>
  );
}

/** Chips plus a free-text input. Enter or comma adds; Backspace on empty removes the last. */
export function TagField({ label, values, onChange, placeholder = "Add…", suggestions = [] }: { label: string; values: string[]; onChange: (v: string[]) => void; placeholder?: string; suggestions?: string[] }) {
  const [text, setText] = useState("");
  const listId = `tags-${label.replace(/\W/g, "")}`;
  const add = (raw: string) => {
    const v = raw.trim().replace(/,$/, "");
    if (v && !values.some((x) => x.toLowerCase() === v.toLowerCase())) onChange([...values, v]);
    setText("");
  };
  return (
    <div className="ps-field">
      <span>{label}</span>
      <div className="ps-tag-field">
        {values.map((x) => (
          <i key={x}>
            {x}
            <button type="button" aria-label={`Remove ${x}`} onClick={() => onChange(values.filter((y) => y !== x))}>
              <Icon name="close" size={11} />
            </button>
          </i>
        ))}
        <input
          value={text}
          list={suggestions.length ? listId : undefined}
          aria-label={label}
          onChange={(e) => (e.target.value.endsWith(",") ? add(e.target.value) : setText(e.target.value))}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              add(text);
            } else if (e.key === "Backspace" && !text && values.length) onChange(values.slice(0, -1));
          }}
          onBlur={() => text && add(text)}
          placeholder={placeholder}
        />
        {suggestions.length > 0 && (
          <datalist id={listId}>
            {suggestions.map((s) => (
              <option key={s} value={s} />
            ))}
          </datalist>
        )}
      </div>
    </div>
  );
}

export function Toggle({ title, hint, checked, onChange }: { title: string; hint?: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="toggle-row">
      <span>
        <strong>{title}</strong>
        {hint && <small>{hint}</small>}
      </span>
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <i />
    </label>
  );
}

export function Tabs({ items, active }: { items: { label: string; href: string }[]; active: string }) {
  return (
    <nav className="profile-tabs" aria-label="Sections">
      {items.map((t) => (
        <Link key={t.label} href={t.href} className={cn(t.label === active && "active")} aria-current={t.label === active ? "page" : undefined}>
          {t.label}
        </Link>
      ))}
    </nav>
  );
}

/** Horizontal bars with direct value labels. One series, so one colour; the top bar can carry the accent. */
export function Bars({ rows, accentIndex = -1 }: { rows: { label: string; value: number; href?: string }[]; accentIndex?: number }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <div className="bars">
      {rows.map((r, i) => {
        const label = r.href ? <Link href={r.href}>{r.label}</Link> : r.label;
        return (
          <div key={r.label + i} title={`${r.label}: ${r.value}`}>
            <span>{label}</span>
            <i>
              <b className={i === accentIndex ? "accent" : ""} style={{ width: `${(r.value / max) * 100}%` }} />
            </i>
            <strong>{r.value}</strong>
          </div>
        );
      })}
    </div>
  );
}
