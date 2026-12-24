import type { Drink } from "@/lib/types";

/** 詳細から戻ったとき、読み込み済みの履歴をすぐ出すための控え（メモリだけ） */
type Entry = { key: string; rows: Drink[]; hasMore: boolean };

let entry: Entry | null = null;

export const historyCache = {
  get: (key: string) => (entry?.key === key ? entry : null),
  set: (e: Entry) => {
    entry = e;
  },
  clear: () => {
    entry = null;
  },
};
