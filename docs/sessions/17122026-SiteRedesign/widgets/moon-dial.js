// moon-dial: the moon sits in the middle of a ring of the 30 days of its
// cycle; the knob on the ring is the dial, the terminator sweeps into place.
(() => {
  WIDGET_FONTS.add('Josefin+Sans:ital,wght@0,100..400;1,100..300');

  const day = 11; // day of a 29.5-day cycle, sample
  const lit = 78; // percent
  const C = 130; // centre of the 260 svg
  const at = (deg, r) => {
    const a = ((deg - 90) * Math.PI) / 180;
    return [(C + r * Math.cos(a)).toFixed(2), (C + r * Math.sin(a)).toFixed(2)];
  };
  const ang = (day / 29.5) * 360;

  const ticks = Array.from({ length: 30 }, (_, i) => {
    const d = (i / 29.5) * 360;
    const long = i % 7 === 0 || i === 15;
    const [x1, y1] = at(d, long ? 112 : 116);
    const [x2, y2] = at(d, 123);
    return `<line class="${i <= day ? 'p' : ''}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>`;
  }).join('');

  const [ax, ay] = at(ang, 104);
  const arc = `<path class="arc" d="M ${C} ${C - 104} A 104 104 0 ${ang > 180 ? 1 : 0} 1 ${ax} ${ay}"/>`;

  const dial = `<svg class="ring" viewBox="0 0 260 260" aria-hidden="true">
    <circle class="r1" cx="${C}" cy="${C}" r="104"/><circle class="r2" cx="${C}" cy="${C}" r="90"/>
    ${ticks}${arc}
    <text x="${C}" y="-6" class="lb">new</text><text x="${C}" y="266" class="lb">full</text>
  </svg>`;

  // the lit side: right half plus an ellipse of width |2k-1| (gibbous: bright)
  const k = Math.abs((2 * lit) / 100 - 1).toFixed(2);

  LOOKS['moon-dial'] = () => `<div class="wg wg-moon-dial" data-look="moon-dial">
  <header><h4>Moon tonight</h4><span>Northern sky</span></header>
  <div class="dial">
    ${dial}
    <div class="moon" style="--k:${k}"><i class="half"></i><i class="term"></i></div>
    <button type="button" class="knob" role="slider" aria-label="Day of the cycle" aria-valuemin="0" aria-valuemax="29" aria-valuenow="${day}" style="left:${((ax / 260) * 100).toFixed(2)}%;top:${((ay / 260) * 100).toFixed(2)}%"></button>
  </div>
  <p class="phase">Waxing gibbous</p>
  <p class="meta"><span>${lit}% lit</span><span>day ${day} of 29.5</span><span>full in 4 days</span></p>
  <div class="step">
    <button type="button" aria-label="Previous day">Day before</button>
    <button type="button" class="on">Tonight</button>
    <button type="button" aria-label="Next day">Day after</button>
  </div>
</div>`;
})();
