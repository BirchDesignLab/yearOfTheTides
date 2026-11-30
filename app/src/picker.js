// Place picker: search, a dot map (the stations themselves draw the coastline), and "near me". Each place in the list,
// and the place under the pointer on the map, shows a swatch of its own tide (swatch.js): its coming season as moon-day
// rows from its four main tides, printed like the sheet. Swatches are made only for places scrolled into view, once
// the harmonic constants have arrived; until then they show the unexposed coat. A place with no constants gets none.
import { modal } from './panel.js';
import { palette } from './palette.js';
import { loadHarmonics } from './data.js';
import { fourOf, formFactor, tideKind, skyAt, swatchStart, swatchField, paintSwatch, paintCoat, toneOf, startOfDay } from './swatch.js';
const SW = { w: 44, h: 44, rows: 90 }; // CSS px, as .sw in style.css; 90 moon days, a season
const B = { l0: -190, l1: -64, a0: 12, a1: 72 }; // map bounds, degrees; longitudes east of the date line wrap west
const wrap = (lng) => (lng > 0 ? lng - 360 : lng);
const label = (s) => `${s.name}${s.state ? ', ' + s.state : ''}`;
function km(a, b) { const r = Math.PI / 180, x = (wrap(a.lng) - wrap(b.lng)) * Math.cos(((a.lat + b.lat) / 2) * r), y = a.lat - b.lat; return Math.hypot(x, y) * 111; }

