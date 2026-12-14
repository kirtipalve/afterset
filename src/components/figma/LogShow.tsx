"use client";

/**
 * Log a show: the "Log a show" dialog from the approved Figma export (LogForm in
 * design/figma-export/src/App.tsx), with the same Dialog, field and button styles.
 *
 * Required: artist (or festival), date and city. Everything else is optional and sits
 * under "More details", so a show can be logged in a few seconds. Artist suggestions come
 * from the person's own artists and, when the server has Spotify keys, from Spotify. Any
 * typed name is accepted, so logging never depends on Spotify.
 *
 * Each log creates the person's own event. It is never matched to another show by artist
 * and city. The only exception is /add?event=<id>, where the person chose that exact event.
 */
import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { catalog } from "@/lib/providers/catalog";
import type { CatalogEvent } from "@/lib/providers/types";
import { getEntries, getPlanned } from "@/lib/selectors";
import { CITIES } from "@/lib/geo";
import { useStore, type ArtistPick, type LogInput } from "@/lib/store";
import type { Library } from "@/lib/types";
import { fileToDataUrl, todayISO } from "@/lib/util";
import { social as socialApi, useSocialAvailable } from "@/lib/social";
import { Dialog, LogButton, dark, field, light } from "./kit";
import { PeoplePicker } from "./Social";

type PickedPerson = { id: string; username: string; displayName: string; avatarUrl?: string };

const MAX_PHOTOS = 8;
const label = "grid gap-1 text-sm";
const hint = "font-normal text-muted";

type Suggestion = ArtistPick & { key: string; source: "yours" | "spotify" | "festival" | "typed" };

/** A festival's name without a trailing year: "Coachella 2026" → "Coachella". */
const festivalBase = (name: string) => name.replace(/\s+(19|20)\d{2}$/, "").trim();

function useArtistSearch(query: string, lib: Library, mode: "artist" | "festival") {
  const [spotify, setSpotify] = useState<Suggestion[]>([]);
  const [notice, setNotice] = useState("");
  const q = query.trim();

  const local = useMemo<Suggestion[]>(() => {
    if (q.length < 1) return [];
    const lower = q.toLowerCase();
    if (mode === "festival") {
      const names = new Map<string, string>();
      for (const e of [...lib.events, ...catalog.festivalEvents()]) {
        if (e.type !== "festival") continue;
        const base = festivalBase(e.name);
        if (base.toLowerCase().includes(lower) && !names.has(base.toLowerCase())) names.set(base.toLowerCase(), base);
      }
      return [...names.values()].sort((a, b) => Number(b.toLowerCase().startsWith(lower)) - Number(a.toLowerCase().startsWith(lower))).slice(0, 6).map((name) => ({ key: `f:${name}`, name, source: "festival" }));
    }
    const mine = new Set(lib.artists.map((a) => a.id));
    return catalog
      .searchArtistsSync(q, lib)
      .sort((a, b) => Number(mine.has(b.id)) - Number(mine.has(a.id)))
      .slice(0, 5)
      .map((a) => ({ key: `l:${a.id}`, name: a.name, id: mine.has(a.id) ? a.id : undefined, imageUrl: a.imageUrl, spotifyId: a.externalIds?.spotify, source: "yours" }));
  }, [q, lib, mode]);

  useEffect(() => {
    setSpotify([]);
    if (mode !== "artist" || q.length < 2) return;
    const ctrl = new AbortController();
    const t = window.setTimeout(async () => {
      try {
        const res = await fetch(`/api/artists/search?q=${encodeURIComponent(q)}`, { signal: ctrl.signal });
        const body = (await res.json()) as { artists: { spotifyId: string; name: string; imageUrl?: string }[]; configured: boolean; error?: string };
        setNotice(body.configured && body.error ? "Spotify suggestions aren’t available right now. Type the name and carry on." : "");
        setSpotify(body.artists.map((a) => ({ key: `s:${a.spotifyId}`, name: a.name, spotifyId: a.spotifyId, imageUrl: a.imageUrl, source: "spotify" })));
      } catch (e) {
        if ((e as Error).name !== "AbortError") setNotice("Spotify suggestions aren’t available right now. Type the name and carry on.");
      }
    }, 250);
    return () => {
      window.clearTimeout(t);
      ctrl.abort();
    };
  }, [q, mode]);

  const suggestions = useMemo(() => {
    const out: Suggestion[] = local.map((s) => ({ ...s }));
    for (const s of spotify) {
      const same = out.find((o) => o.name.toLowerCase() === s.name.toLowerCase() && (!o.spotifyId || o.spotifyId === s.spotifyId));
      if (same) {
        // Same artist: keep the person's own entry, add Spotify's id and photo to it.
        same.spotifyId ??= s.spotifyId;
        same.imageUrl ??= s.imageUrl;
      } else out.push(s);
    }
    const shown = out.slice(0, 8);
    if (q && !shown.some((s) => s.name.toLowerCase() === q.toLowerCase())) shown.push({ key: "typed", name: q, source: "typed" });
    return shown;
  }, [local, spotify, q]);

  return { suggestions, fromSpotify: spotify.length > 0, notice };
}

