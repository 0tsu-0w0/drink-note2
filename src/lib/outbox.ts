import { useSyncExternalStore } from "react";
import { createClient } from "@/lib/supabase/client";
import { normalizeName, type Genre } from "@/lib/domain";
import { clearSnapshots } from "@/lib/snapshot";
import type { Drink, DrinkInput } from "@/lib/types";

/**
 * まだサーバーに届いていない記録。端末に控えてから送り、届いたら消す。
 * 通信できないとき・送信中にアプリを閉じたときは残り、つながったときに送り直す。
 */
const KEY = "mg_outbox";

export type OutRow = DrinkInput & { id: string; client_id: string; entry_seconds: number };
type Item = {
  /** だれの記録か。別の人のアカウントには送らない */
  uid: string;
  row: OutRow;
  /** 直すたびに増える。送信中に直されたとき、古いほうの成功で控えを消さないため */
  rev: number;
  /** 一度送ろうとして届かなかった */
  waiting: boolean;
};
export type Pending = { drink: Drink; waiting: boolean };

/** この画面でいま送信中のもの。二重に送らない */
const inFlight = new Set<string>();
/** 届いたが、一覧の読み直しがまだのもの。一瞬消えて見えるのを防ぐ */
let justSent: Item[] = [];

const listeners = new Set<() => void>();
const NONE: Item[] = [];
let snapshot: Item[] = NONE;
let snapshotOf: string | null = null;

function read(): Item[] {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(KEY);
  } catch {}
  if (raw === snapshotOf) return snapshot;
  snapshotOf = raw;
  try {
    const list = JSON.parse(raw ?? "[]") as Item[];
    snapshot = Array.isArray(list) ? list.filter((i) => i?.uid && i.row?.client_id) : NONE;
  } catch {
    snapshot = NONE;
  }
  return snapshot;
}

function write(list: Item[]) {
  const save = () => (list.length ? localStorage.setItem(KEY, JSON.stringify(list)) : localStorage.removeItem(KEY));
  try {
    save();
  } catch {
    /* 容量がいっぱいなら、読むための控えを捨ててでも送信待ちを残す */
    clearSnapshots();
    try {
      save();
    } catch {}
  }
  emit();
}

function emit() {
  views.clear();
  for (const l of listeners) l();
}

function patch(clientId: string, change: (i: Item) => Item | null) {
  write(read().flatMap((i) => (i.row.client_id === clientId ? (change(i) ?? []) : i)));
}

type SendResult = "sent" | "waiting" | "rejected";

/** 送る。届かなければ控えを残す。rejected は内容が原因で断られたとき */
async function send(item: Item): Promise<{ result: SendResult; added: number }> {
  const id = item.row.client_id;
  inFlight.add(id);
  try {
    const { data, error, status } = await createClient()
      .from("drinks")
      /* 直していなければ、すでに届いている記録（あとから直されたかもしれない）には触らない */
      .upsert(item.row, { onConflict: "user_id,client_id", ignoreDuplicates: item.rev === 0 })
      .select("id");
    if (!error) {
      if (read().find((i) => i.row.client_id === id)?.rev === item.rev) {
        justSent = [...justSent, item];
        patch(id, () => null);
      }
      return { result: "sent", added: data?.length ?? 0 };
    }
    /* 通信不良（0）・サーバー側の不調・ログイン切れは、あとで送れば届く */
    const retry = status < 400 || status >= 500 || [401, 403, 408, 429].includes(status);
    patch(id, (i) => ({ ...i, waiting: true }));
    return { result: retry ? "waiting" : "rejected", added: 0 };
  } catch {
    patch(id, (i) => ({ ...i, waiting: true }));
    return { result: "waiting", added: 0 };
  } finally {
    inFlight.delete(id);
  }
}

/** 新しい記録を控えてから送る */
export function sendNew(uid: string, row: OutRow): Promise<SendResult> {
  const item: Item = { uid, row, rev: 0, waiting: !navigator.onLine };
  write([...read(), item]);
  return send(item).then(({ result }) => {
    /* 断られたものは待っても届かない。呼び出し側が書きかけに戻す */
    if (result === "rejected") patch(row.client_id, () => null);
    return result;
  });
}

