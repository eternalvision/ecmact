import { computed, defineWidget, effect, signal, tags, untracked } from 'ecmact';
import { clamp, prevNext } from '@site/widgets/controls';
import { editorialCss, useEditorial } from '@site/widgets/editorial';
import { widgetCss } from '@site/widgets/kit';
import { say, wordAttributes } from '@site/widgets/words';

const { div, p, slot } = tags;

/** The default words of the widget, by the name of the attribute (S08, PL8). Each is the default of its row. */
const wordDefaults = {
  label: 'Photo stack',
  'count-text': '{n} / {total}',
  'placeholder-text': 'photos are colour placeholders',
  'prev-name': 'Previous photo',
  'next-name': 'Next photo',
};

/** The name of the slot of the pictures, which the page writes in `slot`. It is no word of the widget. */
const slots = ['photo'] as const;

/** The left-to-right mark. */
const mark = '\u200E';

/** The three colour fields that stand in for pictures, with the titles of the board. */
const sampleData = [
  {
    title: 'Cottage',
    ground: 'linear-gradient(180deg,#9FB7C9 0%,#D9E2E6 38%,#3E5C4C 39%,#5F7A52 70%,#8A9A6A 100%)',
  },
  {
    title: 'Coast',
    ground: 'linear-gradient(180deg,#B9C7D1 0%,#E7DCC6 45%,#2E4A5C 46%,#1D3442 100%)',
  },
  {
    title: 'Cliffs',
    ground: 'linear-gradient(180deg,#C9D3DA 0%,#8FA3B0 40%,#4B5A3E 41%,#6B5B3E 100%)',
  },
];

/** The places of the three pictures of the board that are seen, from the top one down: left, top and angle. */
const places = [
  [120, 40, -4],
  [30, 90, -11],
  [220, 110, 8],
] as const;

/** The width that the places of the board take; a narrower widget draws them smaller by this. */
const stageWidth = 470;

/**
 * Reads the attribute `index`: the picture on top, from 0. Anything that is not a whole number is the first.
 *
 * @param value - The value of the attribute.
 * @returns The index, not below 0.
 */
export const readIndex = (value: string) => {
  const parsed = value.trim() === '' ? NaN : Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : 0;
};

/**
 * Reads the title of a picture of the host page: its `data-title`, else its alternative text.
 *
 * @param picture - The element.
 * @returns The title, or an empty text.
 */
export const titleOfPicture = (picture: Element) =>
  (
    picture.getAttribute('data-title') ||
    picture.getAttribute('alt') ||
    picture.getAttribute('aria-label') ||
    ''
  ).trim();

/** The rules that put a picture or a field in its place; `name` is the selector of the place. */
const placed = places
  .map(([left, top, angle], at) => {
    const scale = at === 0 ? '' : ' scale(0.92)';
    return `::slotted([data-photo-place="${at}"]), .field[data-photo-place="${at}"] { left: calc(${left} * var(--u)) !important; top: calc(${top} * var(--u)) !important; z-index: ${3 - at}; transform: rotate(${angle}deg)${scale} !important; }`;
  })
  .join('\n');

const css = `
  :host { min-width: 0; }
  .ed { line-height: normal; }
  .box { container-type: inline-size; contain-intrinsic-inline-size: 470px; display: flex; flex-direction: column; gap: 18px; }
  .stage { --u: min(1px, calc(100cqw / ${stageWidth})); position: relative; height: calc(300 * var(--u)); direction: ltr; }
  ::slotted(*), .field { position: absolute !important; box-sizing: content-box !important; width: calc(220 * var(--u)) !important; height: calc(160 * var(--u)) !important; min-width: 0 !important; max-width: none !important; min-height: 0 !important; max-height: none !important; margin: 0 !important; padding: 0 !important; border: calc(6 * var(--u)) solid #F4EFE6 !important; object-fit: cover !important; box-shadow: 0 calc(24 * var(--u)) calc(40 * var(--u)) calc(-16 * var(--u)) #000c; }
  ::slotted(:not([data-photo-place])), ::slotted([data-photo-place="rest"]) { left: calc(120 * var(--u)) !important; top: calc(40 * var(--u)) !important; visibility: hidden !important; opacity: 0 !important; }
  ${placed}
  @media (prefers-reduced-motion: no-preference) {
    ::slotted(*), .field { transition: transform 0.5s cubic-bezier(0.2, 0.8, 0.2, 1), left 0.5s cubic-bezier(0.2, 0.8, 0.2, 1), top 0.5s cubic-bezier(0.2, 0.8, 0.2, 1), opacity 0.5s; }
  }
  .row { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 12px; }
  .title { flex: 0 1 auto; min-width: 0; font-size: 24px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  /* left goes to the left on every page, as the stage and the arrow keys do */
  .c-prev { display: flex; gap: 10px; direction: ltr; }
  /* on a narrow box the buttons are their target alone, so that the title stays beside them. */
  @container (max-width: 300px) { .c-prev .ed-button { width: 44px; padding: 0; } }
  .c-vh { position: absolute; width: 1px; height: 1px; margin: -1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
`;

/**
 * Registers `<photo-stack>`: the pictures that the host page puts into the slot `photo`, thrown on a table, with the
 * title of the top one, its place in the stack and two buttons that bring the previous and the next to the top,
 * wrapping around; Left and Right do the same while the focus is in the widget. The pictures stay the host page's own
 * elements: the widget only marks each with `data-photo-place` and never copies one (B05). Without pictures it shows three
 * colour fields and says so. A picture without a title is announced by its place only.
 * Attributes: `index` (0, held to the stack) and the words of the table of defaults (`label`, `count-text`,
 * `placeholder-text`, `prev-name`, `next-name`).
 * Events: `change`, with `{ index }`, when the visitor steps.
 * Custom properties: `--w-bg`, `--w-fg`, `--w-font`, `--w-display`, `--w-radius`, `--w-focus`.
 *
 * @returns The registered element class.
 */
