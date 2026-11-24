// About panel: what the print shows, how to read it, where the numbers come from, and what it is not.
export function makeAbout() {
  const el = document.createElement('div'); el.className = 'about-panel'; el.hidden = true; document.body.appendChild(el);
  el.addEventListener('click', (e) => { if (e.target === el || e.target.dataset?.a === 'close') el.hidden = true; });
  addEventListener('keydown', (e) => { if (e.key === 'Escape') el.hidden = true; });
  return {
    // cur: the year's tide series. count: how many places can be picked. moonRows: which row length is showing.
    open(cur, count, moonRows) {
      const s = cur.station, place = `${s.name}${s.state ? ', ' + s.state : ''}`;
      const tides = cur.source === 'computed'
        ? `The tide heights are computed on your device from the harmonic constants NOAA publishes for station ${s.id} (${place}), fetched ${cur.fetched}. Nothing is requested from NOAA while you look. We checked this method against NOAA's own hourly predictions for 2027 at seven stations: at six the largest difference was 0.2 ft or less, and at Anchorage, where the range is 37 ft, it reached 1.5 ft. That is why the reading says "about".`
        : `The tide heights are NOAA CO-OPS predictions for station ${s.id} (${place}), fetched ${cur.fetched}. NOAA has no harmonic constants on file for this station, so the page asks NOAA for its predictions instead of computing them.`;
      el.innerHTML = `<article>
        <button class="about-close" data-a="close">Close</button>
        <h2>A Year of Tides</h2>
        <p>A year of predicted tides at a place you choose, printed the way a cyanotype is: paper coated by hand and left to the light. Here the light is the water. Where the tide stands high the paper stays pale; where it falls away the paper prints deep blue.</p>
        <h3>How to read it</h3>
        <p>Each row is one day, top to bottom through the year. Across a row runs the water through that day.</p>
        <p>${moonRows ? 'Rows are <b>moon days</b> right now: 24 hours and 50 minutes, the time the moon takes to come back to the same place in the sky.' : 'Rows are <b>clock days</b> right now: midnight to midnight, in standard time all year so no row is torn by the change to daylight time.'} The tide follows the moon, so on moon days its highs stack into columns down the sheet, and you can see them swell and thin twice a month as the sun and moon pull together and apart. On clock days the same highs slip about 50 minutes later each day and the year reads as fine slanting bands. Switch between the two with the rows button.</p>
        <p>The gold ring is now. Tap any row to lift that day off the print as a line, with its highs and lows.</p>
        <h3>What it is not</h3>
        <p><b>These are predictions, not measurements.</b> They come from the pull of the moon and sun alone. Wind, weather and rivers move the real water too, sometimes more than the tide does.</p>
        <p><b>Not for navigation.</b> Do not use this to plan anything that depends on the water.</p>
        <p><b>Each place is printed to its own range,</b> so a 3 ft tide and a 30 ft tide print just as strongly. Here that range is ${cur.min.toFixed(1)} to ${cur.max.toFixed(1)} ft above mean lower low water.</p>
        <h3>Where the numbers come from</h3>
        <p>${tides}</p>
        <p>There are ${count.toLocaleString('en-US')} places to choose from: every NOAA tide station in the United States and its territories that has a full tide curve. Stations that publish only high and low water are not included yet.</p>
        <p>The moon's phase is computed on your device and checked against NASA JPL Horizons. Times are the clock on the wall at the place shown.</p>
        <h3>Credits</h3>
        <p>Tide data and harmonic constants: NOAA Center for Operational Oceanographic Products and Services (CO-OPS). This page is not a NOAA product and NOAA does not endorse it.</p>
        <p>Open-source libraries, all under the MIT licence: astronomy-engine for the moon, the neaps tide predictor for the tide arithmetic.</p>
      </article>`;
      el.hidden = false; el.scrollTop = 0;
    },
  };
}
