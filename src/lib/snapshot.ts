import type { Genre } from "@/lib/domain";
import type { Drink } from "@/lib/types";

/**
 * 通信できないときに使う、直近の記録の控え。端末の中だけに置く。
 * だれの記録かを一緒に持ち、別の人でログインしたら捨てる。
 */
const PREFIX = "mg_data:";
const LAST = `${PREFIX}last`;

export type Snapshot = { uid: string; drinks: Drink[]; words: string[] };

export function saveSnapshot(genre: Genre, snap: Snapshot) {
  try {
    const other: Genre = genre === "cafe" ? "alcohol" : "cafe";
    if (readSnapshot(other)?.uid !== snap.uid) localStorage.removeItem(PREFIX + other);
    localStorage.setItem(PREFIX + genre, JSON.stringify(snap));
    localStorage.setItem(LAST, genre);
  } catch {}
}

export function readSnapshot(genre: Genre): Snapshot | null {
  try {
    const s = JSON.parse(localStorage.getItem(PREFIX + genre) ?? "null") as Snapshot | null;
    return s && typeof s.uid === "string" && Array.isArray(s.drinks) && Array.isArray(s.words) ? s : null;
  } catch {
    return null;
  }
}

export function lastGenre(): Genre {
  try {
    return localStorage.getItem(LAST) === "alcohol" ? "alcohol" : "cafe";
  } catch {
    return "cafe";
  }
}

export function clearSnapshots() {
  try {
    for (const k of Object.keys(localStorage)) if (k.startsWith(PREFIX)) localStorage.removeItem(k);
  } catch {}
}
