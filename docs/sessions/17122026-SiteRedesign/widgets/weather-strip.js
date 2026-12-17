// <weather-strip>: a frosted pane over a dawn sky, a thin humanist numeral, and
// a strip of pill days. One cloud drifts behind the glass. Illustrative data.
(() => {
  WIDGET_FONTS.add('Fira+Sans:wght@200;300;400;500');
  const icon = {
    sun: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="5" fill="#ffb867"/></svg>',
    cloud:
      '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 18h10a4 4 0 0 0 .4-8 6 6 0 0 0-11.3 1.6A3.2 3.2 0 0 0 7 18z" fill="#fff" stroke="#9fb3d4" stroke-width="1.2"/></svg>',
    part: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="9" r="4.2" fill="#ffb867"/><path d="M8 19h9a3.4 3.4 0 0 0 .3-6.8 5 5 0 0 0-9.4 1.3A2.8 2.8 0 0 0 8 19z" fill="#fff" stroke="#9fb3d4" stroke-width="1.2"/></svg>',
    snow: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 14h10a3.6 3.6 0 0 0 .3-7.2A5.4 5.4 0 0 0 7.2 8.3 2.9 2.9 0 0 0 7 14z" fill="#fff" stroke="#9fb3d4" stroke-width="1.2"/><g fill="#7f97c2"><circle cx="9" cy="18" r="1.1"/><circle cx="13" cy="20" r="1.1"/><circle cx="16" cy="17.5" r="1.1"/></g></svg>',
  };
  const days = [
    ['Today', 'cloud', '2°', true],
    ['Thu', 'part', '4°'],
    ['Fri', 'snow', '1°'],
    ['Sat', 'snow', '−2°'],
    ['Sun', 'sun', '3°'],
  ];
  LOOKS['weather-strip'] = () => `<div class="wg wg-weather-strip" data-look="weather-strip">
  <div class="sky" aria-hidden="true"><i class="cloud"></i></div>
  <div class="cities" role="group" aria-label="City">
    <button type="button" aria-pressed="true">Prague</button><button type="button" aria-pressed="false">Oslo</button><button type="button" aria-pressed="false">Lisbon</button>
  </div>
  <div class="pane">
    <span class="deg">2<sup>°</sup></span>
    <div class="say"><b>Overcast</b><span>Feels like −1°</span><span>High 4°, low −1°</span></div>
  </div>
  <div class="days" role="group" aria-label="Day">
    ${days.map(([d, i, t, on]) => `<button type="button" aria-pressed="${!!on}"><span>${d}</span>${icon[i]}<b>${t}</b></button>`).join('')}
  </div>
  <p class="note">Sample forecast, not live weather</p>
</div>`;
})();
