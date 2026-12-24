import { createClient } from "@/lib/supabase/client";

/**
 * 送信中の記録の控え。保存の通信が終わる前にアプリを閉じられても、次に開いたときに送り直す。
 * 接頭辞を書きかけと揃え、ログアウト時に clearDrafts() で一緒に消えるようにしている。
 */
const KEY = "mg_draft:sending";
const MAX_AGE = 7 * 24 * 60 * 60 * 1000;

export type OutRow = { id: string; client_id: string; [column: string]: unknown };
type Item = { at: number; row: OutRow };

/** この画面でいま送信中のもの。二重に送らない */
const inFlight = new Set<string>();

function read(): Item[] {
  try {
    const list = JSON.parse(localStorage.getItem(KEY) ?? "[]") as Item[];
    return Array.isArray(list) ? list.filter((i) => i?.row?.client_id && Date.now() - i.at < MAX_AGE) : [];
  } catch {
    return [];
  }
}

function write(list: Item[]) {
  try {
    if (list.length) localStorage.setItem(KEY, JSON.stringify(list));
    else localStorage.removeItem(KEY);
  } catch {}
}

export function forgetSending(clientId: string) {
  write(read().filter((i) => i.row.client_id !== clientId));
}

/** 控えてから送る。成功したら控えを消す */
export async function sendRow(row: OutRow): Promise<boolean> {
  inFlight.add(row.client_id);
  write([...read().filter((i) => i.row.client_id !== row.client_id), { at: Date.now(), row }]);
  try {
    const { error } = await createClient().from("drinks").upsert(row, { onConflict: "user_id,client_id" });
    if (error) return false;
    forgetSending(row.client_id);
    return true;
  } catch {
    return false;
  } finally {
    inFlight.delete(row.client_id);
  }
}

/** 前回送りきれなかったものを送る。settled は片付いた件数、added はそのうち実際に増えた件数 */
export async function resendLeft(): Promise<{ settled: number; added: number }> {
  let settled = 0;
  let added = 0;
  for (const { row } of read()) {
    if (inFlight.has(row.client_id)) continue;
    inFlight.add(row.client_id);
    try {
      /* 実は届いていて、あとから直された記録を上書きしないよう、すでにあれば何もしない */
      const { data, error } = await createClient()
        .from("drinks")
        .upsert(row, { onConflict: "user_id,client_id", ignoreDuplicates: true })
        .select("id");
      if (error) continue;
      forgetSending(row.client_id);
      settled += 1;
      added += data?.length ?? 0;
    } catch {
      /* 通信できない。控えは残り、次に開いたときにまた送る */
    } finally {
      inFlight.delete(row.client_id);
    }
  }
  return { settled, added };
}
