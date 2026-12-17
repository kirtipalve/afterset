"use client";

/** Edit an entry: the same fields and controls as "Log a show", laid out as a page of grouped cards. */
import { useId, useState, type ReactNode } from "react";
import { useStore } from "@/lib/store";
import type { Entry, Library, SetNote } from "@/lib/types";
import { fmtDate, todayISO } from "@/lib/util";
import { dark, light } from "./kit";
import { FieldBox, HeartToggle, NameChips, Segmented, StarPicker, input } from "./FormKit";

function Card({ title, aside, children }: { title: string; aside?: ReactNode; children: ReactNode }) {
  return (
    <section className="grid gap-4 rounded-[14px] bg-panel p-5 lg:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-heavy text-[18px] font-extrabold tracking-[-.02em]">{title}</h2>
        {aside}
      </div>
      {children}
    </section>
  );
}

function Switch({ on, onChange, children }: { on: boolean; onChange: (v: boolean) => void; children: ReactNode }) {
  return (
    <button type="button" role="switch" aria-checked={on} onClick={() => onChange(!on)} className="inline-flex min-h-10 cursor-pointer items-center gap-2.5 text-[13px] text-muted hover:text-ink">
      <span aria-hidden className={`relative h-5 w-9 rounded-full transition-colors ${on ? "bg-[#b8eeef]" : "bg-[#2a394a]"}`}>
        <span className={`absolute top-0.5 size-4 rounded-full transition-all ${on ? "left-[18px] bg-[#101924]" : "left-0.5 bg-[#b7c8d2]"}`} />
      </span>
      {children}
    </button>
  );
}

