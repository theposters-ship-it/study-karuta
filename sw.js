/* 学習カルタ: ネットがなくても開けるようにする（Service Worker）
 * - 最初に開いたときに、アプリのファイルとカメラの部品(ZXing)を端末に保存する
 * - ネットがあるときは、最新を取りにいく（遅いときは保存してあるものを使う）
 * - 内容を変えたら CACHE の番号を上げる */
'use strict';
const CACHE = 'karuta-app-v45';
const ZXING = 'https://unpkg.com/@zxing/library@0.20.0';
const FILES = ['./', 'index.html', 'data.js', 'yomi.js', 'backend.js', 'manifest.webmanifest', 'icon.svg', 'multiscan.js', 'images/R001.jpg', 'images/R004.jpg', 'images/R005.jpg', 'images/R006.jpg', 'images/R018.jpg', 'images/R019.jpg', 'images/R023.jpg', 'images/R024.jpg', 'images/R027.jpg', 'images/R028.jpg', 'images/R040.jpg', 'images/R043.jpg', 'images/R044.jpg', 'images/R045.jpg', 'images/R046.jpg', 'images/R047.jpg', 'images/R048.jpg', 'images/R051.jpg', 'images/R053.jpg', 'images/R055.jpg', 'images/R057.jpg', 'images/R059.jpg', 'images/R060.jpg', 'images/R061.jpg', 'images/R062.jpg', 'images/R065.jpg', 'images/R066.jpg', 'images/R069.jpg', 'images/R071.jpg', 'images/R072.jpg', 'images/R073.jpg', 'images/R078.jpg', 'images/R081.jpg', 'images/R083.jpg', 'images/R084.jpg', 'images/R085.jpg', 'images/R088.jpg', 'images/R089.jpg', 'images/R091.jpg', 'images/R092.jpg', 'images/R093.jpg', 'images/R095.jpg', 'images/R098.jpg', 'images/R102.jpg', 'images/R104.jpg', 'images/R106.jpg', 'images/R109.jpg', 'images/R111.jpg', 'images/R123.jpg', 'images/R124.jpg', 'images/R128.jpg', 'images/R129.jpg', 'images/R130.jpg', 'images/R131.jpg', 'images/R132.jpg', 'images/R133.jpg', 'images/R135.jpg', 'images/R136.jpg', 'images/R137.jpg', 'images/R141.jpg', 'images/R142.jpg', 'images/R143.jpg', 'images/R148.jpg', 'images/R149.jpg', 'images/R150.jpg', 'images/R002.jpg', 'images/R003.jpg', 'images/R007.jpg', 'images/R008.jpg', 'images/R009.jpg', 'images/R010.jpg', 'images/R011.jpg', 'images/R012.jpg', 'images/R013.jpg', 'images/R014.jpg', 'images/R015.jpg', 'images/R016.jpg', 'images/R017.jpg', 'images/R020.jpg', 'images/R021.jpg', 'images/R022.jpg', 'images/R025.jpg', 'images/R026.jpg', 'images/R041.jpg', 'images/R042.jpg', 'images/R049.jpg', 'images/R050.jpg', 'images/R052.jpg', 'images/R054.jpg', 'images/R056.jpg', 'images/R058.jpg', 'images/R063.jpg', 'images/R064.jpg', 'images/R067.jpg', 'images/R068.jpg', 'images/R070.jpg', 'images/R074.jpg', 'images/R075.jpg', 'images/R076.jpg', 'images/R077.jpg', 'images/R079.jpg', 'images/R080.jpg', 'images/R082.jpg', 'images/R086.jpg', 'images/R090.jpg', 'images/R097.jpg', 'images/R099.jpg', 'images/R100.jpg', 'images/R101.jpg', 'images/R103.jpg', 'images/R105.jpg', 'images/R107.jpg', 'images/R108.jpg', 'images/R110.jpg', 'images/R112.jpg', 'images/R113.jpg', 'images/R114.jpg', 'images/R115.jpg', 'images/R116.jpg', 'images/R117.jpg', 'images/R118.jpg', 'images/R119.jpg', 'images/R120.jpg', 'images/R121.jpg', 'images/R122.jpg', 'images/R125.jpg', 'images/R126.jpg', 'images/R127.jpg', 'images/R134.jpg', 'images/R138.jpg', 'images/R139.jpg', 'images/R140.jpg', 'images/R144.jpg', 'images/R145.jpg', 'images/R146.jpg', 'images/R147.jpg', 'images/R151.jpg'];
const WAIT_MS = 4000;

self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const c = await caches.open(CACHE);
    await Promise.all(FILES.map(f => c.add(new Request(f, { cache: 'reload' }))));
    try { await c.add(new Request(ZXING, { mode: 'no-cors' })); } catch (err) { /* 部品は開いたときにも保存する */ }
    self.skipWaiting();
  })());
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k !== CACHE && k.startsWith('karuta-app-')).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const same = url.origin === self.location.origin;
  const zx = url.href.startsWith('https://unpkg.com/@zxing/library@0.20.0');
  if (!same && !zx) return;                       // ほかの外部サイトには触れない
  e.respondWith(zx ? cacheFirst(req) : networkFirst(req, e));
});

async function cacheFirst(req) {
  const c = await caches.open(CACHE);
  const hit = await c.match(req, { ignoreVary: true });
  if (hit) return hit;
  const res = await fetch(req);
  if (res && (res.ok || res.type === 'opaque')) {
    try { await c.put(req, res.clone()); } catch (err) { /* 保存できなくても取得した内容を使う */ }
  }
  return res;
}

async function networkFirst(req, event) {
  const c = await caches.open(CACHE);
  const fromCache = () => c.match(req, { ignoreSearch: true, ignoreVary: true });
  const net = fetch(req, { cache: 'no-cache' }).then(async res => {
    if (res && res.ok) { try { await c.put(req, res.clone()); } catch (err) { /* 保存できなくても取得した内容を使う */ } }
    else { const hit = await fromCache(); if (hit) return hit; }
    return res;
  });
  // タイムアウトでキャッシュを返した後も、通信と保存の完了を待つ
  if (event) event.waitUntil(net.catch(() => {}));
  try {
    return await Promise.race([net, new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), WAIT_MS))]);
  } catch (err) {
    const hit = await fromCache();
    if (hit) return hit;
    return net;                                   // 保存がなければ、通信の結果を待つ
  }
}
