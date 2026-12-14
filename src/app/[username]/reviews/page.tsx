"use client";

import Link from "next/link";
import { ProfilePage } from "@/components/Profile";
import { Empty, EntryCover, Heart, Stars, monoDate } from "@/components/ui";
import { getEntries } from "@/lib/selectors";
import { plural } from "@/lib/util";

export default function Reviews() {
  return (
    <ProfilePage tab="Reviews">
      {({ lib, u }) => {
        const items = getEntries(lib).filter((e) => e.review?.body);
        return (
          <>
            <div className="ps-page-head">
              <div>
                <h1>Reviews</h1>
                <p>{plural(items.length, "review")}</p>
              </div>
            </div>
            {items.length === 0 ? (
              <Empty icon="note" title="No reviews yet" body="Write a few words on any entry and it shows up here." />
            ) : (
              <div className="review-list">
                {items.map((e) => (
                  <Link key={e.attendance.id} href={`/${u}/entry/${e.attendance.id}`} className="review-row">
                    <EntryCover entry={e} size="sm" />
                    <div>
                      <strong>{e.event.name}</strong>
                      <span className="review-meta">
                        <Stars value={e.review?.rating} compact />
                        {e.attendance.liked && <Heart on />}
                        <small>
                          {monoDate(e.event.startDate)} · {e.place.city.toUpperCase()}
                        </small>
                      </span>
                      <p>{e.review?.body}</p>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </>
        );
      }}
    </ProfilePage>
  );
}
