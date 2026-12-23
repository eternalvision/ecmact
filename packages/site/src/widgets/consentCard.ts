import { computed, defineWidget, effect, signal, tags, untracked, type Signal } from 'ecmact';
import { card, cardCss } from '@site/widgets/card';
import { action, controlsCss, switchControl } from '@site/widgets/controls';
import { fontFamily, useFonts, widgetCss } from '@site/widgets/kit';
import { wordAttributes } from '@site/widgets/words';

const { div, p, span } = tags;

/** The default words of the widget, by the name of the attribute (S08, PL8). Each is the default of its row. */
const wordDefaults = {
  'top-label': 'consent-card',
  stamp: 'GDPR',
  heading: 'Only the cookies we really need.',
  'locked-text': 'always on',
  cta: 'Save my choice',
  'done-text': 'Saved',
};

/** One category of the card: the id the event reports, its name, whether it is always on and whether it starts on. */
export interface Category {
  /** The id that `save` reports the choice under. */
  id: string;
  /** The name of the category, drawn beside its switch. */
  label: string;
  /** Whether it is always on and cannot be turned off. */
  locked: boolean;
  /** Whether it starts on. A locked category is on in any case. */
  on: boolean;
}

/**
 * The three categories of the study (D202): what shows while the host page gives none.
 */
const sampleData = {
  categories: [
    { id: 'essential', label: 'Essential', locked: true, on: true },
    { id: 'analytics', label: 'Analytics', locked: false, on: false },
    { id: 'marketing', label: 'Marketing', locked: false, on: false },
  ] satisfies Category[],
};

/** The most categories that the card holds in its height, with the text spacing of WCAG 1.4.12 raised (L04). */
export const mostCategories = 3;

/**
 * Reads one category of the attribute `categories`.
 *
 * @param item - The item of the list.
 * @returns The category, or `undefined` when it has no id or no name.
 */
const readCategory = (item: unknown): Category | undefined => {
  if (typeof item !== 'object' || item === null) return undefined;
  const { id, label, locked, on } = item as Record<string, unknown>;
  if (typeof id !== 'string' || id.trim() === '') return undefined;
  if (typeof label !== 'string' || label.trim() === '') return undefined;
  return { id: id.trim(), label: label.trim(), locked: locked === true, on: on === true };
};

/**
 * Reads the attribute `categories` (AC-06): a JSON list of one to three `{ id, label, locked, on }`, each id once. A
 * list that is not whole (a category with no id, a repeated id, four categories) is no list: the card shows the three
 * categories of the study, not a part of the list.
 *
 * @param value - The value of the attribute.
 * @returns The categories, or `undefined`.
 */
export const readCategories = (value: string) => {
  if (value.trim() === '') return undefined;
  let data: unknown;
  try {
    data = JSON.parse(value);
  } catch {
    return undefined;
  }
  if (!Array.isArray(data) || data.length === 0 || data.length > mostCategories) return undefined;
  const list = data.map(readCategory);
  if (!list.every((category) => category !== undefined)) return undefined;
  const ids = new Set(list.map((category) => category.id));
  return ids.size === list.length ? list : undefined;
};

const face = `var(--w-font, '${fontFamily('courier-prime')}', 'Courier Prime', ui-monospace, Menlo, monospace)`;

const css = `
  .card { position: relative; gap: 0; padding: 26px; border-radius: var(--w-radius, 10px); background: var(--w-bg, #D9B98B); color: var(--w-fg, #3B2410); box-shadow: var(--w-shadow, 0 34px 60px -24px #3a2a1a66, 0 10px 20px -10px #0000002e); font-family: ${face}; line-height: normal; }
  .label.clamp { display: block; height: 40px; padding-inline-end: 52px; font-size: 15px; font-weight: 400; letter-spacing: normal; line-height: 42px; text-transform: none; text-overflow: ellipsis; white-space: nowrap; opacity: 1; }
  .body { display: contents; }
  .stamp { position: absolute; top: 26px; right: 26px; box-sizing: border-box; display: grid; place-items: center; width: 40px; height: 40px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; border: 2px dashed currentColor; border-radius: 4px; font-size: 10px; line-height: normal; transform: rotate(6deg); pointer-events: none; }
  .heading { margin: 0; font-size: 21px; font-weight: 700; line-height: 1.15; }
  .heading.clamp { -webkit-line-clamp: 3; line-clamp: 3; }
  .rows, .cta { flex: none; }
  .switches { display: flex; flex-direction: column; gap: 6px; }
  .c-switch { position: relative; gap: 0; min-height: 44px; margin: -3.5px 0; padding: 0 0 1px; font-size: 14px; line-height: normal; }
  .c-switch::after { content: ''; position: absolute; inset: auto 0 3.5px 0; border-bottom: 1px dashed #3b241066; }
  .c-switch span { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; line-clamp: 2; min-width: 0; overflow: hidden; overflow-wrap: anywhere; }
  .c-switch i { box-sizing: border-box; }
  @media (prefers-reduced-motion: no-preference) { .c-switch i::after { transition: left 0.2s; } }
  .c-switch[aria-disabled='true'] { cursor: not-allowed; }
  .c-switch[aria-disabled='true'] i { border-style: solid; opacity: 0.6; }
  .c-switch[aria-checked='true'] i { background: var(--w-accent, #3B2410); border-color: var(--w-accent, #3B2410); color: var(--w-on-accent, #D9B98B); }
  .cta .c-btn { display: block; width: 100%; min-height: 44px; padding: 2px 12px 0; border: 0; border-radius: 999px; background: var(--w-accent, #3B2410); color: var(--w-on-accent, #F4E7D2); font-size: 15px; font-weight: 700; line-height: 42px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .card .c-switch:focus-visible, .card .c-btn:focus-visible { outline-color: var(--w-focus, var(--w-accent, #3B2410)); }
  .c-vh { position: absolute; width: 1px; height: 1px; margin: -1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
`;

