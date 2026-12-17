// name-badge: a die-cut vinyl sticker in the shape of a tall pill, the lanyard
// badge kind, that turns over to its back side with a CSS-only flip.
(() => {
  WIDGET_FONTS.add('Alfa+Slab+One');
  WIDGET_FONTS.add('Zilla+Slab:ital,wght@0,500;0,700;1,500');
  const turn = `<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M4 12a8 8 0 0 1 13.7-5.6L20 8.7M20 4v4.7h-4.7M20 12a8 8 0 0 1-13.7 5.6L4 15.3M4 20v-4.7h4.7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  const out = `<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M8 16 16 8M9 8h7v7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  LOOKS['name-badge'] = () => `<div class="wg wg-name-badge" data-look="name-badge">
  <input class="sw" id="nb-turn" type="checkbox" aria-label="Show the back of the badge" />
  <div class="card">
    <section class="face front">
      <i class="slot"></i>
      <span class="av" aria-hidden="true">SN</span>
      <h3>Sample<br />Name</h3>
      <p class="role">Front-end engineer</p>
      <div class="acts">
        <a class="go" href="#">Open portfolio ${out}</a>
        <label class="turn" for="nb-turn" title="Turn over">${turn}</label>
      </div>
    </section>
    <section class="face back" aria-label="Back of the badge">
      <i class="slot"></i>
      <h4>Ask me about</h4>
      <ul class="tags">
        <li class="t1">Design systems</li>
        <li class="t2">Web components</li>
        <li class="t3">Accessibility</li>
      </ul>
      <p class="bio">Builds calm, fast interfaces for small teams. Sample badge.</p>
      <label class="turn" for="nb-turn" title="Turn back">${turn}</label>
    </section>
  </div>
</div>`;
})();
