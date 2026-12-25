import { computed, defineWidget, effect, signal, tags } from 'ecmact';
import { brand } from '@site/lib/brand';
import {
  brutalCss,
  brutalFace,
  brutalInk,
  brutalLoud,
  brutalMono,
  useBrutal,
} from '@site/widgets/brutal';
import { card, cardCss } from '@site/widgets/card';
import { controlsCss, copyAction } from '@site/widgets/controls';
import { safeHref, svg, widgetCss } from '@site/widgets/kit';
import { qrCode, type QrCode } from '@site/widgets/qrCode';
import { say, wordAttributes } from '@site/widgets/words';

const { div, p, slot, span } = tags;

/** The default words of the widget, by the name of the attribute (S08, PL8). Each is the default of its row. */
const wordDefaults = {
  'top-label': 'QR-SHARE',
  'copy-label': 'COPY',
  'copied-label': 'COPIED ✓',
  'code-name': 'QR code of {href}',
  'address-name': 'Address',
  'manual-text': 'SELECT AND COPY THE ADDRESS',
  'long-text': 'TOO LONG FOR A CODE',
};

/**
 * The longest address, in bytes of UTF-8, that is drawn as a code (R05). `scan.mjs` proved the module of this length at
 * a card of 240 pixels and one device pixel per pixel (`measure/us3.2-record.md`); a longer address gets no code.
 */
export const longestAddress = 119;

/** The side of the white square of the code inside its black frame, in pixels, as the board draws it. */
const codeSide = 196;

/**
 * The height of the frame: the board lays its 21 rows of square cells in a grid, whose rounding makes the frame a fifth
 * of a pixel taller than it is wide, and the card keeps it so that its parts stand where the board puts them.
 */
const codeHeight = codeSide + 6.203125;

/** The ground around the modules, in modules (R02). */
const ground = 4;

/** The white outline of the plate, in pixels, as the board draws it; it lies inside the modules that the plate takes. */
const outline = 3;

/** The smallest side of the mark, in pixels (R03). */
const smallestMark = 16;

/** The share of the black plate that the board gives the mark. */
const markShare = 0.76;

/**
 * Reads the attribute `href` into the address that the card shares (R09). An address with a scheme or a host of its own
 * must pass `safeHref`; a relative one is resolved against the base address of the document. An empty or refused
 * attribute counts as missing, and the address of the page is used.
 *
 * @param value - The value of the attribute.
 * @returns The resolved address.
 */
export const readAddress = (value: string) => {
  const text = value.trim();
  const here = location.href;
  if (text === '') return here;
  // eslint-disable-next-line no-control-regex
  if (/[\u0000-\u001f\u007f]/.test(text)) return here;
  try {
    if (/^[a-z][a-z0-9+.-]*:|^[/\\]{2}|^\/\\/i.test(text)) {
      const checked = safeHref(text);
      return checked === undefined ? here : new URL(checked).href;
    }
    const url = new URL(text, document.baseURI);
    return /^https?:$/.test(url.protocol) ? url.href : here;
  } catch {
    return here;
  }
};

/**
 * Draws the signal fan from the geometry of `lib/brand.ts`. The plate draws it at 16 to 23 pixels, the sizes for which
 * that file gives the stroke of its tile.
 *
 * @param size - The side of the drawing in pixels.
 * @returns The mark.
 */
const fan = (size: number) => {
  const shapes = svg(
    'g',
    { class: 'fill' },
    ...brand.bars.map((bar) =>
      svg('rect', Object.fromEntries(Object.entries(bar).map(([name, v]) => [name, String(v)]))),
    ),
    ...brand.nodes.map((node) =>
      svg('circle', { cx: String(node.cx), cy: String(node.cy), r: String(node.r) }),
    ),
  );
  const ring = svg('circle', {
    class: 'ring',
    cx: String(brand.ring.cx),
    cy: String(brand.ring.cy),
    r: String(brand.ring.r),
    'stroke-width': String(brand.ringStroke.tile),
  });
  return svg(
    'svg',
    { viewBox: `0 0 ${brand.height} ${brand.height}`, width: String(size), height: String(size) },
    shapes,
    ring,
  );
};

/**
 * Draws the modules of a code on their ground.
 *
 * @param code - The code.
 * @returns The drawing.
 */
const modulesOf = (code: QrCode) => {
  const side = code.modules.length + 2 * ground;
  const path = code.modules
    .map((row, y) => row.map((dark, x) => (dark ? `M${x} ${y}h1v1h-1z` : '')).join(''))
    .join('');
  const dark = svg('path', { d: path });
  return svg(
    'svg',
    {
      class: 'modules',
      viewBox: `${-ground} ${-ground} ${side} ${side}`,
      'aria-hidden': 'true',
    },
    dark,
  );
};

