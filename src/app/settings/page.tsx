"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { RequireSignIn, Screen } from "@/components/Shell";
import { Avatar, Btn, Field, Icon, PageHead, TextArea, Toggle } from "@/components/ui";
import { LocalLibraryProvider } from "@/lib/providers/local";
import { getEntries } from "@/lib/selectors";
import { useStore } from "@/lib/store";
import { useUsername } from "@/lib/useUsername";
import { EVENT_TYPE_LABEL, type Library } from "@/lib/types";
import { cn, fileToDataUrl } from "@/lib/util";

const TABS = ["Profile", "Account", "Privacy", "Import", "Export", "Delete account"] as const;
type Tab = (typeof TABS)[number];

export default function Page() {
  return (
    <RequireSignIn>
      <Suspense>
        <Settings />
      </Suspense>
    </RequireSignIn>
  );
}

function download(name: string, text: string, type: string) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function toCsv(lib: Library) {
  const esc = (v: unknown) => {
    const s = v == null ? "" : String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const head = ["date", "end_date", "show", "type", "venue", "city", "country", "artists_seen", "rating", "liked", "review", "tags", "went_with", "ticket_price", "ticket_section"];
  const rows = getEntries(lib).map((e) => [
    e.event.startDate,
    e.event.endDate ?? "",
    e.event.name,
    EVENT_TYPE_LABEL[e.event.type],
    e.venue.name,
    e.venue.city,
    e.venue.country,
    e.artists.map((a) => a.name).join("; "),
    e.review?.rating ?? "",
    e.attendance.liked ? "yes" : "",
    e.review?.body ?? "",
    (e.attendance.tags ?? []).join("; "),
    e.friends.map((f) => f.name).join("; "),
    e.attendance.ticket?.price ?? "",
    e.attendance.ticket?.section ?? "",
  ]);
  return [head, ...rows].map((r) => r.map(esc).join(",")).join("\n");
}

function Settings() {
  const store = useStore();
  const { lib } = store;
  const router = useRouter();
  const sp = useSearchParams();
  const tab: Tab = (TABS as readonly string[]).includes(sp.get("tab") ?? "") ? (sp.get("tab") as Tab) : "Profile";
  const go = (t: Tab) => router.replace(`/settings${t === "Profile" ? "" : `?tab=${encodeURIComponent(t)}`}`, { scroll: false });

  const [name, setName] = useState(lib.user.displayName);
  const [username, setUsername] = useState(lib.user.username);
  const [bio, setBio] = useState(lib.user.bio);
  const [city, setCity] = useState(lib.user.homeCity);
  const { clean, error: usernameError } = useUsername(username, lib.user.username);

  return (
    <Screen>
      <PageHead title="Settings" />
      <div className="settings-layout">
        <aside>
          {TABS.map((t) => (
            <button type="button" key={t} className={cn(tab === t && "active", t === "Delete account" && tab !== t && "danger")} onClick={() => go(t)} aria-current={tab === t ? "page" : undefined}>
              {t}
              <Icon name="chevron" size={14} />
            </button>
          ))}
        </aside>
        <section className="settings-panel">
          <h2>{tab}</h2>

          {tab === "Profile" && (
            <form
              className="form-stack"
              onSubmit={(e) => {
                e.preventDefault();
                if (usernameError) return;
                store.updateProfile({ displayName: name.trim() || clean, username: clean, bio: bio.trim(), homeCity: city.trim() });
                store.toast("Profile saved");
              }}
            >
              <div className="avatar-upload-row">
                <Avatar name={name} url={lib.user.avatarUrl} size="lg" />
                <label className="ps-btn">
                  Change photo
                  <input
                    type="file"
                    accept="image/*"
                    className="sr-only"
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      if (f) store.updateProfile({ avatarUrl: await fileToDataUrl(f, 400) });
                    }}
                  />
                </label>
                {lib.user.avatarUrl && (
                  <button type="button" className="text-btn" onClick={() => store.updateProfile({ avatarUrl: undefined })}>
                    Remove
                  </button>
                )}
              </div>
              <Field label="DISPLAY NAME" value={name} onChange={setName} />
              <Field label="USERNAME" value={username} onChange={(v) => setUsername(v.replace(/\s/g, ""))} maxLength={24} />
              {usernameError && <p className="field-error">{usernameError}</p>}
              <TextArea label="BIO" value={bio} onChange={setBio} />
              <Field label="HOME CITY" value={city} onChange={setCity} />
              <button type="submit" className="ps-btn primary" disabled={!!usernameError}>
                Save changes
              </button>
            </form>
          )}

          {tab === "Account" && (
            <div className="form-stack">
              <div className="connected">
                <span>G</span>
                <div>
                  <strong>Google</strong>
                  <p>{store.mode === "cloud" ? `Signed in as ${store.sessionEmail ?? "your Google account"}` : "Local mode. Supabase isn’t connected, so your diary is saved in this browser only."}</p>
                </div>
              </div>
              <Btn
                onClick={async () => {
                  await store.signOut();
                  router.replace("/");
                }}
              >
                Sign out
              </Btn>
            </div>
          )}

          {tab === "Privacy" && (
            <Toggle
              title="Public profile"
              hint="Anyone with the link can see your diary, lists and stats"
              checked={lib.user.isPublic !== false}
              onChange={(v) => {
                store.updateProfile({ isPublic: v });
                store.toast(v ? "Profile is public" : "Profile is private");
              }}
            />
          )}

          {tab === "Import" && (
            <div className="form-stack">
              <div className="import-card disabled" aria-disabled="true">
                <div className="import-icon">S</div>
                <p>
                  <strong>Import from setlist.fm</strong>
                  <span>Your “attended” shows. Coming soon.</span>
                </p>
              </div>
              <label className="drop-zone">
                <Icon name="upload" />
                <strong>Restore an Afterset backup</strong>
                <p>Choose a .json file from Export. It replaces what’s here.</p>
                <input
                  type="file"
                  accept="application/json,.json"
                  className="sr-only"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    try {
                      const data = JSON.parse(await f.text()) as Library;
                      if (!data || !Array.isArray(data.attendances) || !Array.isArray(data.events) || !data.user) throw new Error("Not an Afterset backup");
                      if (!confirm(`Replace your diary with ${data.attendances.length} entries from this file?`)) return;
                      store.importLibrary({ ...data, lists: data.lists ?? [] });
                    } catch (err) {
                      store.toast("Couldn’t import", "error", (err as Error).message);
                    }
                    e.target.value = "";
                  }}
                />
              </label>
              <div className="import-card">
                <div className="import-icon">
                  <Icon name="book" size={18} />
                </div>
                <p>
                  <strong>Sample diary</strong>
                  <span>Noor’s 32 shows, for trying things out</span>
                </p>
                <button
                  type="button"
                  className="text-btn"
                  onClick={() => {
                    if (confirm("Replace your diary with the sample diary?")) store.resetDemo();
                  }}
                >
                  Load
                </button>
              </div>
            </div>
          )}

          {tab === "Export" && (
            <div className="export-options">
              <p>Take your whole archive with you at any time.</p>
              <Btn onClick={() => download(`afterset-${lib.user.username}.csv`, toCsv(lib), "text/csv")}>Export CSV</Btn>
              <Btn onClick={() => download(`afterset-${lib.user.username}.json`, JSON.stringify(lib, null, 2), "application/json")}>Export JSON</Btn>
            </div>
          )}

          {tab === "Delete account" && (
            <div className="danger-zone">
              <p>This permanently deletes your diary, photos and lists{store.mode === "cloud" ? "" : " from this browser"}, and signs you out.</p>
              <button
                type="button"
                onClick={async () => {
                  if (!confirm("Delete everything? This can’t be undone.")) return;
                  store.startFresh();
                  store.updateProfile({ onboarded: false, bio: "", avatarUrl: undefined });
                  if (store.mode !== "cloud") setTimeout(() => LocalLibraryProvider.clear(), 500);
                  await store.signOut();
                  router.replace("/");
                }}
              >
                Delete my account
              </button>
            </div>
          )}
        </section>
      </div>
    </Screen>
  );
}
