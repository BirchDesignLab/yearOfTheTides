// The sun print: the year's field printed as a cyanotype on hand-coated paper.
// High water prints pale, as bare paper; low water deep Prussian blue. The coating is brushed on by hand:
// the brush is pulled across, so the left and right edges end in bristle marks and dry-brush skips, and the
// top and bottom are the brush's sides, a steadier wavering line. Paper grain, uneven exposure and print
// grain are procedural. A new place develops from the even yellow-green of the unexposed coat as a wet
// front washes down the sheet; a new year or row length changes over quickly.
// WebGL draws it in one pass. Without WebGL, or if the shader will not build, a 2D version prints the same field with
// the same tones, coat edge and grain, only still: no develop.

import { palette } from './palette.js';

// Colours, as 0..255 RGB, from the page's palette (style.css). Pale is the paper itself, so high water shows the paper's grain.
const P = palette(), PAPER = P.rgb('paper'), DEEP = P.rgb('deep'), MID = P.rgb('mid'), UPPER = P.rgb('print-upper'), COAT_RGB = P.rgb('coat');
// How far in from the box the coat's edge sits on average, in CSS px (the marks layer clips to this).
export const COAT_INSET = { x: 8, y: 5 };

const v3 = (c) => `vec3(${c.map((x) => (x / 255).toFixed(4)).join(',')})`;
const VERT = `attribute vec2 p; void main(){ gl_Position = vec4(p, 0., 1.); }`;
// Noise taps per pixel: 3 paper grain, 5 edge, 1 dry brush, 1 brush streak, 2 exposure, 1 wet front = 13 value noise, 1 hash.
const FRAG = (precision) => `precision ${precision} float;
uniform sampler2D uH, uH0; uniform vec2 uRes, uGrid, uGrid0; uniform vec4 uBox; uniform float uDev, uMix, uScale;
const vec3 PAPER = ${v3(PAPER)}, DEEP = ${v3(DEEP)}, MID = ${v3(MID)}, UPPER = ${v3(UPPER)}, COAT = ${v3(COAT_RGB)};
float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p), u = f * f * (3. - 2. * f);
  float a = hash(i), b = hash(i + vec2(1., 0.)), c = hash(i + vec2(0., 1.)), d = hash(i + vec2(1., 1.));
  return a + (b - a) * u.x + (c - a) * u.y + (a - b - c + d) * u.x * u.y; }
vec3 tone(float t, vec3 paper){ // low water deep blue, high water bare paper; the cutoffs keep pale rare
  t = clamp((t - .12) / .8, 0., 1.); t = t * t * (3. - 2. * t);
  if (t < .55) return mix(DEEP, MID, t / .55);
  float f = pow((t - .55) / .45, 1.4);
  return f < .5 ? mix(MID, UPPER, f / .5) : mix(UPPER, paper, (f - .5) / .5); }
float smin(float a, float b, float r){ float h = clamp(.5 + .5 * (b - a) / r, 0., 1.); return mix(b, a, h) - r * h * (1. - h); }
float field(sampler2D s, vec2 g, vec2 uv){ return texture2D(s, (uv * (g - 1.) + .5) / g).r; }
void main(){
  vec2 px = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y), q = px * uScale; // q: paper units, same look at any pixel density
  // Paper: a directionless felt at three scales.
  float grain = vnoise(q * .55) * .42 + vnoise(q * .19 + 31.7) * .36 + vnoise(q * .035 + 7.3) * .22;
  vec3 paper = PAPER - grain * vec3(12., 12., 14.) / 255.;
  // The coat's edge, in paper units from the nearest side and from the nearest top or bottom.
  vec2 b0 = uBox.xy * uScale, b1 = uBox.zw * uScale, mid = (b0 + b1) * .5;
  float sx = step(mid.x, q.x), sy = step(mid.y, q.y);
  float dx = mix(q.x - b0.x, b1.x - q.x, sx), dy = mix(q.y - b0.y, b1.y - q.y, sy);
  float ys = q.y + sx * 517.3, xs = q.x + sy * 311.9; // each edge its own wander
  // Left and right: the bristle ends, fingers of differing reach down the edge, over a slow wander.
  float bristle = smoothstep(.3, .85, vnoise(vec2(ys * .2, 4.1)) * .7 + vnoise(vec2(ys * .55, 6.3)) * .3);
  float wx = 3. + 8. * vnoise(vec2(ys * .011, 1.7)) + 10. * (1. - bristle);
  float wy = 3. + 7. * vnoise(vec2(xs * .007, 9.2)) + 1.4 * vnoise(vec2(xs * .08, 2.9)); // top and bottom: the brush's sides
  float e = smin(dx - wx, dy - wy, 7.);
  float cover = smoothstep(0., 1.8, e); // wx, wy > 0, so nothing prints outside the box
  float rim = dx - wx, near = 1. - smoothstep(0., 50., rim); // dry brush: sparse thin skips along the stroke, near the sides only
  cover *= (1. - .55 * smoothstep(.76, .95, vnoise(vec2(rim * .03, ys * .4))) * near) * mix(.8, 1., smoothstep(0., 7., rim)); // fingertips thin out
  float k = cover * (.86 + .1 * grain + .05 * vnoise(vec2(q.x * .004, q.y * .07))); // coat soaks into the grain; faint brush streaks
  // The field: the last one changing over to this one as uMix runs 0 to 1, a quick front down the sheet.
  vec2 uv = clamp((px - uBox.xy) / (uBox.zw - uBox.xy), 0., 1.);
  float swap = 1. - smoothstep(uMix * 1.3 - .15, uMix * 1.3, uv.y);
  float h = mix(field(uH0, uGrid0, uv), field(uH, uGrid, uv), max(swap, step(1., uMix)));
  float mt = .3 + 2.8 * h * (1. - h); // grain sits in the mid tones, little at the ends
  float t = h * .9 + .1 * (vnoise(q * .011 + 3.3) * .6 + vnoise(q * .03 + 8.1) * .4 - .5) + mt * ((grain - .5) * .07 + (hash(floor(q) + 7.) - .5) * .025);
  // Developing: a wet front washes down; behind it the yellow clears, pale tones arrive first and deep tones last.
  float fy = uv.y + .03 * (vnoise(vec2(q.x * .005, 5.5)) - .5), front = uDev * 1.88 - .1;
  float p = max(clamp((front - fy) / .75, 0., 1.), step(1., uDev));
  float a = smoothstep(0., 1., clamp(p / (.18 + .82 * (1. - t)), 0., 1.));
  vec3 printed = mix(paper, tone(mix(min(1., t + .3), t, a), paper), k);
  vec3 coat = mix(paper, COAT * (.95 + .07 * grain), k);
  vec3 col = mix(coat, printed, smoothstep(0., .22, p));
  float wet = (fy - front) * 24.;
  col *= 1. - .13 * exp(-wet * wet) * cover * (1. - step(1., uDev)); // the leading band, a little darker where it is wet
  gl_FragColor = vec4(col, 1.);
}`;

