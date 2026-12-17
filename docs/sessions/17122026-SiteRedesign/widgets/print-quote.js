// print-quote: poster sizes drawn as real proportional sheets, the price set
// large in a Didone and rolled in like an odometer.
(() => {
  WIDGET_FONTS.add('Bodoni+Moda:ital,opsz,wght@0,6..96,400..900;1,6..96,400..900');

  const sizes = [
    { name: 'A5', mm: '148 × 210', w: 26, on: false },
    { name: 'A4', mm: '210 × 297', w: 37, on: true },
    { name: 'A3', mm: '297 × 420', w: 52, on: false },
  ];
  const counts = [50, 100, 250, 500];
  const price = '155.00';

  // each digit is a strip of 0-9 drawn by CSS; it rolls to --n
  const odo = (s) =>
    [...s]
      .map((c, i) =>
        /\d/.test(c)
          ? `<span class="d" style="--n:${c};--i:${i}"></span>`
          : `<span class="sep">${c}</span>`,
      )
      .join('');

  LOOKS['print-quote'] = () => `<div class="wg wg-print-quote" data-look="print-quote">
  <header><h4>Poster print</h4><span class="stock">Matte, 170 g</span></header>
  <div class="sheets" role="radiogroup" aria-label="Size">
    ${sizes
      .map(
        (
          s,
        ) => `<button type="button" role="radio" aria-checked="${s.on}" class="sheet${s.on ? ' on' : ''}">
      <span class="paper" style="--w:${s.w}px"></span><b>${s.name}</b><small>${s.mm}</small></button>`,
      )
      .join('')}
  </div>
  <div class="qty" role="radiogroup" aria-label="Copies">
    <span class="ql">Copies</span>
    ${counts
      .map(
        (n) =>
          `<button type="button" role="radio" aria-checked="${n === 250}"${n === 250 ? ' class="on"' : ''}>${n}</button>`,
      )
      .join('')}
  </div>
  <div class="total">
    <span class="cur">€</span><span class="odo" role="img" aria-label="${price} euros">${odo(price)}</span>
  </div>
  <p class="each">62 cents a copy, ready in three working days</p>
</div>`;
})();
