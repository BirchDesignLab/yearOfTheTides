// The one view. Down low you stand in calm water at this moment, under the real sky, with a tide
// staff in front of you: the water climbs and drops on it. Lift, and the year rises out of that
// same water as a block of sea: along the front edge the next 24 hours, going back each following
// day, a year deep. As time runs, the year flows through the block toward the cut.
import { THREE, textSprite, timeMarkers, ease } from './stage.js';

const DAY = 86400e3, YEAR = 365 * DAY, lerp = (a, b, f) => a + (b - a) * f;
export const about = 'Lift the camera. Down low you stand in the water at this moment; it climbs and drops on the gold staff. Up high the year rises out of it as a block of sea: the staff is now, the front edge is the next 24 hours, and each row back is a day later, a year deep. Months run down the right, moons down the left. Drag to turn.';

export function create(stage, app) {
  const W = 130, D = 280, COLS = app.small ? 49 : 97, ROWS = 365, BASE = -9, { scene, cam, U } = stage;
  U.uH.value = 15; U.uRip.value = 1.3; const uH = U.uH.value;
  const grid = stage.grid(W, D, COLS, ROWS), colMs = DAY / (COLS - 1);
  const sea = stage.grid(6000, 6000, 2, 2); sea.set(() => 0); // open water around you down low; sinks to a dark floor as you lift
  function wall(n) { // glass from the base up to the water line, with a bright line on top
    const g = new THREE.BufferGeometry(), pos = new Float32Array(n * 6), idx = []; for (let i = 0; i < n - 1; i++) idx.push(2 * i, 2 * i + 1, 2 * i + 2, 2 * i + 1, 2 * i + 3, 2 * i + 2);
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(idx);
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0x0e5f7c, transparent: true, opacity: 0.62, side: THREE.DoubleSide, depthWrite: false })); m.frustumCulled = false; scene.add(m);
    const lg = new THREE.BufferGeometry(), lp = new Float32Array(n * 3); lg.setAttribute('position', new THREE.BufferAttribute(lp, 3));
    const l = new THREE.Line(lg, new THREE.LineBasicMaterial({ color: 0xfff0c8, transparent: true })); l.frustumCulled = false; scene.add(l);
    return { m, l, set(i, x, y, z) { const o = i * 6; pos[o] = x; pos[o + 1] = y; pos[o + 2] = z; pos[o + 3] = x; pos[o + 4] = BASE; pos[o + 5] = z; lp[i * 3] = x; lp[i * 3 + 1] = y + 0.05; lp[i * 3 + 2] = z; }, done() { g.attributes.position.needsUpdate = lg.attributes.position.needsUpdate = true; } };
  }
  const walls = { front: wall(COLS), back: wall(COLS), right: wall(ROWS), left: wall(ROWS) };

  // Tide staff at the now corner. Fixed, so the water moves on it. Rings mark the top and bottom of this place's range.
  const gold = new THREE.MeshBasicMaterial({ color: 0xffd682 }), TOP = uH + 6, SX = -W / 2, SZ = 0;
  const staff = new THREE.Mesh(new THREE.CylinderBufferGeometry(0.32, 0.32, TOP - BASE, 10), gold); staff.position.set(SX, (TOP + BASE) / 2, SZ); scene.add(staff);
  const ticks = [];
  for (const [y, txt] of [[uH, 'highest'], [0, 'lowest']]) {
    const ring = new THREE.Mesh(new THREE.TorusBufferGeometry(1.1, 0.16, 8, 24), gold); ring.rotation.x = Math.PI / 2; ring.position.set(SX, y, SZ); scene.add(ring);
    const s = textSprite(txt); s.scale.set(13, 3.25, 1); s.position.set(SX + 6.5, y + 0.3, SZ); scene.add(s); ticks.push(s);
  }
  for (let i = 1; i < 8; i++) { const r = new THREE.Mesh(new THREE.TorusBufferGeometry(0.6, 0.08, 6, 16), gold); r.rotation.x = Math.PI / 2; r.position.set(SX, (uH * i) / 8, SZ); scene.add(r); }
  const lab = textSprite('now'); lab.scale.set(22, 5.5, 1); lab.position.set(SX, TOP + 3.5, SZ); scene.add(lab);
  const l24 = textSprite('+24 hours', '#cfe3e6'); l24.position.set(W / 2, BASE - 8, 8); scene.add(l24);
  const lyr = textSprite('+1 year', '#cfe3e6'); lyr.position.set(-W / 2 - 22, BASE - 8, -D); scene.add(lyr);
  const marks = timeMarkers(scene, app.markerInfo), V = new THREE.Vector3(), P = new THREE.Vector3(), T = new THREE.Vector3();

  let lift = 0, auto = true, az = 0.62, el = 0.3, dist = 400, drag = null; const cv = stage.renderer.domElement;
  const slider = app.addSlider('lift', 0, 1, 0.001, 0, (v) => { lift = v; auto = false; });
  const setLift = (v) => { lift = Math.max(0, Math.min(1, v)); slider.value = lift; };
  const zoom = (factor) => { auto = false; if (lift < 1) setLift(lift + (factor > 1 ? 0.12 : -0.12) * Math.min(3, Math.abs(Math.log(factor)) * 12)); else if (factor < 1 && dist <= 200) setLift(0.88); else dist = Math.min(900, Math.max(200, dist * factor)); };
  const pts = new Map(); let pinch = 0; const spread = () => { const [a, b] = [...pts.values()]; return Math.hypot(a[0] - b[0], a[1] - b[1]); };
  cv.addEventListener('pointerdown', (e) => { pts.set(e.pointerId, [e.clientX, e.clientY]); cv.setPointerCapture(e.pointerId); if (pts.size === 2) { pinch = spread(); drag = null; return; } drag = [e.clientX, e.clientY]; if (auto) { auto = false; if (lift < 0.5) setLift(1); } });
  const up = (e) => { pts.delete(e.pointerId); drag = null; }; cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  cv.addEventListener('pointermove', (e) => { if (pts.has(e.pointerId)) pts.set(e.pointerId, [e.clientX, e.clientY]); if (pts.size === 2) { const d = spread(); if (pinch > 0 && d > 0) zoom(pinch / d); pinch = d; return; } if (!drag) return; az -= (e.clientX - drag[0]) * 0.005; el = Math.min(1.3, Math.max(0.05, el + (e.clientY - drag[1]) * 0.004)); drag = [e.clientX, e.clientY]; });
  cv.addEventListener('wheel', (e) => { e.preventDefault(); zoom(e.deltaY > 0 ? 1.08 : 1 / 1.08); }, { passive: false });

  return {
    mood: 0,
    update(t, now) {
      if (auto) { const c = (now / 1000) % 34; setLift(c < 9 ? 0 : c < 17 ? ease((c - 9) / 8) : c < 28 ? 1 : 1 - ease((c - 28) / 6)); }
      const e = ease(lift), lv = app.level(t), k = ease(Math.min(1, lift * 1.4)); // k: how far the year has risen out of the flat water
      // Row r: r days from now. Col c: up to 24 hours later. Down low (k = 0) it is all one calm level: the water now.
      const f = k === 0 ? () => lv : (r, c) => lv + (app.level(t + r * DAY + c * colMs) - lv) * k;
      this.mood = 0.88 * e; U.uFog.value.set(lerp(330, 900, e), lerp(1100, 2600, e));
      grid.set(f);
      for (let c = 0; c < COLS; c++) { const x = -W / 2 + (W * c) / (COLS - 1); walls.front.set(c, x, f(0, c) * uH, 0); walls.back.set(c, x, f(ROWS - 1, c) * uH, -D); }
      for (let r = 0; r < ROWS; r++) { const z = (-D * r) / (ROWS - 1); walls.right.set(r, W / 2, f(r, COLS - 1) * uH, z); walls.left.set(r, -W / 2, f(r, 0) * uH, z); }
      for (const w of Object.values(walls)) { w.done(); w.m.material.opacity = 0.62 * e; w.l.material.opacity = e; w.m.visible = w.l.visible = e > 0.02; }
      const y = lv * uH, shown = lift > 0.12;
      sea.mesh.position.set(0, lerp(y - 0.1, BASE - 0.5, e), 3000); // level with you down low, a floor under the block up high
      for (const s of ticks) s.material.opacity = 1 - ease(Math.min(1, lift * 2.5)); l24.visible = lyr.visible = lift > 0.5;
      // Months down the right edge, moons down the left.
      marks.update((ms, kind) => { const a = (ms - t) / YEAR; if (!shown || a < 0.004 || a > 1) return null; const month = kind < 0; return V.set(month ? W / 2 + 16 : -W / 2 - 7, f(Math.round(a * 364), month ? COLS - 1 : 0) * uH + (month ? 3 : 6), -D * a); });
      // Low: standing in the water a little way off, the staff ahead, the year (still flat) behind it. High: the block, on an orbit you can drag.
      if (!drag && lift > 0.98) az += 0.0004 * Math.sin(now / 9000);
      const fit = Math.max(1, 1.25 / cam.aspect), d = dist * fit, cz = -D * 0.4, bob = Math.sin(now / 1700) * 0.12 * (1 - e);
      P.set(lerp(SX - 7 * fit, Math.sin(az) * Math.cos(el) * d, e), lerp(y + 3.4 + bob, Math.sin(el) * d, e), lerp(46 * fit, cz + Math.cos(az) * Math.cos(el) * d, e));
      T.set(lerp(SX + 8, 0, e), lerp(uH * 0.5, 0, e), lerp(-60, cz, e));
      cam.fov = lerp(50, 34, e); cam.updateProjectionMatrix(); cam.position.copy(P); cam.lookAt(T);
    },
  };
}
