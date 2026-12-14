"use client";

import Link from "next/link";
import { ProfilePage } from "@/components/Profile";
import { Btn, Cover, Empty, EntryCover } from "@/components/ui";
import { getEntry } from "@/lib/selectors";
import { plural } from "@/lib/util";

export default function Lists() {
  return (
    <ProfilePage tab="Lists">
      {({ lib, owner, u }) => {
        const lists = owner ? lib.lists : lib.lists.filter((l) => l.isPublic);
        return (
          <>
            <div className="ps-page-head">
              <div>
                <h1>Lists</h1>
                <p>{plural(lists.length, "list")}</p>
              </div>
              {owner && lists.length > 0 && (
                <Btn primary icon="plus" href={`/${u}/list/new`}>
                  New list
                </Btn>
              )}
            </div>
            {lists.length === 0 ? (
              <Empty icon="list" title={owner ? "Make your first list" : "No lists yet"} body="Rank the sets, venues and festivals that stayed with you.">
                {owner && (
                  <Btn primary href={`/${u}/list/new`}>
                    Create a list
                  </Btn>
                )}
              </Empty>
            ) : (
              <div className="lists-grid">
                {lists.map((l) => {
                  const items = l.items.map((i) => getEntry(lib, i.attendanceId)).filter((e) => !!e);
                  return (
                    <Link className="list-card" key={l.id} href={`/${u}/list/${l.slug}`}>
                      <div>
                        {items.slice(0, 4).map((e) => (
                          <EntryCover key={e.attendance.id} entry={e} size="xs" />
                        ))}
                        {items.length === 0 && <Cover title={l.title} size="xs" />}
                      </div>
                      <span>
                        <strong>{l.title}</strong>
                        <small>
                          {plural(items.length, "show")}
                          {l.ranked ? " · Ranked" : ""}
                          {!l.isPublic ? " · Private" : ""}
                        </small>
                        {l.description && <small className="list-desc">{l.description}</small>}
                      </span>
                    </Link>
                  );
                })}
              </div>
            )}
          </>
        );
      }}
    </ProfilePage>
  );
}
