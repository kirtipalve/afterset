"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { BlockedAccounts } from "@/components/figma/Social";
import { RequireSignIn, Screen } from "@/components/Shell";
import { Avatar, Btn, Field, Icon, PageHead, TextArea, Toggle } from "@/components/ui";
import { LocalLibraryProvider } from "@/lib/providers/local";
import { getEntries } from "@/lib/selectors";
import { useStore } from "@/lib/store";
import { useUsername } from "@/lib/useUsername";
import { EVENT_TYPE_LABEL, type Library } from "@/lib/types";
import { cn, fileToDataUrl } from "@/lib/util";

/** Settings has three groups; each shows the existing panels that belong to it. */
const GROUPS = {
  Account: ["Profile", "Account", "Delete account"],
  Privacy: ["Privacy", "Export"],
  Preferences: ["Import"],
} as const;
type Group = keyof typeof GROUPS;
type Panel = (typeof GROUPS)[Group][number];
const PANEL_TITLE: Record<Panel, string> = { Profile: "Profile details", Account: "Sign-in and demo", "Delete account": "Delete account", Privacy: "Public profile", Export: "Your data", Import: "Import and sample diary" };
/** Accepts the new group names and the old ?tab= panel names, so existing links keep working. */
function groupFor(param: string | null): Group {
  const p = (param ?? "").toLowerCase();
  for (const [g, panels] of Object.entries(GROUPS) as [Group, readonly string[]][]) {
    if (g.toLowerCase() === p || panels.some((x) => x.toLowerCase() === p)) return g;
  }
  return "Account";
}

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
    e.venue?.name ?? "",
    e.place.city,
    e.place.country,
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
  const tab = groupFor(sp.get("tab"));
  const show = (panel: Panel) => (GROUPS[tab] as readonly Panel[]).includes(panel);
  const go = (t: Group) => router.replace(`/settings${t === "Account" ? "" : `?tab=${t.toLowerCase()}`}`, { scroll: false });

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
          {(Object.keys(GROUPS) as Group[]).map((t) => (
            <button type="button" key={t} className={cn(tab === t && "active")} onClick={() => go(t)} aria-current={tab === t ? "page" : undefined}>
              {t}
              <Icon name="chevron" size={14} />
            </button>
          ))}
        </aside>
        <section className="settings-panel">
          <h2>{tab}</h2>

          {show("Profile") && (
            <div className="settings-block">
              <h3>{PANEL_TITLE["Profile"]}</h3>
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
            </div>
          )}

          {show("Account") && (
            <div className="settings-block">
              <h3>{PANEL_TITLE["Account"]}</h3>
            <div className="form-stack">
              <div className="connected">
                <span>{store.demo ? "D" : "G"}</span>
                <div>
                  <strong>{store.demo ? "Demo" : "Google"}</strong>
                  <p>
                    {store.mode === "cloud"
                      ? `Signed in as ${store.sessionEmail ?? "your Google account"}`
                      : store.cloudAvailable
                        ? "You’re exploring the sample diary. It’s saved in this browser only and isn’t linked to an account."
                        : "Sign-in isn’t connected on this site, so this sample diary is saved in this browser only."}
                  </p>
                </div>
              </div>
              {store.demo && store.cloudAvailable && <Btn onClick={() => store.signIn()}>Sign in with Google</Btn>}
              <Btn
                onClick={async () => {
                  await store.signOut();
                  router.replace("/");
                }}
              >
                {store.demo ? "Leave demo" : "Sign out"}
              </Btn>
            </div>
            </div>
          )}

          {show("Privacy") && (
            <div className="settings-block">
              <h3>{PANEL_TITLE["Privacy"]}</h3>
            <Toggle
              title="Public profile"
              hint={lib.user.isPublic !== false ? "Anyone can see your diary, lists and stats, and follow you" : "Private: only people you approve can see your diary. Others see your name, photo and follower counts, and can ask to follow"}
              checked={lib.user.isPublic !== false}
              onChange={(v) => {
                store.updateProfile({ isPublic: v });
                store.toast(v ? "Profile is public" : "Profile is private", "ok", v ? "Pending follow requests were accepted." : "New followers will need your approval.");
              }}
            />
            <BlockedAccounts />
            </div>
          )}

          {show("Import") && (
            <div className="settings-block">
              <h3>{PANEL_TITLE["Import"]}</h3>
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
                  <span>Jane’s 32 shows, for trying things out</span>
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
            </div>
          )}

          {show("Export") && (
            <div className="settings-block">
              <h3>{PANEL_TITLE["Export"]}</h3>
            <div className="export-options">
              <p>Take your whole archive with you at any time.</p>
              <Btn onClick={() => download(`afterset-${lib.user.username}.csv`, toCsv(lib), "text/csv")}>Export CSV</Btn>
              <Btn onClick={() => download(`afterset-${lib.user.username}.json`, JSON.stringify(lib, null, 2), "application/json")}>Export JSON</Btn>
            </div>
            </div>
          )}

          {show("Delete account") && (
            <div className="settings-block">
              <h3>{PANEL_TITLE["Delete account"]}</h3>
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
            </div>
          )}
        </section>
      </div>
    </Screen>
  );
}
