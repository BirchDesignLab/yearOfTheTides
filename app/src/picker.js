// Place picker: search, a dot map (the stations themselves draw the coastline), and "near me".
import { modal } from './panel.js';
import { palette } from './palette.js';
const B = { l0: -190, l1: -64, a0: 12, a1: 72 }; // map bounds, degrees; longitudes east of the date line wrap west
const wrap = (lng) => (lng > 0 ? lng - 360 : lng);
const label = (s) => `${s.name}${s.state ? ', ' + s.state : ''}`;
function km(a, b) { const r = Math.PI / 180, x = (wrap(a.lng) - wrap(b.lng)) * Math.cos(((a.lat + b.lat) / 2) * r), y = a.lat - b.lat; return Math.hypot(x, y) * 111; }

// stations: a promise of the station list (the picker can open before it arrives). onPick(station, note): note is a
// line for the page's status, or ''.
export function makePicker(stationsReady, onPick) {
  const panel = modal('picker', { label: 'Choose a place' }), el = panel.el, P = palette();
  el.innerHTML = `<div class="picker-head"><input type="search" placeholder="Town, bay or station" aria-label="Search places by town, bay or station number" enterkeyhint="go" autocomplete="off"><button data-a="near">Near me</button><button data-a="close">Close</button></div>
    <div class="picker-map"><canvas aria-hidden="true"></canvas><div class="map-tip"></div><div class="map-zoom"><button data-a="in" aria-label="Zoom in">+</button><button data-a="out" aria-label="Zoom out">&minus;</button></div></div>
    <div class="picker-note" role="status"></div><ul class="picker-list" aria-label="Places"></ul>`;
  const input = el.querySelector('input'), list = el.querySelector('ul'), cv = el.querySelector('canvas'), g = cv.getContext('2d'), tip = el.querySelector('.map-tip'), note = el.querySelector('.picker-note');
  let stations = [], current = null, zoom = 1, cx = 0.5, cy = 0.5, hover = null, down = null, rows = [], matches = null;
  stationsReady.then((s) => { stations = s; if (panel.isOpen) { fill(); draw(); } }).catch(() => {});
  const nx = (s) => (wrap(s.lng) - B.l0) / (B.l1 - B.l0), ny = (s) => (B.a1 - s.lat) / (B.a1 - B.a0);
  const onMap = (s) => { const x = nx(s), y = ny(s); return x >= 0 && x <= 1 && y >= 0 && y <= 1; };
  const AR = 1.56, ux = () => Math.min(cv.clientWidth, cv.clientHeight * AR) * zoom, uy = () => ux() / AR; // same scale both ways, so coasts keep their shape
  const sx = (s) => (nx(s) - cx) * ux() + cv.clientWidth / 2, sy = (s) => (ny(s) - cy) * uy() + cv.clientHeight / 2;
  function draw() {
    const d = Math.min(devicePixelRatio, 2), w = cv.clientWidth, h = cv.clientHeight; if (!w) return; if (cv.width !== w * d || cv.height !== h * d) { cv.width = w * d; cv.height = h * d; }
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
  function zoomAt(f, px = cv.clientWidth / 2, py = cv.clientHeight / 2) {
    const mx = (px - cv.clientWidth / 2) / ux() + cx, my = (py - cv.clientHeight / 2) / uy() + cy; zoom = Math.min(60, Math.max(1, zoom * f));
    cx = mx - (px - cv.clientWidth / 2) / ux(); cy = my - (py - cv.clientHeight / 2) / uy(); if (zoom === 1) { cx = cy = 0.5; } draw();
  }
  cv.addEventListener('wheel', (e) => { e.preventDefault(); const b = cv.getBoundingClientRect(); zoomAt(e.deltaY < 0 ? 1.35 : 1 / 1.35, e.clientX - b.left, e.clientY - b.top); }, { passive: false });
  cv.addEventListener('pointerdown', (e) => { down = { x: e.clientX, y: e.clientY, cx, cy, moved: false }; cv.setPointerCapture(e.pointerId); });
  cv.addEventListener('pointermove', (e) => {
    const b = cv.getBoundingClientRect();
    if (down) { const dx = e.clientX - down.x, dy = e.clientY - down.y; if (Math.hypot(dx, dy) > 5) down.moved = true; if (down.moved) { cx = down.cx - dx / ux(); cy = down.cy - dy / uy(); } }
    hover = nearest(e.clientX - b.left, e.clientY - b.top); tip.textContent = hover ? label(hover) : ''; tip.style.left = e.clientX - b.left + 12 + 'px'; tip.style.top = e.clientY - b.top - 8 + 'px'; draw();
  });
  cv.addEventListener('pointerup', (e) => { const b = cv.getBoundingClientRect(), s = down && !down.moved ? nearest(e.clientX - b.left, e.clientY - b.top) : null; down = null; if (s) choose(s); });
  cv.addEventListener('pointerleave', () => { hover = null; tip.textContent = ''; draw(); });
  function fill() {
    const q = input.value.trim().toLowerCase();
    if (!stations.length) { rows = []; matches = null; note.textContent = 'Loading the places'; list.innerHTML = ''; return; }
    if (q) { const all = stations.filter((s) => label(s).toLowerCase().includes(q) || s.id.startsWith(q)); matches = new Set(all); rows = all.slice(0, 80);
      note.textContent = all.length ? `${all.length > 80 ? `First 80 of ${all.length} matches` : all.length === 1 ? '1 match' : all.length + ' matches'}. Enter chooses the first.` : 'No station by that name. Try a nearby bay or harbor, or a station number.'; }
    else { matches = null; rows = current ? [...stations].sort((a, b) => km(a, current) - km(b, current)).slice(0, 40) : stations.slice(0, 40); note.textContent = current ? `Closest to ${label(current)}` : ''; }
    list.innerHTML = '';
    for (const s of rows) { const li = document.createElement('li'), b = document.createElement('button'); b.textContent = label(s); if (current && s.id === current.id) { b.className = 'on'; b.setAttribute('aria-current', 'true'); } b.onclick = () => choose(s); li.appendChild(b); list.appendChild(li); }
  }
  function choose(s, why = '') { panel.close(); onPick(s, why); }
  input.addEventListener('input', () => { fill(); draw(); });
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
      current = cur; input.value = ''; matches = null; hover = null; tip.textContent = '';
      if (cur && onMap(cur)) { zoom = 6; cx = nx(cur); cy = ny(cur); } else { zoom = 1; cx = cy = 0.5; }
      // A phone keeps its keyboard down until asked, so the map is seen first; elsewhere typing starts at once.
      panel.open(matchMedia('(pointer: coarse)').matches ? el.querySelector('[data-a=close]') : input); fill(); draw();
    },
  };
}
