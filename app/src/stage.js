// Shared 3D: renderer, sky dome, sun and moon, the water material, water grids, labels and time markers.
import * as THREE from '../vendor/three.module.js';
export { THREE };

const DAY = 86400e3;
const cl = (x) => Math.max(0, Math.min(1, x));
export const ease = (t) => t * t * (3 - 2 * t);
export const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function skyCols(alt) { // [zenith, horizon] from the sun's altitude
  const m = (a, b, f) => a.map((v, i) => v + (b[i] - v) * f), night = [[3, 6, 18], [10, 22, 48]], dusk = [[28, 34, 78], [240, 130, 80]], day = [[52, 120, 196], [186, 220, 236]];
  if (alt < -8) return night; if (alt < 2) { const f = (alt + 8) / 10; return [m(night[0], dusk[0], f), m(night[1], dusk[1], f)]; }
  if (alt < 14) { const f = (alt - 2) / 12; return [m(dusk[0], day[0], f), m(dusk[1], day[1], f)]; } return day;
}

// Moon disc. lit: fraction 0..1. tilt: canvas angle (radians) of the bright side, 0 = right. flip mirrors east and west
// (the view faces north in the southern hemisphere).
export function drawMoon(g, size, lit, tilt = 0, flip = false) {
  const r = size * 0.44, bright = '#f4f1e2', dark = 'rgba(34,44,66,.95)';
  g.clearRect(0, 0, size, size); g.save(); g.translate(size / 2, size / 2); if (flip) g.scale(-1, 1); g.rotate(tilt);
  g.fillStyle = dark; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill();
  g.fillStyle = bright; g.beginPath(); g.arc(0, 0, r, -Math.PI / 2, Math.PI / 2); g.fill();
  g.fillStyle = lit > 0.5 ? bright : dark; g.beginPath(); g.ellipse(0, 0, Math.abs(1 - 2 * lit) * r, r, 0, 0, 7); g.fill(); g.restore();
}

export function textSprite(txt, color = '#ffd682') {
  const c = document.createElement('canvas'); c.width = 256; c.height = 64; const g = c.getContext('2d');
  g.font = '38px Georgia, serif'; g.textAlign = 'center'; g.fillStyle = color; g.shadowColor = '#000'; g.shadowBlur = 8; g.fillText(txt, 128, 46);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false })); s.scale.set(40, 10, 1); return s;
}

