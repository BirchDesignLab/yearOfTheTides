// Shared 3D stage for the merge mockups (05 to 08): sky, sun, moon, water material, station morph, small UI.
// Throwaway. Needs vendor/three.min.js and lib.js loaded first.
let CUR = '8747437', PREV = null, MT = 0;
// Water level 0..1 at a fractional hour of the year, blending while a place change is in flight.
function level(h) {
  h = ((h % 8760) + 8760) % 8760; if (h > 8759) h = 8759;
  const b = sample(norm(CUR), h); if (!PREV) return b;
  const f = ease(Math.min(1, (performance.now() - MT) / 1600)); if (f >= 1) { PREV = null; return b; }
  return sample(norm(PREV), h) * (1 - f) + b * f;
}
// This hour of this date, placed in the data's year.
function hourNow() { const n = new Date(); return (Date.UTC(2027, n.getMonth(), n.getDate(), n.getHours(), n.getMinutes()) - Date.UTC(2027, 0, 1)) / 3600e3; }
const MOON_NAMES = ['new moon', 'waxing crescent', 'first quarter', 'waxing gibbous', 'full moon', 'waning gibbous', 'last quarter', 'waning crescent'];
function skyCols(alt) {
  const m = (a, b, f) => a.map((v, i) => v + (b[i] - v) * f), night = [[3, 6, 18], [10, 22, 48]], dusk = [[28, 34, 78], [240, 130, 80]], day = [[52, 120, 196], [186, 220, 236]];
  if (alt < -8) return night; if (alt < 2) { const f = (alt + 8) / 10; return [m(night[0], dusk[0], f), m(night[1], dusk[1], f)]; }
  if (alt < 14) { const f = (alt - 2) / 12; return [m(dusk[0], day[0], f), m(dusk[1], day[1], f)]; } return day;
}
function textSprite(txt, color = '#ffd682') {
  const c = document.createElement('canvas'); c.width = 256; c.height = 64; const g = c.getContext('2d');
  g.font = '40px Georgia'; g.textAlign = 'center'; g.fillStyle = color; g.shadowColor = '#000'; g.shadowBlur = 8; g.fillText(txt, 128, 46);
  return new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }));
}

