// The sun print: the year's field printed as a cyanotype on hand-coated paper.
// High water prints pale, low water deep Prussian blue. The coating's brushed edge, paper fibre,
// uneven exposure and grain are all procedural. It "develops" from the yellow-green of unexposed
// cyanotype to blue when a new field arrives.
// WebGL draws it in one pass; without WebGL a plain 2D version still prints the field.

const VERT = `attribute vec2 p; void main(){ gl_Position = vec4(p, 0., 1.); }`;
const FRAG = (precision) => `precision ${precision} float;
uniform sampler2D uH; uniform vec2 uRes, uGrid; uniform vec4 uBox; uniform float uDev, uScale;
float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p), u = f * f * (3. - 2. * f);
  float a = hash(i), b = hash(i + vec2(1., 0.)), c = hash(i + vec2(0., 1.)), d = hash(i + vec2(1., 1.));
  return a + (b - a) * u.x + (c - a) * u.y + (a - b - c + d) * u.x * u.y; }
float fbm(vec2 p){ return vnoise(p) * .55 + vnoise(p * 2.1) * .3 + vnoise(p * 4.3) * .15; }
vec3 tone(float t){ // low water deep blue, high water pale
  t = clamp((t - .12) / .8, 0., 1.); t = t * t * (3. - 2. * t);
  vec3 deep = vec3(10., 30., 74.) / 255., mid = vec3(36., 82., 142.) / 255., pale = vec3(234., 239., 240.) / 255.;
  return t < .55 ? mix(deep, mid, t / .55) : mix(mid, pale, pow((t - .55) / .45, 1.4)); }
void main(){
  vec2 px = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y), q = px * uScale; // q: paper-space units, same look at any pixel density
  float fib = fbm(vec2(q.x * .9, q.y * .06)) * .6 + hash(floor(q)) * .4;
  vec3 paper = vec3(236., 230., 216.) / 255. - fib * vec3(10., 10., 12.) / 255.;
  vec2 uv = (px - uBox.xy) / (uBox.zw - uBox.xy);
  float edgeU = .012 + .018 * fbm(vec2(q.y * .02, 3.1)), edgeV = .01 + .02 * fbm(vec2(q.x * .015, 7.7));
  float cover = clamp(min(min(uv.x, 1. - uv.x) / edgeU, min(uv.y, 1. - uv.y) / edgeV) + (fbm(vec2(q.x * .05, q.y * .003)) - .5) * 1.4, 0., 1.);
  vec2 tc = (clamp(uv, 0., 1.) * (uGrid - 1.) + .5) / uGrid;
  float h = texture2D(uH, tc).r;
  float t = h * .9 + .1 * (fbm(q * .012) - .5) + (hash(floor(q) + 7.) - .5) * .05;
  float k = cover * (.88 + .12 * fib);
  vec3 printed = mix(paper, tone(t), k);
  vec3 raw = mix(paper, mix(vec3(.62, .62, .45), vec3(.86, .86, .58), smoothstep(.2, .9, t)), k); // unexposed salts: olive to yellow-green
  float n = fbm(q * .004), dev = smoothstep(n - .2, n + .2, uDev * 1.4 - .2);
  gl_FragColor = vec4(mix(raw, printed, dev), 1.);
}`;

export function makeSunPrint(canvas) {
  const gl = canvas.getContext('webgl', { antialias: false, premultipliedAlpha: false, preserveDrawingBuffer: true });
  if (!gl) return fallback(canvas);
  const hp = gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER, gl.HIGH_FLOAT), prec = hp && hp.precision > 0 ? 'highp' : 'mediump';
  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
  const prog = gl.createProgram(); gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAG(prec))); gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return fallback(canvas);
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  const U = (n) => gl.getUniformLocation(prog, n), uRes = U('uRes'), uGrid = U('uGrid'), uBox = U('uBox'), uDev = U('uDev'), uScale = U('uScale');
  return {
    gpu: true,
    setField(grid) { gl.bindTexture(gl.TEXTURE_2D, tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, grid.cols, grid.rows, 0, gl.LUMINANCE, gl.UNSIGNED_BYTE, grid.b); gl.uniform2f(uGrid, grid.cols, grid.rows); },
    // box in device pixels {x0, y0, x1, y1}; dev 0 (unexposed) to 1 (developed); dpr for the paper-space scale.
    draw(box, dev, dpr) {
      gl.viewport(0, 0, canvas.width, canvas.height); gl.uniform2f(uRes, canvas.width, canvas.height);
      gl.uniform4f(uBox, box.x0, box.y0, box.x1, box.y1); gl.uniform1f(uDev, dev); gl.uniform1f(uScale, 1.5 / dpr); gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
  };
}

// No WebGL: print the field flat, scaled up smoothly, on plain paper. Still the same picture.
function fallback(canvas) {
  const g = canvas.getContext('2d'), small = document.createElement('canvas'); let ready = false;
  const tone = (t) => { t = Math.min(1, Math.max(0, (t - 0.12) / 0.8)); t = t * t * (3 - 2 * t); const d = [10, 30, 74], m = [36, 82, 142], p = [234, 239, 240];
    const [a, b, f] = t < 0.55 ? [d, m, t / 0.55] : [m, p, Math.pow((t - 0.55) / 0.45, 1.4)]; return a.map((x, i) => x + (b[i] - x) * f); };
  return {
    gpu: false,
    setField(grid) {
      small.width = grid.cols; small.height = grid.rows; const sg = small.getContext('2d'), img = sg.createImageData(grid.cols, grid.rows);
      for (let i = 0; i < grid.f.length; i++) { const c = tone(grid.f[i]); img.data.set([c[0], c[1], c[2], 255], i * 4); }
      sg.putImageData(img, 0, 0); ready = true;
    },
    draw(box) {
      g.fillStyle = '#ece6d8'; g.fillRect(0, 0, canvas.width, canvas.height);
      if (ready) { g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(small, box.x0, box.y0, box.x1 - box.x0, box.y1 - box.y0); }
    },
  };
}