export function makeStage({ far = 3000, fov = 45 } = {}) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.domElement.className = 'stage'; document.body.prepend(renderer.domElement);
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(fov, 1, 0.5, far);
  const U = { top: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, light: { value: new THREE.Vector3(0, 1, 0) }, lightCol: { value: new THREE.Color() },
    time: { value: 0 }, night: { value: 0 }, uH: { value: 15 }, uFog: { value: new THREE.Vector2(far * 0.3, far * 0.85) }, uRip: { value: 1 } };
  const dome = new THREE.Mesh(new THREE.SphereBufferGeometry(far * 0.9, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { top: U.top, hor: U.hor },
    vertexShader: 'varying vec3 d; void main(){ d=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: 'precision highp float; varying vec3 d; uniform vec3 top,hor; void main(){ gl_FragColor=vec4(mix(hor,top,smoothstep(0.,.55,d.y))*(d.y<0.?.7:1.),1.); }' }));
  dome.frustumCulled = false; scene.add(dome);
  const gc = document.createElement('canvas'); gc.width = gc.height = 128; { const g = gc.getContext('2d'), r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,246,220,1)'); r.addColorStop(0.08, 'rgba(255,230,170,.95)'); r.addColorStop(0.3, 'rgba(255,190,110,.25)'); r.addColorStop(1, 'rgba(255,180,100,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); }
  const sun = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(gc), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })); sun.scale.setScalar(far * 0.45); scene.add(sun);
  const mc = document.createElement('canvas'); mc.width = mc.height = 128; const mg = mc.getContext('2d'), mtex = new THREE.CanvasTexture(mc);
  const moon = new THREE.Sprite(new THREE.SpriteMaterial({ map: mtex, depthWrite: false, transparent: true })); moon.scale.setScalar(far * 0.05); scene.add(moon);

  const water = new THREE.ShaderMaterial({ extensions: { derivatives: true }, side: THREE.DoubleSide, uniforms: U,
    vertexShader: 'attribute float h; uniform float uH; varying float vH; varying vec3 vP; void main(){ vH=h; vec3 p=position; p.y=h*uH; vP=(modelMatrix*vec4(p,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }',
    fragmentShader: `precision highp float; varying float vH; varying vec3 vP; uniform vec3 top,hor,light,lightCol; uniform float time,night,uRip; uniform vec2 uFog;
      float hash(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
      float noise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
      float rip(vec2 p){ return noise(p*1.3+vec2(time*.6,time*.4))+.5*noise(p*3.1-vec2(time*.9,time*.2))+.25*noise(p*7.3+vec2(time*1.3,-time)); }
      void main(){
        vec3 n=normalize(cross(dFdx(vP),dFdy(vP))); if(n.y<0.) n=-n;
        float dist=length(cameraPosition-vP), att=1./(1.+dist*.02), e=.12; vec2 q=vP.xz*uRip; float r0=rip(q);
        vec2 g=vec2(rip(q+vec2(e,0.))-r0, rip(q+vec2(0.,e))-r0)/e; n=normalize(n+vec3(-g.x,0.,-g.y)*.11*att);
        vec3 v=normalize(cameraPosition-vP); float fres=.04+.96*pow(1.-max(dot(n,v),0.),5.);
        vec3 refl=reflect(-v,n); refl.y=abs(refl.y); vec3 skyc=mix(hor,top,smoothstep(0.,.6,refl.y));
        vec3 deep=mix(vec3(.008,.04,.08),vec3(.02,.24,.32),vH)*(.3+.7*(1.-night));
        vec3 col=mix(deep,skyc,fres); float rl=max(dot(refl,light),0.);
        col+=lightCol*(pow(rl,300.)*1.6+pow(rl,18.)*.09); col+=vec3(.5,.9,.85)*smoothstep(.75,1.,vH)*.07*(1.-.6*night);
        col=mix(col,hor,smoothstep(uFog.x,uFog.y,dist)); gl_FragColor=vec4(col,1.); }` });

  // Looking south in the northern hemisphere (north in the southern), so the sun and moon cross in front of you.
  const dir = (az, alt, south) => { const a = (az * Math.PI) / 180, e = (alt * Math.PI) / 180, s = south ? -1 : 1; return new THREE.Vector3(-Math.sin(a) * Math.cos(e) * s, Math.sin(e), Math.cos(a) * Math.cos(e) * s); };
  const STUDIO = [[5, 11, 26], [13, 28, 51]];
  // sky: from skyAt(). mood 0 = open sky, 1 = dark studio. The light on the water is always the real sun or moon.
  function setSky(sky, lat, now, mood = 0) {
    const [t, h] = skyCols(sky.sun.alt), mix = (a, b) => (a + (b - a) * mood) / 255, south = lat < 0;
    U.top.value.setRGB(mix(t[0], STUDIO[0][0]), mix(t[1], STUDIO[0][1]), mix(t[2], STUDIO[0][2])); U.hor.value.setRGB(mix(h[0], STUDIO[1][0]), mix(h[1], STUDIO[1][1]), mix(h[2], STUDIO[1][2]));
    U.night.value = cl((-sky.sun.alt - 2) / 8) * (1 - 0.6 * mood); U.time.value = now / 1000;
    const sd = dir(sky.sun.az, sky.sun.alt, south), md = dir(sky.moon.az, sky.moon.alt, south);
    sun.position.copy(cam.position).addScaledVector(sd, far * 0.8); sun.visible = sky.sun.alt > -6; sun.material.opacity = 1 - 0.5 * mood;
    moon.position.copy(cam.position).addScaledVector(md, far * 0.8); moon.visible = sky.moon.alt > -2; drawMoon(mg, 128, sky.moon.lit, sky.moon.tilt, south); mtex.needsUpdate = true;
    if (sky.sun.alt > -3) { const w = cl(sky.sun.alt / 20), s = cl((sky.sun.alt + 3) / 6); U.light.value.copy(sd).setY(Math.max(sd.y, 0.04)).normalize(); U.lightCol.value.setRGB(s, s * (0.55 + 0.42 * w), s * (0.3 + 0.6 * w)); }
    else if (sky.moon.alt > 0) { const s = (0.15 + 0.85 * sky.moon.lit) * 0.95; U.light.value.copy(md).setY(Math.max(md.y, 0.04)).normalize(); U.lightCol.value.setRGB(0.75 * s, 0.84 * s, s); }
    else { U.light.value.set(0.3, 0.5, -0.8).normalize(); U.lightCol.value.setRGB(0.05, 0.06, 0.09); }
    dome.position.copy(cam.position);
  }
  // Water grid: cols across x, rows back along -z. set(fn(rowFromNear, col) -> 0..1).
  function grid(width, depth, cols, rows) {
    const geo = new THREE.PlaneBufferGeometry(width, depth, cols - 1, rows - 1); geo.rotateX(-Math.PI / 2); geo.translate(0, 0, -depth / 2);
    const h = new Float32Array(cols * rows); geo.setAttribute('h', new THREE.BufferAttribute(h, 1));
    const mesh = new THREE.Mesh(geo, water); mesh.frustumCulled = false; scene.add(mesh);
    return { mesh, set(fn) { for (let i = 0; i < rows; i++) { const r = rows - 1 - i, o = i * cols; for (let c = 0; c < cols; c++) h[o + c] = fn(r, c); } geo.attributes.h.needsUpdate = true; } };
  }
  function size() { renderer.setSize(innerWidth, innerHeight); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); } addEventListener('resize', size); size();
  return { renderer, scene, cam, U, setSky, grid, render: () => renderer.render(scene, cam) };
}

// Markers that sit at moments in time along an edge: month names and the moon's four quarters.
// place(ms) returns a THREE.Vector3 for a moment inside the view, or null.
export function timeMarkers(scene, { t0, end, tz, quarters, south }) {
  const items = [];
  for (let d = new Date(t0 + tz * 3600e3), y = d.getUTCFullYear(), m = d.getUTCMonth() + 1; ; m++) { // first local midnight of each month
    const ms = Date.UTC(y, m, 1) - tz * 3600e3; if (ms > end) break; const mo = ((m % 12) + 12) % 12;
    const s = textSprite(mo === 0 ? `${MONTHS[0]} ${new Date(ms + tz * 3600e3 + DAY).getUTCFullYear()}` : MONTHS[mo], '#cfe3e6'); scene.add(s); items.push({ ms, s, side: -1, lift: 0 });
  }
  const tex = [[0, 0], [0.5, 0], [1, 0], [0.5, Math.PI]].map(([lit, tilt]) => { const c = document.createElement('canvas'); c.width = c.height = 64; drawMoon(c.getContext('2d'), 64, lit, tilt, south); return new THREE.CanvasTexture(c); });
  for (const q of quarters) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex[q.quarter], transparent: true, depthWrite: false })); s.scale.set(4.5, 4.5, 1); scene.add(s); items.push({ ms: q.ms, s, side: 1, lift: 0 }); }
  return { update(place) { for (const it of items) { const p = place(it.ms, it.side); it.s.visible = !!p; if (p) it.s.position.copy(p); } } };
}
