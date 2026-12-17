// morse-key: a paper tape runs under the decoded text while the key is held
(() => {
  WIDGET_FONTS.add('Martian+Mono:wdth,wght@112.5,300;112.5,500;112.5,700');
  // H E L L O, then a word gap: 1 is a dot, 3 is a dash, 0 a letter gap, 00 a word gap
  const code = '1111 0 1 0 1311 0 1311 0 333 00 1111 0 1 0 1311 0 1311 0 333 00';
  const tape = () =>
    code
      .split(' ')
      .map((c) =>
        c === '0'
          ? '<b></b>'
          : c === '00'
            ? '<b></b><b></b>'
            : [...c].map((m) => `<i class="m${m}"></i>`).join(''),
      )
      .join('');
  LOOKS['morse-key'] = () => `<div class="wg wg-morse-key" data-look="morse-key">
  <div class="hd"><span>Decoded</span><span>12 wpm</span></div>
  <output class="out" aria-live="polite">HELLO<span class="caret" aria-hidden="true"></span></output>
  <div class="now"><span class="sig" aria-label="dot dash dot dot">· − · ·</span><span>is L</span></div>
  <div class="tape" aria-hidden="true"><div class="run">${tape()}${tape()}</div></div>
  <button type="button" class="key" aria-describedby="mk-hint"><span>Hold to send</span></button>
  <div class="foot"><span id="mk-hint">A short hold is a dot, a long one a dash</span><button type="button" class="clear">Clear</button></div>
</div>`;
})();
