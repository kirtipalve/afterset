"use client";

import { useEffect, useState } from "react";
import { usernameAvailable } from "./providers/supabase";

const RESERVED = new Set(["add", "search", "settings", "sign-in", "welcome", "show", "artist", "venue", "api", "about", "admin", "help", "privacy", "terms"]);

/** Validates a username and, with Supabase, checks nobody else has it. */
export function useUsername(value: string, current: string) {
  const clean = value.trim().toLowerCase();
  const formatError = !/^[a-z0-9_]{3,24}$/.test(clean) ? "3–24 characters: letters, numbers and _" : RESERVED.has(clean) ? "That name is reserved" : null;
  const [taken, setTaken] = useState<{ name: string; taken: boolean } | null>(null);
  useEffect(() => {
    if (formatError || clean === current) return;
    let live = true;
    const t = setTimeout(async () => {
      const ok = await usernameAvailable(clean);
      if (live && ok !== null) setTaken({ name: clean, taken: !ok });
    }, 350);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [clean, current, formatError]);
  const error = formatError ?? (taken?.name === clean && taken.taken ? "That username is taken" : null);
  return { clean, error };
}
