// feed-lamp: one service lamp that breathes while the status feed says all is well
(() => {
  WIDGET_FONTS.add('Barlow:wght@400;500;600');
  WIDGET_FONTS.add('Barlow+Semi+Condensed:wght@500;600');
  // the last 24 checks of the feed, oldest first: o = operational, d = degraded
  const checks = 'oooooooooodddooooooooooo'.split('');
  LOOKS['feed-lamp'] = () => `<div class="wg wg-feed-lamp" data-look="feed-lamp">
  <div class="tabs" role="tablist" aria-label="Services">
    <button type="button" role="tab" aria-selected="true" class="on">API</button>
    <button type="button" role="tab" aria-selected="false">Checkout</button>
    <button type="button" role="tab" aria-selected="false">Search</button>
  </div>
  <div class="state">
    <span class="lamp" aria-hidden="true"></span>
    <div class="read">
      <b>Operational</b>
      <span>All checks pass</span>
    </div>
  </div>
  <div class="hist">
    <div class="bars" aria-label="Last 24 checks: 3 degraded, 21 operational">${checks.map((c) => `<i class="${c}"></i>`).join('')}</div>
    <div class="axis"><span>2 h ago</span><span>Now</span></div>
  </div>
  <p class="last">Slow responses from 13:10 to 13:25, resolved</p>
  <div class="foot">
    <span>Checked 12 s ago</span>
    <button type="button" class="retry">Check again</button>
  </div>
</div>`;
})();