/**
 * Registers `<consent-card>`: a card with an own look that has one switch for each category of cookies and one action
 * that saves the choice. A switch is a `button` with `role="switch"` and its whole row is the target. A locked switch
 * can be focused, is announced as on and unavailable, and its name says that it is always on. The stamp stands where
 * the board draws it, in the top right of the card (D232). It is an interface and not a record of
 * consent: the choices leave in the event only, and nothing is stored, logged or sent (B07).
 * Attributes: `categories` (a JSON list of one to three `{ id, label, locked, on }` with an id each; anything else
 * shows the three categories of the study) and the words of the table of defaults (`top-label`, `stamp`, `heading`,
 * `locked-text`, `cta`, `done-text`).
 * Events: `save`, with `{ choices }`, an object that holds true or false under the id of each category, when the
 * action is pressed.
 * Custom properties: `--w-bg`, `--w-fg`, `--w-accent`, `--w-on-accent`, `--w-font`, `--w-radius`, `--w-shadow`.
 *
 * @returns The registered element class.
 */
export const defineConsentCard = () =>
  defineWidget(
    'consent-card',
    ({ props, emit }) => {
      useFonts(['courier-prime']);
      const saved = signal(false);
      const heading = computed(() => props.heading);
      const categories = computed(() => readCategories(props.categories) ?? sampleData.categories);
      const states = computed(() =>
        categories.value.map((category) => signal(category.locked || category.on)),
      );
      // a changed switch takes back "saved": the choice on the card is no longer the one that was sent.
      effect(() => {
        states.value.forEach((state) => state.value);
        untracked(() => (saved.value = false));
      });
      /** Sends the choices, which are the ones on the card now. */
      const save = () => {
        const choices = Object.fromEntries(
          categories.peek().map((category, at) => [category.id, states.peek()[at]?.peek()]),
        );
        saved.value = true;
        emit('save', { choices });
      };
      // one button for good: saving changes its words and not the node, so the focus stays on it.
      const send = action({ label: props.cta, onpress: save });
      effect(() => {
        const text = saved.value ? props.doneText : props.cta;
        send.textContent = text;
        send.title = text;
      });
      const shell = card(
        () => props.topLabel,
        [
          p({ class: 'heading clamp', title: heading }, heading),
          div({ class: 'rows' }, () =>
            div(
              { class: 'switches' },
              categories.value.map((category, at) => {
                const name = category.locked
                  ? `${category.label} (${props.lockedText})`
                  : category.label;
                const control = switchControl({
                  name,
                  checked: states.value[at] as Signal<boolean>,
                  locked: category.locked,
                  lockedName: name,
                });
                // a long name is cut at two lines and stays whole here (L06).
                (control.firstElementChild as HTMLElement).title = name;
                return control;
              }),
            ),
          ),
          div(
            { class: 'cta' },
            send,
            span({ class: 'c-vh', role: 'status' }, () => (saved.value ? props.doneText : '')),
          ),
        ],
      );
      // the stamp is the card's, not of its body: it stands in the row of the label, as the board draws it.
      const stamp = computed(() => props.stamp);
      shell.append(span({ class: 'stamp', title: stamp }, stamp));
      return shell;
    },
    {
      attributes: { categories: '', ...wordAttributes(wordDefaults) },
      css: widgetCss(cardCss + controlsCss + css),
    },
  );
