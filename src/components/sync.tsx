"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { flush, pendingCount } from "@/lib/outbox";
import { DRINKS_CHANGED, useToast } from "@/components/toast";

const RETRY_MS = 30_000;

/** 送信待ちの記録を、開いたとき・つながったとき・画面に戻ったときに送る */
export function Sync() {
  const router = useRouter();
  const { show } = useToast();

  useEffect(() => {
    let busy = false;
    const run = async () => {
      if (busy || !pendingCount() || !navigator.onLine) return;
      busy = true;
      try {
        const { settled, added } = await flush();
        if (!settled) return;
        if (added) show({ title: `送信待ちの記録を保存しました（${added}件）` });
        window.dispatchEvent(new Event(DRINKS_CHANGED));
        router.refresh();
      } catch {
        /* つながらない。次の機会に送る */
      } finally {
        busy = false;
      }
    };
    const onVisible = () => {
      if (document.visibilityState === "visible") void run();
    };
    void run();
    /* 電波が弱いだけのときは online が起きないので、待ちがある間はときどき試す */
    const timer = setInterval(onVisible, RETRY_MS);
    window.addEventListener("online", run);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(timer);
      window.removeEventListener("online", run);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [router, show]);

  /* 開発中はキャッシュが邪魔になるので登録しない */
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker
      .register("/sw.js", { updateViaCache: "none" })
      .then((reg) => reg.active?.postMessage("refresh"))
      .catch(() => {});
  }, []);

  return null;
}
