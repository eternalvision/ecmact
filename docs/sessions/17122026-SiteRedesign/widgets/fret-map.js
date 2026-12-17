// fret-map: a scale stuck onto the neck, the notes pop in string by string
(() => {
  WIDGET_FONTS.add('Big+Shoulders+Display:wght@600;800;900');
  WIDGET_FONTS.add('Big+Shoulders+Text:wght@500;700');
  const names = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
  const strings = [4, 11, 7, 2, 9, 4]; // high e at the top, low E at the bottom
  const root = 9; // A
  const scale = [0, 3, 5, 7, 10].map((s) => (root + s) % 12); // minor pentatonic
  const board = () => {
    let k = 0;
    return strings
      .map((open, s) =>
        Array.from({ length: 13 }, (_, f) => {
          const n = (open + f) % 12;
          if (!scale.includes(n)) return '<span></span>';
          const r = n === root;
          return `<span><i class="${r ? 'r' : 'n'}" style="--k:${k++}" title="${names[n]}, string ${s + 1}, fret ${f}">${r ? 'A' : ''}</i></span>`;
        }).join(''),
      )
      .join('');
  };
  const keys = names
    .map(
      (n, i) =>
        `<button type="button" role="radio" aria-checked="${i === root}"${i === root ? ' class="on"' : ''}>${n}</button>`,
    )
    .join('');
  const kinds = ['Major', 'Minor', 'Pentatonic', 'Blues']
    .map(
      (n) =>
        `<button type="button" role="radio" aria-checked="${n === 'Pentatonic'}"${n === 'Pentatonic' ? ' class="on"' : ''}>${n}</button>`,
    )
    .join('');
  LOOKS['fret-map'] = () => `<div class="wg wg-fret-map" data-look="fret-map">
  <div class="band">
    <h4>A minor pentatonic</h4>
    <p>A, C, D, E and G across the first 12 frets</p>
  </div>
  <div class="neck" role="img" aria-label="Fretboard, standard tuning, frets 0 to 12">
    <div class="tune" aria-hidden="true"><b>e</b><b>B</b><b>G</b><b>D</b><b>A</b><b>E</b></div>
    <div class="grid">${board()}</div>
    <div class="nums" aria-hidden="true">${Array.from({ length: 13 }, (_, f) => `<b>${[3, 5, 7, 9, 12].includes(f) ? f : ''}</b>`).join('')}</div>
  </div>
  <div class="pick">
    <div class="keys" role="radiogroup" aria-label="Key">${keys}</div>
    <div class="kinds" role="radiogroup" aria-label="Scale">${kinds}</div>
  </div>
</div>`;
})();