/**
 * Draws the plate with its mark in the middle of a code, where the code has room for it (PL10): the modules that the
 * encoder allows, all of them with the outline, and a mark of at least 16 pixels.
 *
 * @param code - The code.
 * @returns The plate, or `null` where the code has none.
 */
const plate = (code: QrCode) => {
  const side = (code.plate * codeSide) / (code.modules.length + 2 * ground);
  const black = side - 2 * outline;
  if (black < smallestMark) return null;
  const mark = Math.max(smallestMark, black * markShare);
  const place = slot(fan(mark));
  // set as a property, so that the name of the slot is not read as a word of the widget.
  place.name = 'mark';
  const box = span({ class: 'mark', style: { width: `${mark}px`, height: `${mark}px` } }, place);
  return span(
    { class: 'plate', 'aria-hidden': 'true', style: { width: `${side}px`, height: `${side}px` } },
    box,
  );
};

const ink = `var(--w-fg, ${brutalInk})`;
const paper = 'var(--w-bg, #FFFFFF)';
const accent = `var(--w-accent, ${brutalLoud})`;
const onAccent = `var(--w-on-accent, ${brutalInk})`;
/** The faces of the button: the one of the family, then the glyph that a Mac draws the check of the board with. */
const checkFace = brutalFace.replace("'Archivo Black', ", "'Archivo Black', 'Lucida Grande', ");

const css = `
  .card { gap: 0; padding: 0; line-height: normal; }
  .body { display: contents; }
  .slot { display: contents; }
  .card .label { flex: none; padding: 14px 22px; border-bottom: 3px solid ${ink}; background: ${accent}; color: ${onAccent}; font-size: 16px; line-height: 1; letter-spacing: normal; }
  .code { position: relative; flex: none; align-self: center; box-sizing: border-box; width: ${codeSide + 6}px; height: ${codeHeight}px; border: 3px solid ${ink}; background: ${paper}; box-shadow: 6px 6px 0 ${ink}; }
  @media (forced-colors: active) { .code:not(.long) { forced-color-adjust: none; } }
  .modules { display: block; width: 100%; height: 100%; fill: ${ink}; }
  .plate { position: absolute; top: 50%; left: 50%; transform: translate(-50%, -50%); box-sizing: border-box; display: grid; place-items: center; border: ${outline}px solid ${paper}; background: ${ink}; background-clip: padding-box; fill: ${accent}; color: ${accent}; }
  .mark { display: grid; grid-template: 100% / 100%; place-items: center; overflow: hidden; }
  .mark ::slotted(*) { max-width: 100%; max-height: 100%; object-fit: contain; }
  .mark .fill { fill: ${accent}; }
  .mark .ring { fill: none; stroke: ${accent}; }
  .long { display: grid; place-items: center; padding: 16px; overflow: hidden; overflow-wrap: anywhere; text-align: center; font: 700 14px/1.4 var(--w-font, ${brutalFace}); }
  .foot { position: relative; flex: none; display: flex; border-top: 3px solid ${ink}; }
  .addr { position: relative; flex: 1 1 0; min-width: 0; }
  .url { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; padding: 14px 12px; font: 700 12px/normal var(--w-font, ${brutalMono}); }
  .card .c-line { position: absolute; left: 0; top: 0; width: 0; min-height: 0; height: 0; padding: 0; border: 0; border-radius: 0; background: ${paper}; color: inherit; font: 700 12px/normal var(--w-font, ${brutalMono}); opacity: 0; pointer-events: none; }
  .foot:has([data-state='hand']) .c-line { width: 100%; height: 100%; padding: 0 12px; opacity: 1; pointer-events: auto; }
  .card .c-btn { flex: none; max-width: 60%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; min-width: 44px; min-height: 44px; padding: 0 14px; border: 0; border-left: 3px solid ${ink}; border-radius: var(--w-control-radius, 0); background: ${ink}; color: ${paper}; font: 400 13px/1 var(--w-font, ${checkFace}); }
  .card .c-btn:focus-visible { outline: 3px solid var(--w-focus, ${accent}); outline-offset: -6px; }
  .card .c-line:focus-visible { outline: 3px solid var(--w-focus, ${ink}); outline-offset: -5px; }
  .c-hint { position: absolute; bottom: calc(100% + 4px); left: 0; width: 100%; margin: 0; text-align: center; font-size: 11px; font-weight: 700; line-height: 1.2; overflow-wrap: anywhere; background: ${paper}; }
  .c-hint:not([data-state='hand']) { width: 1px; height: 1px; margin: -1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
`;

