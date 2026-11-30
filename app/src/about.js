// About panel: what the print shows, how to read it, where the numbers come from, and what it is not.
import { modal } from './panel.js';
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
// "2026-11-23" as "Nov 23, 2026", to match the dates on the page.
export const day = (iso) => { const [y, m, d] = String(iso).split('-').map(Number); return m ? `${MONTHS[m - 1]} ${d}, ${y}` : String(iso); };
// A height as "2.6 ft above" or "1.3 ft below"; "mean lower low water" follows in the sentence.
const ft = (v) => `${Math.abs(v).toFixed(1)} ft ${v < 0 ? 'below' : 'above'}`;
export function makeAbout() {
  const panel = modal('about-panel', { labelledby: 'about-title' }), el = panel.el;
  el.addEventListener('click', (e) => { if (e.target.closest('[data-a=close]')) panel.close(); });
  return {
    // cur: the year's tide series, or null before one has printed. count: how many places can be picked.
    // moonRows: which row length is showing.
    open(cur, count, moonRows) {
      const s = cur?.station, place = s ? `${s.name}${s.state ? ', ' + s.state : ''}` : '';
      const tides = !cur ? 'The tide heights are computed on your device from the harmonic constants NOAA publishes for each station. The station and the date its data was fetched are given here once a place has printed.'
        : cur.source === 'computed'
        ? `The tide heights are computed on your device from the harmonic constants NOAA publishes for station ${s.id} (${place}), fetched ${day(cur.fetched)}. Nothing is requested from NOAA while you look. We checked this method against NOAA's own hourly predictions for 2027 at every station that has these constants: the largest difference anywhere was 0.05 ft. Both are predictions, not measurements, and wind moves the water too, which is why the heights here say "about".`
        : `The tide heights are NOAA CO-OPS predictions for station ${s.id} (${place}), fetched ${day(cur.fetched)}. The harmonic constants this page computes from could not be loaded, so it asked NOAA for its predictions instead.`;
      el.innerHTML = `<article>
        <div class="about-bar"><button class="panel-btn" data-a="close">Close</button></div>
        <h2 id="about-title">Year of the Tides</h2>
        <p>A year of predicted tides at a place you choose, printed the way a cyanotype is: paper coated by hand and left to the light. Here the light is the water. Where the tide stands high the paper stays pale; where it falls away the paper prints deep blue.</p>
        <h3>How to read it</h3>
        <p>Rows run down through the year, January at the top. Across each row runs the water through one day.</p>
        <p>${moonRows ? "Rows are <b>moon days</b> now: 24 hours and 50 minutes, the time the moon takes to come round to the same place in the sky. The tide keeps the moon's time, so its highs hold their place from row to row. Where the sea rises twice a day they stack into pale columns; where it rises once they gather into pale bands. Either way they swell and fade about twice a month, as the sun and moon line up and part and as the moon swings north and south." : "Rows are <b>clock days</b> now: midnight to midnight, in standard time all year so no row is torn by the change to daylight time. The tide keeps the moon's time, not the clock's, so its highs come about 50 minutes later each day and the year reads as fine slanting lines."}</p>
        <p>Tap moon days or clock days under the print, or press M, to change between them. The moons down the right margin sit at the rows where they fall.</p>
        <p>The gold ring is now. Tap any row to lift that day off the print as a line, with its highs and lows; drag to move through the days. With a keyboard, the up and down arrows step through the rows and Escape puts the day back.</p>
        <h3>What it is not</h3>
        <p><b>These are predictions, not measurements.</b> They are worked out from the steady rhythms of the moon and sun, and the usual swing of the seasons, at each place. Wind, weather and rivers move the real water too, sometimes more than the tide does.</p>
        <p><b>Not for navigation.</b> Do not use this to plan anything that depends on the water.</p>
        <p><b>Each place is printed to its own range,</b> so a 3 ft tide and a 30 ft tide print just as strongly.${cur ? ` Here the palest paper is ${ft(cur.max)} mean lower low water and the deepest blue is ${ft(cur.min)} it.` : ''} The line lifted off a tapped day is drawn to the same range, so its height is exaggerated; the numbers beside it are the predicted heights.</p>
        <h3>Where the numbers come from</h3>
        <p>${tides}</p>
        <p>There are ${count ? count.toLocaleString('en-US') + ' ' : ''}places to choose from: every NOAA tide station with a full tide curve that prints, most on the coasts and islands of the United States, a few far beyond them. Stations that publish only high and low water are left out.</p>
        <p>The moon's phase is computed on your device and checked against NASA JPL Horizons. Times are the clock on the wall at the place shown; on clock days they keep standard time all year, to match the rows.</p>
        <h3>Credits</h3>
        <p>Tide data and harmonic constants: NOAA Center for Operational Oceanographic Products and Services (CO-OPS). This page is not a NOAA product and NOAA does not endorse it.</p>
        <p>Open-source libraries, all under the MIT license: astronomy-engine for the moon, the neaps tide predictor for the tide constituents. The type is Gelasio, under the SIL Open Font License.</p>
      </article>`;
      panel.open(el.querySelector('[data-a=close]')); el.scrollTop = 0;
    },
  };
}
