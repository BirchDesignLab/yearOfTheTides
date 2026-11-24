// About panel: what the piece shows, how to read it, where the numbers come from, and what it is not.
export function makeAbout() {
  const el = document.createElement('div'); el.className = 'about-panel'; el.hidden = true; document.body.appendChild(el);
  el.addEventListener('click', (e) => { if (e.target === el || e.target.dataset?.a === 'close') el.hidden = true; });
  addEventListener('keydown', (e) => { if (e.key === 'Escape') el.hidden = true; });
  return {
    // cur: the tide series on screen. count: how many places can be picked.
    open(cur, count) {
      const s = cur.station, place = `${s.name}${s.state ? ', ' + s.state : ''}`;
      const tides = cur.source === 'computed'
        ? `The tide heights are computed on your device from the harmonic constants NOAA publishes for station ${s.id} (${place}), fetched ${cur.fetched}. Nothing is requested from NOAA while you watch. We checked this method against NOAA's own hourly predictions for 2027 at seven stations: at six the largest difference was 0.2 ft or less, and at Anchorage, where the range is 37 ft, it reached 1.5 ft. That is why the readout says "about".`
        : `The tide heights are NOAA CO-OPS predictions for station ${s.id} (${place}), fetched ${cur.fetched}. NOAA has no harmonic constants on file for this station, so the page asks NOAA for its predictions instead of computing them.`;
      el.innerHTML = `<article>
        <button class="about-close" data-a="close">Close</button>
        <h2>A Year of Tides</h2>
        <p>A year of predicted tides at a place you choose, shown as water.</p>
        <h3>How to read it</h3>
        <p><b>Down low</b> you stand in the water at this moment, under the sun and moon where they are in the sky right now. The gold staff is fixed; the water climbs and drops on it. Its top and bottom rings mark the highest and lowest predicted tide in the two years loaded.</p>
        <p><b>Lift</b> and the year rises out of that water as a block of sea. The staff stands at the front corner: that is now. Along the front edge are the next 24 hours. Each row going back is one day later, a year deep. As time runs, the year flows through the block toward the front.</p>
        <p>Months run down the right edge. Down the left edge are the moon's new, first quarter, full and last quarter, each at its real date. On many coasts the tide swells and flattens with those phases. On coasts with one tide a day, such as the Mississippi Sound, it follows the moon's swing north and south of the equator instead, which the moon panel shows.</p>
        <h3>What it is not</h3>
        <p><b>These are predictions, not measurements.</b> They come from the pull of the moon and sun alone. Wind, weather and rivers move the real water too, sometimes more than the tide does.</p>
        <p><b>Not for navigation.</b> Do not use this to plan anything that depends on the water.</p>
        <p><b>Heights are exaggerated,</b> and each place is drawn to its own range, so a 3 ft tide and a 30 ft tide fill the same height on screen. Here that range is ${cur.min.toFixed(1)} to ${cur.max.toFixed(1)} ft above mean lower low water.</p>
        <h3>Where the numbers come from</h3>
        <p>${tides}</p>
        <p>There are ${count.toLocaleString('en-US')} places to choose from: every NOAA tide station in the United States and its territories that has a full tide curve. Stations that publish only high and low water are not included yet.</p>
        <p>The sun and moon are computed on your device. Positions were checked against NASA JPL Horizons and agree to within a thousandth of a degree. Times are the clock on the wall at the place shown, with daylight time where it is observed.</p>
        <h3>Credits</h3>
        <p>Tide data and harmonic constants: NOAA Center for Operational Oceanographic Products and Services (CO-OPS). This page is not a NOAA product and NOAA does not endorse it.</p>
        <p>Open-source libraries, all under the MIT licence: three.js for the 3D, astronomy-engine for the sun and moon, the neaps tide predictor for the tide arithmetic.</p>
      </article>`;
      el.hidden = false; el.scrollTop = 0;
    },
  };
}
