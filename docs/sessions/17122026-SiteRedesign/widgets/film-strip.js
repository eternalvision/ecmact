// <film-strip>: a sample CC0 video with play, a scrubber and mute. One idea:
// a pink-on-green duotone screen with a tall condensed title and timecode,
// and a glossy scrubber whose pink fill runs to the frame you are looking at.
(() => {
  WIDGET_FONTS.add('Big+Shoulders+Display:wght@600;800');
  WIDGET_FONTS.add('Big+Shoulders+Text:wght@500;600;700');
  const play = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l11-6.5z"/></svg>`;
  const sound = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path class="off" d="M15.5 9.5l5 5m0-5l-5 5"/></svg>`;
  const petals = [15, 75, 135, 195, 255, 315]
    .map((a) => `<ellipse rx="22" ry="46" cy="-40" transform="rotate(${a})"/>`)
    .join('');
  const flower = `<svg class="poster" viewBox="0 0 320 180" aria-hidden="true"><g transform="translate(200 92)">${petals}<circle r="18"/></g><path class="stem" d="M200 110 C 196 140, 186 160, 170 182"/><path class="leaf" d="M188 150 c -26 -16, -44 -6, -52 6 c 22 6, 38 6, 52 -6z"/></svg>`;
  LOOKS['film-strip'] = (st) =>
    `<div class="wg wg-film-strip" data-look="film-strip">
      <header><h4>Flower</h4><span class="tc"><b>0:02</b><small>of 0:05</small></span></header>
      <div class="screen">${
        st === 'live'
          ? '<video src="https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4" muted playsinline preload="metadata"></video>'
          : flower
      }<button type="button" class="big" aria-label="Play">${play}</button></div>
      <div class="ctl">
        <span class="scrub" role="slider" tabindex="0" aria-label="Seek" aria-valuemin="0" aria-valuemax="5" aria-valuenow="2" aria-valuetext="0:02 of 0:05"><span class="fill"></span></span>
        <button type="button" class="mute" aria-label="Unmute" aria-pressed="true">${sound}</button>
      </div>
      <p class="src">${st === 'live' ? 'CC0 clip from MDN interactive examples' : 'Sample poster. The clip loads when you press Play.'}</p>
      ${flag(st)}
    </div>`;
})();
