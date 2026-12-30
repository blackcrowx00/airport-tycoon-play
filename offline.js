// The start screen's line about playing with no internet, and the storing behind it (sw.js).
// Inside another page (a claude.ai artifact), from a file, or where the browser refuses, it does nothing and shows nothing.
const make = (tag, cls, text = '') => { const e = document.createElement(tag); e.className = cls; e.textContent = text; return e; };
const row = make('div', 'load'), text = make('p', ''), use = make('button', '', 'Use it'), home = make('small', '', 'Best on iPhone: tap Share, then Add to Home Screen. Open it from there once while online and wait for “Ready”. It keeps its own saves, so games started here won’t be in it.');
row.id = 'offline'; row.setAttribute('role', 'status'); row.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:8px;min-height:56px;visibility:hidden'; home.style.visibility = 'hidden'; use.id = 'usenew'; use.style.cssText = 'flex:none;white-space:nowrap'; use.hidden = true; row.append(text, use);
const installed = () => navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
function worker() { // the browser's storing service, only on a normal site of our own. Plain localhost is for building the game, where a stored copy would hide changes
  try { return self === top && self.origin !== 'null' && location.protocol.startsWith('http') && !['localhost', '127.0.0.1'].includes(location.hostname) ? navigator.serviceWorker : undefined; } catch { return undefined; }
}
const sw = worker(); let reg = null, again = 5, timer = 0, ready = false;
function show(words, good) { text.textContent = words; row.classList.toggle('mid', !good); row.style.visibility = home.style.visibility = ''; }
function later() { clearTimeout(timer); timer = setTimeout(go, again * 1000); again = Math.min(120, again * 2); }
function missing(have, all) { show(`Not ready for offline play yet. Stay online: ${have} of ${all} files stored.`, false); }
function news() { if (reg?.active && reg.waiting) { show('Ready to play. A new version is stored too.', true); use.hidden = false; } }
async function check() { // asks the stored copy to count itself, and to mend what's missing
  const ask = new MessageChannel(), got = await new Promise((done) => { ask.port1.onmessage = (e) => done(e.data); reg.active.postMessage('check', [ask.port2]); setTimeout(done, 20000, null); });
  ready = !!got && got.have === got.all; if (ready) { show('Ready to play with no internet', true); if (installed()) navigator.storage?.persist?.().catch(() => {}); } else { if (got) missing(got.have, got.all); later(); } news();
}
const failed = () => { show('Not ready for offline play yet. Stay online: trying again soon.', false); later(); };
function follow(w) { // from arriving to stored, or not. It may be over before we get to look
  if (!w || w.state === 'redundant') { if (!reg.active) failed(); return; }
  w.addEventListener('statechange', () => {
    if (w.state === 'activated' && !ready) check(); if (w.state === 'installed') news();
    if (w.state === 'redundant' && !reg.active) failed();
  });
}
async function go() {
  clearTimeout(timer); const was = reg; try { reg = await sw.register('./sw.js'); } catch { reg = null; }
  row.hidden = home.hidden = !reg; if (!reg) return; if (reg !== was) reg.addEventListener('updatefound', () => follow(reg.installing));
  if (reg.active?.state === 'activated') { if (reg.installing) follow(reg.installing); check(); return; } show('Getting ready for offline play. Stay online.', false); follow(reg.installing || reg.waiting || reg.active);
}
if (sw) {
  sw.addEventListener('message', (e) => { if (!ready && !reg?.active && e.data?.all) missing(e.data.have, e.data.all); }); sw.startMessages();
  use.onclick = () => { const w = reg.waiting; if (!w) return; use.disabled = true; show('Opening the new version', true); w.addEventListener('statechange', () => { if (w.state === 'activated') location.reload(); }); w.postMessage('use'); };
  addEventListener('online', () => { if (!ready) go(); }); document.addEventListener('visibilitychange', () => { if (!document.hidden && ready) reg.update().catch(() => {}); });
  go();
}
export const offlineLines = !sw ? [] : /iPhone|iPod/.test(navigator.userAgent) && !installed() ? [row, home] : [row]; // main.js puts these on the start screen
