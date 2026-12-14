import { buildSeedLibrary, LIBRARY_VERSION } from "../seed";
import type { Library } from "../types";
import type { LibraryProvider } from "./types";

const KEY = "afterset:library";

/** Demo mode: the whole library is kept as JSON in localStorage. */
export class LocalLibraryProvider implements LibraryProvider {
  readonly kind = "local" as const;

  async load(): Promise<Library | null> {
    if (typeof window === "undefined") return null;
    try {
      const raw = window.localStorage.getItem(KEY);
      if (!raw) return null;
      const lib = JSON.parse(raw) as Library;
      // Old seed formats are replaced. Anything the user logged themselves is kept.
      if (lib.version !== LIBRARY_VERSION) return migrate(lib);
      return lib;
    } catch {
      return null;
    }
  }

  async save(lib: Library): Promise<void> {
    if (typeof window === "undefined") return;
    try {
      window.localStorage.setItem(KEY, JSON.stringify(lib));
    } catch (e) {
      // Usually the storage quota running out because of photos.
      throw new Error("Your browser storage is full. Try removing a few photos, or connect Supabase for unlimited storage.", { cause: e });
    }
  }

  async storePhoto(dataUrl: string): Promise<string> {
    return dataUrl;
  }

  static clear() {
    window.localStorage.removeItem(KEY);
  }
}

function migrate(old: Library): Library {
  const fresh = buildSeedLibrary();
  const manual = new Set(old.events?.filter((e) => e.source !== "seed").map((e) => e.id) ?? []);
  const keepAtt = old.attendances?.filter((a) => manual.has(a.eventId)) ?? [];
  const keepAttIds = new Set(keepAtt.map((a) => a.id));
  const merge = <T extends { id: string }>(a: T[], b: T[] = []) => {
    const ids = new Set(a.map((x) => x.id));
    return [...a, ...b.filter((x) => !ids.has(x.id))];
  };
  return {
    ...fresh,
    // Earlier sample personas (@nightshift, @noor) become the current one; anyone else keeps their profile
    user: old.user && !["nightshift", "noor"].includes(old.user.username) ? { ...old.user, isPublic: old.user.isPublic ?? true, onboarded: old.user.onboarded ?? true } : fresh.user,
    artists: merge(fresh.artists, old.artists),
    venues: merge(fresh.venues, old.venues),
    events: merge(fresh.events, old.events?.filter((e) => manual.has(e.id))),
    performances: merge(fresh.performances, old.performances?.filter((p) => manual.has(p.eventId))),
    attendances: merge(fresh.attendances, keepAtt),
    reviews: merge(fresh.reviews, old.reviews?.filter((r) => keepAttIds.has(r.attendanceId))),
    photos: merge(fresh.photos, old.photos?.filter((p) => keepAttIds.has(p.attendanceId))),
    friends: merge(fresh.friends, old.friends),
    lists: old.lists ?? fresh.lists,
  };
}