// stations: a promise of the station list (the picker can open before it arrives). onPick(station, note): note is a
// line for the page's status, or ''.
export function makePicker(stationsReady, onPick) {
  const panel = modal('picker', { label: 'Choose a place' }), el = panel.el, P = palette();
  el.innerHTML = `<div class="picker-head"><input type="search" placeholder="Town, bay or station" aria-label="Search places by town, bay or station number" enterkeyhint="go" autocomplete="off"><button data-a="near">Near me</button><button data-a="close">Close</button></div>
    <div class="picker-map"><canvas aria-hidden="true"></canvas><div class="map-tip" hidden><canvas class="sw" aria-hidden="true"></canvas><span></span><i></i></div><div class="map-zoom"><button data-a="in" aria-label="Zoom in">+</button><button data-a="out" aria-label="Zoom out">&minus;</button></div></div>
    <div class="picker-note" role="status"></div><ul class="picker-list" aria-label="Places"></ul>`;
  const input = el.querySelector('input'), list = el.querySelector('ul'), cv = el.querySelector('canvas'), g = cv.getContext('2d'), tip = el.querySelector('.map-tip'), tipSw = tip.querySelector('canvas'), note = el.querySelector('.picker-note');
  let stations = [], current = null, zoom = 1, cx = 0.5, cy = 0.5, hover = null, down = null, rows = [], matches = null;
  // Swatches. cache: station id -> { cv, kind }, or null for a place with no constants.
  let H = null, sky = null, tipFor = null; const tone = toneOf(P), cache = new Map(), queue = new Set(), owner = new WeakMap();
  loadHarmonics().then((h) => { H = h; pump(); if (tipFor) showTip(tipFor, true); });
  // The swatch's pixels: CSS size times the screen's density (up to 3).
  const dens = () => { const d = Math.min(devicePixelRatio || 1, 3); return { d, w: Math.round(SW.w * d), h: Math.round(SW.h * d) }; };
  let coated = false;
  function coat() { // the unexposed coat behind each swatch until its tide is known, painted once
    if (coated) return; coated = true; const { d, w, h } = dens(), c = document.createElement('canvas'); c.width = w; c.height = h;
    c.getContext('2d').putImageData(new ImageData(paintCoat(w, h, d, P.rgb('coat').map((v, i) => v * 0.6 + P.rgb('paper')[i] * 0.4), 5), w, h), 0, 0); el.style.setProperty('--sw-coat', `url(${c.toDataURL()})`);
  }
  function swatchFor(s) {
    if (cache.has(s.id)) return cache.get(s.id);
    const four = fourOf(H.names, H.stations[s.id]); let e = null;
    if (four) {
      const now = Date.now(); if (!sky || Math.abs(now - sky.tRef) > 2 * 86400e3) sky = skyAt(startOfDay(now));
      const { d, w, h } = dens(), cols = Math.min(w, 48), c = document.createElement('canvas');
      c.width = w; c.height = h; c.getContext('2d').putImageData(new ImageData(paintSwatch(swatchField(four, sky, swatchStart(s, now), SW.rows, cols), SW.rows, cols, w, h, tone, parseInt(s.id, 36) || 1, d), w, h), 0, 0);
      e = { cv: c, kind: tideKind(formFactor(four)) };
    }
    cache.set(s.id, e); if (cache.size > 400) cache.delete(cache.keys().next().value);
    return e;
  }
  // A list item's swatch: its canvas (moved in from the cache) and its words, or a quiet blank.
  function dress(sw) {
    const s = owner.get(sw), fresh = !cache.has(s.id), e = swatchFor(s); sw.classList.add(e ? 'in' : 'none'); if (fresh) sw.classList.add('dev');
    if (e) { sw.appendChild(e.cv); sw.nextSibling.nextSibling.textContent = e.kind; sw.parentNode.setAttribute('aria-label', `${label(s)}, ${e.kind}`); }
  }
  const io = new IntersectionObserver((es) => { for (const x of es) if (x.isIntersecting) { io.unobserve(x.target); queue.add(x.target); } pump(); }, { root: list, rootMargin: '120px 0px' });
  let pumping = false;
  function pump() { // a few milliseconds a frame, so typing never waits on swatches
    if (!H || pumping || !queue.size) return; pumping = true;
    requestAnimationFrame(function step() { const end = performance.now() + 5;
      for (const sw of queue) { queue.delete(sw); if (sw.isConnected) dress(sw); if (performance.now() > end) break; }
      if (queue.size) requestAnimationFrame(step); else pumping = false; });
  }
  function showTip(s, again = false) {
    if (s === tipFor && !again) return; tipFor = s; tip.hidden = !s; if (!s) return;
    const e = H ? swatchFor(s) : undefined; tip.children[1].textContent = label(s); tip.children[2].textContent = e ? e.kind : ''; tipSw.hidden = !e;
    if (e) { if (tipSw.width !== e.cv.width) { tipSw.width = e.cv.width; tipSw.height = e.cv.height; } tipSw.getContext('2d').drawImage(e.cv, 0, 0); }
  }
  stationsReady.then((s) => { stations = s; if (panel.isOpen) { fill(); draw(); } }).catch(() => {});
  const nx = (s) => (wrap(s.lng) - B.l0) / (B.l1 - B.l0), ny = (s) => (B.a1 - s.lat) / (B.a1 - B.a0);
  const onMap = (s) => { const x = nx(s), y = ny(s); return x >= 0 && x <= 1 && y >= 0 && y <= 1; };
  // The map's size in CSS px, kept by a ResizeObserver so drawing never asks for layout (a keystroke changes the list
  // just before the map redraws; reading the size there would lay the list out twice).
  let cw = 0, ch = 0; new ResizeObserver(([e]) => { cw = Math.round(e.contentRect.width); ch = Math.round(e.contentRect.height); if (panel.isOpen) draw(); }).observe(cv);
  const AR = 1.56, ux = () => Math.min(cw, ch * AR) * zoom, uy = () => ux() / AR; // same scale both ways, so coasts keep their shape
  const sx = (s) => (nx(s) - cx) * ux() + cw / 2, sy = (s) => (ny(s) - cy) * uy() + ch / 2;
  function draw() {
    const d = Math.min(devicePixelRatio, 2), w = cw, h = ch; if (!w) return; if (cv.width !== w * d || cv.height !== h * d) { cv.width = w * d; cv.height = h * d; }
    g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, w, h); const r = Math.min(4, 1.3 + zoom * 0.25), seen = (x, y) => x > -5 && y > -5 && x < w + 5 && y < h + 5;
    // Searching: the places that match stay dark and are ringed; the rest fade back.
    for (const [alpha, only] of matches ? [[0.16, false], [0.85, true]] : [[0.8, null]]) {
      g.fillStyle = P.rgba('mid', alpha);
      for (const s of stations) { if (!onMap(s) || (only !== null && matches.has(s) !== only)) continue; const x = sx(s), y = sy(s); if (!seen(x, y)) continue; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
    }
    if (matches && matches.size <= 300) { g.strokeStyle = P.ink; g.lineWidth = 1.2; for (const s of matches) { if (!onMap(s)) continue; const x = sx(s), y = sy(s); if (seen(x, y)) { g.beginPath(); g.arc(x, y, r + 2.5, 0, 7); g.stroke(); } } }
    // The place showing: a bold ink ring with a small cross of ticks; the place under the pointer: a thin ring.
    if (current && onMap(current)) { const x = sx(current), y = sy(current), rr = r + 4; g.strokeStyle = P.ink; g.lineWidth = 2.4; g.beginPath(); g.arc(x, y, rr, 0, 7); g.stroke();
      g.lineWidth = 1.6; g.beginPath(); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { g.moveTo(x + a * (rr + 2), y + b * (rr + 2)); g.lineTo(x + a * (rr + 7), y + b * (rr + 7)); } g.stroke(); }
    if (hover && onMap(hover)) { g.strokeStyle = P.ink; g.lineWidth = 1.5; g.beginPath(); g.arc(sx(hover), sy(hover), r + 2, 0, 7); g.stroke(); }
  }
  function nearest(px, py) { let best = null, bd = 14; for (const s of stations) { if (!onMap(s)) continue; const dd = Math.hypot(sx(s) - px, sy(s) - py); if (dd < bd) { bd = dd; best = s; } } return best; }
  function zoomAt(f, px = cw / 2, py = ch / 2) {
    const mx = (px - cw / 2) / ux() + cx, my = (py - ch / 2) / uy() + cy; zoom = Math.min(60, Math.max(1, zoom * f));
    cx = mx - (px - cw / 2) / ux(); cy = my - (py - ch / 2) / uy(); if (zoom === 1) { cx = cy = 0.5; } draw();
  }
  cv.addEventListener('wheel', (e) => { e.preventDefault(); const b = cv.getBoundingClientRect(); zoomAt(e.deltaY < 0 ? 1.35 : 1 / 1.35, e.clientX - b.left, e.clientY - b.top); }, { passive: false });
  cv.addEventListener('pointerdown', (e) => { down = { x: e.clientX, y: e.clientY, cx, cy, moved: false }; cv.setPointerCapture(e.pointerId); });
  cv.addEventListener('pointermove', (e) => {
    const b = cv.getBoundingClientRect();
    if (down) { const dx = e.clientX - down.x, dy = e.clientY - down.y; if (Math.hypot(dx, dy) > 5) down.moved = true; if (down.moved) { cx = down.cx - dx / ux(); cy = down.cy - dy / uy(); } }
    hover = nearest(e.clientX - b.left, e.clientY - b.top); showTip(hover);
    if (hover) { const x = e.clientX - b.left, y = e.clientY - b.top, tw = tip.offsetWidth, th = tip.offsetHeight; // keep the tip inside the map
      tip.style.left = (x + 14 + tw < b.width ? x + 14 : Math.max(4, x - 14 - tw)) + 'px'; tip.style.top = Math.min(Math.max(4, y - th - 8), b.height - th - 4) + 'px'; }
    draw();
  });
  cv.addEventListener('pointerup', (e) => { const b = cv.getBoundingClientRect(), s = down && !down.moved ? nearest(e.clientX - b.left, e.clientY - b.top) : null; down = null; if (s) choose(s); });
  cv.addEventListener('pointerleave', () => { hover = null; showTip(null); draw(); });
  // A list item, kept and reused while typing narrows or widens the list, so a keystroke builds few new nodes.
  const items = new Map();
  function item(s) {
    let it = items.get(s.id); if (it) return it;
    const li = document.createElement('li'), b = document.createElement('button'), sw = document.createElement('span'), nm = document.createElement('span'), kind = document.createElement('span');
    sw.className = 'sw'; sw.setAttribute('aria-hidden', 'true'); nm.className = 'nm'; nm.textContent = label(s); kind.className = 'kind'; owner.set(sw, s);
    b.onclick = () => choose(s); b.append(sw, nm, kind); li.appendChild(b); items.set(s.id, (it = { li, b, sw })); return it;
  }
  function fill() {
    const q = input.value.trim().toLowerCase();
    if (!stations.length) { rows = []; matches = null; note.textContent = 'Loading the places'; list.innerHTML = ''; return; }
    if (q) { const all = stations.filter((s) => label(s).toLowerCase().includes(q) || s.id.startsWith(q)); matches = new Set(all); rows = all.slice(0, 80);
      note.textContent = all.length ? `${all.length > 80 ? `First 80 of ${all.length} matches` : all.length === 1 ? '1 match' : all.length + ' matches'}. Enter chooses the first.` : 'No station by that name. Try a nearby bay or harbor, or a station number.'; }
    else { matches = null; rows = current ? [...stations].sort((a, b) => km(a, current) - km(b, current)).slice(0, 40) : stations.slice(0, 40); note.textContent = current ? `Closest to ${label(current)}` : ''; }
    io.disconnect(); queue.clear(); if (items.size > 500) items.clear(); const frag = document.createDocumentFragment();
    for (const s of rows) {
      const it = item(s), on = !!current && s.id === current.id; it.b.classList.toggle('on', on); if (on) it.b.setAttribute('aria-current', 'true'); else it.b.removeAttribute('aria-current');
      it.sw.classList.remove('dev'); frag.appendChild(it.li);
      if (it.sw.className === 'sw') { if (H && cache.has(s.id)) dress(it.sw); else io.observe(it.sw); } // made before: shown at once, no flash of coat
    }
    list.replaceChildren(frag);
  }
  function choose(s, why = '') { panel.close(); onPick(s, why); }
  // The view: the place showing, close up; or, while searching, the matches framed (one match, close up; many, the
  // stretch of coast they share). No matches on the map: the view stays where it was.
  function home() { if (current && onMap(current)) { zoom = 6; cx = nx(current); cy = ny(current); } else { zoom = 1; cx = cy = 0.5; } }
  function frame(set) {
    let x0 = 1, x1 = 0, y0 = 1, y1 = 0, n = 0;
    for (const s of set) { if (!onMap(s)) continue; const x = nx(s), y = ny(s); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); n++; }
    if (!n || !cw) return; const base = Math.min(cw, ch * AR), pad = 0.03;
    zoom = Math.min(8, Math.max(1, Math.min(cw / ((x1 - x0 + 2 * pad) * base), ch / ((y1 - y0 + 2 * pad) * base / AR))));
    cx = (x0 + x1) / 2; cy = (y0 + y1) / 2; if (zoom === 1) cx = cy = 0.5;
  }
  input.addEventListener('input', () => { fill(); if (matches) frame(matches); else home(); draw(); });
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter' && input.value.trim() && rows.length) { e.preventDefault(); choose(rows[0]); } });
  el.addEventListener('click', (e) => {
    const a = e.target.closest('[data-a]')?.dataset.a; if (a === 'close') panel.close(); if (a === 'in') zoomAt(1.6); if (a === 'out') zoomAt(1 / 1.6);
    if (a === 'near') { note.textContent = 'Asking your browser where you are. It stays on this device.';
      navigator.geolocation?.getCurrentPosition((p) => { if (!stations.length) return; const me = { lat: p.coords.latitude, lng: p.coords.longitude }, s = [...stations].sort((x, y) => km(x, me) - km(y, me))[0];
        const mi = Math.round(km(s, me) * 0.621); choose(s, `Nearest station: ${label(s)}, ${mi < 1 ? 'under a mile' : mi === 1 ? 'about a mile' : `about ${mi} miles`} away.`); },
        () => { note.textContent = 'Could not get a location. Search or use the map instead.'; }, { timeout: 8000 }); }
  });
  addEventListener('resize', () => { if (panel.isOpen) draw(); });
  return {
    open(cur) {
      coat(); current = cur; input.value = ''; matches = null; hover = null; showTip(null);
      home();
      // A phone keeps its keyboard down until asked, so the map is seen first; elsewhere typing starts at once.
      panel.open(matchMedia('(pointer: coarse)').matches ? el.querySelector('[data-a=close]') : input); fill(); draw();
    },
  };
}
