// <news-wire>: release notes as a transit line. One idea: releases are stops
// on a yellow line across a blue map grid, and the newest release is a pin
// that drops onto its stop; pressing a stop opens its notes.
(() => {
  WIDGET_FONTS.add('Barlow:wght@400;500;600;700');
  WIDGET_FONTS.add('Barlow+Semi+Condensed:wght@600;700');
  const stops = [
    [
      '3.2',
      'Standalone applications',
      ['An app can own the whole page', 'A starter template to begin with'],
    ],
    ['3.1.2', 'Fixes in the router', []],
    ['3.1', 'Resources and route data', []],
  ];
  const pin = `<svg class="pin" viewBox="0 0 28 36" aria-hidden="true"><path d="M14 35C14 35 2 21.6 2 13.5a12 12 0 0 1 24 0C26 21.6 14 35 14 35z"/><circle cx="14" cy="13.5" r="4.6"/></svg>`;
  LOOKS['news-wire'] = () =>
    `<div class="wg wg-news-wire" data-look="news-wire">
      <header><h4>ECMact releases</h4><p>Sample release notes, newest first</p></header>
      <ol class="line">${stops
        .map(
          ([v, t, notes], i) =>
            `<li${i === 0 ? ' class="on"' : ''}><button type="button" aria-expanded="${i === 0}"><span class="stop">${i === 0 ? pin : ''}</span><span class="v">${v}</span><span class="t">${t}</span></button>${
              notes.length ? `<ul>${notes.map((n) => `<li>${n}</li>`).join('')}</ul>` : ''
            }</li>`,
        )
        .join('')}</ol>
      <a class="all" href="#">All releases on GitHub</a>
    </div>`;
})();
