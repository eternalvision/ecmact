// <now-playing>: frames the owner's own Spotify player (a sandboxed /embed
// page) without touching what is inside. One idea: the player sits in a
// glass bezel under a night sky with a low moon, and a round badge holds four
// quiet equalizer bars that only move while the player is live.
(() => {
  WIDGET_FONTS.add('Jost:wght@400;500;600');
  const player = (st) =>
    st === 'live'
      ? '<iframe src="https://spotify-widget.eternalvision.cc/embed" width="320" height="506" sandbox="allow-scripts allow-same-origin allow-popups" loading="lazy" title="Spotify player"></iframe>'
      : '<div class="idle"><span>Not playing</span><i aria-hidden="true"></i></div>';
  LOOKS['now-playing'] = (st) =>
    `<div class="wg wg-now-playing${st === 'live' ? ' is-live' : ''}" data-look="now-playing">
      <header>
        <span class="badge" aria-hidden="true"><i></i><i></i><i></i><i></i></span>
        <span class="hd"><b>Now playing</b><small>${st === 'live' ? 'Live from Spotify' : 'Sample until the player loads'}</small></span>
      </header>
      <div class="bezel">${player(st)}</div>
      ${flag(st)}
    </div>`;
})();
