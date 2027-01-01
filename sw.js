// Keeps a whole copy of the game on the device, so it opens and plays with no internet.
// The list below is made by a tool: run `npm run offline` after changing anything in web/. A test fails when it's stale.
// A version is stored whole and checked file by file, or not at all. A new one waits until no page has the game open, or
// until the player asks for it on the start screen, so two versions never mix. Saves live elsewhere and are never touched.
// <list>
const VERSION = 'd8760679a6e0a391';
const FILES = {
  'art/boards.webp': '95aecf013a000041',
  'art/corner.js': '60ed417284a95f83',
  'art/corner.webp': 'acf0a88fd14e5efa',
  'art/corner/build.webp': 'd37d3eeb4b279fd0',
  'art/corner/ground.webp': 'f1842b7768f5699c',
  'art/corner/mask.webp': 'fe3d6c0d17febc57',
  'art/corner/people.webp': '14ece59ab3fb12db',
  'art/corner/shade.webp': '62da4a740d27afcf',
  'art/corner/steps.webp': 'd155623f6923694a',
  'art/ui.webp': '37fd00db2be35a7b',
  'art/upright.js': 'f7e0aab63a460f08',
  'art/upright.webp': '835fa561b28cfdcc',
  'art/upright/build.webp': '54e4a9f64b8171b7',
  'art/upright/ground.webp': '924af5072b639ced',
  'art/upright/mask.webp': '17aa373f591d507e',
  'art/upright/people.webp': '755ff2c1367d48bc',
  'art/upright/shade.webp': '4963a2769b38e2a8',
  'art/upright/steps.webp': 'fc29c5b9d9330386',
  'baggage-ui.js': 'cd0a5fdca1cc7824',
  'baggage-view.js': 'b7c702e25cd522c9',
  'baggage.js': 'ce32948d63a2497d',
  'earns.js': '66973c53f641131b',
  'extras-ui.js': '6553f8e488fb91d5',
  'extras.js': 'b0470bd24f583446',
  'fonts/OpenDyslexic-OFL.txt': '797cb441b593b332',
  'fonts/opendyslexic-latin-400-normal.woff2': 'f007004af3cda5d8',
  'game.js': '368601123b7e24b4',
  'gateline.js': 'dccafc22fd352d49',
  'icons/icon-180.png': '8537d3645785ed66',
  'icons/icon-192.png': 'ecf55318ed68aeb0',
  'icons/icon-512.png': '44a4bad43e187acf',
  'icons/maskable-512.webp': '4a641608cab50c4e',
  'index.html': '31e37cb1491c5244',
  'intro.js': '72046e61ce47fd09',
  'life.js': 'c1297161e74787e2',
  'main.js': '4bbad0504f96f193',
  'manifest.webmanifest': '9933c33c84e7cf4b',
  'marks.js': 'a44b63799d00f6b8',
  'numbers.js': 'c4a34ddd36848684',
  'offline.js': '681e73a34fd1ef56',
  'pace.js': '606b128a210cb534',
  'paint.js': '7785d4e61b61d3a7',
  'parking-view.js': '6ec675e272de4797',
  'parking.js': '551afe8b2477d4d5',
  'place.js': 'b40bab79c74b08c3',
  'planes.js': 'bbe67f86047f69b7',
  'regions.js': 'c097f252dcc51fb9',
  'render.js': '1a9b1f1f584351a6',
  'rng.js': '4e77c1e2cc3844c8',
  'saves.js': '6055120e827a33d9',
  'settings.js': 'b064706bc205080e',
  'signs.js': '622e10e3beefcf15',
  'sim.js': '7bd631ce0c35d30f',
  'sound.js': '55886c20d30603e7',
  'stage.js': '22e3b1bbf63d1888',
  'today-ui.js': '51a77a0ee9f67683',
  'today.js': 'e07cafd6c30858e2',
  'tone.js': '1b676615ea982d18',
  'unpack.js': '8ebc1813244b0a3e',
  'view.js': 'dbbd6bad690e814e',
  'way.js': '33d3faa7d54afa76',
  'words.js': '75ae687fb3140bbb',
  'world.js': '167b25bf866364ed',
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
