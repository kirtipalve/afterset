"use client";

import { Cloud, Download, HardDrive, LogOut, RotateCcw, Upload } from "lucide-react";
import { useRef, useState } from "react";
import { Avatar, Btn, Kicker } from "@/components/ui";
import { getSupabase } from "@/lib/providers/supabase";
import { useStore } from "@/lib/store";
import type { Library } from "@/lib/types";
import { fileToDataUrl } from "@/lib/util";

export default function SettingsPage() {
  const { lib, updateProfile, resetDemo, startFresh, importLibrary, toast, mode, cloudAvailable, sessionEmail, signOut, saveError } = useStore();
  const u = lib.user;
  const [form, setForm] = useState({ displayName: u.displayName, username: u.username, bio: u.bio, homeCity: u.homeCity, pronouns: u.pronouns ?? "" });
  const [confirm, setConfirm] = useState<null | "reset" | "fresh">(null);
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const avatarRef = useRef<HTMLInputElement>(null);
  const importRef = useRef<HTMLInputElement>(null);
  const usernameOk = /^[a-z0-9_.]{3,30}$/.test(form.username);

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    if (!usernameOk) return toast("Usernames: 3–30 lowercase letters, numbers, _ or .", "pink");
    updateProfile({ ...form, pronouns: form.pronouns || undefined });
    toast("Profile saved ✦");
  };

  const exportData = () => {
    const blob = new Blob([JSON.stringify(lib, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `afterset-${u.username}-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
    toast("Diary exported");
  };

  const importData = async (f?: File) => {
    if (!f) return;
    try {
      const data = JSON.parse(await f.text()) as Library;
      if (!data.user || !Array.isArray(data.attendances) || !Array.isArray(data.events)) throw new Error();
      importLibrary(data);
      setForm({ displayName: data.user.displayName, username: data.user.username, bio: data.user.bio, homeCity: data.user.homeCity, pronouns: data.user.pronouns ?? "" });
    } catch {
      toast("That file doesn't look like an Afterset export", "pink");
    }
  };

  const sendLink = async (e: React.FormEvent) => {
    e.preventDefault();
    const sb = getSupabase();
    if (!sb || !email) return;
    const { error } = await sb.auth.signInWithOtp({ email, options: { emailRedirectTo: window.location.origin + "/settings" } });
    if (error) toast(error.message, "pink");
    else setSent(true);
  };

  const field = "h-12 w-full border border-ink-500 bg-ink-800 px-4 outline-none transition focus:border-lime";
  const label = "mb-1 block font-mono text-[10px] uppercase tracking-widest text-ink-300";

  return (
    <div className="mx-auto max-w-3xl space-y-16 px-4 pb-24 pt-8 sm:px-6 sm:pt-12">
      <h1 className="font-display text-huge font-extrabold uppercase">Settings</h1>

      {/* Profile */}
      <section>
        <Kicker className="mb-4">Profile</Kicker>
        <form onSubmit={save} className="space-y-4">
          <div className="flex items-center gap-4">
            <Avatar name={form.displayName || "?"} hue={300} src={u.avatarUrl} size={72} />
            <div className="flex gap-2">
              <Btn variant="ghost" onClick={() => avatarRef.current?.click()} className="py-2">
                Upload photo
              </Btn>
              {u.avatarUrl && (
                <Btn variant="ghost" onClick={() => updateProfile({ avatarUrl: undefined })} className="py-2">
                  Remove
                </Btn>
              )}
            </div>
            <input
              ref={avatarRef}
              type="file"
              accept="image/*"
              hidden
              onChange={async (e) => {
                const f = e.target.files?.[0];
                if (f) {
                  updateProfile({ avatarUrl: await fileToDataUrl(f, 400) });
                  toast("Looking good");
                }
              }}
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <label>
              <span className={label}>Display name</span>
              <input className={field} value={form.displayName} onChange={(e) => setForm({ ...form, displayName: e.target.value })} />
            </label>
            <label>
              <span className={label}>Username · afterset/u/{form.username || "…"}</span>
              <input className={field} value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value.toLowerCase().replace(/\s/g, "") })} />
              {!usernameOk && <span className="mt-1 block text-xs text-pink">3–30 characters: a–z, 0–9, _ or .</span>}
            </label>
            <label>
              <span className={label}>Home city (used for travel estimates)</span>
              <input className={field} value={form.homeCity} onChange={(e) => setForm({ ...form, homeCity: e.target.value })} />
            </label>
            <label>
              <span className={label}>Pronouns</span>
              <input className={field} value={form.pronouns} onChange={(e) => setForm({ ...form, pronouns: e.target.value })} />
            </label>
          </div>
          <label className="block">
            <span className={label}>Bio</span>
            <textarea rows={3} maxLength={180} className="w-full border border-ink-500 bg-ink-800 p-4 font-serif text-lg italic outline-none focus:border-lime" value={form.bio} onChange={(e) => setForm({ ...form, bio: e.target.value })} />
          </label>
          <Btn type="submit">Save profile</Btn>
        </form>
      </section>

      {/* Storage */}
      <section>
        <Kicker className="mb-4">Where your diary lives</Kicker>
        <div className="rounded-[4px] border border-ink-500 p-5">
          {mode === "cloud" ? (
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <Cloud className="text-lime" />
                <div>
                  <div className="font-display text-xl font-extrabold">Synced with Supabase</div>
                  <div className="text-sm text-ink-300">Signed in as {sessionEmail}</div>
                </div>
              </div>
              <Btn variant="ghost" onClick={signOut}>
                <LogOut size={15} /> Sign out
              </Btn>
            </div>
          ) : (
            <>
              <div className="flex items-center gap-3">
                <HardDrive className="text-lavender" />
                <div>
                  <div className="font-display text-xl font-extrabold">Demo mode, saved in this browser</div>
                  <div className="text-sm text-ink-300">Everything stays on this device in localStorage. Nothing is uploaded.</div>
                </div>
              </div>
              {cloudAvailable ? (
                sent ? (
                  <p className="mt-4 text-lime">Check your inbox for a sign-in link ✦ Your current diary will be uploaded on first sign-in.</p>
                ) : (
                  <form onSubmit={sendLink} className="mt-4 flex flex-col gap-2 sm:flex-row">
                    <input type="email" required placeholder="you@email.com" value={email} onChange={(e) => setEmail(e.target.value)} className={field} />
                    <Btn type="submit" className="shrink-0">
                      Email me a sign-in link
                    </Btn>
                  </form>
                )
              ) : (
                <div className="mt-4 border-t border-ink-600 pt-4 text-sm text-ink-300">
                  To sync across devices and share a public profile: create a Supabase project, run <code className="text-cream">supabase/schema.sql</code>, then set <code className="text-cream">NEXT_PUBLIC_SUPABASE_URL</code> and <code className="text-cream">NEXT_PUBLIC_SUPABASE_ANON_KEY</code> in <code className="text-cream">.env.local</code> and restart.
                </div>
              )}
            </>
          )}
          {saveError && <p className="mt-3 text-sm text-pink">Last save failed: {saveError}</p>}
        </div>
      </section>

      {/* Data */}
      <section>
        <Kicker className="mb-4">Your data</Kicker>
        <div className="flex flex-wrap gap-2">
          <Btn variant="ghost" onClick={exportData}>
            <Download size={15} /> Export JSON
          </Btn>
          <Btn variant="ghost" onClick={() => importRef.current?.click()}>
            <Upload size={15} /> Import JSON
          </Btn>
          <input ref={importRef} type="file" accept="application/json" hidden onChange={(e) => importData(e.target.files?.[0])} />
          <Btn variant="ghost" onClick={() => setConfirm("reset")}>
            <RotateCcw size={15} /> Restore demo diary
          </Btn>
          <Btn variant="ghost" onClick={() => setConfirm("fresh")}>
            Start from scratch
          </Btn>
        </div>
        {confirm && (
          <div className="mt-4 rounded-[4px] border border-pink p-4">
            <p>{confirm === "reset" ? "Replace everything with the demo diary (32 nights, 47 artists)? Your own entries will be lost." : "Wipe every entry, photo and friend and start with an empty diary?"}</p>
            <div className="mt-3 flex gap-2">
              <Btn
                variant="pink"
                onClick={() => {
                  if (confirm === "reset") {
                    resetDemo();
                    const d = { displayName: "Noor Vance", username: "nightshift", bio: "", homeCity: "New York", pronouns: "she/her" };
                    setForm({ ...d, bio: "Chasing basslines across time zones. Will cry at a sunset set. Brooklyn based, Ibiza minded." });
                  } else startFresh();
                  setConfirm(null);
                }}
              >
                Yes, do it
              </Btn>
              <Btn variant="ghost" onClick={() => setConfirm(null)}>
                Cancel
              </Btn>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