/**
 * Registers `<qr-share>`: a card of the brutal family with a code of an address that a phone scans, the signal fan on a
 * plate in the middle, and the address with a button that copies it, as the board card draws it. The plate is drawn only
 * where the correction of the code can do without what it hides and the mark keeps 16 pixels (R03, R07). An address
 * longer than `longestAddress` bytes of UTF-8 gets no code; the card keeps the address and the button. When the
 * clipboard refuses or is missing, the address is selected and one line says to copy it by hand. Without `href`, or
 * with a relative one, the card follows `popstate`, `hashchange` and the Navigation API; where the browser has no
 * Navigation API, a `pushState` of the page is not seen.
 * Attributes: `href` (empty or refused: the address of the page; a relative one is resolved), `label` (empty: the
 * address without its scheme), `mark` (`none` draws no plate) and the words of the table of defaults.
 * Slot: `mark`, a mark of the host page on the plate.
 * Events: `copy`, with `{ href }`, after the address was put on the clipboard.
 * Custom properties: `--w-bg`, `--w-fg`, `--w-accent`, `--w-on-accent`, `--w-font`, `--w-radius`, `--w-shadow`,
 * `--w-focus`. The code needs dark modules on a light ground.
 *
 * @returns The registered element class.
 */
export const defineQrShare = () =>
  defineWidget(
    'qr-share',
    ({ props, emit }) => {
      useBrutal();
      // the address of the page changes without a reload where the page routes itself.
      const here = signal(location.href);
      effect(() => {
        /** Reads the address of the page again. */
        const read = () => {
          here.value = location.href;
        };
        const sources: [EventTarget | undefined, string][] = [
          [window, 'popstate'],
          [window, 'hashchange'],
          [(window as { navigation?: EventTarget }).navigation, 'currententrychange'],
        ];
        sources.forEach(([target, type]) => target?.addEventListener(type, read));
        return () => sources.forEach(([target, type]) => target?.removeEventListener(type, read));
      });
      const address = computed(() => {
        // read for its changes: an empty or relative `href` follows the page.
        void here.value;
        return readAddress(props.href);
      });
      // an address that passes the limit always has a code: the limit is at most the capacity of size 10.
      const code = computed(() =>
        new TextEncoder().encode(address.value).length > longestAddress
          ? undefined
          : (qrCode(address.value) as QrCode),
      );
      /**
       * Draws the code, or the line that says why there is none.
       *
       * @returns The box.
       */
      const picture = () => {
        const made = code.value;
        if (made === undefined) return p({ class: 'code long' }, () => props.longText);
        return div(
          {
            class: 'code',
            role: 'img',
            /**
             * Says what the picture is a code of.
             *
             * @returns The accessible name.
             */
            'aria-label': () => say(props.codeName, { href: address.value }),
          },
          modulesOf(made),
          () => (props.mark === 'none' ? null : plate(made)),
        );
      };
      const action = copyAction({
        text: address,
        lineName: computed(() => props.addressName),
        label: computed(() => props.copyLabel),
        copiedText: computed(() => props.copiedLabel),
        handText: computed(() => props.manualText),
        /**
         * Tells the page which address was copied.
         *
         * @param copied - The address.
         */
        oncopied: (copied) => {
          emit('copy', { href: copied });
        },
      });
      const [line, press, hint] = [...action.children] as [HTMLInputElement, Element, Element];
      // the line holds the whole address for a copy by hand; it is reached by the refusal, not by Tab.
      line.tabIndex = -1;
      // an address reads from the left on a page written from the right too.
      line.dir = 'ltr';
      /** The text of the address line: the label, or the address without its scheme. */
      const shown = computed(
        () => props.label || address.value.replace(/^[a-z][a-z0-9+.-]*:\/\//i, ''),
      );
      /**
       * Says in which direction the line reads: an address from the left, a label as its own text does.
       *
       * @returns The direction.
       */
      const direction = () => (props.label ? 'auto' : 'ltr');
      const face = card(
        () => props.topLabel,
        [
          div({ class: 'slot' }, picture),
          div(
            { class: 'foot' },
            div(
              { class: 'addr' },
              // the text may be shortened, so its title holds it whole (L06).
              span({ class: 'url', title: shown, dir: direction }, shown),
              line,
            ),
            press,
            hint,
          ),
        ],
      );
      // the `copy` of the browser is composed and would reach the listeners of the `copy` of the widget.
      face.addEventListener('copy', (event) => event.stopPropagation());
      return face;
    },
    {
      attributes: {
        href: '',
        label: '',
        mark: 'ecmact',
        ...wordAttributes(wordDefaults),
      },
      css: widgetCss(cardCss + brutalCss + controlsCss + css),
    },
  );