/** A text field with a suggestion list (ARIA 1.2 combobox). Typing is always allowed. */
function ArtistField({ id, labelText, value, onText, onPick, lib, mode, required, placeholder, clearOnPick, describedBy }: {
  id: string; labelText: ReactNode; value: string; onText: (v: string) => void; onPick: (s: ArtistPick) => void; lib: Library;
  mode: "artist" | "festival"; required?: boolean; placeholder?: string; clearOnPick?: boolean; describedBy?: string;
}) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const { suggestions, fromSpotify, notice } = useArtistSearch(value, lib, mode);
  const list = `${id}-list`;
  const status = `${id}-status`;
  const visible = open && value.trim().length > 0 && suggestions.length > 0;

  const pick = (s: Suggestion) => {
    onPick({ name: s.name, id: s.id, spotifyId: s.spotifyId, imageUrl: s.imageUrl });
    onText(clearOnPick ? "" : s.name);
    setOpen(false);
    setActive(-1);
  };
  const keys = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown") { e.preventDefault(); setOpen(true); setActive((i) => Math.min(suggestions.length - 1, i + 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setActive((i) => Math.max(-1, i - 1)); }
    else if (e.key === "Enter" && visible && active >= 0) { e.preventDefault(); pick(suggestions[active]); }
    else if (e.key === "Enter" && clearOnPick && value.trim()) { e.preventDefault(); pick({ key: "typed", name: value.trim(), source: "typed" }); }
    else if (e.key === "Escape" && visible) { e.preventDefault(); e.stopPropagation(); setOpen(false); }
  };

  return (
    <div className="relative grid gap-1 text-sm">
      <label htmlFor={id}>{labelText}</label>
      <input id={id} className={field} value={value} required={required} maxLength={100} placeholder={placeholder} autoComplete="off"
        role="combobox" aria-expanded={visible} aria-controls={list} aria-autocomplete="list" aria-describedby={[status, describedBy].filter(Boolean).join(" ")}
        aria-activedescendant={visible && active >= 0 ? `${id}-o${active}` : undefined}
        onChange={(e) => { onText(e.target.value); setOpen(true); setActive(-1); }} onKeyDown={keys}
        onFocus={() => setOpen(true)} onBlur={() => window.setTimeout(() => setOpen(false), 120)} />
      <ul id={list} role="listbox" aria-label="Suggestions" hidden={!visible}
        className="absolute top-full right-0 left-0 z-10 mt-1 max-h-[300px] overflow-auto rounded-lg border border-[#2b3a4a] bg-[#121e2b] py-1 shadow-2xl">
        {suggestions.map((s, i) => (
          <li key={s.key} id={`${id}-o${i}`} role="option" aria-selected={i === active}
            onMouseDown={(e) => e.preventDefault()} onClick={() => pick(s)}
            className={`flex min-h-11 cursor-pointer items-center gap-3 px-3.5 text-sm ${i === active ? "bg-[#22303f]" : "hover:bg-[#1a2735]"}`}>
            {s.source === "typed" ? (
              <span className="text-muted">Use “<span className="text-ink">{s.name}</span>”</span>
            ) : (
              <>
                {mode === "artist" && (s.imageUrl
                  // eslint-disable-next-line @next/next/no-img-element
                  ? <img src={s.imageUrl} alt="" width={28} height={28} className="size-7 shrink-0 rounded-full object-cover" />
                  : <span aria-hidden className="grid size-7 shrink-0 place-items-center rounded-full bg-[#22303f] text-[11px] font-bold text-muted">{s.name.slice(0, 1).toUpperCase()}</span>)}
                <span className="min-w-0 flex-1 truncate">{s.name}</span>
                {s.source === "yours" && <span className="text-[11px] text-muted">{s.id ? "In your diary" : ""}</span>}
              </>
            )}
          </li>
        ))}
        {fromSpotify && <li role="presentation" className="px-3.5 pt-1 pb-1.5 text-[11px] text-muted">Artist suggestions from Spotify</li>}
      </ul>
      <p id={status} className="text-[12px] text-muted empty:hidden" aria-live="polite">{notice}</p>
    </div>
  );
}

