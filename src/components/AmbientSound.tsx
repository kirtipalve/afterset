"use client";
import { useCallback, useEffect, useRef, useState } from "react";

export const AMBIENT_SRC = "/audio/ambient.mp3";
const PREF_KEY = "afterset:sound";
const VOLUME = 0.25;

/**
 * The ambient soundtrack: on by default, remembered per browser, fades in and out.
 * Browsers refuse sound before the visitor interacts with the page, so when autoplay is
 * blocked playback starts on the first click, tap or key press instead.
 */
export function useAmbientSound(active: boolean, ignoreGestureFrom?: React.RefObject<HTMLElement | null>) {
  const audio = useRef<HTMLAudioElement>(null);
  const frame = useRef(0);
  const [on, setOn] = useState(true);
  const [playing, setPlaying] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const [error, setError] = useState(false);

  // Read the saved choice after mount (localStorage is not available on the server)
  useEffect(() => {
    if (localStorage.getItem(PREF_KEY) === "off") setOn(false);
  }, []);

  const fade = useCallback((target: number, done?: () => void) => {
    const el = audio.current;
    if (!el) return;
    cancelAnimationFrame(frame.current);
    const start = performance.now(), initial = el.volume;
    const tick = (now: number) => {
      // rAF's timestamp is the frame start, which can be a little before `start`
      const t = Math.min(1, Math.max(0, (now - start) / 900));
      el.volume = Math.min(1, Math.max(0, initial + (target - initial) * t));
      if (t < 1) frame.current = requestAnimationFrame(tick);
      else done?.();
    };
    frame.current = requestAnimationFrame(tick);
  }, []);

  const start = useCallback(async () => {
    const el = audio.current;
    if (!el) return;
    if (!el.paused) return fade(VOLUME);
    cancelAnimationFrame(frame.current);
    el.volume = 0;
    try {
      await el.play();
      setPlaying(true);
      setBlocked(false);
      setError(false);
      fade(VOLUME);
    } catch (e) {
      setPlaying(false);
      if ((e as DOMException).name === "NotAllowedError") setBlocked(true);
      else setError(true);
    }
  }, [fade]);

  const stop = useCallback(() => {
    const el = audio.current;
    setPlaying(false);
    if (el && !el.paused) fade(0, () => el.pause());
  }, [fade]);

  // Play while the choice is "on" on a page that has the soundtrack; fade out elsewhere
  useEffect(() => {
    if (on && active) start();
    else stop();
  }, [on, active, start, stop]);

  // Autoplay was blocked: start on the first interaction anywhere except the toggle itself
  useEffect(() => {
    if (!blocked || !on || !active) return;
    const go = (e: Event) => {
      if (ignoreGestureFrom?.current?.contains(e.target as Node)) return;
      start();
    };
    const events = ["pointerdown", "keydown", "touchstart"] as const;
    events.forEach((t) => document.addEventListener(t, go, { once: true, capture: true }));
    return () => events.forEach((t) => document.removeEventListener(t, go, { capture: true }));
  }, [blocked, on, active, start, ignoreGestureFrom]);

  useEffect(() => () => { cancelAnimationFrame(frame.current); audio.current?.pause(); }, []);

  /** Switch pressed. If sound is "on" but still waiting for a gesture, this press starts it. */
  const toggle = () => {
    if (on && blocked) return void start();
    const next = !on;
    setOn(next);
    localStorage.setItem(PREF_KEY, next ? "on" : "off");
  };

  const element = <audio ref={audio} src={AMBIENT_SRC} loop preload="auto" />;
  return { element, on, playing, blocked, error, toggle };
}