const FLAT = { cols: 1, rows: 1, b: new Uint8Array([128]), f: new Float32Array([0.5]) };

// The print on canvas: WebGL when the device has it and the shader builds, else the 2D print.
export function makeSunPrint(canvas) {
  const gl = canvas.getContext('webgl', { antialias: false, premultipliedAlpha: false, preserveDrawingBuffer: true });
  if (!gl) return fallback(canvas);
  try { return gpuPrint(canvas, gl); } catch (err) {
    // The shader did not build on this device. The canvas is WebGL's now and can never give a 2D context, so the 2D
    // print draws on a fresh copy put in its place.
    console.warn('The sun print shader did not build; printing in 2D.', err?.message || err);
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return fallback(canvas, true);
  }
}

function gpuPrint(canvas, gl) {
  const hp = gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER, gl.HIGH_FLOAT), prec = hp && hp.precision > 0 ? 'highp' : 'mediump';
  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) || 'shader did not compile'); return s; };
  const prog = gl.createProgram(); gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAG(prec))); gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog) || 'shader did not link');
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  const U = (n) => gl.getUniformLocation(prog, n), uRes = U('uRes'), uGrid = U('uGrid'), uGrid0 = U('uGrid0'), uBox = U('uBox'), uDev = U('uDev'), uMix = U('uMix'), uScale = U('uScale');
  // Two field textures: the one showing and the one before it, for the quick change-over.
  const texs = [0, 1].map(() => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, 1, 1, 0, gl.LUMINANCE, gl.UNSIGNED_BYTE, FLAT.b); return t; });
  const dims = [[1, 1], [1, 1]]; let cur = 0;
  gl.uniform1i(U('uH'), 0); gl.uniform1i(U('uH0'), 1);
  return {
    gpu: true,
    // The largest side this device will draw, and the drawing buffer it actually gave (it may give less than asked).
    max: Math.min(gl.getParameter(gl.MAX_RENDERBUFFER_SIZE), gl.getParameter(gl.MAX_TEXTURE_SIZE), ...gl.getParameter(gl.MAX_VIEWPORT_DIMS)),
    buffer: () => [gl.drawingBufferWidth, gl.drawingBufferHeight],
    release() { for (const t of texs) gl.deleteTexture(t); gl.deleteProgram(prog); gl.getExtension('WEBGL_lose_context')?.loseContext(); },
    // grid from fieldGrid(), or null for a flat field (the coated sheet before any tide is known).
    setField(grid) {
      const g = grid || FLAT; cur = 1 - cur; dims[cur] = [g.cols, g.rows];
      gl.bindTexture(gl.TEXTURE_2D, texs[cur]); gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, g.cols, g.rows, 0, gl.LUMINANCE, gl.UNSIGNED_BYTE, g.b);
    },
    // box in device pixels {x0, y0, x1, y1}; dev 0 (unexposed coat) to 1 (developed); dpr for the paper-space scale;
    // mix 0 (the previous field) to 1 (the current one).
    draw(box, dev, dpr, mix = 1) {
      gl.viewport(0, 0, canvas.width, canvas.height); gl.uniform2f(uRes, canvas.width, canvas.height);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, texs[cur]); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, texs[1 - cur]); gl.activeTexture(gl.TEXTURE0);
      gl.uniform2f(uGrid, ...dims[cur]); gl.uniform2f(uGrid0, ...dims[1 - cur]);
      gl.uniform4f(uBox, box.x0, box.y0, box.x1, box.y1); gl.uniform1f(uDev, dev); gl.uniform1f(uMix, mix); gl.uniform1f(uScale, 1.5 / dpr); gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
  };
}

