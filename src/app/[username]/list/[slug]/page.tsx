"use client";

import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { ProfilePage } from "@/components/Profile";
import { NotFoundBlock } from "@/components/Shell";
import { Btn, Empty, EntryCover, Field, Icon, TextArea, monoDate } from "@/components/ui";
import { getEntries, getEntry } from "@/lib/selectors";
import { useStore } from "@/lib/store";
import type { Library, ShowList } from "@/lib/types";
import { plural } from "@/lib/util";

export default function ListPage() {
  const { slug } = useParams<{ slug: string }>();
  return (
    <ProfilePage>
      {({ lib, owner, u }) => {
        if (slug === "new") return owner ? <Suspense><ListEditor lib={lib} u={u} /></Suspense> : <NotFoundBlock />;
        const list = lib.lists.find((l) => l.slug === slug);
        if (!list || (!owner && !list.isPublic)) return <NotFoundBlock title="This list isn’t here." />;
        return <ListView lib={lib} list={list} owner={owner} u={u} />;
      }}
    </ProfilePage>
  );
}

function ListView({ lib, list, owner, u }: { lib: Library; list: ShowList; owner: boolean; u: string }) {
  const [editing, setEditing] = useState(false);
  if (editing) return <ListEditor lib={lib} u={u} list={list} onDone={() => setEditing(false)} />;
  const items = list.items.map((i) => ({ ...i, e: getEntry(lib, i.attendanceId) })).filter((i) => i.e);
  return (
    <>
      <div className="ps-page-head">
        <div>
          <span className="ps-kicker">LIST BY {lib.user.displayName.split(" ")[0].toUpperCase()}</span>
          <h1>{list.title}</h1>
          {list.description && <p className="subcopy">{list.description}</p>}
          <span className="list-meta">
            {list.ranked ? "RANKED · " : ""}
            {plural(items.length, "SHOW").toUpperCase()}
            {!list.isPublic ? " · PRIVATE" : ""}
          </span>
        </div>
        {owner && (
          <Btn icon="edit" onClick={() => setEditing(true)}>
            Edit list
          </Btn>
        )}
      </div>
      {items.length === 0 ? (
        <Empty icon="list" title="Nothing in this list yet" body={owner ? "Edit the list to add shows, or use Add to list on any entry." : undefined} />
      ) : (
        <div className="ranked-shows">
          {items.map(({ e, note }, i) => (
            <Link key={e!.attendance.id} href={`/${u}/entry/${e!.attendance.id}`} className={list.ranked ? "" : "unranked"}>
              <article>
                {list.ranked ? <span>{String(i + 1).padStart(2, "0")}</span> : <span />}
                <EntryCover entry={e!} size="sm" />
                <div>
                  <strong>{e!.event.name}</strong>
                  <p>
                    {e!.venue?.name ?? e!.place.city} · {monoDate(e!.event.startDate)}
                  </p>
                  {(note || e!.review?.body) && <small>{note ?? e!.review?.body}</small>}
                </div>
              </article>
            </Link>
          ))}
        </div>
      )}
    </>
  );
}

