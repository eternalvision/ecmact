// pin-pad: a small glossy keypad; the code wells fill with orange one after another
(() => {
  WIDGET_FONTS.add('Martian+Mono:wght@300;400;600');

  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'del', '0', 'ok'];
  const key = (k) =>
    k === 'del'
      ? `<button type="button" class="k fn" aria-label="Delete last digit"><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M9 6h10a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H9l-5-6z M12 10l4 4m0-4-4 4" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round"/></svg></button>`
      : k === 'ok'
        ? `<button type="button" class="k ok" aria-label="Enter the code"><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M5 12.5 10 17l9-10" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg></button>`
        : `<button type="button" class="k">${k}</button>`;

  LOOKS['pin-pad'] = () => `<div class="wg wg-pin-pad" data-look="pin-pad">
    <div class="hd"><span>Enter the code</span><span class="count">2 of 4</span></div>
    <div class="wells" role="img" aria-label="Two of four digits entered">
      <i class="f" style="--i:0"></i><i class="f" style="--i:1"></i><i class="next"></i><i></i>
    </div>
    <div class="pad">${keys.map(key).join('')}</div>
    <p class="note">Demo only. Nothing is stored.</p>
  </div>`;
})();