// ---- No WebGL: the same print in 2D ----
// The shader's look from a few canvas calls. The field is toned on a small canvas (the shader's tone ramp, uneven exposure
// and brush streaks, worked out per cell) and scaled up smoothly inside the coat. The coat's brushed edge is a clip,
// its thin bristle tips and dry-brush skips paper-coloured strokes over it, and the grain two small tiles of the shader's
// noise laid over as patterns. No develop: the print draws once per field or size, so a weak phone does little work.

const fract = (x) => x - Math.floor(x), sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
// The shader's hash and value noise, on the CPU.
function hash(x, y) { x = fract(x * 123.34); y = fract(y * 456.21); const d = x * (x + 45.32) + y * (y + 45.32); return fract((x + d) * (y + d)); }
function vnoise(x, y) {
  const i = Math.floor(x), j = Math.floor(y), f = x - i, h = y - j, u = f * f * (3 - 2 * f), v = h * h * (3 - 2 * h);
  const a = hash(i, j), b = hash(i + 1, j), c = hash(i, j + 1), d = hash(i + 1, j + 1); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
const lerp = (a, b, f) => a.map((x, i) => x + (b[i] - x) * f), rgba = (c, a = 1) => `rgba(${c.map(Math.round).join(',')},${a})`;
// The shader's tone ramp: low water deep blue, high water bare paper.
const tone = (t) => { t = Math.min(1, Math.max(0, (t - 0.12) / 0.8)); t = t * t * (3 - 2 * t);
  if (t < 0.55) return lerp(DEEP, MID, t / 0.55);
  const f = Math.pow((t - 0.55) / 0.45, 1.4); return f < 0.5 ? lerp(MID, UPPER, f / 0.5) : lerp(UPPER, PAPER, (f - 0.5) / 0.5); };
const TONES = 1024, TONE = new Float32Array(TONES * 3); // the ramp looked up, t from 0 to 1
for (let i = 0; i < TONES; i++) TONE.set(tone(i / (TONES - 1)), i * 3);

// The paper's grain on a T px square that tiles: the shader's three octaves, each fitted to a whole number of cells.
// s: paper units per pixel. Two tiles from it: felt, a faint darkening over everything; soak, paper showing through
// the coat where the grain is low (the coat soaks into the grain).
function grainTiles(T, s) {
  const gr = new Float32Array(T * T);
  for (const [fq, w, o] of [[0.55, 0.42, 0], [0.19, 0.36, 31.7], [0.035, 0.22, 7.3]]) {
    const n = Math.max(1, Math.round(T * s * fq)), L = new Float32Array(n * n), k = n / T, I0 = new Int32Array(T), I1 = new Int32Array(T), S = new Float32Array(T);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) L[j * n + i] = hash(i + o, j + o);
    for (let x = 0; x < T; x++) { const f = x * k, i = Math.floor(f), u = f - i; I0[x] = i % n; I1[x] = (i + 1) % n; S[x] = u * u * (3 - 2 * u); }
    for (let y = 0; y < T; y++) {
      const r0 = I0[y] * n, r1 = I1[y] * n, v = S[y];
      for (let x = 0; x < T; x++) { const a = L[r0 + I0[x]], b = L[r0 + I1[x]], c = L[r1 + I0[x]], d = L[r1 + I1[x]], u = S[x]; gr[y * T + x] += w * (a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v); }
    }
  }
  const tile = (rgb, alpha) => {
    const c = document.createElement('canvas'); c.width = c.height = T; const cg = c.getContext('2d'), img = cg.createImageData(T, T), d = img.data;
    for (let i = 0, o = 0; i < T * T; i++, o += 4) { d[o] = rgb[0]; d[o + 1] = rgb[1]; d[o + 2] = rgb[2]; d[o + 3] = alpha(gr[i]) * 255; }
    cg.putImageData(img, 0, 0); return c;
  };
  return { felt: tile([0, 0, 10], (v) => v * 0.055), soak: tile(PAPER, (v) => Math.min(0.15, Math.max(0, 0.06 - (v - 0.5) * 0.14))) };
}

