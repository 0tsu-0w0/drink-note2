/*
 * 通信できないときに「オフライン用の画面」を出すための Service Worker。
 * 置いておくのは /offline とその部品だけ。ログイン後の画面や記録は、ここには保存しない。
 */
const CACHE = "mg-offline-v1";
const PAGE = "/offline";
/* 電波はあるのに進まないとき、待つのをやめてオフライン用の画面に切り替えるまで */
const NAV_TIMEOUT = 8000;

/** /offline と、その中で使う JS・CSS をまとめて置く。中身が同じなら何もしない */
async function refresh() {
  const res = await fetch(PAGE, { cache: "no-store", credentials: "omit" });
  if (!res.ok || res.redirected) throw new Error("offline page unavailable");
  const html = await res.clone().text();
  const cache = await caches.open(CACHE);
  const old = await cache.match(PAGE);
  if (old && (await old.text()) === html) return;

  const assets = new Set(
    /* 置き場所は環境で違う（Vercel では static/immutable/ の下）ので、拡張子で拾う */
    [...html.matchAll(/(?:\/_next\/)?static\/[\w~.\-/]+\.(?:js|css|woff2)(?:\?[\w=&.\-]*)?/g)].map(([m]) =>
      new URL(m.startsWith("/") ? m : `/_next/${m}`, self.location.origin).href,
    ),
  );
  /* 部品が見つからないまま画面だけ置くと、開いたときに動かない */
  if (![...assets].some((u) => u.includes(".js"))) throw new Error("assets not found");
  await cache.addAll([...assets]);
  /* 部品が揃ってから画面を差し替える。途中で失敗しても前の組み合わせが残る */
  await cache.put(PAGE, res);
  for (const req of await cache.keys()) {
    if (new URL(req.url).pathname !== PAGE && !assets.has(req.url)) await cache.delete(req);
  }
}

self.addEventListener("install", (e) => {
  e.waitUntil(refresh().then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(self.clients.claim());
});

/* アプリを開くたびに、画面側から最新にするよう頼まれる */
self.addEventListener("message", (e) => {
  if (e.data === "refresh") e.waitUntil(refresh().catch(() => {}));
});

const offlinePage = async () => (await caches.open(CACHE)).match(PAGE);

async function navigate(request, url) {
  const live = fetch(request);
  live.catch(() => {});
  let timer;
  const slow = new Promise((resolve) => {
    timer = setTimeout(() => resolve(null), NAV_TIMEOUT);
  });
  try {
    const res = await Promise.race([live, slow]);
    if (res) return res;
  } catch {
    /* つながらない */
  } finally {
    clearTimeout(timer);
  }
  if (!(await offlinePage())) return live;
  const genre = url.pathname === "/cafe" ? "cafe" : url.pathname === "/alcohol" ? "alcohol" : "";
  return Response.redirect(`${self.location.origin}${PAGE}${genre ? `?g=${genre}` : ""}`, 302);
}

self.addEventListener("fetch", (e) => {
  const { request } = e;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === "navigate") {
    if (url.pathname === PAGE) {
      e.respondWith(offlinePage().then((hit) => hit ?? fetch(request)));
    } else if (!/^\/(auth|api)\//.test(url.pathname)) {
      e.respondWith(navigate(request, url));
    }
    return;
  }
  if (url.pathname.startsWith("/_next/static/")) {
    e.respondWith(caches.match(request, { ignoreSearch: true }).then((hit) => hit ?? fetch(request)));
  }
});
