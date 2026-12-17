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
import { todayISO } from "@/lib/util";
import { Dialog, LogButton, dark, light } from "./kit";
import { FitCheckPicker } from "./FitCheck";
import { FieldBox, FormSection, HeartToggle, Label, NameChips, PhotoStrip, Segmented, StarPicker, input as field } from "./FormKit";

const MAX_PHOTOS = 8;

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
function ArtistField({ id, labelText, value, onText, onPick, lib, mode, required, placeholder, clearOnPick, describedBy, optional, image }: {
  id: string; labelText: ReactNode; value: string; onText: (v: string) => void; onPick: (s: ArtistPick) => void; lib: Library;
  mode: "artist" | "festival"; required?: boolean; placeholder?: string; clearOnPick?: boolean; describedBy?: string; optional?: boolean; image?: string;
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
    <div className="relative grid gap-1.5 text-sm">
      <Label htmlFor={id} optional={optional}>{labelText}</Label>
      {image && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={image} alt="" className="pointer-events-none absolute top-[29px] left-2 size-8 rounded-full object-cover" />
      )}
      <input id={id} className={`${field} ${image ? "ps-12" : ""} ${mode === "artist" && !clearOnPick ? "min-h-12 text-[15px]" : ""}`} value={value} required={required} maxLength={100} placeholder={placeholder} autoComplete="off"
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
        {fromSpotify && <li role="presentation" className="px-3.5 pt-1 pb-1.5 text-[11px] text-muted">Artist suggestions and photos from Spotify</li>}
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
  const { lib, logExperience, toast } = useStore();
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
  const [rating, setRating] = useState<number | undefined>();
  const [liked, setLiked] = useState(false);
  const [review, setReview] = useState("");
  const [song, setSong] = useState("");
  const [moment, setMoment] = useState("");
  const [friends, setFriends] = useState<string[]>([]);
  const [price, setPrice] = useState("");
  const [section, setSection] = useState("");
  const [photos, setPhotos] = useState<string[]>([]);
  const [fits, setFits] = useState<string[]>([]);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const cities = useCityOptions(lib);
  const venues = useMemo(() => [...new Set(lib.venues.filter((v) => !city || v.city.toLowerCase() === city.trim().toLowerCase()).map((v) => v.name).filter((n) => n && n !== "Somewhere special"))], [lib.venues, city]);
  const errorRef = useRef<HTMLParagraphElement>(null);
  const going = status === "planned";

  useEffect(() => {
    if (error) errorRef.current?.focus();
  }, [error]);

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
      rating: going ? undefined : rating,
      liked: going ? undefined : liked || undefined,
      body: going ? undefined : review,
      favouriteSong: going ? undefined : song,
      favouriteMoment: going ? undefined : moment,
      ticket: { price: price.trim() || undefined, section: section.trim() || undefined },
      friendIds: [],
      newFriendNames: friends,
      photos: going ? [] : photos,
      fits: going ? [] : fits,
    };
    setSaving(true);
    try {
      const id = await logExperience(input);
      toast(going ? "Added to Going" : "Added to your diary", "ok", title);
      onSaved?.(id);
      close();
    } catch {
      setSaving(false);
      setError("Couldn’t save this show. Try again.");
    }
  };

  const extras = [song, moment, price, section].filter((x) => x.trim()).length + friends.length + photos.length + fits.length;
  const nameLabel = festival ? "Festival" : "Artist";

  return (
    <Dialog title="Log a show" close={close} wide>
      <form className="grid gap-5" noValidate onSubmit={(e) => { e.preventDefault(); void submit(); }}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Segmented label="Did you go?" value={status} onChange={(v) => setStatus(v)}
            options={[{ value: "attended", label: "I went" }, { value: "planned", label: "I’m going" }]} />
          <Segmented label="Kind of show" value={festival ? "festival" : "show"} onChange={(v) => { setFestival(v === "festival"); setArtist(null); }}
            options={[{ value: "show", label: "Concert" }, { value: "festival", label: "Festival" }]} />
        </div>

        <ArtistField id={`${uid}-name`} lib={lib} mode={festival ? "festival" : "artist"} required value={name} labelText={nameLabel}
          placeholder={festival ? "Search festivals" : "Search artists"} image={!festival ? artist?.imageUrl : undefined}
          onText={(v) => { setName(v); if (artist && v !== artist.name) setArtist(null); }}
          onPick={(s) => { setArtist(festival ? null : s); }} />

        {festival && (
          <div className="grid gap-2">
            <ArtistField id={`${uid}-seen`} lib={lib} mode="artist" value={seenText} onText={setSeenText} clearOnPick optional
              labelText="Artists you saw" placeholder="Add an artist, then press Enter"
              onPick={(s) => setSeen((list) => (list.some((x) => x.name.toLowerCase() === s.name.toLowerCase()) ? list : [...list, s]))} />
            {seen.length > 0 && (
              <ul className="flex flex-wrap gap-2" aria-label="Artists you saw">
                {seen.map((s) => (
                  <li key={s.name} className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-[#22303f] ps-1 pe-0.5 text-[13px]">
                    {s.imageUrl
                      // eslint-disable-next-line @next/next/no-img-element
                      ? <img src={s.imageUrl} alt="" className="size-7 rounded-full object-cover" />
                      : <span aria-hidden className="grid size-7 place-items-center rounded-full bg-[#2d3d4e] text-[11px] font-bold text-muted">{s.name.slice(0, 1).toUpperCase()}</span>}
                    {s.name}
                    <button type="button" className="grid size-8 cursor-pointer place-items-center rounded-full text-[16px] text-muted hover:bg-[#2d3d4e] hover:text-ink" aria-label={`Remove ${s.name}`}
                      onClick={() => setSeen((list) => list.filter((x) => x !== s))}>×</button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        <div className={`grid gap-3 ${festival ? "sm:grid-cols-2" : "sm:grid-cols-[150px_1fr_1fr]"}`}>
          <FieldBox label={festival ? "First day" : "Date"} htmlFor={`${uid}-date`}>
            <input id={`${uid}-date`} name="date" type="date" className={field} value={date} required max={going ? undefined : today} onChange={(e) => setDate(e.target.value)} />
          </FieldBox>
          {festival && (
            <FieldBox label="Last day" optional htmlFor={`${uid}-end`}>
              <input id={`${uid}-end`} type="date" className={field} value={endDate} min={date} onChange={(e) => setEndDate(e.target.value)} />
            </FieldBox>
          )}
          <FieldBox label="Venue" optional htmlFor={`${uid}-venue`}>
            <input id={`${uid}-venue`} name="venue" className={field} maxLength={100} value={venue} list={`${uid}-venues`} placeholder="e.g. The Fillmore" onChange={(e) => setVenue(e.target.value)} />
          </FieldBox>
          <FieldBox label="City" htmlFor={`${uid}-city`}>
            <input id={`${uid}-city`} name="city" className={field} required maxLength={80} value={city} list={`${uid}-cities`} autoComplete="off" placeholder="e.g. San Francisco" onChange={(e) => setCity(e.target.value)} />
          </FieldBox>
        </div>
        <datalist id={`${uid}-venues`}>{venues.map((v) => <option key={v} value={v} />)}</datalist>
        <datalist id={`${uid}-cities`}>{cities.map((c) => <option key={c} value={c} />)}</datalist>

        {!going && (
          <FormSection title="Your night" aside={<HeartToggle on={liked} onChange={setLiked} />}>
            <StarPicker value={rating} onChange={setRating} />
            <FieldBox label="Review" optional htmlFor={`${uid}-review`}>
              <textarea id={`${uid}-review`} className={`${field} min-h-24 py-2.5 leading-relaxed`} maxLength={4000} value={review} placeholder="What made it?" onChange={(e) => setReview(e.target.value)} />
            </FieldBox>
          </FormSection>
        )}

        <details className="group border-t border-[#22303f] pt-4">
          <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 [&::-webkit-details-marker]:hidden">
            <span className="font-heavy text-[16px] font-extrabold tracking-[-.02em]">More details</span>
            <span className="flex items-center gap-2 text-[12px] text-muted">
              {extras > 0 ? `${extras} added` : going ? "Company, ticket" : "Photos, fits, company, ticket"}
              <span aria-hidden className="inline-block text-[16px] transition-transform group-open:rotate-90">›</span>
            </span>
          </summary>
          <div className="mt-3 grid gap-5">
            {!going && <div className="grid gap-3 sm:grid-cols-2">
              <FieldBox label="Favourite song" optional htmlFor={`${uid}-song`}><input id={`${uid}-song`} className={field} maxLength={120} value={song} onChange={(e) => setSong(e.target.value)} /></FieldBox>
              <FieldBox label="Favourite moment" optional htmlFor={`${uid}-moment`}><input id={`${uid}-moment`} className={field} maxLength={200} value={moment} onChange={(e) => setMoment(e.target.value)} /></FieldBox>
            </div>}
            {!going && <FieldBox label={`Photos · up to ${MAX_PHOTOS}`}><PhotoStrip value={photos} onChange={setPhotos} max={MAX_PHOTOS} /></FieldBox>}
            {!going && <FitCheckPicker value={fits} onChange={setFits} />}
            <FieldBox label="Went with" optional htmlFor={`${uid}-friends`}>
              <NameChips id={`${uid}-friends`} values={friends} onChange={setFriends} suggestions={lib.friends.map((f) => f.name)} placeholder="Type a name, press Enter" />
            </FieldBox>
            <div className="grid grid-cols-2 gap-3">
              <FieldBox label="Ticket price" optional htmlFor={`${uid}-price`}><input id={`${uid}-price`} className={field} maxLength={20} value={price} onChange={(e) => setPrice(e.target.value)} placeholder="$85" /></FieldBox>
              <FieldBox label="Section or seat" optional htmlFor={`${uid}-section`}><input id={`${uid}-section`} className={field} maxLength={60} value={section} onChange={(e) => setSection(e.target.value)} placeholder="GA" /></FieldBox>
            </div>
          </div>
        </details>

        <p ref={errorRef} tabIndex={-1} role="alert" className="text-sm text-[#f6b4c8] empty:hidden">{error}</p>
        <div className="sticky bottom-0 -mx-5 -mb-6 flex items-center justify-end gap-2 border-t border-[#22303f] bg-panel px-5 py-4 sm:-mx-7 sm:px-7">
          <button type="button" className={dark} onClick={close}>Cancel</button>
          <button type="submit" disabled={saving} className={`${light} min-w-[120px] disabled:cursor-wait disabled:opacity-70`}>{saving ? "Saving…" : going ? "Add to Going" : "Save show"}</button>
        </div>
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