// The coat's brushed edge, as the shader draws it: bristle ends left and right, the brush's wavering sides top and bottom.
// box in device px, s paper units per px. Two clips (across: between the bristle ends; down: between the sides),
// the two bristle edges as paths, and the dry-brush skips near them as paths by strength.
function coatEdge(box, s) {
  const { x0, y0, x1, y1 } = box, step = 1 / s; // a point every paper unit
  const wx = (ys) => 3 + 8 * vnoise(ys * 0.011, 1.7) + 10 * (1 - sstep(0.3, 0.85, vnoise(ys * 0.2, 4.1) * 0.7 + vnoise(ys * 0.55, 6.3) * 0.3));
  const wy = (xs) => 3 + 7 * vnoise(xs * 0.007, 9.2) + 1.4 * vnoise(xs * 0.08, 2.9);
  const left = [], right = [], top = [], bottom = [];
  for (let y = y0; y < y1; y += step) { // each paper unit of height its own reach, so the ends read as bristle marks, not a zigzag
    const q = (y + step / 2) * s, yb = Math.min(y + step, y1), xl = x0 + wx(q) / s, xr = x1 - wx(q + 517.3) / s;
    left.push([xl, y], [xl, yb]); right.push([xr, y], [xr, yb]);
  }
  for (let x = x0; x < x1 + 2 * step; x += 2 * step) { const xx = Math.min(x, x1), q = xx * s; top.push([xx, y0 + wy(q) / s]); bottom.push([xx, y1 - wy(q + 311.9) / s]); }
  const poly = (a, b, close) => { const p = new Path2D(); a.forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y))); if (b) for (let i = b.length - 1; i >= 0; i--) p.lineTo(b[i][0], b[i][1]); if (close) p.closePath(); return p; };
  // Dry brush: sparse thin skips along the stroke, near the sides only (the shader's rim, near and skip).
  const LV = 5, skips = Array.from({ length: LV }, () => new Path2D()), RS = 4;
  for (const [pts, dir, off] of [[left, 1, 0], [right, -1, 517.3]]) for (let n = 0; n < pts.length; n += 2) {
    const [ex, y] = pts[n], ys = (y + step / 2) * s + off;
    for (let rim = 0; rim < 50; rim += RS) {
      const a = 0.55 * sstep(0.76, 0.95, vnoise(rim * 0.03, ys * 0.4)) * (1 - sstep(0, 50, rim)); if (a < 0.05) continue;
      skips[Math.min(LV - 1, Math.floor((a / 0.55) * LV))].rect(dir > 0 ? ex + rim / s : ex - (rim + RS) / s, y, RS / s, step);
    }
  }
  return { across: poly(left, right, true), down: poly(top, bottom, true), left: poly(left), right: poly(right), skips: skips.map((p, i) => [p, (0.55 * (i + 1)) / LV]) };
}

