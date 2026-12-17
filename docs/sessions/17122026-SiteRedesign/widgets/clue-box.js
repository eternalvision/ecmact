// clue-box: one clue, leaf-cut letter cells that turn over in a wave on check
(() => {
  WIDGET_FONTS.add('Baskervville:ital,wght@0,400;0,600;1,400;1,500');
  const word = ['D', 'O', 'U', '', ''];
  LOOKS['clue-box'] = () => `<div class="wg wg-clue-box" data-look="clue-box">
  <div class="top">
    <span class="no">14 across</span>
    <span class="len">Five letters</span>
  </div>
  <p class="clue">Rises slowly in a warm kitchen</p>
  <div class="cells" role="group" aria-label="Answer, 5 letters">${word
    .map(
      (l, i) =>
        `<label style="--i:${i}"${l ? '' : ' class="e"'}><input maxlength="1" value="${l}" aria-label="Letter ${i + 1}" />${i === 0 ? '<small>14</small>' : ''}</label>`,
    )
    .join('')}</div>
  <p class="state">Three of five letters in</p>
  <div class="acts">
    <button type="button" class="check">Check</button>
    <button type="button" class="link">Reveal letter</button>
    <button type="button" class="link">Reveal word</button>
  </div>
</div>`;
})();
