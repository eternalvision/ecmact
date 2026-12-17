// row-counter: one big clay blob to tap for every row knitted; beads show
// where you are in the stitch pattern's repeat.
(() => {
  WIDGET_FONTS.add('Unbounded:wght@500;800');
  WIDGET_FONTS.add('Figtree:wght@400;600;700');

  const rows = 40;
  const repeat = 6;
  const inRepeat = ((rows - 1) % repeat) + 1; // 40 -> row 4 of 6

  LOOKS['row-counter'] = () => `<div class="wg wg-row-counter" data-look="row-counter">
  <header>
    <div><h4>Raglan sleeve</h4><p>Repeat ${Math.ceil(rows / repeat)} of 12</p></div>
    <button type="button" class="undo" aria-label="Undo the last row">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6 4 11l5 5M4 11h10a6 6 0 0 1 0 12h-3" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" transform="translate(0 -3)"/></svg>
    </button>
  </header>
  <button type="button" class="tap" aria-label="Add a row, ${rows} rows knitted">
    <b>${rows}</b><small>tap for a row</small>
  </button>
  <div class="beads" aria-label="Row ${inRepeat} of ${repeat} in the repeat">
    ${Array.from({ length: repeat }, (_, i) => `<i class="${i < inRepeat ? 'on' : ''}" style="--i:${i}"></i>`).join('')}
  </div>
  <p class="next">Row ${inRepeat} of ${repeat}. Decrease at both ends on row ${repeat}.</p>
</div>`;
})();
