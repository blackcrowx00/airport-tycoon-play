// Keeps a whole copy of the game on the device, so it opens and plays with no internet.
// The list below is made by a tool: run `npm run offline` after changing anything in web/. A test fails when it's stale.
// A version is stored whole and checked file by file, or not at all. A new one waits until no page has the game open, or
// until the player asks for it on the start screen, so two versions never mix. Saves live elsewhere and are never touched.
// <list>
const VERSION = 'ca253a714d91984a';
const FILES = {
  'baggage-ui.js': '6ec2bb058f821aed',
  'baggage-view.js': '685067980cfad659',
  'baggage.js': '2abecf7d299cddf9',
  'fonts/OpenDyslexic-OFL.txt': '797cb441b593b332',
  'fonts/opendyslexic-latin-400-normal.woff2': 'f007004af3cda5d8',
  'game.js': 'c9141705ae80c517',
  'icons/icon-180.png': '4cd429ec2218f056',
  'icons/icon-192.png': '6434f85b005073aa',
  'icons/icon-512.png': '62790b2566bdab3d',
  'icons/maskable-512.png': 'ee84e0ee2a1ee10d',
  'index.html': '7a251e4674e7bf43',
  'intro.js': '72046e61ce47fd09',
  'main.js': '90a24c21de8f6813',
  'manifest.webmanifest': 'da37f44d704cdf14',
  'numbers.js': '7e4e8c681deabc18',
  'offline.js': '681e73a34fd1ef56',
  'parking-view.js': '91e8822fc2f2bb49',
  'parking.js': '080f62b7be5c146b',
  'render.js': '5c3d2d033e57bbff',
  'rng.js': '4e77c1e2cc3844c8',
  'saves.js': 'b2e62abb0e8a7d87',
  'sim.js': 'e0d0b4f7fc95d655',
  'sound.js': '55886c20d30603e7',
  'view.js': 'b79f28987d531c55',
  'words.js': '665478bb9ad4794e',
  'world.js': '156995627285c53c',
};
// </list>
const HERE = self.registration.scope, MINE = `airport-terminal ${new URL(HERE).pathname} `, CACHE = MINE + VERSION; // the folder is in the name: other games may share the address
const START = 'index.html', NAMES = Object.keys(FILES), urlOf = (f) => new URL(f === START ? './' : f, HERE).href;

async function fetchOne(cache, f) {
  const r = await fetch(urlOf(f), { cache: 'reload' }); if (!r.ok) throw new Error(`${f}: ${r.status}`);
  const bytes = await r.arrayBuffer(), sum = [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))].map((b) => b.toString(16).padStart(2, '0')).join('');
  if (!sum.startsWith(FILES[f])) throw new Error(`${f} is from another version`);
  await cache.put(urlOf(f), new Response(bytes, { headers: { 'content-type': r.headers.get('content-type') || 'application/octet-stream' } }));
}
async function storeAll(tell) { // only what isn't there yet, so a broken download goes on where it stopped
  const cache = await caches.open(CACHE), has = new Set((await cache.keys()).map((q) => q.url)), todo = NAMES.filter((f) => !has.has(urlOf(f))); let left = todo.length, broke = null; tell(NAMES.length - left);
  await Promise.all(todo.map((f) => fetchOne(cache, f).then(() => tell(NAMES.length - --left), (e) => { broke = e; }))); if (broke) throw broke;
}
async function tellPages(have) { for (const c of await self.clients.matchAll({ includeUncontrolled: true, type: 'window' })) if (c.url.startsWith(HERE)) c.postMessage({ have, all: NAMES.length }); }

self.addEventListener('install', (e) => e.waitUntil(storeAll(tellPages)));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((all) => Promise.all(all.filter((k) => k.startsWith(MINE) && k !== CACHE).map((k) => caches.delete(k))))));
self.addEventListener('message', (e) => {
  if (e.data === 'use') self.skipWaiting(); // the player tapped "Use it" on the start screen
  if (e.data === 'check') { let have = 0; const answer = () => e.ports[0].postMessage({ have, all: NAMES.length }); e.waitUntil(storeAll((n) => { have = n; }).then(answer, answer)); } // is it all still here? If not, mend it
});
async function answer(req) {
  const cache = await caches.open(CACHE), path = req.url.split(/[?#]/)[0], hit = await cache.match(path === HERE + START ? HERE : path);
  return hit || fetch(req);
}
self.addEventListener('fetch', (e) => { if (e.request.method === 'GET' && e.request.url.startsWith(HERE)) e.respondWith(answer(e.request)); });