function makeStage({ far = 3000, fov = 45, studio = false, fixedAlt = null } = {}) {
  const renderer = new THREE.WebGLRenderer({ antialias: true }); renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); document.body.prepend(renderer.domElement);
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(fov, 1, 0.5, far);
  const U = { top: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, light: { value: new THREE.Vector3(0, 1, 0) }, lightCol: { value: new THREE.Color() },
    time: { value: 0 }, night: { value: 0 }, uH: { value: 16 }, uFog: { value: new THREE.Vector2(far * 0.25, far * 0.8) }, uRip: { value: 1 } };
  const dome = new THREE.Mesh(new THREE.SphereBufferGeometry(far * 0.9, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { top: U.top, hor: U.hor },
    vertexShader: 'varying vec3 d; void main(){ d=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: 'precision highp float; varying vec3 d; uniform vec3 top,hor; void main(){ gl_FragColor=vec4(mix(hor,top,smoothstep(0.,.55,d.y))*(d.y<0.?.7:1.),1.); }' }));
  scene.add(dome);
  const glow = document.createElement('canvas'); glow.width = glow.height = 128; { const g = glow.getContext('2d'), r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,246,220,1)'); r.addColorStop(0.08, 'rgba(255,230,170,.95)'); r.addColorStop(0.3, 'rgba(255,190,110,.25)'); r.addColorStop(1, 'rgba(255,180,100,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); }
  const sun = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(glow), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })); sun.scale.setScalar(far * 0.45); scene.add(sun);
  const mc = document.createElement('canvas'); mc.width = mc.height = 128; const mg = mc.getContext('2d'), mtex = new THREE.CanvasTexture(mc);
  const moon = new THREE.Sprite(new THREE.SpriteMaterial({ map: mtex, depthWrite: false, transparent: true })); moon.scale.setScalar(far * 0.055); scene.add(moon);
  function drawMoon(ph) { // lit side right while waxing
    const r = 56, k = Math.cos(ph * 2 * Math.PI), wax = ph < 0.5, lit = '#f4f1e2', dark = 'rgba(30,40,62,.92)';
    mg.clearRect(0, 0, 128, 128); mg.save(); mg.translate(64, 64); mg.fillStyle = dark; mg.beginPath(); mg.arc(0, 0, r, 0, 7); mg.fill();
    mg.fillStyle = lit; mg.beginPath(); mg.arc(0, 0, r, -Math.PI / 2, Math.PI / 2, !wax); mg.fill();
    mg.fillStyle = k > 0 ? dark : lit; mg.beginPath(); mg.ellipse(0, 0, Math.abs(k) * r, r, 0, 0, 7); mg.fill(); mg.restore(); mtex.needsUpdate = true;
  }
  const water = new THREE.ShaderMaterial({ extensions: { derivatives: true }, side: THREE.DoubleSide, uniforms: U,
    vertexShader: 'attribute float h; uniform float uH; varying float vH; varying vec3 vP; void main(){ vH=h; vec3 p=position; p.y=h*uH; vP=(modelMatrix*vec4(p,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }',
    fragmentShader: `precision highp float; varying float vH; varying vec3 vP; uniform vec3 top,hor,light,lightCol; uniform float time,night,uRip; uniform vec2 uFog;
      float hash(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
      float noise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
      float rip(vec2 p){ return noise(p*1.3+vec2(time*.6,time*.4))+.5*noise(p*3.1-vec2(time*.9,time*.2))+.25*noise(p*7.3+vec2(time*1.3,-time)); }
      void main(){
        vec3 n=normalize(cross(dFdx(vP),dFdy(vP))); if(n.y<0.) n=-n;
        float dist=length(cameraPosition-vP), att=1./(1.+dist*.012), e=.12; vec2 q=vP.xz*uRip; float r0=rip(q);
        vec2 g=vec2(rip(q+vec2(e,0.))-r0, rip(q+vec2(0.,e))-r0)/e; n=normalize(n+vec3(-g.x,0.,-g.y)*.11*att);
        vec3 v=normalize(cameraPosition-vP); float fres=.04+.96*pow(1.-max(dot(n,v),0.),5.);
        vec3 refl=reflect(-v,n); refl.y=abs(refl.y); vec3 skyc=mix(hor,top,smoothstep(0.,.6,refl.y));
        vec3 deep=mix(vec3(.008,.04,.08),vec3(.02,.24,.32),vH)*(.3+.7*(1.-night));
        vec3 col=mix(deep,skyc,fres); float rl=max(dot(refl,light),0.);
        col+=lightCol*(pow(rl,300.)*1.6+pow(rl,18.)*.09); col+=vec3(.5,.9,.85)*smoothstep(.75,1.,vH)*.07*(1.-.6*night);
        col=mix(col,hor,smoothstep(uFog.x,uFog.y,dist)); gl_FragColor=vec4(col,1.); }` });
  const dirOf = (altDeg, h) => { const a = ((h - 12) / 12) * 1.25, e = (altDeg * Math.PI) / 180; return new THREE.Vector3(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)); };
  const cl = (x) => Math.max(0, Math.min(1, x));
  function update(hour, now) { // sky, light, sun and moon for this hour of the year
    const t = tide(CUR), tz = Math.round(t.lng / 15), utc = Date.UTC(t.year, 0, 1) + (hour - tz) * 3600e3, hod = ((hour % 24) + 24) % 24, ph = moonPhase(utc);
    let alt = sunAlt(utc, t.lat, t.lng), mAlt = sunAlt(utc - ph * 86400e3, t.lat, t.lng), moonH = (((hod - ph * 24) % 24) + 24) % 24; // moon path approximate
    if (fixedAlt != null) { alt = fixedAlt; mAlt = 16; moonH = 12; }
    U.time.value = now / 1000; const illum = (1 - Math.cos(ph * 2 * Math.PI)) / 2;
    if (studio) { U.top.value.setRGB(0.02, 0.045, 0.1); U.hor.value.setRGB(0.05, 0.11, 0.2); U.night.value = 0; U.light.value.set(Math.cos(now / 9000), 0.42, Math.sin(now / 9000)).normalize(); U.lightCol.value.setRGB(0.85, 0.92, 1); sun.visible = moon.visible = false; }
    else {
      const [top, hor] = skyCols(alt); U.top.value.setRGB(top[0] / 255, top[1] / 255, top[2] / 255); U.hor.value.setRGB(hor[0] / 255, hor[1] / 255, hor[2] / 255); U.night.value = cl((-alt - 2) / 8);
      const sd = dirOf(alt, hod), md = dirOf(mAlt, moonH);
      sun.position.copy(cam.position).addScaledVector(sd, far * 0.8); sun.visible = alt > -6; moon.position.copy(cam.position).addScaledVector(md, far * 0.8); moon.visible = mAlt > -2; drawMoon(ph);
      if (alt > -3) { const w = cl(alt / 20), s = cl((alt + 3) / 6); U.light.value.copy(sd).setY(Math.max(sd.y, 0.04)).normalize(); U.lightCol.value.setRGB(s, s * (0.55 + 0.42 * w), s * (0.3 + 0.6 * w)); }
      else if (mAlt > 0) { const s = (0.2 + 0.8 * illum) * 0.9; U.light.value.copy(md); U.lightCol.value.setRGB(0.75 * s, 0.84 * s, s); }
      else U.lightCol.value.setRGB(0.03, 0.04, 0.06);
    }
    dome.position.copy(cam.position);
    return { alt, ph, hod, t };
  }
  function size() { renderer.setSize(innerWidth, innerHeight); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); } addEventListener('resize', size); size();
  return { renderer, scene, cam, U, water, update };
}
// Grid of water: cols across (x), rows back (z from 0 to -depth). Returns mesh and a setter taking f(rowFromNear, col) -> 0..1.
function waterGrid(stage, width, depth, cols, rows) {
  const geo = new THREE.PlaneBufferGeometry(width, depth, cols - 1, rows - 1); geo.rotateX(-Math.PI / 2); geo.translate(0, 0, -depth / 2);
  const h = new Float32Array(cols * rows); geo.setAttribute('h', new THREE.BufferAttribute(h, 1));
  const mesh = new THREE.Mesh(geo, stage.water); mesh.frustumCulled = false; stage.scene.add(mesh);
  return { mesh, h, set(fn) { for (let i = 0; i < rows; i++) { const r = rows - 1 - i; for (let c = 0; c < cols; c++) h[i * cols + c] = fn(r, c); } geo.attributes.h.needsUpdate = true; } };
}
// HUD, place buttons, optional sliders. Returns { read(text) }.
function ui({ sub, note, sliders = [] }) {
  document.body.insertAdjacentHTML('beforeend', `<div class="hud"><h1 id="name"></h1><div class="sub" style="max-width:640px">${sub}</div><div class="read" id="read"></div></div><div class="bar" id="sl" style="bottom:84px"></div><div class="bar" id="bar"></div><div class="credit" id="credit"></div>`);
  const sl = document.getElementById('sl');
  for (const s of sliders) { const l = document.createElement('label'); l.style.cssText = 'background:#0b1830cc;border:1px solid #23406a;border-radius:16px;padding:5px 12px;display:flex;gap:8px;align-items:center'; l.innerHTML = `${s.label} <input type="range" min="${s.min}" max="${s.max}" step="${s.step}" value="${s.value}">`; l.firstElementChild.oninput = (e) => s.on(Number(e.target.value), e); s.el = l.firstElementChild; sl.appendChild(l); }
  const show = (id) => { if (id !== CUR) { PREV = CUR; CUR = id; MT = performance.now(); } const t = tide(id); document.getElementById('name').textContent = `${t.name}${t.state ? ', ' + t.state : ''}`;
    document.getElementById('credit').textContent = credit(id, `${note} Heights are exaggerated and scaled to this place's own range (${t.min.toFixed(1)} to ${t.max.toFixed(1)} ft, MLLW). Sun and moon paths approximate.`); };
  stationButtons(document.getElementById('bar'), CUR, show); show(CUR);
  const read = document.getElementById('read');
  return { read(hour, ph, extra = '') { const t = tide(CUR), d = dateOf(t.year, ((hour % 8760) + 8760) % 8760); read.textContent = `${fmtDate(d)}, ${fmtTime(d)}   ${sample(t.v, Math.min(8759, ((hour % 8760) + 8760) % 8760)).toFixed(2)} ft   ${MOON_NAMES[Math.round(ph * 8) % 8]}${extra}`; } };
}
