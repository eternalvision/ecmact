// project-card: a leaf-shaped promo card, the whole card is the link and tilts toward the pointer
(() => {
  WIDGET_FONTS.add('Marcellus');
  WIDGET_FONTS.add('Belleza');

  LOOKS['project-card'] = () => `<div class="wg wg-project-card" data-look="project-card">
    <a class="leaf" href="#">
      <span class="bg" aria-hidden="true"><span class="mesh"><i></i><i></i><i></i><i></i></span><span class="sheen"></span></span>
      <svg class="vein" viewBox="0 0 120 120" aria-hidden="true"><path d="M8 112C30 60 62 26 112 8M40 64c10 4 22 4 32 0M60 42c6 6 18 8 28 6M26 86c10 6 20 6 28 2" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg>
      <span class="body">
        <span class="kind">Featured project</span>
        <span class="title">Build with ECMact</span>
        <span class="text">A reactive UI library for plain TypeScript and native Web Components.</span>
        <span class="tags"><span>TypeScript</span><span>Signals</span><span>MIT licence</span></span>
        <span class="go">Explore the project<span class="disc" aria-hidden="true"><svg viewBox="0 0 16 16" width="14" height="14"><path d="M5 11 11 5M6 5h5v5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg></span></span>
      </span>
      <span class="zones" aria-hidden="true"><b class="z1"></b><b class="z2"></b><b class="z3"></b><b class="z4"></b></span>
    </a>
  </div>`;
})();