/** 送信待ちの記録を直す。もう届いていて控えがなければ false（ふつうの更新をする） */
export function editPending(clientId: string, change: DrinkInput): boolean {
  if (!read().some((i) => i.row.client_id === clientId)) return false;
  patch(clientId, (i) => ({ ...i, row: { ...i.row, ...change }, rev: i.rev + 1 }));
  void flush();
  return true;
}

/** まだ届いていない記録を探す */
export function findPending(clientId: string): Drink | null {
  const item = read().find((i) => i.row.client_id === clientId);
  return item ? toDrink(item) : null;
}

/** 送信待ちの記録を消す。戻すための関数を返す */
export function removePending(clientId: string): () => void {
  const item = read().find((i) => i.row.client_id === clientId);
  patch(clientId, () => null);
  return () => {
    if (item) write([...read(), item]);
    void flush();
  };
}

/** 残っているものを送る。settled は片付いた件数、added はそのうち実際に増えた件数 */
export async function flush(): Promise<{ settled: number; added: number }> {
  let settled = 0;
  let added = 0;
  if (!read().length) return { settled, added };
  const { data } = await createClient().auth.getSession();
  const uid = data.session?.user.id;
  for (const item of read()) {
    if (item.uid !== uid || inFlight.has(item.row.client_id)) continue;
    const r = await send(item);
    /* つながらないなら、残りを試しても同じ */
    if (r.result === "waiting") break;
    if (r.result === "rejected") continue;
    settled += 1;
    added += r.added;
  }
  return { settled, added };
}

export function pendingCount(): number {
  return read().length;
}

export function clearOutbox() {
  justSent = [];
  write([]);
}

/** 一覧を読み直したら呼ぶ */
export function forgetSent() {
  if (!justSent.length) return;
  justSent = [];
  emit();
}

const toDrink = ({ uid, row }: Item): Drink => ({
  ...row,
  user_id: uid,
  name_key: normalizeName(row.name),
  visibility: "private",
  hide_place: false,
  share_id: null,
  created_at: row.drank_at,
  updated_at: row.drank_at,
});

type View = { sent: Drink[]; pending: Map<string, Pending> };
const EMPTY: View = { sent: [], pending: new Map() };
/* タブの切り替え中は2つのジャンルが同時に読むので、別々に持つ */
const views = new Map<string, { of: Item[]; value: View }>();

function getView(uid: string, genre: Genre): View {
  const items = read();
  const key = `${genre}:${uid}`;
  const hit = views.get(key);
  if (hit?.of === items) return hit.value;
  const mine = (i: Item) => i.uid === uid && i.row.genre === genre;
  const value: View = {
    sent: justSent.filter(mine).map(toDrink),
    pending: new Map(items.filter(mine).map((i) => [i.row.client_id, { drink: toDrink(i), waiting: i.waiting }])),
  };
  views.set(key, { of: items, value });
  return value;
}

function subscribe(l: () => void) {
  listeners.add(l);
  /* ほかのタブで送られたとき */
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY || e.key === null) emit();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(l);
    window.removeEventListener("storage", onStorage);
  };
}

/** サーバーの一覧に、まだ届いていない記録を混ぜて新しい順に並べる */
export function useDrinksWithPending(uid: string, genre: Genre, drinks: Drink[]) {
  const { sent, pending } = useSyncExternalStore(
    subscribe,
    () => getView(uid, genre),
    () => EMPTY,
  );
  if (!sent.length && !pending.size) return { drinks, pending };
  const local = [...pending.values()].map((p) => p.drink);
  const known = new Set(local.map((d) => d.client_id));
  const server = drinks.filter((d) => !known.has(d.client_id));
  for (const d of server) known.add(d.client_id);
  const merged = [...local, ...sent.filter((d) => !known.has(d.client_id)), ...server];
  merged.sort((a, b) => Date.parse(b.drank_at) - Date.parse(a.drank_at));
  return { drinks: merged, pending };
}
