import { cache } from "react";
import { createClient } from "@supabase/supabase-js";
import type { Drink } from "@/lib/types";
import { isUuid } from "@/lib/uuid";
import { supabaseEnv } from "@/lib/supabase/env";

/** 共有ページに出す内容。だれの記録かは含まない */
export type SharedDrink = Pick<
  Drink,
  "genre" | "kind" | "sub_kind" | "name" | "rating" | "memo" | "flavors" | "origin" | "maker" | "place" | "abv"
> & { drank_on: string };

/** 公開中の1件。取り消し済みや存在しないリンクは null。見る人のログイン状態は使わない */
export const loadShared = cache(async (id: string): Promise<SharedDrink | null> => {
  if (!isUuid(id)) return null;
  const { url, key } = supabaseEnv();
  const supabase = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    /* 取り消しがすぐ効くよう、結果をためない */
    global: { fetch: (input, init) => fetch(input, { ...init, cache: "no-store" }) },
  });
  const { data, error } = await supabase.rpc("shared_drink", { p_share_id: id });
  if (error) throw new Error("shared_drink failed");
  return ((data as SharedDrink[] | null) ?? [])[0] ?? null;
});
