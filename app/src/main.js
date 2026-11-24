// A Year of Tides: app shell. Loads a place, runs the clock, hands the water to the view.
import { loadStations, loadTides, loadSpan, wallOffset, isDaylight } from './data.js';
import { makePoster } from './print.js';
import { makeAbout } from './about.js';
import { skyAt, moonQuarters } from './sky.js';
import { makeStage, drawMoon, ease, MONTHS } from './stage.js';
import { makePicker } from './picker.js';
import * as mod from './view.js';

const DAY = 86400e3, HOUR = 3600e3, $ = (s) => document.querySelector(s);
const params = new URLSearchParams(location.search);
const status = (t) => { $('#status').textContent = t; $('#status').hidden = !t; };
const name = (s) => `${s.name}${s.state ? ', ' + s.state : ''}`;

let cur = null, prev = null, morphT = 0, offset = 0, rate = 3600, last = performance.now();
const blend = () => (prev ? ease(Math.min(1, (performance.now() - morphT) / 1800)) : 1);

async function start() {
  if (!document.createElement('canvas').getContext('webgl')) { status('This needs WebGL, which this browser does not offer. A still version is planned.'); return; }
  status('Loading places');
  const stations = await loadStations(), byId = new Map(stations.map((s) => [s.id, s]));
  const first = byId.get(params.get('station')) || byId.get('8747437') || stations[0];
  status(`Working out two years of tides at ${name(first)}`);
  cur = await loadTides(first);

  const app = {
    small: Math.min(innerWidth, innerHeight) < 700,
    level(ms) { const f = blend(); if (f >= 1) { prev = null; return cur.level(ms); } return prev.level(ms) * (1 - f) + cur.level(ms) * f; },
    morphing: () => !!prev, station: () => cur.station,
    markerInfo: { t0: cur.t0 + DAY, end: cur.end, tz: first.tz, quarters: moonQuarters(cur.t0, cur.end), south: first.lat < 0 },
    addSlider(label, min, max, step, value, on) { const l = document.createElement('label'); l.className = 'chip'; l.innerHTML = `${label} <input type="range" min="${min}" max="${max}" step="${step}" value="${value}">`; l.firstElementChild.oninput = (e) => on(Number(e.target.value)); $('#controls').prepend(l); return l.firstElementChild; },
  };
  const stage = makeStage({ fov: 48 }), view = mod.create(stage, app);
  $('#about').textContent = mod.about;

  // Clock: real now plus an offset. rate = simulated ms per real ms (1 = live).
  const ahead = $('#ahead'); ahead.oninput = () => { offset = Number(ahead.value) * DAY; };
  for (const b of document.querySelectorAll('#speed button')) b.onclick = () => { rate = Number(b.dataset.rate); if (b.dataset.now) offset = 0; mark(); };
  const mark = () => document.querySelectorAll('#speed button').forEach((b) => b.classList.toggle('on', Number(b.dataset.rate) === rate && !b.dataset.now));
  mark();

  const picker = makePicker(stations, async (s) => {
    if (s.id === cur.station.id) return; status(`Working out two years of tides at ${name(s)}`);
    try { const next = await loadTides(s); prev = cur; cur = next; morphT = performance.now(); history.replaceState(null, '', `?station=${s.id}`); showPlace(); status(''); }
    catch (err) { status(`Could not load ${name(s)}: ${err.message}`); setTimeout(() => status(''), 5000); }
  });
  $('#place').onclick = () => picker.open(cur.station);
  const aboutPanel = makeAbout(); $('#about-btn').onclick = () => aboutPanel.open(cur, stations.length);
  const poster = makePoster({ loadSpan, moonQuarters }); $('#poster').onclick = () => poster.open(cur.station, new Date(Date.now() + offset).getFullYear());

  function showPlace() {
    const s = cur.station; $('#name').textContent = name(s); document.title = `${name(s)} · A Year of Tides`;
    $('#credit').textContent = `Predicted tides, not measurements: wind and weather move the water too. Not for navigation. Height is drawn to this place's own range (${cur.min.toFixed(1)} to ${cur.max.toFixed(1)} ft above mean lower low water), so a small tide and a large one fill the same height. ${cur.source === 'computed' ? `Tides: computed here from NOAA CO-OPS harmonic constants for station ${s.id} (constants fetched ${cur.fetched}); in checks they land within about 1% of a place's range of NOAA's published predictions` : `Tides: NOAA CO-OPS predictions, station ${s.id}, fetched ${cur.fetched}`}. Sun and moon: computed with astronomy-engine.`;
  }
  showPlace(); status('');

  const moonCv = $('#moon'), moonG = moonCv.getContext('2d'); let hudAt = 0;
  function frame(now) {
    const dt = Math.min(100, now - last); last = now; offset += dt * (rate - 1); if (offset > 365 * DAY || offset < 0) offset = 0;
    const t = Date.now() + offset, s = cur.station, sky = skyAt(t, s.lat, s.lng);
    view.update(t, now); stage.setSky(sky, s.lat, now, view.mood); stage.render();
    if (now - hudAt > 120) { hudAt = now; // text a few times a second is plenty
      const off = wallOffset(s, t), d = new Date(t + off * HOUR), hh = d.getUTCHours(), ft = cur.feet(t), up = cur.feet(t + 10 * 60e3) > ft, m = sky.moon;
      $('#read').textContent = `${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}, ${d.getUTCFullYear()}  ${((hh + 11) % 12) + 1}:${String(d.getUTCMinutes()).padStart(2, '0')} ${hh < 12 ? 'am' : 'pm'}  ·  ${cur.source === 'computed' ? `about ${ft.toFixed(1)}` : ft.toFixed(2)} ft, ${up ? 'rising' : 'falling'}`;
      $('#tz').textContent = `local time (UTC${off < 0 ? '−' : '+'}${Math.abs(off)}, ${isDaylight(s, t) ? 'daylight' : 'standard'} time)`;
      drawMoon(moonG, moonCv.width, m.lit, m.tilt, s.lat < 0);
      $('#moon-text').innerHTML = `<b>${m.name}</b>, ${Math.round(m.lit * 100)}% lit<br>${m.alt > 0 ? `up, ${Math.round(m.alt)}° high` : 'below the horizon'}<br>${Math.abs(m.dec).toFixed(1)}° ${m.dec >= 0 ? 'north' : 'south'} of the equator<br>${Math.round(m.distKm / 1000) * 1000 === 0 ? '' : Math.round(m.distKm).toLocaleString('en-US') + ' km away'}`;
      if (document.activeElement !== ahead) ahead.value = offset / DAY;
      $('#ahead-text').textContent = offset < HOUR ? 'now' : `${(offset / DAY).toFixed(offset < 10 * DAY ? 1 : 0)} days ahead`;
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
start().catch((err) => { console.error(err); status(`Something went wrong: ${err.message}`); });
