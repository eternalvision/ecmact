// <mail-slip>: an ultramarine envelope whose flap folds open and shut over a lemon
// letter. A Clarendon headline on the letter, a wobbly hand-cut button. Demo only.
(() => {
  WIDGET_FONTS.add('Besley:ital,wght@0,400;0,600;0,800;1,400');
  LOOKS['mail-slip'] = () => `<div class="wg wg-mail-slip" data-look="mail-slip">
  <div class="env">
    <i class="flap" aria-hidden="true"></i>
    <div class="letter">
      <h4>One letter when a release lands</h4>
      <p>Release notes and nothing else. Leave with one click.</p>
      <span class="stamp" aria-hidden="true"><i></i></span>
    </div>
    <form class="slot" onsubmit="return false">
      <input type="email" aria-label="Email address" placeholder="you@example.com" />
      <button type="submit">Subscribe</button>
    </form>
    <p class="note">Demo only. No email is sent.</p>
  </div>
</div>`;
})();
