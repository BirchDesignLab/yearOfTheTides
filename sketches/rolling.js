// Mockups 06 and 08: the sea in front of you IS the year. The water at your feet is now;
// every swell further out is later; the horizon is a year away. Time is distance, straight line, no data across.
// window.RIDE = true turns it into a fast night ride toward the moon.
const RIDE = !!window.RIDE, DAY = 12, ROWS = 4380, XS = 9, LEN = 365 * DAY, HPR = 8760 / (ROWS - 1); // hours per row
const stage = makeStage({ far: 6000, fov: RIDE ? 58 : 46, fixedAlt: RIDE ? -4.5 : null });
stage.U.uH.value = RIDE ? 4.6 : 4.6; stage.U.uFog.value.set(1300, 4300);
const grid = waterGrid(stage, 1400, LEN, XS, ROWS);
let hour = hourNow(), speed = RIDE ? 20 : 2, last = performance.now();
const hud = ui({
  sub: RIDE ? 'Ride the year. Each swell under you is a tide; the big sets and the calm stretches are the fortnight. The moon ahead goes through its phases as the weeks pass.'
    : 'The water at your feet is now. Each swell further out is a later tide, rolling in as time passes. The horizon is a year away. Month markers float in on the day they start.',
  note: 'Distance is time: 1 day per swell row, the same all the way out.',
  sliders: [{ label: 'speed', min: 0, max: RIDE ? 72 : 24, step: 0.5, value: speed, on: (v) => (speed = v) }],
});
// Month markers: a float and a name at each month's first midnight.
let doy = 0; const marks = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31].map((n, m) => {
  const s = textSprite(MONTHS[m]); s.scale.set(64, 16, 1); stage.scene.add(s);
  const b = new THREE.Mesh(new THREE.SphereBufferGeometry(1.6, 12, 8), new THREE.MeshBasicMaterial({ color: 0xffd682 })); stage.scene.add(b);
  const o = { h: doy * 24, s, b }; doy += n; return o;
});
// A short pier beside you, fixed, so the water visibly climbs and drops against it.
if (!RIDE) { const m = new THREE.MeshBasicMaterial({ color: 0x07090e }); const deck = new THREE.Mesh(new THREE.BoxBufferGeometry(7, 0.5, 70), m); deck.position.set(17, 4.6, -22); stage.scene.add(deck);
  for (let i = 0; i < 8; i++) for (const dx of [-3, 3]) { const p = new THREE.Mesh(new THREE.BoxBufferGeometry(0.7, 14, 0.7), m); p.position.set(17 + dx, -2, 10 - i * 9.5); stage.scene.add(p); } }
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000); last = now; hour += dt * speed;
  grid.set((r) => level(hour + r * HPR));
  const info = stage.update(hour, now), uH = stage.U.uH.value;
  for (const k of marks) { const ahead = (((k.h - hour) % 8760) + 8760) % 8760, z = -(ahead / 24) * DAY, y = level(k.h) * uH; k.b.position.set(-14, y, z); k.s.position.set(-14, y + 7 + ahead * 0.006, z); k.s.scale.set(28 + ahead * 0.035, 7 + ahead * 0.00875, 1); }
  if (RIDE) { const y = level(hour) * uH + 4.2; stage.cam.position.set(Math.sin(now / 4000) * 5, y, 0); stage.cam.up.set(Math.sin(now / 4000) * 0.05, 1, 0); stage.cam.lookAt(0, y + 6, -400); }
  else { stage.cam.position.set(0, 10.5, 16); stage.cam.lookAt(0, 4, -220); }
  hud.read(hour, info.ph); stage.renderer.render(stage.scene, stage.cam); requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
