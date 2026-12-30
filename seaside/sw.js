// Keeps a whole copy of the game on the device, so it opens and plays with no internet.
// The list below is made by a tool: run `npm run offline` after changing anything in web/. A test fails when it's stale.
// A version is stored whole and checked file by file, or not at all. A new one waits until no page has the game open, or
// until the player asks for it on the start screen, so two versions never mix. Saves live elsewhere and are never touched.
// <list>
const VERSION = 'edd5225a4e4c216c';
const FILES = {
  'art/boards.webp': '95aecf013a000041',
  'art/corner.js': '8b73fb1063a5f088',
  'art/corner.webp': 'acf0a88fd14e5efa',
  'art/corner/build.webp': 'ed373edb47b02b00',
  'art/corner/ground.webp': '04351d8b08a62dac',
  'art/corner/mask.webp': '1f5616950908f5aa',
  'art/corner/people.webp': '14ece59ab3fb12db',
  'art/corner/shade.webp': '67c2e13c50eefa75',
  'art/corner/steps.webp': 'd155623f6923694a',
  'art/ui.webp': '7b163711780b8f6d',
  'art/upright.js': '9e1853135fff6161',
  'art/upright.webp': '835fa561b28cfdcc',
  'art/upright/build.webp': '2f905024fbd2c1f8',
  'art/upright/ground.webp': 'e2d20d7ac120272f',
  'art/upright/mask.webp': '6d0cfa9f375e3548',
  'art/upright/people.webp': '755ff2c1367d48bc',
  'art/upright/shade.webp': 'a8fdc39b3654e842',
  'art/upright/steps.webp': 'fc29c5b9d9330386',
  'baggage-ui.js': '4e079bdd46b2285c',
  'baggage-view.js': 'b7c702e25cd522c9',
  'baggage.js': '2abecf7d299cddf9',
  'fonts/OpenDyslexic-OFL.txt': '797cb441b593b332',
  'fonts/opendyslexic-latin-400-normal.woff2': 'f007004af3cda5d8',
  'game.js': '2d35c2f660e8ac1e',
  'icons/icon-180.png': '8537d3645785ed66',
  'icons/icon-192.png': 'ecf55318ed68aeb0',
  'icons/icon-512.png': '44a4bad43e187acf',
  'icons/maskable-512.webp': '4a641608cab50c4e',
  'index.html': '4871fe363dd97a8b',
  'intro.js': '72046e61ce47fd09',
  'life.js': 'c1297161e74787e2',
  'main.js': '314f7396e5fe26ce',
  'manifest.webmanifest': 'd2e0a3b4845a36c9',
  'marks.js': '99c89e9b0f37a858',
  'numbers.js': '2afe4926359631d5',
  'offline.js': '681e73a34fd1ef56',
  'pace.js': '606b128a210cb534',
  'paint.js': 'edc54cbae9651fa2',
  'parking-view.js': '6ec675e272de4797',
  'parking.js': '551afe8b2477d4d5',
  'place.js': '20ea4c1c9fcbd3d6',
  'planes.js': 'bbe67f86047f69b7',
  'render.js': 'c07158d17c8b92ee',
  'rng.js': '4e77c1e2cc3844c8',
  'saves.js': '69380c276b34b8f8',
  'settings.js': '9a96588dedacdcf5',
  'sim.js': 'f7c2cc3f5d71476f',
  'sound.js': '55886c20d30603e7',
  'stage.js': '86428f8aeaf7119b',
  'tone.js': '1b676615ea982d18',
  'unpack.js': '8ebc1813244b0a3e',
  'view.js': 'dbbd6bad690e814e',
  'way.js': '33d3faa7d54afa76',
  'words.js': 'e142f0acbbf8bdf9',
  'world.js': 'e3760cf82dc632bf',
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
