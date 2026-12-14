"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { getEntries, getPlanned } from "@/lib/selectors";
import { computeStats } from "@/lib/stats";
import { useStore } from "@/lib/store";
import { todayISO } from "@/lib/util";
import { toShow } from "./adapt";
import { AppFrame } from "./Frame";
import { LogShowDialog } from "./LogShow";
import { LogButton, Metrics, Orbit, ShowCard, format, isoDay, sec, toDate, type Show } from "./kit";

/** Set once Home has appeared in this page load; client-side returns to Home skip the sequence. */
let revealedThisLoad = false;

/** The arrival sequence plays the first time Home appears after the app loads, as in the export. */
function useReveal(skip = false) {
  // Decided on the first render so the page never flashes fully visible before fading in.
  // (Home only renders in the browser, after the saved diary has loaded.)
  const [reveal, setReveal] = useState(() => typeof window !== "undefined" && !revealedThisLoad && !skip);
  useEffect(() => {
    revealedThisLoad = true;
  }, []);
  useEffect(() => {
    if (!reveal) return;
    const timeout = window.setTimeout(() => setReveal(false), matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 4450);
    return () => window.clearTimeout(timeout);
  }, [reveal]);
  return reveal;
}

/** `logging` opens Log a show on arrival (the /add route); `onLogClose` runs when it closes. */
export default function Home({ logging: startLogging = false, logEventId, onLogClose }: { logging?: boolean; logEventId?: string | null; onLogClose?: () => void } = {}) {
  const { lib, updateAttendance, toast, demo, signOut } = useStore();
  const router = useRouter();
  const reveal = useReveal(startLogging);
  const [logging, setLogging] = useState(startLogging);
  const today = todayISO();
  const lifetime = useMemo(() => computeStats(lib), [lib]);
  const metrics = [lifetime.totalEvents, lifetime.uniqueArtists, lifetime.cities.length];
  const entries = getEntries(lib);
  const planned = getPlanned(lib);
  const going = planned.filter((e) => (e.event.endDate ?? e.event.startDate) >= today);
  const missed = planned.filter((e) => (e.event.endDate ?? e.event.startDate) < today);
  const upcoming = going.slice(0, 4).map((e) => toShow(lib, e));
  const recent = entries.slice(0, 4).map((e) => toShow(lib, e));
  const open = (show: Show) => router.push(show.href);
  const log = () => setLogging(true);
  const closeLog = () => {
    setLogging(false);
    onLogClose?.();
  };
  const now = new Date();
  const rid = (id: string) => (reveal ? `34:${id}` : undefined);
  const name = lib.user.displayName.trim().split(/\s+/)[0] || lib.user.username;

  // On this day: a show from an earlier year on today's date.
  const memoryEntry = entries.find((e) => e.event.startDate.slice(5) === today.slice(5) && e.event.startDate < today);
  const memory = memoryEntry && toShow(lib, memoryEntry);
  const memoryTitle = memory && (memory.title && memory.title !== memory.artist ? `${memory.artist} at ${memory.title}` : memory.venue ? `${memory.artist} at ${memory.venue}` : memory.artist);
  // Still going? Shows you planned that have passed come first (did you go?), then the next one.
  const stillEntry = missed[0] ?? going[0];
  const still = stillEntry && toShow(lib, stillEntry);
  const stillPast = !!stillEntry && stillEntry === missed[0];
  const confirm = () => {
    if (!still) return;
    if (stillPast) {
      updateAttendance(still.id, { status: "attended" });
      toast("Moved to your diary", "ok", "Add a rating and a few words.");
      router.push(`${still.href}?edit=1`);
    } else open(still);
  };
  const nextMilestone = (Math.floor(metrics[0] / 10) + 1) * 10;
  const insights: [string, string, string][] = [
    ["ON THIS DAY", memoryTitle ?? "Nothing on this day yet", memory ? `${format(toDate(memory.date), { day: "numeric", month: "long", year: "numeric" })} · ${memory.city}` : "Shows from past years on this date appear here."],
    ["STILL GOING?", still ? `${still.artist}${still.venue ? ` at ${still.venue}` : ""}` : "No upcoming shows", still ? "Confirm attendance →" : "Log a show to make plans."],
    ["PERSONAL MILESTONE", `${metrics[0]} shows logged`, `${nextMilestone - metrics[0] === 2 ? "Two" : nextMilestone - metrics[0]} more to reach ${nextMilestone}.`],
  ];

  return (
    <AppFrame home reveal={reveal}>
      <div data-node-id={reveal ? "34:1166" : "2:21"} className="space-y-6 sm:space-y-12 lg:space-y-5">
        <header className="relative mb-9 sm:mb-11 lg:mb-5 lg:min-h-[174px]">
          <time data-reveal-motion={rid("1254")} dateTime={isoDay(now)} className="block font-strong text-[11px] font-bold tracking-[.77px] text-ice uppercase">{format(now, { weekday: "long", day: "numeric", month: "long", year: "numeric" })}</time>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-x-2 gap-y-2 sm:mt-4 lg:mt-1 lg:items-start">
            <h1 data-reveal-motion={rid("1255")} className="min-w-0 font-heavy text-[clamp(30px,11vw,43px)] leading-[1.1] font-extrabold tracking-[-.05em] break-words sm:text-[55px] lg:text-[64px] lg:leading-[1.3]">Hey, {name}.</h1>
            {demo ? <div data-reveal-motion={rid("1256")} className="flex flex-col items-end gap-1.5">
              <LogButton onClick={log} />
              {/* Only in the sample diary: a quiet way out, under the Figma header's button */}
              <button type="button" onClick={async () => { await signOut(); router.replace("/"); }}
                className="-my-2.5 inline-flex min-h-11 cursor-pointer items-center gap-1.5 font-strong text-[11px] font-bold tracking-[.4px] text-muted hover:text-ink">
                <span className="rounded-full bg-[#ffffff14] px-2 py-0.5 text-[10px] tracking-[.7px] text-ice">DEMO</span>Leave demo
              </button>
            </div> : <LogButton onClick={log} revealId={rid("1256")} />}
          </div>
          <div className="mt-4 sm:mt-2 lg:mt-0"><Metrics metrics={metrics} revealId={rid("1257")} /></div>
          <Orbit reveal={reveal} />
        </header>
        <section aria-label="Coming up">
          <h2 data-reveal-motion={rid("1318")} className={`${sec} mb-2.5 lg:mb-[13px]`}>Coming up</h2>
          {upcoming.length ? <div className="grid grid-cols-2 gap-x-2.5 gap-y-1.5 sm:grid-cols-4 sm:gap-x-[18px] lg:gap-x-6">
            {upcoming.map((show, i) => {
              const days = Math.round((toDate(show.date).getTime() - toDate(isoDay(now)).getTime()) / 86400000);
              return <ShowCard key={show.id} show={show} variant="upcoming" index={i} open={open} revealId={rid(["1321", "1332", "1342", "1352"][i])}
                relative={i === 0 && days >= 0 && days <= 14 ? (days === 0 ? "Today" : `In ${days} ${days === 1 ? "day" : "days"}`) : undefined} />;
            })}
          </div> : <p className="text-sm text-muted">No upcoming shows yet.</p>}
        </section>
        <section aria-label="Recently attended">
          <div data-reveal-motion={rid("1363")} className="mb-2 flex flex-wrap items-center justify-between gap-x-3">
            <h2 className={sec}>Recently attended</h2>
            <button type="button" className="min-h-11 cursor-pointer font-strong text-[12px] font-bold text-ice hover:underline" onClick={() => router.push(`/${lib.user.username}/diary`)}>Open diary ↗</button>
          </div>
          {recent.length ? <div className="grid grid-cols-2 gap-x-2.5 gap-y-4 sm:grid-cols-4 sm:gap-x-[18px] lg:gap-x-6">
            {recent.map((show, i) => <ShowCard key={show.id} show={show} variant="recent" index={i} open={open} revealId={rid(["1367", "1376", "1385", "1394"][i])} />)}
          </div> : <p className="text-sm text-muted">No attended shows yet.</p>}
        </section>
        <section aria-label="Diary highlights" className="grid gap-4 sm:grid-cols-3 lg:gap-6">
          {insights.map(([label, title, note], i) => {
            const content = <><span className="hidden font-strong text-[10px] font-bold tracking-[.55px] text-ice lg:block">{label}</span>
              <span className="font-strong text-[15px] font-bold lg:hidden">{label === "ON THIS DAY" ? "On this day" : label === "STILL GOING?" ? "Still going?" : "Personal milestone"}</span>
              <span className="hidden font-strong text-[19px] font-bold lg:mt-2 lg:block">{title}</span>
              <span className="font-regular text-[12px] text-muted lg:mt-1"><span className="lg:hidden">{i === 0 ? (memory ? `${memoryTitle} · ${memory.date.slice(0, 4)}` : note) : i === 1 && still ? `Confirm ${still.artist} →` : i === 2 ? title : note}</span><span className="hidden lg:inline">{note}</span></span></>;
            const classes = "flex min-h-[76px] flex-col justify-center rounded-[10px] bg-[#27222c] px-4 py-3 text-left lg:min-h-[126px] lg:justify-start lg:bg-panel lg:py-4";
            if (i === 1 && still) return <button key={label} type="button" data-reveal-motion={rid("1408")} onClick={confirm} className={`${classes} cursor-pointer hover:bg-[#342a38]`}>{content}</button>;
            if (i === 0 && memory) return <button key={label} type="button" data-reveal-motion={rid("1404")} onClick={() => open(memory)} className={`${classes} cursor-pointer hover:bg-[#342a38]`}>{content}</button>;
            return <article key={label} data-reveal-motion={rid(i === 0 ? "1404" : "1412")} className={classes}>{content}</article>;
          })}
        </section>
      </div>
      {logging && <LogShowDialog close={closeLog} eventId={logEventId} />}
    </AppFrame>
  );
}