export const definePhotoStack = () =>
  defineWidget(
    'photo-stack',
    ({ host, props, emit }) => {
      useEditorial();
      /**
       * Finds the pictures of the host page that are in the slot.
       *
       * @returns The elements, in order.
       */
      const read = () =>
        [...host.children].filter((child) => child.getAttribute('slot') === slots[0]);
      const pictures = signal(read());
      const count = computed(() => pictures.value.length || sampleData.length);
      const index = signal(0);
      let wanted = 0;
      let asked: string | undefined;
      let settled = 0;
      effect(() => {
        const total = count.value;
        const attribute = props.index;
        untracked(() => {
          if (attribute !== asked) {
            asked = attribute;
            wanted = readIndex(attribute);
          }
          settled = clamp(wanted, 0, total - 1);
          index.value = settled;
        });
      });
      effect(() => {
        const at = index.value;
        untracked(() => {
          if (at === settled) return;
          settled = at;
          wanted = at;
          emit('change', { index: at });
        });
      });

      /**
       * Says the title of a picture or of a field.
       *
       * @param at - Its index.
       * @returns The title, or an empty text.
       */
      const titleAt = (at: number) => {
        const picture = pictures.value[at];
        if (picture) return titleOfPicture(picture);
        return (sampleData[at] as (typeof sampleData)[number]).title;
      };
      /**
       * Says the place of a picture in the stack.
       *
       * @param at - Its index.
       * @returns Such as "2 / 3".
       */
      const placeAt = (at: number) => say(props.countText, { n: at + 1, total: count.value });

      /**
       * Names the place of the picture at an index: 0 on top, then down the stack, or `rest` for one not seen.
       *
       * @param at - The index.
       * @param top - The index on top.
       * @param total - How many there are.
       * @returns The value of `data-photo-place`.
       */
      const placeOf = (at: number, top: number, total: number) => {
        const down = (at - top + total) % total;
        return down < places.length ? String(down) : 'rest';
      };

      const nav = computed(() =>
        prevNext({
          name: props.label,
          prevName: props.prevName,
          nextName: props.nextName,
          prevMark: '←',
          nextMark: '→',
          buttonClass: 'ed-button',
          count,
          index,
          /**
           * Says the title of a picture and its place.
           *
           * @param at - Its index.
           * @returns Such as "Coast, 2 / 3".
           */
          titleOf: (at) => [titleAt(at), placeAt(at)].filter((part) => part !== '').join(', '),
        }),
      );

      let marked: Element[] = [];
      // the pictures are the page's own: a removed widget takes its marks off them.
      effect(() => () => {
        marked.forEach((item) => item.removeAttribute('data-photo-place'));
      });
      effect(() => {
        const list = pictures.value;
        const top = index.value;
        const root = host.getRootNode() as Document | ShadowRoot;
        const held = list.findIndex((item) => item.contains(root.activeElement));
        marked
          .filter((item) => !list.includes(item))
          .forEach((item) => item.removeAttribute('data-photo-place'));
        marked = list;
        list.forEach((item, at) =>
          item.setAttribute('data-photo-place', placeOf(at, top, list.length)),
        );
        // a picture that goes out of sight loses the focus: the one on top takes it, or the next button.
        if (held < 0 || placeOf(held, top, list.length) !== 'rest') return;
        const next = list[top] as HTMLElement;
        next.focus({ preventScroll: true });
        if (root.activeElement !== next)
          untracked(() => nav.value)
            .querySelectorAll('button')[1]
            ?.focus();
      });

      // the three fields stay the same elements, so that they move as pictures do.
      const colours = sampleData.map((field) => {
        const element = div({ class: 'field', 'aria-hidden': 'true' });
        element.style.background = field.ground;
        return element;
      });
      const fields = div({ class: 'fields' });
      effect(() => {
        const top = index.value;
        colours.forEach((element, at) =>
          element.setAttribute('data-photo-place', placeOf(at, top, colours.length)),
        );
        const wanted = pictures.value.length > 0 ? 0 : colours.length;
        if (fields.childElementCount !== wanted)
          fields.replaceChildren(...colours.slice(0, wanted));
      });

      return div(
        { class: 'ed' },
        div(
          { class: 'box' },
          div(
            {
              class: 'stage',
              /**
               * Moves with the arrow keys from a picture that takes the focus.
               *
               * @param event - The keyboard event.
               */
              onkeydown: (event: KeyboardEvent) => {
                if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
                // with a modifier the arrows are the browser's own, such as back a page
                if (event.altKey || event.ctrlKey || event.metaKey) return;
                event.preventDefault();
                const [back, on] = nav.peek().querySelectorAll('button');
                (event.key === 'ArrowLeft' ? back : on)?.click();
              },
            },
            fields,
            slot({
              name: slots[0],
              /** Reads the pictures again. */
              onslotchange: () => {
                pictures.value = read();
              },
            }),
          ),
          div(
            { class: 'row' },
            () => {
              const title = titleAt(index.value);
              return p({ class: 'ed-display title', title }, title);
            },
            () => nav.value,
          ),
          p({ class: 'ed-note' }, () => {
            // the marks keep "1 / 3" from turning round on a right-to-left page, in one run of text
            const place = `${mark}${placeAt(index.value)}${mark}`;
            return pictures.value.length === 0 ? `${place} · ${props.placeholderText}` : place;
          }),
        ),
      );
    },
    {
      attributes: { index: '0', ...wordAttributes(wordDefaults) },
      css: widgetCss(editorialCss + css),
    },
  );
