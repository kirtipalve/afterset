"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { RequireSignIn, Screen } from "@/components/Shell";
import { Btn, Cover, Field, Icon, StarInput, TagField, TextArea, Toggle, Heart, photoStyle } from "@/components/ui";
import { catalog } from "@/lib/providers/catalog";
import type { CatalogEvent } from "@/lib/providers/types";
import { fetchLineup, searchSetlistFm, sfmToCatalogEvent, type SfmShow, type ShowQuery } from "@/lib/setlistfm-client";
import { useStore, type LogInput } from "@/lib/store";
import { EVENT_TYPE_LABEL, type EventType, type SetNote } from "@/lib/types";
import { cn, fileToDataUrl, fmtRange, todayISO } from "@/lib/util";

export default function Page() {
  return (
    <RequireSignIn>
      <Suspense>
        <AddShow />
      </Suspense>
    </RequireSignIn>
  );
}

type Manual = { name: string; type: EventType; date: string; endDate: string; venue: string; city: string; artists: string[] };

const TYPES: EventType[] = ["concert", "festival", "dj_set", "rave", "gig"];

function AddShow() {
  const store = useStore();
  const { lib } = store;
  const router = useRouter();
  const params = useSearchParams();
  const [step, setStep] = useState(1);
  const [chosen, setChosen] = useState<CatalogEvent | null>(null);
  const [manual, setManual] = useState<Manual | null>(params.get("mode") === "manual" ? { name: "", type: "concert", date: "", endDate: "", venue: "", city: "", artists: [] } : null);
  const [name, setName] = useState("");
  const [seen, setSeen] = useState<string[]>([]); // artist names, lower case
  const [rateSets, setRateSets] = useState(false);
  const [sets, setSets] = useState<Record<string, SetNote>>({});
  const [rating, setRating] = useState<number | undefined>();
  const [liked, setLiked] = useState(false);
  const [review, setReview] = useState("");
  const [tags, setTags] = useState<string[]>([]);
  const [friends, setFriends] = useState<string[]>([]);
  const [photos, setPhotos] = useState<string[]>([]);
  const [price, setPrice] = useState("");
  const [section, setSection] = useState("");
  const [saving, setSaving] = useState(false);
  const [lineupBusy, setLineupBusy] = useState(false);

  // Prefill from /add?event=<id> (show page buttons)
  useEffect(() => {
    const id = params.get("event");
    if (!id) return;
    const ev = catalog.getEvent(id, lib);
    if (ev) choose(ev);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const lineup = chosen ? chosen.artists.map((a) => a.name) : manual ? manual.artists : [];
  const date = chosen?.event.startDate ?? manual?.date ?? "";
  const going = !!date && date > todayISO();
  const existing = chosen ? lib.attendances.find((a) => a.eventId === chosen.event.id) : undefined;

  function choose(ev: CatalogEvent) {
    setChosen(ev);
    setManual(null);
    setName(ev.event.name);
    // Single-artist shows are ticked already; bills and festivals start empty unless you searched for one artist
    setSeen(ev.artists.length === 1 ? [ev.artists[0].name.toLowerCase()] : []);
    setStep(2);
  }

  async function chooseSfm(show: SfmShow, lead: string) {
    choose(sfmToCatalogEvent(show, lib, lead));
    setSeen([lead.toLowerCase()]);
    setLineupBusy(true);
    try {
      const full = await fetchLineup(show);
      if (full && full.artists.length > show.artists.length) {
        const ev = sfmToCatalogEvent(full, lib, lead);
        setChosen(ev);
        setName(ev.event.name);
      }
    } finally {
      setLineupBusy(false);
    }
  }

  const close = () => (window.history.length > 1 ? router.back() : router.push("/"));
  const title = step === 1 ? (manual ? "Add manually" : "Find your show") : step === 2 ? (lineup.length > 1 ? "Choose your sets" : "Check the details") : going ? "You’re going" : "Your entry";

  async function save() {
    setSaving(true);
    try {
      const status: "planned" | "attended" = going ? "planned" : "attended";
      const common: Omit<LogInput, "catalogEvent" | "manual"> = {
        status,
        rating: going ? undefined : rating,
        body: going ? undefined : review,
        liked: going ? undefined : liked,
        tags,
        sets: rateSets && !going ? sets : undefined,
        ticket: { price, section },
        friendIds: [],
        newFriendNames: friends,
        photos: going ? [] : photos,
      };
      let id: string;
      if (chosen) {
        const ev = name.trim() && name !== chosen.event.name ? { ...chosen, event: { ...chosen.event, name: name.trim() } } : chosen;
        const ids = ev.artists.filter((a) => seen.includes(a.name.toLowerCase())).map((a) => a.id);
        id = await store.logExperience({ ...common, catalogEvent: ev, seenArtistIds: ids });
      } else if (manual) {
        id = await store.logExperience({
          ...common,
          manual: { name: manual.name, type: manual.type, date: manual.date, endDate: manual.type === "festival" ? manual.endDate : undefined, venueName: manual.venue, city: manual.city, artistNames: manual.artists.length ? manual.artists.filter((a) => seen.includes(a.toLowerCase())) : [manual.name] },
        });
      } else return;
      store.toast(going ? "Added to Going" : "Show added", "ok", name || manual?.name);
      router.replace(`/${lib.user.username}/entry/${id}`);
    } catch (e) {
      store.toast("Couldn’t save", "error", (e as Error).message);
      setSaving(false);
    }
  }

  return (
    <Screen>
      <div className="sheet-stage">
        <div className="flow-sheet" role="dialog" aria-labelledby="flow-title">
          <header>
            <div>
              <span>ADD A SHOW</span>
              <strong id="flow-title">{title}</strong>
            </div>
            <button type="button" onClick={close} aria-label="Close">
              <Icon name="close" />
            </button>
          </header>
          <div className="flow-progress">
            {[1, 2, 3].map((n) => (
              <button type="button" key={n} className={n <= step ? "active" : ""} disabled={n > step} onClick={() => setStep(n)} aria-label={`Step ${n}`}>
                {n}
              </button>
            ))}
          </div>
          <div className="flow-body">
            {step === 1 && !manual && <Find onPick={choose} onPickSfm={chooseSfm} onManual={(q) => setManual({ name: q, type: "concert", date: "", endDate: "", venue: "", city: "", artists: q ? [q] : [] })} />}
            {step === 1 && manual && (
              <ManualForm
                value={manual}
                onChange={setManual}
                onBack={() => setManual(null)}
                onNext={() => {
                  setName(manual.name);
                  setSeen(manual.artists.map((a) => a.toLowerCase()));
                  setStep(2);
                }}
              />
            )}

            {step === 2 && (
              <>
                <div className="chosen-show">
                  <Cover title={name || "Untitled"} date={date} city={chosen?.venue.city ?? manual?.city} size="sm" />
                  <div>
                    <span>
                      {date ? fmtRange(date, chosen?.event.endDate ?? (manual?.type === "festival" ? manual.endDate : undefined)).toUpperCase() : ""} · {(chosen?.venue.city ?? manual?.city ?? "").toUpperCase()}
                    </span>
                    <strong>{name}</strong>
                    <p>
                      {chosen?.venue.name ?? manual?.venue} · {EVENT_TYPE_LABEL[chosen?.event.type ?? manual?.type ?? "concert"]}
                    </p>
                  </div>
                </div>
                {existing && (
                  <p className="notice">
                    This show is already in your diary. <Link href={`/${lib.user.username}/entry/${existing.id}`}>Open your entry →</Link>
                  </p>
                )}
                {chosen?.event.id.startsWith("sfm-") && <Field label="SHOW NAME" value={name} onChange={setName} />}
                {lineup.length > 0 && (
                  <>
                    <div className="sets-head">
                      <h2>{going ? "Who are you going to see?" : "Which sets did you see?"}</h2>
                      {lineup.length > 1 && (
                        <button type="button" onClick={() => setSeen(seen.length === lineup.length ? [] : lineup.map((l) => l.toLowerCase()))}>
                          {seen.length === lineup.length ? "Clear" : "Select all"}
                        </button>
                      )}
                    </div>
                    {lineupBusy && <p className="hint-line">Loading the full lineup from setlist.fm…</p>}
                    <div className="check-list">
                      {lineup.map((n) => {
                        const k = n.toLowerCase();
                        const on = seen.includes(k);
                        return (
                          <div key={n} className="check-item">
                            <button type="button" role="checkbox" aria-checked={on} onClick={() => setSeen(on ? seen.filter((x) => x !== k) : [...seen, k])}>
                              <i className={on ? "checked" : ""}>{on && <Icon name="check" size={13} />}</i>
                              <span>
                                <strong>{n}</strong>
                              </span>
                            </button>
                            {rateSets && on && !going && (
                              <div className="set-rate">
                                <StarInput size={18} label={`Rating for ${n}`} value={sets[k]?.rating} onChange={(v) => setSets({ ...sets, [k]: { ...sets[k], rating: v } })} />
                                <input placeholder="Note (optional)" aria-label={`Note for ${n}`} value={sets[k]?.note ?? ""} onChange={(e) => setSets({ ...sets, [k]: { ...sets[k], note: e.target.value } })} />
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                    {!going && <Toggle title="Rate sets" hint="Add individual ratings and notes" checked={rateSets} onChange={setRateSets} />}
                  </>
                )}
                <div className="flow-footer">
                  <Btn onClick={() => setStep(1)}>Back</Btn>
                  <Btn primary disabled={lineup.length > 0 && seen.length === 0} onClick={() => setStep(3)}>
                    Continue
                  </Btn>
                </div>
              </>
            )}

            {step === 3 && (
              <>
                {going ? (
                  <p className="notice">It’s in the future, so this goes in Going. You can add a rating and review after the night.</p>
                ) : (
                  <>
                    <div className="entry-rating">
                      <div>
                        <span>YOUR RATING</span>
                        <StarInput value={rating} onChange={setRating} />
                      </div>
                      <Heart on={liked} onClick={() => setLiked(!liked)} />
                    </div>
                    <TextArea label="REVIEW" value={review} onChange={setReview} placeholder="Write about it…" />
                  </>
                )}
                <TagField label="TAGS" values={tags} onChange={setTags} suggestions={[...new Set(lib.attendances.flatMap((a) => a.tags ?? []))]} />
                <TagField label="WENT WITH" values={friends} onChange={setFriends} suggestions={lib.friends.map((f) => f.name)} placeholder="Add a name…" />
                {!going && (
                  <div className="ps-field">
                    <span>PHOTOS</span>
                    <div className="upload-tiles">
                      <label className="upload-tile">
                        <Icon name="upload" />
                        <small>Upload</small>
                        <input
                          type="file"
                          accept="image/*"
                          multiple
                          className="sr-only"
                          onChange={async (e) => {
                            const files = [...(e.target.files ?? [])].slice(0, 6);
                            const urls = await Promise.all(files.map((f) => fileToDataUrl(f)));
                            setPhotos((p) => [...p, ...urls].slice(0, 8));
                            e.target.value = "";
                          }}
                        />
                      </label>
                      {photos.map((p, i) => (
                        <button type="button" key={i} className="photo-thumb" style={photoStyle({ url: p })} onClick={() => setPhotos(photos.filter((_, j) => j !== i))} aria-label="Remove photo">
                          <Icon name="close" size={13} />
                        </button>
                      ))}
                    </div>
                  </div>
                )}
                <details className="ticket-details">
                  <summary>
                    Ticket <span>{[price, section].filter(Boolean).join(" · ") || "Optional"}</span>
                  </summary>
                  <div className="two-fields">
                    <Field label="PRICE" value={price} onChange={setPrice} placeholder="€185" />
                    <Field label="SECTION" value={section} onChange={setSection} placeholder="General admission" />
                  </div>
                </details>
                <div className="flow-footer sticky">
                  <Btn onClick={() => setStep(2)}>Back</Btn>
                  <Btn primary onClick={save} disabled={saving}>
                    {saving ? "Saving…" : going ? "Add to Going" : "Save entry"}
                  </Btn>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </Screen>
  );
}

/* ------------------------------------------------------------- step 1 */

function Find({ onPick, onPickSfm, onManual }: { onPick: (e: CatalogEvent) => void; onPickSfm: (s: SfmShow, lead: string) => void; onManual: (q: string) => void }) {
  const { lib } = useStore();
  const [q, setQ] = useState("");
  const [local, setLocal] = useState<CatalogEvent[]>([]);
  const [remote, setRemote] = useState<{ q: string; shows: SfmShow[]; interpreted?: ShowQuery; error?: string; configured: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const abort = useRef<AbortController | null>(null);

  useEffect(() => {
    catalog.searchEvents(q, lib).then(setLocal);
  }, [q, lib]);

  useEffect(() => {
    const term = q.trim();
    if (term.length < 3) {
      setRemote(null);
      setBusy(false);
      return;
    }
    setBusy(true);
    const t = setTimeout(async () => {
      abort.current?.abort();
      const ctl = new AbortController();
      abort.current = ctl;
      try {
        const r = await searchSetlistFm(term, ctl.signal);
        setRemote({ q: term, ...r });
      } catch (e) {
        if ((e as Error).name !== "AbortError") setRemote({ q: term, shows: [], error: "Couldn’t reach setlist.fm", configured: true });
      } finally {
        if (!ctl.signal.aborted) setBusy(false);
      }
    }, 450);
    return () => clearTimeout(t);
  }, [q]);

  // setlist.fm results that aren't already shown from the local catalogue
  const sfm = useMemo(() => (remote?.shows ?? []).filter((s) => !local.some((l) => l.event.id === `sfm-${s.id}`)), [remote, local]);
  const lead = remote?.interpreted?.artist ?? q;
  const scope = remote?.interpreted && (remote.interpreted.place || remote.interpreted.year) ? [remote.interpreted.place, remote.interpreted.year].filter(Boolean).join(", ") : "";

  return (
    <>
      <label className="ps-large-search">
        <Icon name="search" />
        <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Artist, festival or venue" aria-label="Search for a show" />
      </label>
      <p className="hint-line">An artist, plus a place or year if you like: “fred again mumbai”, “odesza 2023”.</p>
      {local.length > 0 && (
        <div className="result-list">
          <span className="result-group">IN AFTERSET</span>
          {local.map((e) => (
            <button type="button" key={e.event.id} onClick={() => onPick(e)}>
              <Cover title={e.event.name} date={e.event.startDate} city={e.venue.city} size="xs" />
              <span>
                <strong>{e.event.name}</strong>
                <small>
                  {fmtRange(e.event.startDate, e.event.endDate)} · {e.venue.name}, {e.venue.city}
                </small>
              </span>
              <i>{EVENT_TYPE_LABEL[e.event.type].toUpperCase()}</i>
            </button>
          ))}
        </div>
      )}
      {q.trim().length >= 3 && (
        <div className="result-list">
          <span className="result-group">
            FROM SETLIST.FM{scope && !busy ? ` · ${remote!.interpreted!.artist.toUpperCase()} IN ${scope.toUpperCase()}` : ""} {busy && "· SEARCHING…"}
          </span>
          {remote?.configured === false && <p className="hint-line">setlist.fm isn’t connected. Add SETLISTFM_API_KEY to .env.local.</p>}
          {remote?.error && <p className="hint-line">{remote.error}</p>}
          {!busy && remote && !remote.error && sfm.length === 0 && remote.configured && <p className="hint-line">No setlist.fm shows for “{remote.q}”.</p>}
          {sfm.map((s) => (
            <button type="button" key={s.id} onClick={() => onPickSfm(s, s.artists.find((a) => a.name.toLowerCase().includes(lead.toLowerCase()))?.name ?? s.artists[0].name)}>
              <Cover title={s.artists[0].name} date={s.date} city={s.venue.city} size="xs" />
              <span>
                <strong>{s.artists.map((a) => a.name).join(", ")}</strong>
                <small>
                  {fmtRange(s.date)} · {s.venue.name}, {s.venue.city}
                </small>
              </span>
              <i>{s.tour ? "TOUR" : "SHOW"}</i>
            </button>
          ))}
        </div>
      )}
      <button type="button" className="manual-link" onClick={() => onManual(q.trim())}>
        Can’t find it? <u>Add manually</u>
      </button>
    </>
  );
}

function ManualForm({ value, onChange, onBack, onNext }: { value: Manual; onChange: (m: Manual) => void; onBack: () => void; onNext: () => void }) {
  const set = <K extends keyof Manual>(k: K, v: Manual[K]) => onChange({ ...value, [k]: v });
  const ok = value.name.trim() && value.date && value.city.trim() && (value.type !== "festival" || !value.endDate || value.endDate >= value.date);
  return (
    <form
      className="form-stack"
      onSubmit={(e) => {
        e.preventDefault();
        if (ok) onNext();
      }}
    >
      <p className="subcopy">Name, date and city are all we need.</p>
      <Field label="SHOW NAME" value={value.name} onChange={(v) => set("name", v)} placeholder="Artist or event" required autoFocus />
      <div className="ps-field">
        <span>TYPE</span>
        <div className="type-chips">
          {TYPES.map((t) => (
            <button type="button" key={t} className={cn(value.type === t && "active")} aria-pressed={value.type === t} onClick={() => set("type", t)}>
              {EVENT_TYPE_LABEL[t]}
            </button>
          ))}
        </div>
      </div>
      <div className="two-fields">
        <Field label={value.type === "festival" ? "START DATE" : "DATE"} type="date" value={value.date} onChange={(v) => set("date", v)} required />
        {value.type === "festival" && <Field label="END DATE" type="date" value={value.endDate} onChange={(v) => set("endDate", v)} />}
      </div>
      <Field label="VENUE" value={value.venue} onChange={(v) => set("venue", v)} placeholder="Parc del Fòrum" />
      <Field label="CITY" value={value.city} onChange={(v) => set("city", v)} placeholder="Barcelona" required />
      <TagField label="ARTISTS" values={value.artists} onChange={(v) => set("artists", v)} placeholder="Add an artist…" />
      <div className="flow-footer">
        <Btn onClick={onBack}>Back to search</Btn>
        <Btn primary type="submit" disabled={!ok}>
          Continue
        </Btn>
      </div>
    </form>
  );
}