function ListEditor({ lib, u, list, onDone }: { lib: Library; u: string; list?: ShowList; onDone?: () => void }) {
  const store = useStore();
  const router = useRouter();
  const sp = useSearchParams();
  const [title, setTitle] = useState(list?.title ?? "");
  const [description, setDescription] = useState(list?.description ?? "");
  const [ranked, setRanked] = useState(list?.ranked ?? true);
  const [isPublic, setPublic] = useState(list?.isPublic ?? true);
  const [items, setItems] = useState(list?.items ?? (sp.get("add") ? [{ attendanceId: sp.get("add")! }] : []));
  const [q, setQ] = useState("");
  const all = getEntries(lib);
  const matches = q.trim().length > 1 ? all.filter((e) => !items.some((i) => i.attendanceId === e.attendance.id) && `${e.event.name} ${e.venue?.name ?? ""} ${e.place.city} ${e.artists.map((a) => a.name).join(" ")}`.toLowerCase().includes(q.toLowerCase())).slice(0, 6) : [];
  const move = (i: number, d: number) => {
    const j = i + d;
    if (j < 0 || j >= items.length) return;
    const next = [...items];
    [next[i], next[j]] = [next[j], next[i]];
    setItems(next);
  };

  const save = () => {
    if (!title.trim()) return;
    const saved = store.saveList({ id: list?.id, title: title.trim(), description: description.trim() || undefined, ranked, isPublic, items });
    store.toast(list ? "List saved" : "List created", "ok", saved.title);
    if (onDone && saved.slug === list?.slug) onDone();
    else router.replace(`/${u}/list/${saved.slug}`);
  };

  return (
    <div className="narrow-page wide">
      <div className="ps-page-head">
        <div>
          <span className="ps-kicker">{list ? "LISTS / EDIT" : "LISTS / NEW"}</span>
          <h1>{list ? "Edit list" : "New list"}</h1>
        </div>
        <Btn primary onClick={save} disabled={!title.trim()}>
          Save list
        </Btn>
      </div>
      <div className="form-stack">
        <Field label="TITLE" value={title} onChange={setTitle} placeholder="Sunset sets, ranked" required autoFocus={!list} />
        <TextArea label="DESCRIPTION" value={description} onChange={setDescription} placeholder="What ties these together?" />
        <div className="two-fields toggle-pair">
          <label>
            <span>RANKED</span>
            <input type="checkbox" checked={ranked} onChange={(e) => setRanked(e.target.checked)} />
            <i />
          </label>
          <label>
            <span>PUBLIC</span>
            <input type="checkbox" checked={isPublic} onChange={(e) => setPublic(e.target.checked)} />
            <i />
          </label>
        </div>
        <label className="ps-large-search small">
          <Icon name="search" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Add a show from your diary" aria-label="Add a show" />
        </label>
        {matches.length > 0 && (
          <div className="result-list">
            {matches.map((e) => (
              <button
                type="button"
                key={e.attendance.id}
                onClick={() => {
                  setItems([...items, { attendanceId: e.attendance.id }]);
                  setQ("");
                }}
              >
                <EntryCover entry={e} size="xs" />
                <span>
                  <strong>{e.event.name}</strong>
                  <small>
                    {monoDate(e.event.startDate)} · {e.place.city}
                  </small>
                </span>
                <i>ADD</i>
              </button>
            ))}
          </div>
        )}
        <div className="edit-list">
          {items.map((it, i) => {
            const e = getEntry(lib, it.attendanceId);
            if (!e) return null;
            return (
              <div key={it.attendanceId}>
                <span className="reorder">
                  <button type="button" aria-label="Move up" onClick={() => move(i, -1)} disabled={i === 0}>
                    <Icon name="up" size={14} />
                  </button>
                  <button type="button" aria-label="Move down" onClick={() => move(i, 1)} disabled={i === items.length - 1}>
                    <Icon name="down" size={14} />
                  </button>
                </span>
                <span>{ranked ? i + 1 : "·"}</span>
                <EntryCover entry={e} size="xs" />
                <span className="edit-copy">
                  <strong>{e.event.name}</strong>
                  <input value={it.note ?? ""} placeholder="Note (optional)" aria-label={`Note for ${e.event.name}`} onChange={(ev) => setItems(items.map((x, j) => (j === i ? { ...x, note: ev.target.value || undefined } : x)))} />
                </span>
                <button type="button" aria-label={`Remove ${e.event.name}`} onClick={() => setItems(items.filter((_, j) => j !== i))}>
                  <Icon name="close" size={15} />
                </button>
              </div>
            );
          })}
        </div>
        <div className="flow-footer">
          {list ? (
            <button
              type="button"
              className="danger-link"
              onClick={() => {
                if (!confirm(`Delete “${list.title}”?`)) return;
                store.deleteList(list.id);
                store.toast("List deleted", "ok", list.title);
                router.replace(`/${u}/lists`);
              }}
            >
              Delete list
            </button>
          ) : (
            <span />
          )}
          <span className="footer-actions">
            <Btn onClick={() => (onDone ? onDone() : router.back())}>Cancel</Btn>
            <Btn primary onClick={save} disabled={!title.trim()}>
              Save list
            </Btn>
          </span>
        </div>
      </div>
    </div>
  );
}
