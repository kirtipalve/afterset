import { largeArtistImage } from "@/lib/artistImage";
import { placeholderArt } from "@/lib/placeholderArt";
import type { Entry, Library } from "@/lib/types";
import { format, toDate, type Show } from "./kit";

/** "24–28 Jun" or "29 Jul–2 Aug" for festivals and other multi-day events, as in the Figma records. */
function rangeLabel(start: string, end?: string) {
  if (!end || end === start) return undefined;
  const a = toDate(start), b = toDate(end);
  return a.getMonth() === b.getMonth()
    ? `${a.getDate()}–${format(b, { day: "numeric", month: "short" })}`
    : `${format(a, { day: "numeric", month: "short" })}–${format(b, { day: "numeric", month: "short" })}`;
}

/**
 * Artwork order (DESIGN.md): the cover you picked, the event poster, the headliner's
 * photo, then any photo you uploaded. Nothing is invented.
 */
function artwork(e: Entry): Pick<Show, "image" | "artSeed" | "color"> {
  const chosen = e.attendance.coverPhotoId ? e.photos.find((p) => p.id === e.attendance.coverPhotoId) : undefined;
  if (chosen?.url) return { image: chosen.url };
  if (chosen?.artSeed !== undefined) return { artSeed: chosen.artSeed };
  if (e.event.imageUrl) return { image: e.event.imageUrl };
  const artistPhoto = e.artists.find((a) => a.imageUrl)?.imageUrl;
  if (artistPhoto) return { image: largeArtistImage(artistPhoto) };
  const photo = e.photos.find((p) => p.url);
  if (photo?.url) return { image: photo.url };
  // Interim: the Figma frame photographs (see lib/placeholderArt.ts), then sample-diary crops.
  const frame = placeholderArt(e.event.id);
  if (frame) return { image: frame.image, color: frame.color };
  const seeded = e.photos.find((p) => p.artSeed !== undefined);
  return seeded ? { artSeed: seeded.artSeed } : {};
}

export function toShow(lib: Library, e: Entry, u = lib.user.username): Show {
  const festival = e.event.type === "festival";
  const headliner = e.artists[0]?.name;
  return {
    id: e.attendance.id,
    // Festivals are listed by name; other shows by the headliner you saw.
    artist: festival || !headliner ? e.event.name : headliner,
    title: e.event.name,
    date: e.event.startDate,
    dateLabel: rangeLabel(e.event.startDate, e.event.endDate),
    city: e.place.city,
    venue: e.venue?.name,
    rating: e.review?.rating,
    favourite: !!e.attendance.liked || lib.favourites.includes(e.attendance.id),
    status: e.attendance.status === "planned" ? "going" : "attended",
    href: `/${u}/entry/${e.attendance.id}`,
    type: e.event.type,
    artists: e.artists.map((a) => a.name),
    tags: e.attendance.tags ?? [],
    ...artwork(e),
  };
}
