// Mockup 05: one camera move joins the two sketches. Down low you stand in the water at this hour;
// lift, and the same water turns out to be the near edge of the whole year.
// Across (x): the 24 hours of a day. Back (z): today, then each following day, a year deep.
const W = 150, D = 300, COLS = 97, ROWS = 365, STEP = D / (ROWS - 1);
const stage = makeStage({ far: 3000, fov: 48 }); stage.U.uH.value = 14; stage.U.uFog.value.set(330, 1100); stage.U.uRip.value = 1.6;
const grid = waterGrid(stage, W, D, COLS, ROWS);
const sea = waterGrid(stage, 6000, 6000, 2, 2); sea.set(() => 0); sea.mesh.position.set(0, -0.6, 3000); // calm open water around the year
let hour = hourNow(), speed = 1.5, lift = 0, auto = true, last = performance.now(), builtDay = -1;
const hud = ui({
  sub: 'Lift the camera. At the bottom you stand in the water at this hour. At the top the same water is the front edge of the year: left to right is one day, front to back is the next 365. The gold post marks where you were standing.',
  note: 'One ridge per day.',
  sliders: [{ label: 'lift', min: 0, max: 1, step: 0.001, value: 0, on: (v) => { lift = v; auto = false; } }, { label: 'speed', min: 0, max: 24, step: 0.5, value: speed, on: (v) => (speed = v) }],
});
const liftEl = document.querySelector('#sl input');
const post = new THREE.Mesh(new THREE.CylinderBufferGeometry(0.35, 0.35, 44, 8), new THREE.MeshBasicMaterial({ color: 0xffd682 })); stage.scene.add(post);
const you = textSprite('now'); you.scale.set(36, 9, 1); stage.scene.add(you);
const P = new THREE.Vector3(), T = new THREE.Vector3(), lerp = (a, b, f) => a + (b - a) * f;
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000); last = now; hour = (hour + dt * speed) % 8760;
  if (auto) { const c = (now / 1000) % 26; lift = c < 5 ? 0 : c < 12 ? ease((c - 5) / 7) : c < 20 ? 1 : 1 - ease((c - 20) / 6); liftEl.value = lift; }
  const day = Math.floor(hour / 24), frac = hour / 24 - day, hod = hour % 24;
  if (day !== builtDay || PREV) { grid.set((r, c) => level((day + r) * 24 + c / 4)); builtDay = day; }
  grid.mesh.position.z = frac * STEP; // today's ridge slides toward you through the day, then the next takes its place
  const info = stage.update(hour, now), uH = stage.U.uH.value, x = (hod / 24 - 0.5) * W, y = level(hour) * uH, e = ease(lift);
  post.position.set(x, y + 10, frac * STEP); post.visible = you.visible = lift > 0.12; you.position.set(x, y + 38, frac * STEP);
  // Low: eye just above the water at the now point, looking down the year. High: above and to the side, whole year in view.
  P.set(lerp(x, 150, e), lerp(y + 2.4, 150, e), lerp(frac * STEP + 1.5, 95, e)); T.set(lerp(x * 0.6, 0, e), lerp(y + 3, 0, e), lerp(-D, -D * 0.42, e));
  stage.cam.position.copy(P); stage.cam.lookAt(T);
  hud.read(hour, info.ph); stage.renderer.render(stage.scene, stage.cam); requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
