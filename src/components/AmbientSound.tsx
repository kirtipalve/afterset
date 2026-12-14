"use client";
import { useEffect, useRef, useState } from "react";

export const AMBIENT_SRC = "/audio/ambient.mp3";

/** Opt-in ambient soundtrack: muted until toggled, fades in and out, stops on unmount. */
export function useAmbientSound() {
  const audio = useRef<HTMLAudioElement>(null);
  const frame = useRef(0);
  const [playing, setPlaying] = useState(false);
  const [error, setError] = useState(false);
  useEffect(() => {
    const el = audio.current;
    return () => { cancelAnimationFrame(frame.current); el?.pause(); };
  }, []);
  function fade(target: number, done?: () => void) {
    const el = audio.current;
    if (!el) return;
    cancelAnimationFrame(frame.current);
    const start = performance.now(), initial = el.volume;
    function tick(now: number) {
      const t = Math.min(1, (now - start) / 900);
      el!.volume = initial + (target - initial) * t;
      if (t < 1) frame.current = requestAnimationFrame(tick);
      else done?.();
    }
    frame.current = requestAnimationFrame(tick);
  }
  async function toggle() {
    const el = audio.current;
    if (!el) return;
    if (playing) { setPlaying(false); fade(0, () => el.pause()); return; }
    cancelAnimationFrame(frame.current);
    el.volume = 0;
    try { await el.play(); setError(false); setPlaying(true); fade(.25); }
    catch { setError(true); setPlaying(false); }
  }
  const element = <audio ref={audio} src={AMBIENT_SRC} loop preload="none" />;
  return { element, playing, error, toggle };
}

export default function AmbientSound() {
  const { element, playing, error, toggle } = useAmbientSound();
  return <div style={{display:"flex",alignItems:"center",gap:8,fontSize:12,color:"var(--secondary)",position:"relative",zIndex:2}}>
    {element}
    <button type="button" aria-pressed={playing} onClick={toggle} style={{background:"transparent",border:0,color:"inherit",cursor:"pointer",padding:"8px 0",display:"inline-flex",alignItems:"center",gap:7}}>
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><path d="M3 9h4l5-4v14l-5-4H3z"/>{playing?<path d="M16 8q5 4 0 8M19 5q8 7 0 14"/>:<path d="m16 9 6 6m0-6-6 6"/>}</svg>
      Sound {playing?"on":"off"}
    </button>{error && <span role="status">Audio unavailable</span>}
  </div>;
}
