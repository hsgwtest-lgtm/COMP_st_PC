// オフラインで動かすための Service Worker。ファイルを変えたら version.js の番号を上げる。
// 同じ場所の別のアプリが、更新のときに自分以外の保存も消すことがある。ページを開くたびに、足りないものを入れ直す。
importScripts('./version.js');
const PREFIX = 'plclab-';
const CACHE = PREFIX + 'v' + self.APP_VERSION;
const ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './version.js',
  './css/app.css',
  './vendor/three.min.js',
  './js/plc.js',
  './js/io.js',
  './js/plant.js',
  './js/sim.js',
  './js/programs.js',
  './js/kit.js',
  './js/stations.js',
  './js/stations2.js',
  './js/room.js',
  './js/lab.js',
  './js/store.js',
  './js/audio.js',
  './js/ladder.js',
  './js/flow.js',
  './js/chart.js',
  './js/figures.js',
  './js/terms1.js',
  './js/terms2.js',
  './js/terms3.js',
  './js/reference.js',
  './js/ui.js',
  './js/app.js',
  './fonts/font.css',
  './fonts/kosugi-maru-400.woff2',
  './fonts/biz-udpgothic-400.woff2',
  './fonts/biz-udpgothic-700.woff2',
  './icons/icon.svg',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/apple-touch-icon.png',
];

async function fill() {
  const c = await caches.open(CACHE), have = new Set((await c.keys()).map((r) => r.url));
  const miss = ASSETS.filter((a) => !have.has(new URL(a, location.href).href));
  if (miss.length) await c.addAll(miss.map((a) => new Request(a, { cache: 'no-cache' })));   // ブラウザの古い控えを使わない
}

self.addEventListener('install', (e) => e.waitUntil(fill().then(() => self.skipWaiting())));

self.addEventListener('activate', (e) => e.waitUntil(
  caches.keys()
    .then((ks) => Promise.all(ks.filter((k) => k.startsWith(PREFIX) && k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()),
));

self.addEventListener('fetch', (e) => {
  const q = e.request, u = new URL(q.url);
  if (q.method !== 'GET' || u.origin !== location.origin) return;
  if (q.mode === 'navigate') e.waitUntil(fill().catch(() => {}));
  e.respondWith((async () => {
    const c = await caches.open(CACHE), hit = await c.match(q, { ignoreSearch: true });
    if (hit) return hit;
    try { return await fetch(q); } catch (err) { if (q.mode === 'navigate') { const p = await c.match('./index.html'); if (p) return p; } throw err; }
  })());
});