// The field toned onto a small canvas: grid columns split U ways across (so the tone ramp holds between cells), one
// row a row, cell centres on the sheet as the shader samples them. The uneven exposure and brush streaks are worked
// out at each grid cell's place on the sheet, in paper units, and eased between.
function toneField(small, grid, box, s) {
  const C = grid.cols, R = grid.rows, bw = box.x1 - box.x0, bh = box.y1 - box.y0, U = Math.max(1, Math.min(4, Math.round(bw / C / 3))), W = (C - 1) * U + 1;
  small.width = W; small.height = R; const sg = small.getContext('2d'), img = sg.createImageData(W, R), d = img.data, ex = new Float32Array(C), ks = new Float32Array(C);
  for (let r = 0; r < R; r++) {
    const qy = (box.y0 + (R > 1 ? r / (R - 1) : 0.5) * bh) * s;
    for (let c = 0; c < C; c++) {
      const qx = (box.x0 + (c / (C - 1)) * bw) * s;
      ex[c] = 0.1 * (vnoise(qx * 0.011 + 3.3, qy * 0.011 + 3.3) * 0.6 + vnoise(qx * 0.03 + 8.1, qy * 0.03 + 8.1) * 0.4 - 0.5);
      ks[c] = Math.min(1, 0.985 + 0.05 * (vnoise(qx * 0.004, qy * 0.07) - 0.5)); // how much coat: faint brush streaks (the soak tile takes the rest)
    }
    for (let x = 0, o = r * W * 4; x < W; x++, o += 4) {
      const c = Math.min(C - 2, Math.floor(x / U)), f = x / U - c, i = r * C + c;
      const h = grid.f[i] + (grid.f[i + 1] - grid.f[i]) * f, k = ks[c] + (ks[c + 1] - ks[c]) * f;
      const j = 3 * Math.min(TONES - 1, Math.max(0, Math.round((h * 0.9 + ex[c] + (ex[c + 1] - ex[c]) * f) * (TONES - 1))));
      d[o] = PAPER[0] + (TONE[j] - PAPER[0]) * k; d[o + 1] = PAPER[1] + (TONE[j + 1] - PAPER[1]) * k; d[o + 2] = PAPER[2] + (TONE[j + 2] - PAPER[2]) * k; d[o + 3] = 255;
    }
  }
  sg.putImageData(img, 0, 0);
}

