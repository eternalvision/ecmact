// link-tree: a sprig of clay leaves. Each leaf on the vine is one profile link,
// and a leaf hops when it is pointed at or focused.
(() => {
  WIDGET_FONTS.add('Fredoka:wght@400;500;600');
  const ic = {
    code: '<path d="M9 7 4 12l5 5M15 7l5 5-5 5" />',
    work: '<rect x="4" y="5" width="16" height="14" rx="3" /><path d="m4 15 5-4 4 3 3-2 4 3" />',
    music:
      '<path d="M9 18V6l10-2v12" /><circle cx="6.5" cy="18" r="2.5" /><circle cx="16.5" cy="16" r="2.5" />',
    pkg: '<path d="m12 3 8 4.5v9L12 21l-8-4.5v-9z" /><path d="m4 7.5 8 4.5 8-4.5M12 12v9" />',
  };
  const leaves = [
    ['code', 'Code', 'pist'],
    ['work', 'Portfolio', 'peach'],
    ['music', 'Playlists', 'sky'],
    ['pkg', 'Packages', 'butter'],
  ];
  LOOKS['link-tree'] = () => `<div class="wg wg-link-tree" data-look="link-tree">
  <h3>Sample Name, elsewhere</h3>
  <p class="sub">Four places to follow along.</p>
  <nav class="sprig" aria-label="Profiles">
    <svg class="vine" viewBox="0 0 280 130" preserveAspectRatio="none" aria-hidden="true">
      <path d="M-4 58 C 20 58, 24 35, 35 35 S 60 87, 105 87 S 140 35, 175 35 S 220 87, 245 87 S 270 66, 284 66" />
    </svg>
    ${leaves
      .map(
        ([k, label, tone], i) => `<a class="leaf ${tone}${i % 2 ? ' low' : ''}" href="#">
      <span class="blade"><svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">${ic[k]}</svg></span>
      <span class="name">${label}</span>
    </a>`,
      )
      .join('')}
  </nav>
  <p class="note">Each link opens in a new tab. Sample profiles.</p>
</div>`;
})();
