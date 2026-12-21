/*
 * The fixture elements of the session stage (US1.4): a box with a button and a field inside an open shadow root, a
 * box that follows the pointer itself, a box that opens a list upward and a box with a region that scrolls inside an
 * open shadow root. Plain elements, so that the stage is tried against what a widget can do.
 */

const base = `<style>:host{display:block;width:260px;height:360px}
.c{box-sizing:border-box;width:100%;height:100%;display:flex;flex-direction:column;justify-content:space-between;
padding:20px;border-radius:24px;background:var(--bg,#ffffff);color:var(--fg,#18140f);font:15px/1.4 system-ui}
button,input{font:inherit;min-height:44px;box-sizing:border-box;max-width:100%}
button:focus-visible,input:focus-visible,[tabindex]:focus-visible{outline:3px solid #2f7a58;outline-offset:2px}</style>`;

const make = (html, wire) =>
  class extends globalThis.HTMLElement {
    constructor() {
      super();
      const root = this.attachShadow({ mode: 'open' });
      root.innerHTML = `${base}<div class="c">${html}</div>`;
      wire?.(root, this);
    }
  };

export const fixtures = {
  'fx-controls': make(
    '<span>fx-controls</span><input aria-label="Name"><button type="button">Press</button>',
  ),
  'fx-follow': make(
    '<span>fx-follow</span><div id="area" tabindex="0" aria-label="Follow" style="height:200px;background:#2533d9;color:#fff;touch-action:none;border-radius:12px">0</div>',
    (root) => {
      const area = root.getElementById('area');
      area.addEventListener('pointerdown', (event) => area.setPointerCapture(event.pointerId));
      area.addEventListener('pointermove', (event) => {
        if (area.hasPointerCapture(event.pointerId))
          area.textContent = String(Math.round(event.clientX));
      });
    },
  ),
  'fx-list': make(
    '<span>fx-list</span><div style="position:relative"><ul hidden style="position:absolute;bottom:52px;left:0;right:0;margin:0;padding:8px 20px;background:#18140f;color:#f1f0ec;border-radius:12px;z-index:3">' +
      '<li>one</li><li>two</li><li>three</li><li>four</li><li>five</li></ul><button type="button">Open list</button></div>',
    (root) =>
      root.querySelector('button').addEventListener('click', () => {
        root.querySelector('ul').hidden = !root.querySelector('ul').hidden;
      }),
  ),
  'fx-scroll': make(
    '<span>fx-scroll</span><div id="region" tabindex="0" aria-label="Region" style="height:200px;overflow:auto;border:1px solid #999;border-radius:12px;padding:0 12px">' +
      Array.from({ length: 30 }, (_, i) => `<p>line ${i + 1}</p>`).join('') +
      '</div>',
  ),
};

/** A card of one ground and nothing else, for the contrast of the grip and of the panels over it. */
const ground = (color) =>
  class extends globalThis.HTMLElement {
    constructor() {
      super();
      this.attachShadow({ mode: 'open' }).innerHTML =
        `<style>:host{display:block;width:260px;height:360px;border-radius:18px;background:${color}}</style>`;
    }
  };

/** The darkest and the lightest ground, by tag. */
export const grounds = { 'fx-dark': '#05080a', 'fx-light': '#ffffff' };

/** The elements of the two grounds, by tag. */
export const groundElements = Object.fromEntries(
  Object.entries(grounds).map(([tag, color]) => [tag, ground(color)]),
);