export function EditEntry({ e, lib, onDone }: { e: Entry; lib: Library; onDone: () => void }) {
  const store = useStore();
  const uid = useId();
  const today = todayISO();
  const past = (e.event.endDate ?? e.event.startDate) <= today;
  const [attended, setAttended] = useState(e.attendance.status === "attended");
  const [rating, setRating] = useState(e.review?.rating);
  const [liked, setLiked] = useState(!!e.attendance.liked);
  const [body, setBody] = useState(e.review?.body ?? "");
  const [song, setSong] = useState(e.review?.favouriteSong ?? "");
  const [moment, setMoment] = useState(e.review?.favouriteMoment ?? "");
  const [tags, setTags] = useState(e.attendance.tags ?? []);
  const [friends, setFriends] = useState(e.friends.map((f) => f.name));
  const [price, setPrice] = useState(e.attendance.ticket?.price ?? "");
  const [section, setSection] = useState(e.attendance.ticket?.section ?? "");
  const lineup = lib.performances.filter((p) => p.eventId === e.event.id);
  const [seen, setSeen] = useState(e.attendance.performanceIds);
  const [sets, setSets] = useState<Record<string, SetNote>>(e.attendance.sets ?? {});
  const [rateSets, setRateSets] = useState(Object.keys(e.attendance.sets ?? {}).length > 0);
  const [date, setDate] = useState(e.event.startDate);
  const [dateError, setDateError] = useState("");
  const multiDay = !!e.event.endDate && e.event.endDate !== e.event.startDate;
  const cover = e.artists.find((a) => a.imageUrl)?.imageUrl;
  const noSets = lineup.length > 0 && seen.length === 0;

  const save = () => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return setDateError("Choose a date.");
    if (attended && date > today) return setDateError("A show you went to can’t be in the future. Change the date, or mark it as Going.");
    if (date !== e.event.startDate) store.setEventDate(e.event.id, date);
    const cleanSets: Record<string, SetNote> = {};
    if (rateSets) for (const pid of seen) if (sets[pid]?.rating || sets[pid]?.note?.trim()) cleanSets[pid] = { rating: sets[pid].rating, note: sets[pid].note?.trim() || undefined };
    store.updateAttendance(e.attendance.id, {
      status: attended ? "attended" : "planned",
      liked,
      tags,
      performanceIds: seen,
      sets: Object.keys(cleanSets).length ? cleanSets : undefined,
      ticket: { ...(e.attendance.ticket ?? { ticketNo: "" }), price: price || undefined, section: section || undefined },
    });
    store.setFriendsByName(e.attendance.id, friends);
    if (attended) store.updateReview(e.attendance.id, { rating, body: body.trim() || undefined, favouriteSong: song.trim() || undefined, favouriteMoment: moment.trim() || undefined });
    store.toast("Entry saved", "ok", e.event.name);
    onDone();
  };

  return (
    <div className="mx-auto grid max-w-[720px] gap-4 pb-28">
      <header className="flex items-center gap-4 py-2">
        {cover
          // eslint-disable-next-line @next/next/no-img-element
          ? <img src={cover} alt="" className="size-16 shrink-0 rounded-[12px] object-cover" />
          : <span aria-hidden className="grid size-16 shrink-0 place-items-center rounded-[12px] bg-panel font-heavy text-[24px] font-extrabold text-muted">{e.event.name.slice(0, 1)}</span>}
        <div className="min-w-0">
          <span className="font-strong text-[11px] font-bold tracking-[.08em] text-muted uppercase">Edit entry</span>
          <h1 className="truncate font-heavy text-[30px] leading-tight font-extrabold tracking-[-.04em] lg:text-[36px]">{e.event.name}</h1>
          <p className="text-[13px] text-muted">{[e.venue?.name, e.place.city].filter(Boolean).join(", ")}</p>
        </div>
      </header>

      <Card title="When">
        <div className="flex flex-wrap items-end gap-4">
          <FieldBox label={multiDay ? "First day" : "Date"} htmlFor={`${uid}-date`} className="w-[190px]">
            <input id={`${uid}-date`} type="date" className={input} value={date} required max={attended ? today : undefined}
              onChange={(ev) => { setDate(ev.target.value); setDateError(""); }} aria-describedby={`${uid}-date-err`} />
          </FieldBox>
          {past
            ? <Segmented label="Did you go?" value={attended ? "went" : "going"} onChange={(v) => setAttended(v === "went")}
                options={[{ value: "went", label: "I went" }, { value: "going", label: "I’m going" }]} />
            : <span className="pb-3 text-[12px] text-muted">On your Going list until {fmtDate(e.event.endDate ?? e.event.startDate)}</span>}
        </div>
        <p id={`${uid}-date-err`} role="alert" className="-mt-2 text-[13px] text-[#f6b4c8] empty:hidden">{dateError}</p>
      </Card>

      {attended && (
        <Card title="Your night" aside={<HeartToggle on={liked} onChange={setLiked} />}>
          <StarPicker value={rating} onChange={setRating} />
          <FieldBox label="Review" optional htmlFor={`${uid}-review`}>
            <textarea id={`${uid}-review`} className={`${input} min-h-32 py-2.5 leading-relaxed`} maxLength={4000} value={body} placeholder="What made it?" onChange={(ev) => setBody(ev.target.value)} />
          </FieldBox>
          <div className="grid gap-3 sm:grid-cols-2">
            <FieldBox label="Favourite song" optional htmlFor={`${uid}-song`}><input id={`${uid}-song`} className={input} maxLength={120} value={song} onChange={(ev) => setSong(ev.target.value)} /></FieldBox>
            <FieldBox label="Favourite moment" optional htmlFor={`${uid}-moment`}><input id={`${uid}-moment`} className={input} maxLength={200} value={moment} onChange={(ev) => setMoment(ev.target.value)} /></FieldBox>
          </div>
        </Card>
      )}

      {lineup.length > 0 && (
        <Card title={attended ? "Sets you saw" : "Who you’re seeing"} aside={attended && <Switch on={rateSets} onChange={setRateSets}>Rate each set</Switch>}>
          <ul className="grid gap-2">
            {lineup.map((p) => {
              const a = lib.artists.find((x) => x.id === p.artistId);
              if (!a) return null;
              const on = seen.includes(p.id);
              return (
                <li key={p.id} className={`rounded-[10px] ring-1 transition-colors ${on ? "bg-[#1c2a3a] ring-[#b8eeef40]" : "ring-[#22303f]"}`}>
                  <button type="button" role="checkbox" aria-checked={on} onClick={() => setSeen(on ? seen.filter((x) => x !== p.id) : [...seen, p.id])}
                    className="flex min-h-12 w-full cursor-pointer items-center gap-3 px-3 text-left">
                    <span aria-hidden className={`grid size-5 shrink-0 place-items-center rounded-[5px] text-[12px] font-bold ${on ? "bg-[#b8eeef] text-[#101924]" : "ring-1 ring-[#3a4c5e]"}`}>{on ? "✓" : ""}</span>
                    {a.imageUrl
                      // eslint-disable-next-line @next/next/no-img-element
                      ? <img src={a.imageUrl} alt="" className="size-8 rounded-full object-cover" />
                      : <span aria-hidden className="grid size-8 place-items-center rounded-full bg-[#22303f] text-[12px] font-bold text-muted">{a.name.slice(0, 1)}</span>}
                    <span className="font-strong text-[14px] font-bold">{a.name}</span>
                  </button>
                  {rateSets && on && attended && (
                    <div className="grid gap-2 px-3 pb-3 sm:grid-cols-[auto_1fr] sm:items-center sm:gap-4">
                      <StarPicker size={20} label={`Rating for ${a.name}`} value={sets[p.id]?.rating} onChange={(v) => setSets({ ...sets, [p.id]: { ...sets[p.id], rating: v } })} />
                      <input className={input} placeholder="A note on this set (optional)" aria-label={`Note for ${a.name}`} value={sets[p.id]?.note ?? ""} onChange={(ev) => setSets({ ...sets, [p.id]: { ...sets[p.id], note: ev.target.value } })} />
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
          {noSets && <p className="text-[12px] text-[#f6b4c8]">Pick at least one set to save.</p>}
        </Card>
      )}

      <Card title="Company and ticket">
        <FieldBox label="Went with" optional htmlFor={`${uid}-friends`}>
          <NameChips id={`${uid}-friends`} values={friends} onChange={setFriends} suggestions={lib.friends.map((f) => f.name)} placeholder="Type a name, press Enter" />
        </FieldBox>
        <FieldBox label="Tags" optional htmlFor={`${uid}-tags`}>
          <NameChips id={`${uid}-tags`} values={tags} onChange={setTags} suggestions={[...new Set(lib.attendances.flatMap((a) => a.tags ?? []))]} placeholder="e.g. birthday, front row" />
        </FieldBox>
        <div className="grid grid-cols-2 gap-3">
          <FieldBox label="Ticket price" optional htmlFor={`${uid}-price`}><input id={`${uid}-price`} className={input} maxLength={20} value={price} placeholder="$85" onChange={(ev) => setPrice(ev.target.value)} /></FieldBox>
          <FieldBox label="Section or seat" optional htmlFor={`${uid}-section`}><input id={`${uid}-section`} className={input} maxLength={60} value={section} placeholder="GA" onChange={(ev) => setSection(ev.target.value)} /></FieldBox>
        </div>
      </Card>

      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-[#22303f] bg-[#101924]/95 backdrop-blur">
        <div className="mx-auto flex max-w-[720px] items-center justify-end gap-2 px-4 py-3">
          <button type="button" className={dark} onClick={onDone}>Cancel</button>
          <button type="button" className={`${light} min-w-[130px] disabled:cursor-not-allowed disabled:opacity-60`} onClick={save} disabled={noSets}>Save entry</button>
        </div>
      </div>
    </div>
  );
}
