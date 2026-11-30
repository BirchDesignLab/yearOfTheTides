// Place picker: search, a dot map (the stations themselves draw the coastline), and "near me".
const B = { l0: -190, l1: -64, a0: 12, a1: 72 }; // map bounds, degrees; longitudes east of the date line wrap west
const wrap = (lng) => (lng > 0 ? lng - 360 : lng);
const label = (s) => `${s.name}${s.state ? ', ' + s.state : ''}`;
function km(a, b) { const r = Math.PI / 180, x = (wrap(a.lng) - wrap(b.lng)) * Math.cos(((a.lat + b.lat) / 2) * r), y = a.lat - b.lat; return Math.hypot(x, y) * 111; }

export function makePicker(stations, onPick) {
  const el = document.createElement('div'); el.className = 'picker'; el.hidden = true;
  el.innerHTML = `<div class="picker-head"><input type="search" placeholder="Search a town, bay or station number" aria-label="Search places"><button data-a="near">Near me</button><button data-a="close" aria-label="Close">Close</button></div>
    <div class="picker-map"><canvas></canvas><div class="map-tip"></div><div class="map-zoom"><button data-a="in" aria-label="Zoom in">+</button><button data-a="out" aria-label="Zoom out">&minus;</button></div></div>
    <div class="picker-note"></div><ul class="picker-list"></ul>`;
  document.body.appendChild(el);
  const input = el.querySelector('input'), list = el.querySelector('ul'), cv = el.querySelector('canvas'), g = cv.getContext('2d'), tip = el.querySelector('.map-tip'), note = el.querySelector('.picker-note');
  let current = null, zoom = 1, cx = 0.5, cy = 0.5, hover = null, down = null;
  const nx = (s) => (wrap(s.lng) - B.l0) / (B.l1 - B.l0), ny = (s) => (B.a1 - s.lat) / (B.a1 - B.a0);
  const onMap = (s) => { const x = nx(s), y = ny(s); return x >= 0 && x <= 1 && y >= 0 && y <= 1; };
  const AR = 1.56, ux = () => Math.min(cv.clientWidth, cv.clientHeight * AR) * zoom, uy = () => ux() / AR; // same scale both ways, so coasts keep their shape
  const sx = (s) => (nx(s) - cx) * ux() + cv.clientWidth / 2, sy = (s) => (ny(s) - cy) * uy() + cv.clientHeight / 2;
  function draw() {
    const d = Math.min(devicePixelRatio, 2), w = cv.clientWidth, h = cv.clientHeight; if (cv.width !== w * d) { cv.width = w * d; cv.height = h * d; }
    g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, w, h); const r = Math.min(4, 1.3 + zoom * 0.25);
    g.fillStyle = 'rgba(16,52,112,.78)'; for (const s of stations) { if (!onMap(s)) continue; const x = sx(s), y = sy(s); if (x < -5 || y < -5 || x > w + 5 || y > h + 5) continue; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
    for (const [s, col, rr] of [[current, '#b8862b', r + 3], [hover, '#1c2a3d', r + 2]]) if (s && onMap(s)) { g.strokeStyle = col; g.lineWidth = 2; g.beginPath(); g.arc(sx(s), sy(s), rr, 0, 7); g.stroke(); }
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
  function fill() {
    const q = input.value.trim().toLowerCase(); let rows;
    if (q) { rows = stations.filter((s) => label(s).toLowerCase().includes(q) || s.id.startsWith(q)).slice(0, 80); note.textContent = rows.length ? `${rows.length === 80 ? 'First 80 matches' : rows.length + ' matches'}` : 'No station by that name. Try a nearby bay or harbor, or a station number.'; }
    else { rows = current ? [...stations].sort((a, b) => km(a, current) - km(b, current)).slice(0, 40) : stations.slice(0, 40); note.textContent = current ? `Closest to ${label(current)}` : ''; }
    list.innerHTML = ''; for (const s of rows) { const li = document.createElement('li'), b = document.createElement('button'); b.textContent = label(s); if (current && s.id === current.id) b.className = 'on'; b.onclick = () => choose(s); li.appendChild(b); list.appendChild(li); }
  }
  function choose(s) { el.hidden = true; onPick(s); }
  input.addEventListener('input', fill);
  el.addEventListener('click', (e) => {
    const a = e.target.dataset?.a; if (a === 'close') el.hidden = true; if (a === 'in') zoomAt(1.6); if (a === 'out') zoomAt(1 / 1.6);
    if (a === 'near') { note.textContent = 'Asking your browser where you are. It stays on this device.';
      navigator.geolocation?.getCurrentPosition((p) => { const me = { lat: p.coords.latitude, lng: p.coords.longitude }, s = [...stations].sort((x, y) => km(x, me) - km(y, me))[0]; note.textContent = `Nearest station: ${label(s)}, about ${Math.round(km(s, me) * 0.621)} miles away`; choose(s); },
        () => { note.textContent = 'Could not get a location. Search or use the map instead.'; }, { timeout: 8000 }); }
  });
  addEventListener('keydown', (e) => { if (e.key === 'Escape') el.hidden = true; });
  addEventListener('resize', () => { if (!el.hidden) draw(); });
  return { open(cur) { current = cur; el.hidden = false; input.value = ''; fill(); if (onMap(cur)) { zoom = 6; cx = nx(cur); cy = ny(cur); } else { zoom = 1; cx = cy = 0.5; } draw(); if (innerWidth > 700) input.focus(); } };
}