/** Suggestions for cities: ones already in the diary first, then the built-in list. */
function useCityOptions(lib: Library) {
  return useMemo(() => {
    const seen = new Map<string, string>();
    for (const e of [...getEntries(lib), ...getPlanned(lib)]) if (e.place.city && !seen.has(e.place.city.toLowerCase())) seen.set(e.place.city.toLowerCase(), e.place.city);
    for (const c of CITIES) if (!seen.has(c.city.toLowerCase())) seen.set(c.city.toLowerCase(), c.city);
    return [...seen.values()];
  }, [lib]);
}

export function LogShowDialog({ close, eventId, onSaved }: { close: () => void; eventId?: string | null; onSaved?: (attendanceId: string) => void }) {
  const { lib, logExperience, saveNow, toast } = useStore();
  const social = useSocialAvailable();
  const [people, setPeople] = useState<PickedPerson[]>([]);
  const uid = useId();
  const today = todayISO();
  const preset = useMemo<CatalogEvent | undefined>(() => (eventId ? catalog.getEvent(eventId, lib) : undefined), [eventId, lib]);
  const presetFestival = preset?.event.type === "festival";

  const [festival, setFestival] = useState(presetFestival);
  const [name, setName] = useState(preset ? (presetFestival ? preset.event.name : (preset.artists[0]?.name ?? preset.event.name)) : "");
  const [artist, setArtist] = useState<ArtistPick | null>(null);
  const [seen, setSeen] = useState<ArtistPick[]>(presetFestival ? preset!.artists.map((a) => ({ name: a.name, id: a.id })) : []);
  const [seenText, setSeenText] = useState("");
  const [date, setDate] = useState(preset?.event.startDate ?? today);
  const [endDate, setEndDate] = useState(preset?.event.endDate ?? "");
  const [city, setCity] = useState(preset?.place.city ?? "");
  const [venue, setVenue] = useState(preset?.venue?.name ?? "");
  const [status, setStatus] = useState<"attended" | "planned">(preset && preset.event.startDate > today ? "planned" : "attended");
  const [rating, setRating] = useState("");
  const [review, setReview] = useState("");
  const [song, setSong] = useState("");
  const [moment, setMoment] = useState("");
  const [friends, setFriends] = useState("");
  const [price, setPrice] = useState("");
  const [section, setSection] = useState("");
  const [photos, setPhotos] = useState<string[]>([]);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const cities = useCityOptions(lib);
  const venues = useMemo(() => [...new Set(lib.venues.filter((v) => !city || v.city.toLowerCase() === city.trim().toLowerCase()).map((v) => v.name).filter((n) => n && n !== "Somewhere special"))], [lib.venues, city]);
  const errorRef = useRef<HTMLParagraphElement>(null);
  const going = status === "planned";

  useEffect(() => {
    if (error) errorRef.current?.focus();
  }, [error]);

  const addPhotos = async (files: FileList | null) => {
    if (!files) return;
    const room = MAX_PHOTOS - photos.length;
    const urls = await Promise.all([...files].slice(0, room).filter((f) => f.type.startsWith("image/")).map((f) => fileToDataUrl(f)));
    setPhotos((p) => [...p, ...urls].slice(0, MAX_PHOTOS));
  };

  const submit = async () => {
    const title = name.trim();
    if (!title) return setError(festival ? "Add the festival’s name." : "Add the artist.");
    if (!date) return setError("Add the date.");
    if (!city.trim()) return setError("Add the city.");
    if (status === "attended" && date > today) return setError("That date hasn’t happened yet. Choose Going, or change the date.");
    if (festival && endDate && endDate < date) return setError("The last day can’t be before the first.");
    setError("");
    const leftover = festival && seenText.trim() ? [{ name: seenText.trim() }] : [];
    // The preset event is used only if the person kept its details; otherwise it's a new show of their own.
    const keepPreset = preset && title === (presetFestival ? preset.event.name : (preset.artists[0]?.name ?? preset.event.name)) && date === preset.event.startDate && city.trim().toLowerCase() === preset.place.city.toLowerCase() && venue.trim() === (preset.venue?.name ?? "") && festival === presetFestival;
    const lead: ArtistPick = artist && artist.name.toLowerCase() === title.toLowerCase() ? artist : { name: title };
    const artists = festival ? [...seen, ...leftover] : [lead];
    const input: LogInput = {
      status,
      ...(keepPreset
        ? { catalogEvent: preset, seenArtistIds: festival ? preset!.artists.filter((a) => artists.some((s) => s.name.toLowerCase() === a.name.toLowerCase())).map((a) => a.id) : undefined }
        : { manual: { name: title, type: festival ? "festival" : "concert", date, endDate: festival ? endDate || undefined : undefined, venueName: venue.trim() || undefined, city: city.trim(), artists } }),
      rating: going || !rating ? undefined : Number(rating),
      body: going ? undefined : review,
      favouriteSong: going ? undefined : song,
      favouriteMoment: going ? undefined : moment,
      ticket: { price: price.trim() || undefined, section: section.trim() || undefined },
      friendIds: [],
      newFriendNames: friends.split(",").map((f) => f.trim()).filter(Boolean),
      photos: going ? [] : photos,
    };
    setSaving(true);
    try {
      const id = await logExperience(input);
      toast(going ? "Added to Going" : "Added to your diary", "ok", title);
      if (social && people.length) {
        // The entry has to be in the database before anyone can be tagged on it.
        try {
          await saveNow(id);
          const n = await socialApi.tag(id, people.map((p) => p.id));
          if (n) toast(n === 1 ? "Tag sent" : `${n} tags sent`, "ok", "They’ll show on this entry once confirmed.");
        } catch (e) {
          toast("Saved, but the tags weren’t sent", "error", `${(e as Error).message} Try again from the entry.`);
        }
      }
      onSaved?.(id);
      close();
    } catch {
      setSaving(false);
      setError("Couldn’t save this show. Try again.");
    }
  };

  return (
    <Dialog title="Log a show" close={close}>
      <form className="grid gap-3" noValidate onSubmit={(e) => { e.preventDefault(); void submit(); }}>
        <p className="text-sm text-muted">Add a show to your diary.</p>
        <ArtistField id={`${uid}-name`} lib={lib} mode={festival ? "festival" : "artist"} required value={name}
          labelText={festival ? "Festival" : "Artist or festival"}
          onText={(v) => { setName(v); if (artist && v !== artist.name) setArtist(null); }}
          onPick={(s) => { setArtist(festival ? null : s); }} />
        <label className="-mt-1 flex min-h-11 cursor-pointer items-center gap-2.5 text-sm">
          <input type="checkbox" className="size-4 accent-[#b8eeef]" checked={festival} onChange={(e) => { setFestival(e.target.checked); setArtist(null); }} />
          It was a festival
        </label>
        {festival && (
          <div className="grid gap-2">
            <ArtistField id={`${uid}-seen`} lib={lib} mode="artist" value={seenText} onText={setSeenText} clearOnPick
              labelText={<>Artists you saw <span className={hint}>(optional)</span></>} placeholder="Add an artist, then press Enter"
              onPick={(s) => setSeen((list) => (list.some((x) => x.name.toLowerCase() === s.name.toLowerCase()) ? list : [...list, s]))} />
            {seen.length > 0 && (
              <ul className="flex flex-wrap gap-2" aria-label="Artists you saw">
                {seen.map((s) => (
                  <li key={s.name} className="inline-flex min-h-9 items-center gap-1 rounded-full bg-[#22303f] ps-3 pe-1 text-[13px]">
                    {s.name}
                    <button type="button" className="grid size-8 cursor-pointer place-items-center rounded-full text-[16px] hover:bg-[#2d3d4e]" aria-label={`Remove ${s.name}`}
                      onClick={() => setSeen((list) => list.filter((x) => x !== s))}>×</button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
        <div className={festival ? "grid grid-cols-2 gap-3" : "grid"}>
          <label className={label}>{festival ? "First day" : "Date"}<input name="date" type="date" className={field} value={date} required onChange={(e) => setDate(e.target.value)} /></label>
          {festival && <label className={label}><span>Last day <span className={hint}>(optional)</span></span><input type="date" className={field} value={endDate} min={date} onChange={(e) => setEndDate(e.target.value)} /></label>}
        </div>
        <label className={label}><span>Venue <span className={hint}>(optional)</span></span><input name="venue" className={field} maxLength={100} value={venue} list={`${uid}-venues`} onChange={(e) => setVenue(e.target.value)} /></label>
        <datalist id={`${uid}-venues`}>{venues.map((v) => <option key={v} value={v} />)}</datalist>
        <label className={label}>City<input name="city" className={field} required maxLength={80} value={city} list={`${uid}-cities`} autoComplete="off" onChange={(e) => setCity(e.target.value)} /></label>
        <datalist id={`${uid}-cities`}>{cities.map((c) => <option key={c} value={c} />)}</datalist>
        <div className="grid grid-cols-2 gap-3">
          <label className={label}>Status<select name="status" className={field} value={status} onChange={(e) => setStatus(e.target.value as typeof status)}><option value="attended">Attended</option><option value="planned">Going</option></select></label>
          <label className={label}>Rating<select name="rating" className={field} value={going ? "" : rating} disabled={going} onChange={(e) => setRating(e.target.value)}><option value="">Unrated</option>{[5, 4.5, 4, 3.5, 3, 2.5, 2, 1.5, 1, 0.5].map((n) => <option key={n} value={n}>{n} {n === 1 ? "star" : "stars"}</option>)}</select></label>
        </div>
        <details className="group rounded-lg">
          <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 font-strong text-[13px] font-bold text-ice [&::-webkit-details-marker]:hidden">
            <span aria-hidden className="inline-block transition-transform group-open:rotate-90">›</span>More details <span className={hint}>(optional)</span>
          </summary>
          <div className="mt-2 grid gap-3">
            {!going && <label className={label}>Review<textarea className={`${field} min-h-24 py-2.5`} maxLength={4000} value={review} onChange={(e) => setReview(e.target.value)} /></label>}
            {!going && <div className="grid gap-3 sm:grid-cols-2">
              <label className={label}>Favourite song<input className={field} maxLength={120} value={song} onChange={(e) => setSong(e.target.value)} /></label>
              <label className={label}>Favourite moment<input className={field} maxLength={200} value={moment} onChange={(e) => setMoment(e.target.value)} /></label>
            </div>}
            {social && <PeoplePicker value={people} onChange={setPeople} label={<>Went with <span className={hint}>(Afterset people)</span></>} />}
            <label className={label}><span>{social ? "Others" : "Went with"} <span className={hint}>(names, separated by commas)</span></span><input className={field} maxLength={300} value={friends} onChange={(e) => setFriends(e.target.value)} list={`${uid}-friends`} /></label>
            <datalist id={`${uid}-friends`}>{lib.friends.map((f) => <option key={f.id} value={f.name} />)}</datalist>
            <div className="grid grid-cols-2 gap-3">
              <label className={label}>Ticket price<input className={field} maxLength={20} value={price} onChange={(e) => setPrice(e.target.value)} placeholder="$85" /></label>
              <label className={label}>Section or seat<input className={field} maxLength={60} value={section} onChange={(e) => setSection(e.target.value)} placeholder="GA" /></label>
            </div>
            {!going && <div className="grid gap-2 text-sm">
              <span id={`${uid}-ph`}>Photos <span className={hint}>(up to {MAX_PHOTOS})</span></span>
              {photos.length > 0 && <ul className="flex flex-wrap gap-2" aria-labelledby={`${uid}-ph`}>
                {photos.map((p, i) => <li key={i} className="relative">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={p} alt={`Photo ${i + 1}`} className="size-16 rounded-lg object-cover" />
                  <button type="button" className="absolute -top-2 -right-2 grid size-7 cursor-pointer place-items-center rounded-full bg-[#252027] text-[14px]" aria-label={`Remove photo ${i + 1}`} onClick={() => setPhotos((list) => list.filter((_, j) => j !== i))}>×</button>
                </li>)}
              </ul>}
              {photos.length < MAX_PHOTOS && <label className={`${dark} justify-self-start has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-ice`}>Add photos<input type="file" accept="image/*" multiple className="sr-only" onChange={(e) => { void addPhotos(e.target.files); e.target.value = ""; }} /></label>}
            </div>}
          </div>
        </details>
        <p ref={errorRef} tabIndex={-1} role="alert" className="text-sm text-[#f6b4c8] empty:hidden">{error}</p>
        <button type="submit" disabled={saving} className={`${light} mt-2 justify-self-start disabled:cursor-wait disabled:opacity-70`}>{saving ? "Saving…" : "Save show"}</button>
      </form>
    </Dialog>
  );
}

/** The "Log a show" button with its dialog, for screens that don't manage the dialog themselves. */
export function LogShowButton() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <LogButton onClick={() => setOpen(true)} />
      {open && <LogShowDialog close={() => setOpen(false)} />}
    </>
  );
}
