// The page's colours, set once in style.css (:root) under role names and read here, so the print, the marks over it,
// the picker's map and the poster use the very same values as the stylesheet. Outside a browser (tests) the
// fallbacks below stand in; keep them equal to style.css.
const FALLBACK = {
  paper: '#ece6d8', 'paper-raised': '#f4efe3', ink: '#1c2a3d', gold: '#b8862b', deep: '#0a1e4a', mid: '#165490',
  'on-print': '#f4efe3', 'print-upper': '#74a0be', coat: '#d6db6b',
};
const hex = (s) => { const h = s.trim().replace('#', ''); return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)); };

let cache = null;
// { name: '#rrggbb' } plus rgb(name) as [r, g, b] 0..255 and rgba(name, a) as a CSS string.
export function palette() {
  if (cache) return cache;
  const css = typeof document !== 'undefined' ? getComputedStyle(document.documentElement) : null, P = {};
  for (const k of Object.keys(FALLBACK)) { const v = css?.getPropertyValue(`--${k}`).trim(); P[k] = /^#[0-9a-f]{6}$/i.test(v) ? v : FALLBACK[k]; }
  P.rgb = (k) => hex(P[k]);
  P.rgba = (k, a) => `rgba(${hex(P[k]).join(',')},${a})`;
  return (cache = P);
}
