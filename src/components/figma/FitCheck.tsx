"use client";

/**
 * Fit Check: an optional place for up to three outfit photos on a show. They are stored as photos
 * with kind "fit", never mixed into the show's own photos, and only shown where they were uploaded
 * (the entry's Fit Check section and Wrapped's "Your year in fits"). No ratings, tags or analysis.
 */
import { useId, useState } from "react";
import { MAX_FITS, useStore } from "@/lib/store";
import type { Entry } from "@/lib/types";
import { fileToDataUrl } from "@/lib/util";

const btn = "inline-flex min-h-11 cursor-pointer items-center justify-center rounded-[9px] px-4 font-strong text-[13px] font-bold transition-colors";
const dark = `${btn} bg-[#22303f] text-ink hover:bg-[#2b3b4c] has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-ice`;
const chip = "grid min-h-9 min-w-9 cursor-pointer place-items-center rounded-full bg-[#101924]/80 px-2.5 text-[12px] font-bold text-ink backdrop-blur hover:bg-[#101924] has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-ice";

const images = (files: FileList | null) => [...(files ?? [])].filter((f) => f.type.startsWith("image/"));

/** In the log form: pick up to three outfit photos before saving. */
export function FitCheckPicker({ value, onChange }: { value: string[]; onChange: (v: string[]) => void }) {
  const id = useId();
  const add = async (files: FileList | null) => {
    const urls = await Promise.all(images(files).slice(0, MAX_FITS - value.length).map((f) => fileToDataUrl(f)));
    onChange([...value, ...urls].slice(0, MAX_FITS));
  };
  const replace = async (i: number, files: FileList | null) => {
    const f = images(files)[0];
    if (!f) return;
    const url = await fileToDataUrl(f);
    onChange(value.map((v, j) => (j === i ? url : v)));
  };
  return (
    <div className="grid gap-2 text-sm" role="group" aria-labelledby={`${id}-h`}>
      <span id={`${id}-h`} className="font-strong text-[11px] font-bold tracking-[.08em] text-muted uppercase">
        Fit Check · up to {MAX_FITS} <span className="ms-1.5 font-regular font-normal normal-case tracking-normal">Outfit photos, kept apart from your show photos</span>
      </span>
      {value.length > 0 && (
        <ul className="flex flex-wrap gap-2">
          {value.map((src, i) => (
            <li key={i} className="relative">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={src} alt={`Fit ${i + 1}`} className="h-32 w-24 rounded-lg object-cover" />
              <span className="absolute top-1 right-1 flex gap-1">
                <label className={chip} aria-label={`Replace fit ${i + 1}`} title="Replace">
                  ↻<input type="file" accept="image/*" className="sr-only" onChange={(e) => { void replace(i, e.target.files); e.target.value = ""; }} />
                </label>
                <button type="button" className={chip} aria-label={`Remove fit ${i + 1}`} onClick={() => onChange(value.filter((_, j) => j !== i))}>×</button>
              </span>
            </li>
          ))}
        </ul>
      )}
      {value.length < MAX_FITS && (
        <label className={`${dark} justify-self-start`}>
          Add fit photos
          <input type="file" accept="image/*" multiple className="sr-only" onChange={(e) => { void add(e.target.files); e.target.value = ""; }} />
        </label>
      )}
    </div>
  );
}

/** On the entry page (inside its "Fit Check" section): the outfit photos, with add, replace and remove for the owner. */
export function EntryFitCheck({ e, owner }: { e: Entry; owner: boolean }) {
  const store = useStore();
  const [busy, setBusy] = useState(false);
  const fits = e.fits.filter((p) => p.url);
  if (e.attendance.status !== "attended" || (!owner && !fits.length)) return null;
  const run = async (job: () => Promise<void>) => {
    setBusy(true);
    try {
      await job();
    } catch {
      store.toast("Couldn’t add that photo", "error");
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="font-regular">
      {owner && <p className="text-[13px] text-muted">{fits.length ? `${fits.length} of ${MAX_FITS} outfit photos.` : "What you wore, if you want to remember it. Optional, and kept apart from your show photos."}</p>}
      {fits.length > 0 && (
        <ul className="mt-3 grid max-w-[560px] grid-cols-3 gap-2">
          {fits.map((p, i) => (
            <li key={p.id} className="relative overflow-hidden rounded-[10px] bg-[#1a2735]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={p.url} alt={`Fit ${i + 1} for ${e.event.name}`} className="aspect-[3/4] w-full object-cover" loading="lazy" />
              {owner && (
                <span className="absolute top-1.5 right-1.5 flex gap-1">
                  <label className={chip} aria-label={`Replace fit ${i + 1}`} title="Replace">
                    ↻
                    <input type="file" accept="image/*" className="sr-only" disabled={busy}
                      onChange={(ev) => {
                        const f = images(ev.target.files)[0];
                        ev.target.value = "";
                        if (f) void run(async () => store.replacePhoto(p.id, await fileToDataUrl(f)));
                      }} />
                  </label>
                  <button type="button" className={chip} aria-label={`Remove fit ${i + 1}`} disabled={busy}
                    onClick={() => { if (confirm("Remove this fit photo?")) store.removePhoto(p.id); }}>×</button>
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
      {owner && fits.length < MAX_FITS && (
        <label className={`${dark} mt-3`} aria-disabled={busy}>
          {busy ? "Adding…" : fits.length ? "Add another fit" : "Add fit photos"}
          <input type="file" accept="image/*" multiple className="sr-only" disabled={busy}
            onChange={(ev) => {
              const files = images(ev.target.files);
              ev.target.value = "";
              if (files.length) void run(async () => store.addPhotos(e.attendance.id, await Promise.all(files.slice(0, MAX_FITS - fits.length).map((f) => fileToDataUrl(f))), "fit"));
            }} />
        </label>
      )}
    </div>
  );
}
