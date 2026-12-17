// rate-swap: a soft-plastic converter; the result rolls in digit by digit
(() => {
  WIDGET_FONTS.add('Familjen+Grotesk:wght@400;500;600;700');

  // each character of the result gets its own delay, so the figure rolls in from the left
  const roll = (s) =>
    [...s]
      .map((c, i) =>
        /\d/.test(c)
          ? `<span class="d" style="--i:${i}">${c}</span>`
          : `<span class="p">${c === ' ' ? '&#8239;' : c}</span>`,
      )
      .join('');

  LOOKS['rate-swap'] = () => `<div class="wg wg-rate-swap" data-look="rate-swap">
    <label class="lbl" for="rs-amount">You send</label>
    <div class="field">
      <input id="rs-amount" class="amt" inputmode="decimal" value="100.00" aria-label="Amount to convert" />
      <button type="button" class="cur" aria-label="Currency to send: euro"><i>€</i>EUR</button>
    </div>
    <div class="mid">
      <button type="button" class="swap" aria-label="Swap currencies">
        <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M8 4v15M8 4 4.5 7.5M8 4l3.5 3.5M16 20V5m0 15 3.5-3.5M16 20l-3.5-3.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>
      </button>
    </div>
    <div class="lbl">They get</div>
    <div class="res">
      <output class="sum" for="rs-amount" aria-label="2,430.00 Czech koruna">${roll('2 430.00')}</output>
      <button type="button" class="cur" aria-label="Currency to receive: Czech koruna"><i>Kč</i>CZK</button>
    </div>
    <p class="rate">1 EUR is 24.30 CZK, a sample rate</p>
  </div>`;
})();
