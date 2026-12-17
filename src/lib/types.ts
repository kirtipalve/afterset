/**
 * Afterset data model.
 *
 * The key distinction:
 *  - An `MusicEvent` is the thing on the calendar (a concert, a festival, a rave…).
 *  - A `Performance` is one artist playing at one event. A concert usually has
 *    one or two (headliner + support); a festival has many.
 *  - An `Attendance` is the user going to an event. One per event, no matter how
 *    many days or sets it had, so a festival is never counted twice.
 *  - `Attendance.performanceIds` lists the sets the user actually saw. Artist
 *    statistics come from these, never from the full lineup.
 */

export type EventType = "concert" | "festival" | "dj_set" | "rave" | "gig";

export const EVENT_TYPE_LABEL: Record<EventType, string> = {
  concert: "Concert",
  festival: "Festival",
  dj_set: "DJ set",
  rave: "Rave",
  gig: "Gig",
};

export type Genre =
  | "House"
  | "Techno"
  | "Melodic Techno"
  | "Indie Electronic"
  | "Bass"
  | "Pop"
  | "Indie / Alt"
  | "Hip-Hop & R&B"
  | "Soul & Funk"
  /** A known genre outside the categories above. */
  | "Other"
  /** Not looked up yet, or no reliable genre information was found. */
  | "Unknown";

/** Genres that count in genre stats: not Other and not Unknown. */
export const isNamedGenre = (g: Genre) => g !== "Other" && g !== "Unknown";

/** Where an artist's genre came from. "none": looked up, nothing reliable found. */
export type GenreSource = "user" | "musicbrainz" | "lastfm" | "none";

export interface User {
  id: string;
  username: string;
  displayName: string;
  bio: string;
  avatarUrl?: string; // data URL or remote URL. Falls back to generated art.
  homeCity: string;
  pronouns?: string;
  joinedAt: string; // ISO date
  /** Public profiles can be opened by anyone with the link. */
  isPublic?: boolean;
  /** Set once the welcome steps are done. */
  onboarded?: boolean;
}

export interface Artist {
  id: string;
  name: string;
  genre: Genre;
  subgenres?: string[];
  /** The original tags the genre was chosen from (MusicBrainz or Last.fm), most relevant first. */
  genreTags?: string[];
  /** Unset for genres from before automatic lookup. "user" is never overwritten by a lookup. */
  genreSource?: GenreSource;
  /** When the genre was last looked up (ISO time). */
  genreCheckedAt?: string;
  origin?: string;
  imageUrl?: string; // optional real photo; otherwise generated art
  /** Hue seed (0-360) for generated artwork, so each artist has its own look. */
  hue: number;
  /** External IDs for future catalogue integrations (MusicBrainz, Spotify…). */
  externalIds?: Partial<Record<"musicbrainz" | "spotify" | "setlistfm" | "songkick", string>>;
}

export interface Venue {
  id: string;
  name: string;
  city: string;
  country: string;
  countryCode: string; // ISO-2
  lat: number;
  lng: number;
  capacity?: number;
}

/** Where something happened, at city level. */
export interface Place {
  city: string;
  country: string;
  countryCode: string; // ISO-2, "XX" when unknown
  lat: number;
  lng: number;
}

export interface MusicEvent {
  id: string;
  name: string;
  type: EventType;
  /** Optional: a show can be logged with just a city. */
  venueId?: string;
  /** The city, for events logged without a venue. Events with a venue use the venue's city. */
  place?: Place;
  startDate: string; // ISO date (YYYY-MM-DD)
  endDate?: string; // festivals
  tour?: string;
  imageUrl?: string;
  hue: number;
  source: "seed" | "catalog" | "manual";
}

export interface Performance {
  id: string;
  eventId: string;
  artistId: string;
  /** Festival day / stage / slot. Optional for single-night shows. */
  day?: number;
  stage?: string;
  startTime?: string; // "23:30"
  isHeadliner?: boolean;
}

export type AttendanceStatus = "attended" | "planned";

export interface Attendance {
  id: string;
  userId: string;
  eventId: string;
  status: AttendanceStatus;
  /** Sets the user actually saw. Artist stats are based only on these. */
  performanceIds: string[];
  friendIds: string[];
  createdAt: string;
  ticket?: TicketStub;
  liked?: boolean;
  tags?: string[];
  /** Optional rating and note per set, keyed by performance id (the "Rate sets" toggle). */
  sets?: Record<string, SetNote>;
  /** Photo id to use as the cover instead of the generated one. */
  coverPhotoId?: string;
}

export interface SetNote {
  rating?: number;
  note?: string;
}

/** A user's list of entries, ranked or not. */
export interface ShowList {
  id: string;
  slug: string;
  title: string;
  description?: string;
  ranked: boolean;
  isPublic: boolean;
  items: { attendanceId: string; note?: string }[];
  createdAt: string;
  updatedAt: string;
}

export interface TicketStub {
  section?: string;
  seat?: string;
  price?: string;
  ticketNo: string;
  imageUrl?: string; // uploaded photo of the physical stub
}

export interface Review {
  id: string;
  attendanceId: string;
  rating?: number; // 0.5–5 in half steps
  body?: string;
  favouriteMoment?: string;
  favouriteSong?: string;
  createdAt: string;
}

export interface Photo {
  id: string;
  attendanceId: string;
  /** Uploaded photos are stored as data URLs in demo mode, or Storage URLs with Supabase. */
  url?: string;
  /** Seeded photos are drawn from generated "stage light" art. */
  artSeed?: number;
  caption?: string;
  /** "fit": a Fit Check outfit photo, kept apart from the show's photos. Missing means a show photo. */
  kind?: "fit";
}

export interface Friend {
  id: string;
  name: string;
  handle?: string;
  hue: number;
}

export interface BucketListItem {
  id: string;
  artistId: string;
  note?: string;
  addedAt: string;
  priority: 1 | 2 | 3;
}

/** Everything one person has logged. Every provider loads and saves this shape. */
export interface Library {
  version: number;
  user: User;
  artists: Artist[];
  venues: Venue[];
  events: MusicEvent[];
  performances: Performance[];
  attendances: Attendance[];
  reviews: Review[];
  photos: Photo[];
  friends: Friend[];
  bucketList: BucketListItem[];
  favourites: string[]; // up to four attendance ids
  lists: ShowList[];
}

/** An attendance with all its related data joined in, for showing in the UI. */
export interface Entry {
  attendance: Attendance;
  event: MusicEvent;
  /** Missing when the show was logged without a venue. */
  venue?: Venue;
  /** City and country: the venue's, or the event's own when there is no venue. Always set. */
  place: Place;
  performances: Performance[]; // performances seen
  artists: Artist[]; // artists seen, headliners first
  lineup: Artist[]; // full lineup at the event
  review?: Review;
  /** Photos of the show. Fit Check photos are never in here. */
  photos: Photo[];
  /** Fit Check: up to three outfit photos, uploaded as such. */
  fits: Photo[];
  friends: Friend[];
}
