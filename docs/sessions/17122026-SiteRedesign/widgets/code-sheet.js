// <code-sheet>: the files are a stack of sharp index sheets, each with its tab cut
// at a different place along the top, so the open file is the front sheet and the
// others step back behind it. One ice-blue hue in four strengths does all the
// highlighting, and the last argument types itself on once.
(() => {
  WIDGET_FONTS.add('Spline+Sans+Mono:wght@300;400;500;600');
  const k = (s) => `<span class="k">${s}</span>`;
  const s = (x) => `<span class="s">${x}</span>`;
  const f = (x) => `<span class="f">${x}</span>`;
  const p = (x) => `<span class="p">${x}</span>`;
  const lines = [
    `${k('import')} ${p('{')} mount, signal, tags ${p('}')}`,
    `  ${k('from')} ${s("'ecmact'")}${p(';')}`,
    '',
    `${k('const')} count ${p('=')} ${f('signal')}${p('(')}0${p(');')}`,
    '',
    `${f('mount')}${p('(')}${s("'#app'")}${p(',')} tags.${f('button')}${p('(')}`,
    `  ${p('{')} onclick${p(':')} ${p('() =>')} count.value${p('++')} ${p('},')}`,
    `  <span class="type">${p('() =>')} ${s('`Clicked ${count.value}`')}${p(',')}</span>`,
    `${p('));')}`,
  ];
  const files = ['main.ts', 'app.ts', 'index.html'];
  LOOKS['code-sheet'] = () => `<div class="wg wg-code-sheet" data-look="code-sheet">
  <div class="stack" role="tablist" aria-label="Files">
    ${files
      .map(
        (n, i) =>
          `<button type="button" role="tab" class="tab t${i}" aria-selected="${i === 0}">${n}</button>`,
      )
      .join('')}
    <i class="sheet s2" aria-hidden="true"></i><i class="sheet s1" aria-hidden="true"></i>
    <div class="sheet s0" role="tabpanel" aria-label="main.ts">
      <pre><code>${lines.map((l, i) => `<span class="ln">${i + 1}</span>${l}`).join('\n')}</code></pre>
      <div class="foot"><span>TypeScript, 9 lines</span><button type="button" class="copy">Copy</button></div>
    </div>
  </div>
</div>`;
})();
