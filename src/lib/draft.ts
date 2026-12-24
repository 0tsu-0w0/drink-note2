import type { Genre } from "@/lib/domain";

/** 記録シートの書きかけ。端末の中だけに置き、送信はしない（F-27） */
export type Draft = {
  kind: string;
  name: string;
  rating: number;
  memo: string;
  subKind: string | null;
  flavors: string[];
  origin: string;
  maker: string;
  place: string;
  abv: string;
  /** 日時を手で変えたときだけ入る */
  when: string | null;
};

const PREFIX = "mg_draft:";
/** 古い書きかけが急に出てこないよう、1日で捨てる */
const MAX_AGE = 24 * 60 * 60 * 1000;

/** 新規・編集・もう一度で、書きかけが混ざらないように分ける */
export function draftKey(genre: Genre, editId?: string, againId?: string): string {
  return `${PREFIX}${genre}:${editId ? `edit-${editId}` : againId ? `again-${againId}` : "new"}`;
}

export function readDraft(key: string): Draft | null {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const { at, draft } = JSON.parse(raw) as { at: number; draft: Draft };
    if (!draft || typeof draft.name !== "string" || !Array.isArray(draft.flavors) || Date.now() - at > MAX_AGE) {
      localStorage.removeItem(key);
      return null;
    }
    return draft;
  } catch {
    return null;
  }
}

export function writeDraft(key: string, draft: Draft | null) {
  try {
    if (draft) localStorage.setItem(key, JSON.stringify({ at: Date.now(), draft }));
    else localStorage.removeItem(key);
  } catch {}
}

/** ログアウト時に呼ぶ。同じ端末を使う別の人に見せない */
export function clearDrafts() {
  try {
    for (const k of Object.keys(localStorage)) if (k.startsWith(PREFIX)) localStorage.removeItem(k);
  } catch {}
}