// swap: the canvas already holds a WebGL context (the shader failed), so draw on a fresh copy put in its place, kept
// the size the page sets on the original.
function fallback(canvas, swap = false) {
  const cv = swap ? canvas.cloneNode(false) : canvas; if (swap) canvas.replaceWith(cv);
  const g = cv.getContext('2d'), small = document.createElement('canvas');
  let grid = null, tiles = null, edge = null, toned = '';
  return {
    gpu: false, canvas: cv, max: 8192, buffer: () => [canvas.width, canvas.height], release() {},
    setField(gr) { grid = gr && gr.cols > 1 ? gr : null; toned = ''; },
    draw(box, dev, dpr) {
      if (cv.width !== canvas.width || cv.height !== canvas.height) { cv.width = canvas.width; cv.height = canvas.height; }
      const s = 1.5 / dpr, T = Math.min(384, Math.round(192 * Math.max(1, dpr))), bw = box.x1 - box.x0, bh = box.y1 - box.y0;
      if (tiles?.key !== `${T} ${s}`) { const t = grainTiles(T, s); tiles = { key: `${T} ${s}`, felt: g.createPattern(t.felt, 'repeat'), soak: g.createPattern(t.soak, 'repeat') }; }
      const key = `${box.x0} ${box.y0} ${box.x1} ${box.y1} ${s}`;
      if (edge?.key !== key) edge = { key, ...coatEdge(box, s) };
      if (grid && toned !== key) { toneField(small, grid, box, s); toned = key; }
      g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
      g.fillStyle = rgba(PAPER); g.fillRect(0, 0, cv.width, cv.height);
      g.save(); g.clip(edge.across); g.clip(edge.down);
      // The field scaled up bilinear, as the shader's texture is; cell centres on the box's edges.
      if (grid) { g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'low'; g.drawImage(small, 0.5, 0.5, small.width - 1, small.height - 1, box.x0, box.y0, bw, bh); }
      else { g.fillStyle = rgba(lerp(PAPER, COAT_RGB, 0.985)); g.fillRect(box.x0, box.y0, bw, bh); } // the unexposed coat
      g.fillStyle = tiles.soak; g.fillRect(box.x0, box.y0, bw, bh);
      for (const [p, a] of edge.skips) { g.fillStyle = rgba(PAPER, a); g.fill(p); }
      g.strokeStyle = rgba(PAPER); g.lineJoin = 'bevel'; // the bristle tips thin out
      g.globalAlpha = 0.08; g.lineWidth = 10 / s; g.stroke(edge.left); g.stroke(edge.right);
      g.restore();
      g.fillStyle = tiles.felt; g.fillRect(0, 0, cv.width, cv.height);
    },
  };
}

// The print offscreen, fully developed and still, for the poster. Returns a 2D canvas holding it (the GPU's memory
// handed back) and whether the GPU drew it. grid from fieldGrid(); w x h the pixels wanted, cut down to what the device
// will draw; box the sheet in fractions {x0, y0, x1, y1}; ppu the paper-space scale per pixel, as dpr on the page.
export function renderSunPrint(grid, w, h, box, ppu) {
  const cv = document.createElement('canvas'), p = makeSunPrint(cv), fit = (k) => { cv.width = Math.floor(cv.width * k); cv.height = Math.floor(cv.height * k); };
  cv.width = w; cv.height = h; fit(Math.min(1, p.max / Math.max(w, h)));
  const [bw, bh] = p.buffer(); if (bw < cv.width || bh < cv.height) fit(Math.min(bw / cv.width, bh / cv.height));
  const k = cv.width / w;
  p.setField(grid); p.draw({ x0: box.x0 * cv.width, y0: box.y0 * cv.height, x1: box.x1 * cv.width, y1: box.y1 * cv.height }, 1, ppu * k, 1);
  if (!p.gpu) return { canvas: p.canvas, gpu: false };
  const out = document.createElement('canvas'); out.width = cv.width; out.height = cv.height; out.getContext('2d').drawImage(cv, 0, 0);
  p.release(); cv.width = cv.height = 1;
  return { canvas: out, gpu: true };
}
