// Mockup 07: a block of sea cut out of the year, like a specimen in glass.
// The front-left corner is this moment. Along the front edge: the next 24 hours. Going back: each following day.
// The cut faces show the water in section. Time runs and the year flows through the block toward the cut.
const W = 130, D = 280, COLS = 97, ROWS = 365, BASE = -9;
const stage = makeStage({ far: 3000, fov: 34, studio: true }); stage.U.uH.value = 15; stage.U.uFog.value.set(900, 2600); stage.U.uRip.value = 1.2;
const grid = waterGrid(stage, W, D, COLS, ROWS);
let hour = hourNow(), speed = 6, last = performance.now(), az = 0.62, el = 0.3, dist = 400, drag = null;
const hud = ui({
  sub: 'A block of sea cut from the year. The gold post at the front corner is now. Along the front: the next 24 hours. Going back: each day after, a year deep. The glass faces show the water in section. Drag to turn, wheel to zoom.',
  note: 'One ridge per day.',
  sliders: [{ label: 'speed', min: 0, max: 48, step: 0.5, value: speed, on: (v) => (speed = v) }],
});
// Glass walls: front (z = 0) and right side (x = +W/2), from the base up to the water line.
function wall(n) {
  const g = new THREE.BufferGeometry(), pos = new Float32Array(n * 6), idx = []; for (let i = 0; i < n - 1; i++) idx.push(2 * i, 2 * i + 1, 2 * i + 2, 2 * i + 1, 2 * i + 3, 2 * i + 2);
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(idx);
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0x0e5f7c, transparent: true, opacity: 0.62, side: THREE.DoubleSide, depthWrite: false })); m.frustumCulled = false; stage.scene.add(m);
  const lg = new THREE.BufferGeometry(), lp = new Float32Array(n * 3); lg.setAttribute('position', new THREE.BufferAttribute(lp, 3));
  const l = new THREE.Line(lg, new THREE.LineBasicMaterial({ color: 0xfff0c8 })); l.frustumCulled = false; stage.scene.add(l);
  return { set(i, x, y, z) { pos.set([x, y, z, x, BASE, z], i * 6); lp.set([x, y + 0.05, z], i * 3); }, done() { g.attributes.position.needsUpdate = lg.attributes.position.needsUpdate = true; } };
}
const front = wall(COLS), side = wall(ROWS);
const post = new THREE.Mesh(new THREE.CylinderBufferGeometry(0.4, 0.4, 46, 8), new THREE.MeshBasicMaterial({ color: 0xffd682 })); stage.scene.add(post);
const lab = textSprite('now'); lab.scale.set(40, 10, 1); stage.scene.add(lab);
const l24 = textSprite('+24 h', '#cfe3e6'); l24.scale.set(40, 10, 1); l24.position.set(W / 2, BASE - 8, 6); stage.scene.add(l24);
const lyr = textSprite('+1 year', '#cfe3e6'); lyr.scale.set(40, 10, 1); lyr.position.set(W / 2 + 14, BASE - 8, -D); stage.scene.add(lyr);
stage.renderer.domElement.onpointerdown = (e) => (drag = [e.clientX, e.clientY]); addEventListener('pointerup', () => (drag = null));
addEventListener('pointermove', (e) => { if (!drag) return; az -= (e.clientX - drag[0]) * 0.005; el = Math.min(1.3, Math.max(0.05, el + (e.clientY - drag[1]) * 0.004)); drag = [e.clientX, e.clientY]; });
addEventListener('wheel', (e) => { dist = Math.min(900, Math.max(120, dist * (1 + Math.sign(e.deltaY) * 0.08))); });
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000); last = now; hour = (hour + dt * speed) % 8760;
  const uH = stage.U.uH.value, f = (r, c) => level(hour + r * 24 + c / 4); // row r starts r days from now; col c is c/4 hours later
  grid.set(f);
  for (let c = 0; c < COLS; c++) front.set(c, -W / 2 + (W * c) / (COLS - 1), f(0, c) * uH, 0); front.done();
  for (let r = 0; r < ROWS; r++) side.set(r, W / 2, f(r, COLS - 1) * uH, (-D * r) / (ROWS - 1)); side.done();
  const y = level(hour) * uH; post.position.set(-W / 2, y + 8, 0); lab.position.set(-W / 2, y + 38, 0);
  const info = stage.update(hour, now); if (!drag) az += 0.0004 * Math.sin(now / 9000);
  stage.cam.position.set(Math.sin(az) * Math.cos(el) * dist, Math.sin(el) * dist, -D * 0.4 + Math.cos(az) * Math.cos(el) * dist); stage.cam.lookAt(0, 0, -D * 0.4);
  hud.read(hour, info.ph); stage.renderer.render(stage.scene, stage.cam); requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
