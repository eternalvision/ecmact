import {
  computed,
  each,
  effect,
  signal,
  untracked,
  tags,
  type ReadonlySignal,
  type Signal,
} from 'ecmact';
import { announcer, moveIndex, safeHref } from '@site/widgets/kit';

const { a, button, div, i, input, label, li, output, p, span, ul } = tags;

/**
 * The twelve control patterns of the set (section 7.4 of the specification, C01 to C16). Each one is an element that
 * the page draws itself, with the role, the keys and the spoken values of one ARIA pattern: nothing is a checkbox, a
 * radio, a select, a range track or any other control that the browser draws (the scan of `widgets.test.ts` holds
 * that). A pattern gets every name and every text from the caller, as text and never as markup, so a widget keeps its
 * words in its own record of defaults (S08). `controlsCss` holds the rules of the twelve; a widget puts it after
 * `widgetCss` and gives the classes colour through the custom properties it already reads.
 */

/** The side of a pointer target, in CSS pixels (C10). */
export const targetSize = 44;

/**
 * The rules of the patterns. Every target is at least 44 by 44 pixels, whatever is drawn inside it, and every focus
 * mark is a 3 pixel line in `--w-focus` (the accent when it is not set) kept off the edge, so that it keeps 3:1 on the
 * card and on a page that restyles the host (C15).
 */
export const controlsCss = `
  .c-btn, .c-seg button, .c-tabs [role='tab'], .c-step button, .c-switch, .c-prev button, .c-notice button,
  .c-pick > button, .c-opt {
    box-sizing: border-box; display: inline-flex; align-items: center; justify-content: center; min-width: ${targetSize}px; min-height: ${targetSize}px; margin: 0; cursor: pointer; text-decoration: none;
    font: inherit; color: inherit; text-align: center; -webkit-tap-highlight-color: transparent;
  }
  .c-btn, .c-seg button, .c-tabs [role='tab'], .c-step button, .c-prev button, .c-pick > button, .c-notice button {
    padding: 0 14px; border: 2px solid currentColor; border-radius: var(--w-control-radius, 12px); background: none;
  }
  [aria-disabled='true'] { cursor: default; }
  button[aria-disabled='true'] { border-style: dashed; }
  .c-switch[aria-disabled='true'] { border-style: none; }
  .c-switch[aria-disabled='true'] i { border-style: dashed; opacity: 0.7; }
  .c-seg, .c-tabs [role='tablist'], .c-step, .c-prev { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; }
  .c-seg [aria-checked='true'], .c-tabs [aria-selected='true'] { background: var(--w-accent, #2f7a58); color: var(--w-on-accent, #fff); border-color: var(--w-accent, #2f7a58); }
  .c-step output { min-width: 3ch; text-align: center; font-variant-numeric: tabular-nums; }
  .c-switch { display: flex; align-items: center; justify-content: space-between; gap: 12px; width: 100%; padding: 0; border: 0; background: none; text-align: start; }
  .c-switch i { position: relative; flex: none; width: 48px; height: 28px; border-radius: 14px; border: 2px solid currentColor; }
  .c-switch i::after { content: ''; position: absolute; top: 3px; left: 3px; width: 18px; height: 18px; border-radius: 50%; background: currentColor; }
  .c-switch[aria-checked='true'] i { background: var(--w-accent, #2f7a58); border-color: var(--w-accent, #2f7a58); color: var(--w-on-accent, #fff); }
  .c-switch[aria-checked='true'] i::after { left: 23px; }
  .c-slider { position: relative; box-sizing: border-box; display: block; width: 100%; min-height: ${targetSize}px; }
  .c-range { appearance: none; -webkit-appearance: none; position: absolute; inset: 0; z-index: 1; box-sizing: border-box; width: 100%; height: 100%; margin: 0; padding: 0; border: 0; border-radius: 14px; background: transparent; touch-action: pan-y; cursor: ew-resize; }
  .c-range::-webkit-slider-runnable-track { appearance: none; background: transparent; border: 0; }
  .c-range::-webkit-slider-thumb { appearance: none; width: 28px; height: 44px; background: transparent; border: 0; box-shadow: none; }
  .c-range::-moz-range-track { background: transparent; border: 0; }
  .c-range::-moz-range-thumb { width: 28px; height: 44px; background: transparent; border: 0; box-shadow: none; }
  .c-slider::before { pointer-events: none; content: ''; position: absolute; left: 0; right: 0; top: 50%; height: 4px; margin-top: -2px; border-radius: 2px; background: currentColor; opacity: 0.35; }
  .c-slider i { pointer-events: none; position: absolute; top: 50%; width: 28px; height: 28px; margin-block-start: -14px; margin-inline-start: -14px; border-radius: 50%; background: var(--w-accent, #2f7a58); box-shadow: 0 0 0 3px var(--w-bg, #fff); }
  .c-code { position: relative; display: flex; gap: 8px; min-height: ${targetSize}px; }
  .c-code input { outline: none; position: absolute; inset: 0; width: 100%; height: 100%; margin: 0; padding: 0; border: 0; opacity: 0; font-size: 16px; caret-color: transparent; }
  .c-code span { box-sizing: border-box; display: grid; place-items: center; flex: 1 1 0; min-width: 0; max-width: 56px; min-height: ${targetSize}px; border: 2px solid currentColor; border-radius: var(--w-control-radius, 12px); font-size: 22px; font-variant-numeric: tabular-nums; }
  .c-code:focus-within span.on { outline: 3px solid var(--w-focus, var(--w-accent, #2f7a58)); outline-offset: 2px; }
  .c-field { display: flex; flex-direction: column; gap: 6px; }
  .c-field input, .c-combo input { box-sizing: border-box; width: 100%; min-height: ${targetSize}px; padding: 0 14px; border: 2px solid currentColor; border-radius: var(--w-control-radius, 12px); background: none; color: inherit; font: inherit; }
  .c-field input[aria-invalid='true'] { border-style: dashed; }
  .c-error { margin: 0; font-size: 13px; min-height: 1.3em; }
  .c-combo, .c-pick { position: relative; }
  .c-list { position: absolute; z-index: 2; inset-inline: 0; margin: 4px 0 0; padding: 4px; list-style: none; max-height: 220px; overflow: auto; border: 2px solid currentColor; border-radius: var(--w-control-radius, 12px); background: var(--w-bg, #fff); color: var(--w-fg, #18140f); }
  .c-opt { display: flex; align-items: center; padding: 0 12px; border-radius: 8px; text-align: start; }
  .c-opt[aria-selected='true'] { background: var(--w-accent, #2f7a58); color: var(--w-on-accent, #fff); }
  .c-notice { display: flex; flex-direction: column; gap: 6px; }
  .c-note { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
  .c-copy { display: flex; flex-direction: column; gap: 8px; }
  .c-line { box-sizing: border-box; width: 100%; min-height: ${targetSize}px; padding: 0 14px; border: 2px solid currentColor; border-radius: var(--w-control-radius, 12px); background: none; color: inherit; font: inherit; font-family: var(--w-mono, inherit); font-size: 13px; }
  .c-hint { margin: 0; font-size: 13px; }
  .c-vh { position: absolute; width: 1px; height: 1px; margin: -1px; padding: 0; overflow: hidden; clip-path: inset(50%); white-space: nowrap; border: 0; }
  :is(.c-btn, .c-seg button, .c-tabs [role='tab'], .c-step button, .c-switch, .c-prev button, .c-notice button, .c-pick > button, .c-opt, .c-range, .c-notice, .c-field input, .c-combo input, .c-line, .c-list, .c-tabs [role='tabpanel']):focus-visible {
    outline: 3px solid var(--w-focus, var(--w-accent, #2f7a58)); outline-offset: 2px;
  }
`;

let counter = 0;

/**
 * Makes an id that no other control of the page has, for the attributes that point from one element to another.
 *
 * @param part - What the id is for.
 * @returns The id.
 */
const makeId = (part: string) => `c-${part}-${++counter}`;

/**
 * Keeps a value between two ends.
 *
 * @param value - The value.
 * @param min - The lower end.
 * @param max - The upper end.
 * @returns The value, or the end it passed.
 */
export const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

/**
 * Makes the one-line live region of a pattern, so that a changed value is spoken politely without moving focus.
 *
 * @param spoken - The text that the region holds.
 * @returns The element.
 */
const liveText = (spoken: ReadonlySignal<string>) =>
  span({ class: 'c-vh', role: 'status', 'aria-live': 'polite' }, spoken);

/** What the segmented choice needs. */
export interface SegmentedOptions {
  /** The accessible name of the group. */
  name: string;
  /** The words of the segments, in order. */
  options: string[];
  /** The index of the chosen segment. */
  index: Signal<number>;
}

/**
 * Segmented choice: a `radiogroup` of buttons with `role="radio"` and one Tab stop (the chosen segment). The arrows,
 * Home and End move and choose, and the chosen segment is announced by `aria-checked` (C02).
 *
 * @param options - The name, the segments and the signal that holds the choice.
 * @returns The group.
 */
export const segmented = ({ name, options, index }: SegmentedOptions) => {
  /**
   * Moves the choice by a key and puts the focus on the new segment.
   *
   * @param event - The keyboard event.
   */
  const onKey = (event: KeyboardEvent) => {
    const next = moveIndex(event.key, index.value, options.length);
    if (next === undefined) return;
    event.preventDefault();
    index.value = next;
    ((event.currentTarget as HTMLElement).children[next] as HTMLElement).focus();
  };
  return div(
    { class: 'c-seg', role: 'radiogroup', 'aria-label': name, onkeydown: onKey },
    options.map((text, at) =>
      button(
        {
          type: 'button',
          role: 'radio',
          'aria-checked': computed(() => String(index.value === at)),
          tabindex: computed(() => (index.value === at ? 0 : -1)),
          /**
           * Chooses this segment.
           */
          onclick: () => {
            index.value = at;
          },
        },
        text,
      ),
    ),
  );
};

/** One tab of the tabs pattern. */
export interface TabItem {
  /** The words on the tab. */
  label: string;
  /** What the panel shows while the tab is chosen. */
  panel: Node | string;
}

/** What the tabs need. */
export interface TabsOptions {
  /** The accessible name of the list of tabs; a signal follows a change of it. */
  name: string | ReadonlySignal<string>;
  /** The tabs, in order. */
  tabs: TabItem[];
  /** The index of the chosen tab. */
  index: Signal<number>;
}

/**
 * Tabs: a `tablist` of `tab` buttons and one `tabpanel` that names its tab. The arrows, Home and End move and choose
 * (C03); only the chosen tab is a Tab stop.
 *
 * @param options - The name, the tabs and the signal that holds the choice.
 * @returns The element that holds both.
 */
export const tabs = ({ name, tabs: items, index }: TabsOptions) => {
  const key = makeId('tabs');
  /**
   * Moves the choice by a key and puts the focus on the new tab.
   *
   * @param event - The keyboard event.
   */
  const onKey = (event: KeyboardEvent) => {
    const next = moveIndex(event.key, index.value, items.length);
    if (next === undefined) return;
    event.preventDefault();
    index.value = next;
    ((event.currentTarget as HTMLElement).children[next] as HTMLElement).focus();
  };
  return div(
    { class: 'c-tabs' },
    div(
      { role: 'tablist', 'aria-label': name, onkeydown: onKey },
      items.map((item, at) =>
        button(
          {
            type: 'button',
            role: 'tab',
            id: `${key}-tab-${at}`,
            'aria-controls': `${key}-panel`,
            'aria-selected': computed(() => String(index.value === at)),
            tabindex: computed(() => (index.value === at ? 0 : -1)),
            /**
             * Chooses this tab.
             */
            onclick: () => {
              index.value = at;
            },
          },
          item.label,
        ),
      ),
    ),
    div(
      {
        role: 'tabpanel',
        id: `${key}-panel`,
        'aria-labelledby': computed(() => `${key}-tab-${index.value}`),
        tabindex: 0,
      },
      computed(() => items[index.value]?.panel ?? ''),
    ),
  );
};

/** What the stepper needs. */
export interface StepperOptions {
  /** The accessible name of the group, such as the thing that is counted. */
  name: string | ReadonlySignal<string>;
  /** The name of the button that lowers the value. */
  lessName: string | ReadonlySignal<string>;
  /** The name of the button that raises the value. */
  moreName: string | ReadonlySignal<string>;
  /** What stands on the button that lowers the value; a minus sign when absent. */
  lessMark?: string;
  /** What stands on the button that raises the value; a plus sign when absent. */
  moreMark?: string;
  /** The value. */
  value: Signal<number>;
  /** The lowest value; a signal when it can change. */
  min: number | ReadonlySignal<number>;
  /** The highest value; a signal when it can change. */
  max: number | ReadonlySignal<number>;
  /** The size of a step; 1 when absent. */
  step?: number;
  /** Writes the value as the text that is shown and announced; the number itself when absent. */
  format?: (value: number) => string;
}

/**
 * Stepper: two named buttons around an `output` that is announced when the value changes. At a limit the button says
 * it is unavailable (`aria-disabled`) and does nothing, and stays where the focus is (C04). A name or a limit that is
 * given as a signal changes in place, so that the focus is not lost.
 *
 * @param options - The names, the value, its limits and the way it is written.
 * @returns The group.
 */
export const stepper = ({
  name,
  lessName,
  moreName,
  lessMark = '−',
  moreMark = '+',
  value,
  min,
  max,
  step = 1,
  format = String,
}: StepperOptions) => {
  /**
   * Reads a limit of this moment.
   *
   * @param limit - The limit.
   * @returns The number.
   */
  const now = (limit: number | ReadonlySignal<number>) =>
    typeof limit === 'number' ? limit : limit.value;
  /**
   * Makes the handler of one of the two buttons.
   *
   * @param direction - -1 to lower the value, 1 to raise it.
   * @returns The handler.
   */
  const move = (direction: number) => () => {
    value.value = clamp(value.value + direction * step, now(min), now(max));
  };
  return div(
    { class: 'c-step', role: 'group', 'aria-label': name },
    button(
      {
        type: 'button',
        'aria-label': lessName,
        'aria-disabled': computed(() => String(value.value <= now(min))),
        onclick: move(-1),
      },
      lessMark,
    ),
    output(
      { 'aria-live': 'polite' },
      computed(() => format(value.value)),
    ),
    button(
      {
        type: 'button',
        'aria-label': moreName,
        'aria-disabled': computed(() => String(value.value >= now(max))),
        onclick: move(1),
      },
      moreMark,
    ),
  );
};

/** What the switch needs. */
export interface SwitchOptions {
  /** The accessible name, and the words drawn beside the track. */
  name: string;
  /** Whether it is on. */
  checked: Signal<boolean>;
  /** Whether it is always on and cannot be turned off. */
  locked?: boolean;
  /** The name of the locked switch, which says that it is always on. */
  lockedName?: string;
}

/**
 * Switch: a `button` with `role="switch"` and `aria-checked`; Space and Enter turn it, and its whole row is the
 * pointer target. A locked switch can be focused, is announced as on and unavailable, and its name says that it is
 * always on (C05).
 *
 * @param options - The name, the state and the lock.
 * @returns The switch.
 */
export const switchControl = ({ name, checked, locked = false, lockedName }: SwitchOptions) => {
  const accessible = locked ? (lockedName ?? name) : name;
  return button(
    {
      type: 'button',
      class: 'c-switch',
      role: 'switch',
      'aria-label': accessible,
      'aria-checked': locked ? 'true' : computed(() => String(checked.value)),
      'aria-disabled': locked ? 'true' : null,
      /**
       * Turns the switch, unless it is locked.
       */
      onclick: () => {
        if (!locked) checked.value = !checked.value;
      },
    },
    span(name),
    i({ 'aria-hidden': 'true' }),
  );
};

/** What the slider needs. */
export interface SliderOptions {
  /** The accessible name; a signal follows a change of it. */
  name: string | ReadonlySignal<string>;
  /** The value. */
  value: Signal<number>;
  /** The lowest value. */
  min: number;
  /** The highest value. */
  max: number;
  /** The size of an arrow step; 1 when absent. */
  step?: number;
  /** Writes the spoken value, such as "Before 50 percent"; the number itself when absent. */
  spoken?: (value: number) => string;
}

/**
 * Slider: a native `input type="range"` that draws nothing (C06). The browser gives it the keys (the arrows, Page Up,
 * Page Down, Home and End), the drag by mouse and by touch, and the value and its limits to assistive technology; the
 * spoken value goes in `aria-valuetext`. The track and the thumb are drawn beside it, so the look is the page's own,
 * and the focus mark is the one of the rule. It is the one range input the scan of `src/widgets` allows.
 *
 * @param options - The name, the value, its limits and the spoken value.
 * @returns The slider.
 */
export const slider = ({ name, value, min, max, step = 1, spoken = String }: SliderOptions) => {
  /** The value as the native input takes it: on a step and between the limits, so the words and the thumb agree. */
  const shown = computed(() =>
    max <= min ? min : clamp(Math.round((value.value - min) / step) * step + min, min, max),
  );
  return div(
    { class: 'c-slider' },
    input({
      class: 'c-range',
      type: 'range',
      min: String(min),
      max: String(max),
      step: String(step),
      value: computed(() => String(shown.value)),
      'aria-label': name,
      'aria-valuetext': computed(() => spoken(shown.value)),
      /**
       * Keeps the value the browser set.
       *
       * @param event - The input event.
       */
      oninput: (event: Event) => {
        value.value = Number((event.currentTarget as HTMLInputElement).value);
      },
    }),
    i({
      style: {
        insetInlineStart: computed(
          () =>
            `calc(14px + (100% - 28px) * ${max <= min ? 0 : (shown.value - min) / (max - min)})`,
        ),
      },
    }),
  );
};

/** What a surface that is dragged needs. */
export interface ScrubOptions {
  /** Finds the range that carries the value, which gets the focus on a press. */
  range: () => HTMLElement;
  /** Takes the place of the pointer as a share of the width, from 0 to 1. */
  follow: (share: number) => void;
  /** Remembers the value as it is, and returns what gives it back. */
  hold: () => () => void;
}

/**
 * Drag surface: the handlers and the `tabindex` of an element that is pressed and dragged anywhere (C06, C09), over a
 * range input that draws nothing and keeps the keys. The pointer is captured; a touch that the browser takes to scroll
 * gives the value back. The `tabindex` makes it a control for a stage, so a press on it holds no card (J04).
 *
 * @param options - The range, what follows the pointer and what remembers the value.
 * @returns The properties to spread on the element.
 */
export const scrub = ({ range, follow, hold }: ScrubOptions) => {
  let drag: { pointer: number; back: () => void } | undefined;
  /**
   * Gives the place of the pointer to the caller.
   *
   * @param event - The pointer event.
   */
  const move = (event: PointerEvent) => {
    const box = (event.currentTarget as Element).getBoundingClientRect();
    if (box.width > 0) follow(clamp((event.clientX - box.left) / box.width, 0, 1));
  };
  /**
   * Ends the drag of this pointer, and takes it back when the browser cancelled it.
   *
   * @param event - The `pointerup`, `pointercancel` or `lostpointercapture`.
   */
  const end = (event: PointerEvent) => {
    if (drag?.pointer !== event.pointerId) return;
    if (event.type === 'pointercancel') drag.back();
    drag = undefined;
  };
  return {
    tabindex: -1,
    /**
     * Takes the pointer that pressed the surface, and gives the range the focus.
     *
     * @param event - The `pointerdown`.
     */
    onpointerdown: (event: PointerEvent) => {
      // a second finger does not take the drag from the first, so a cancel still goes back to where that one began.
      if (event.button !== 0 || !event.isPrimary) return;
      event.preventDefault();
      range().focus({ preventScroll: true });
      drag = { pointer: event.pointerId, back: hold() };
      (event.currentTarget as Element).setPointerCapture?.(event.pointerId);
      move(event);
    },
    /**
     * Follows the pointer that drags.
     *
     * @param event - The `pointermove`.
     */
    onpointermove: (event: PointerEvent) => {
      if (drag?.pointer === event.pointerId) move(event);
    },
    onpointerup: end,
    onpointercancel: end,
    onlostpointercapture: end,
    /**
     * Keeps a picture on the surface from being dragged out by the browser.
     *
     * @param event - The `dragstart`.
     */
    ondragstart: (event: Event) => {
      event.preventDefault();
    },
  };
};

/** What the code cells need. */
export interface CodeCellsOptions {
  /** The accessible name of the field; a signal follows a change of it. */
  name: string | ReadonlySignal<string>;
  /** How many digits the code has; a signal follows a change of it. */
  length: number | ReadonlySignal<number>;
  /** The digits typed so far. */
  value: Signal<string>;
  /** Called once with the code when the last cell is filled by the visitor (not when the page changes `length`). */
  oncomplete?: (code: string) => void;
}

/**
 * Code cells: one `input` with `inputmode="numeric"` and `autocomplete="one-time-code"` lies under drawn cells, so the
 * keyboard, assistive technology and the device see one field. Typing fills from the left, Backspace clears, a pasted
 * code fills every cell, and only digits are taken (C07). The caret is kept at the end of the digits, because the
 * field is not seen and a click on a cell must not put the next digit in the middle. A keyboard that composes is let
 * write its own text: the cells show the digits at once, and the code is taken, and reported, when it is done.
 *
 * @param options - The name, the length, the digits and what to do when the code is complete.
 * @returns The element that holds the field and the cells.
 */
export const codeCells = ({ name, length, value, oncomplete }: CodeCellsOptions) => {
  /**
   * Reads the number of cells now.
   *
   * @returns The length.
   */
  const size = () => (typeof length === 'number' ? length : length.value);
  let composing = false;
  let completed = value.peek().length === size() ? value.peek() : '';
  /**
   * Keeps the digits of a text, at most the length of the code.
   *
   * @param raw - The text.
   * @returns The digits.
   */
  const digitsOf = (raw: string) => raw.replace(/\D/g, '').slice(0, size());
  /**
   * Keeps the digits of a text in the field and in the cells, and reports a code once when it becomes complete.
   *
   * @param field - The field.
   * @param raw - The text to take the digits from.
   */
  const take = (field: HTMLInputElement, raw: string) => {
    const digits = digitsOf(raw);
    field.value = digits;
    value.value = digits;
    if (digits.length < size()) completed = '';
    else if (digits !== completed) {
      completed = digits;
      oncomplete?.(digits);
    }
  };
  /**
   * Keeps the digits of what the field holds. While a keyboard composes the cells show them and the field is not
   * touched.
   *
   * @param event - The input event.
   */
  const onInput = (event: Event) => {
    const field = event.currentTarget as HTMLInputElement;
    if ((event as InputEvent).isComposing) value.value = digitsOf(field.value);
    else take(field, field.value);
  };
  /**
   * Keeps the digits of what a composing keyboard has just written.
   *
   * @param event - The composition event.
   */
  const onCompositionEnd = (event: Event) => {
    composing = false;
    take(event.currentTarget as HTMLInputElement, (event.currentTarget as HTMLInputElement).value);
  };
  /**
   * Puts a caret that sits in the middle of the digits back at their end, and leaves a selection alone.
   *
   * @param event - A focus, click or key event.
   */
  const park = (event: Event) => {
    const field = event.currentTarget as HTMLInputElement;
    const end = field.value.length;
    if (field.selectionStart === field.selectionEnd && field.selectionStart !== end)
      field.setSelectionRange(end, end);
  };
  /**
   * A pasted code replaces what is typed, so its digits do not mix with the old ones.
   *
   * @param event - The paste event.
   */
  const onPaste = (event: ClipboardEvent) => {
    const pasted = event.clipboardData?.getData('text');
    if (pasted === undefined) return;
    event.preventDefault();
    take(event.currentTarget as HTMLInputElement, pasted);
  };
  // the code is the property of the field, never its `value` attribute: nothing of it is left in the markup (B07).
  const field = input({
    type: 'text',
    inputmode: 'numeric',
    autocomplete: 'one-time-code',
    'aria-label': name,
    oninput: onInput,
    /** Lets a composing keyboard write its own text. */
    oncompositionstart: () => {
      composing = true;
    },
    oncompositionend: onCompositionEnd,
    onfocus: park,
    onclick: park,
    onkeydown: park,
    onkeyup: park,
    onpaste: onPaste,
  }) as HTMLInputElement;
  effect(() => {
    const digits = value.value;
    if (!composing) field.value = digits;
  });
  return div({ class: 'c-code' }, field, () =>
    Array.from({ length: size() }, (_, at) =>
      span(
        {
          'aria-hidden': 'true',
          class: computed(() => (at === Math.min(value.value.length, size() - 1) ? 'on' : '')),
        },
        computed(() => value.value[at] ?? ''),
      ),
    ),
  );
};

/** What the text field needs. */
export interface TextFieldOptions {
  /** The visible label. */
  label: string;
  /** The text. */
  value: Signal<string>;
  /** The reason the value is refused; empty when it is not. */
  error: Signal<string>;
  /** The kind of text; `text` when absent. A kind that the browser draws a picker for is not allowed (C01). */
  type?: 'text' | 'email' | 'tel' | 'url';
  /** The hint for autofill, such as `email`. */
  autocomplete?: string;
  /** The hint inside the empty field. */
  placeholder?: string;
  /** Called with the text when Enter is pressed. */
  onsubmit?: (value: string) => void;
}

/**
 * Text field: a real `input` with a visible `label` and an error text that it points to, marked `aria-invalid` while
 * the value is refused; Enter submits (C08).
 *
 * @param options - The label, the text, the error and what to do on Enter.
 * @returns The field.
 */
export const textField = ({
  label: text,
  value,
  error,
  type = 'text',
  autocomplete,
  placeholder,
  onsubmit,
}: TextFieldOptions) => {
  const id = makeId('field');
  return div(
    { class: 'c-field' },
    label({ for: id }, text),
    input({
      id,
      type,
      value,
      autocomplete,
      placeholder,
      'aria-invalid': computed(() => String(error.value !== '')),
      'aria-describedby': computed(() => (error.value === '' ? null : `${id}-error`)),
      /**
       * Keeps the text of the field.
       *
       * @param event - The input event.
       */
      oninput: (event: Event) => {
        value.value = (event.currentTarget as HTMLInputElement).value;
      },
      /**
       * Submits the text on Enter.
       *
       * @param event - The keyboard event.
       */
      onkeydown: (event: KeyboardEvent) => {
        if (event.key !== 'Enter' || event.isComposing) return;
        event.preventDefault();
        onsubmit?.(value.value);
      },
    }),
    p({ class: 'c-error', id: `${id}-error`, role: 'alert' }, error),
  );
};

/** What the search field needs. */
export interface SearchFieldOptions {
  /** The accessible name of the field. */
  label: string | ReadonlySignal<string>;
  /** The accessible name of the list of results. */
  resultsName: string | ReadonlySignal<string>;
  /** The query. */
  value: Signal<string>;
  /** The words of the results, in order. */
  results: ReadonlySignal<string[]>;
  /** Says how many results there are, for example "3 in the guides". */
  countText: (count: number) => string;
  /** The hint inside the empty field. */
  placeholder?: string;
  /** Called with the place of the result that Enter opened or that was pressed. */
  onchoose: (index: number) => void;
  /** Gets the field, so that a shortcut can move the focus into it. */
  ref?: (field: HTMLInputElement) => void;
  /** Draws what stands inside a result, when its words are not all of it. */
  render?: (at: number, text: string) => (Node | string)[];
  /** Called for Enter in a field that holds a query and has no result. */
  onempty?: (query: string) => void;
  /** Classes that the list of results takes besides its own. */
  listClass?: string;
  /** Gets the list of results, so that a widget can draw it in another place of its own shadow tree. */
  listRef?: (list: HTMLUListElement) => void;
}

/**
 * Search field with results: an `input` with `role="combobox"` that controls a `listbox` of `option` elements and
 * names the active one. Down and Up move, Enter opens the active result, and Escape closes the list and then clears
 * the field; the number of results is announced politely (C11).
 *
 * @param options - The names, the query, the results and what to do when one is chosen.
 * @returns The element that holds the field, the list and the live count.
 */
export const searchField = ({
  label: name,
  resultsName,
  value,
  results,
  countText,
  placeholder,
  onchoose,
  ref,
  render,
  onempty,
  listClass,
  listRef,
}: SearchFieldOptions) => {
  const id = makeId('search');
  const open = signal(false);
  const chosen = signal(-1);
  const shown = computed(() => open.value && results.value.length > 0);
  /** The active result, or none when the results shrank under it. */
  const active = computed(() => (chosen.value < results.value.length ? chosen.value : -1));
  /**
   * Chooses a result and closes the list.
   *
   * @param at - The place of the result.
   */
  const choose = (at: number) => {
    open.value = false;
    chosen.value = -1;
    onchoose(at);
  };
  /**
   * Handles the keys of the field.
   *
   * @param event - The keyboard event.
   */
  const onKey = (event: KeyboardEvent) => {
    if (event.isComposing) return;
    const count = results.value.length;
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      if (count === 0) return;
      event.preventDefault();
      const direction = event.key === 'ArrowDown' ? 1 : -1;
      chosen.value = shown.value
        ? (active.value + direction + count) % count
        : direction === 1
          ? 0
          : count - 1;
      open.value = true;
      const at = chosen.value;
      setTimeout(() => {
        (field.getRootNode() as ParentNode)
          .querySelector(`#${id}-option-${at}`)
          ?.scrollIntoView({ block: 'nearest' });
      }, 0);
    } else if (event.key === 'Enter' && shown.value && active.value >= 0) {
      event.preventDefault();
      choose(active.value);
    } else if (event.key === 'Enter' && count === 0 && value.value.trim() !== '') {
      onempty?.(value.value);
    } else if (event.key === 'Escape') {
      if (shown.value) {
        open.value = false;
        chosen.value = -1;
      } else value.value = '';
      event.preventDefault();
    }
  };
  const field = input({
    id,
    type: 'text',
    role: 'combobox',
    autocomplete: 'off',
    placeholder,
    value,
    'aria-label': name,
    'aria-autocomplete': 'list',
    'aria-controls': `${id}-list`,
    'aria-expanded': computed(() => String(shown.value)),
    'aria-activedescendant': computed(() =>
      shown.value && active.value >= 0 ? `${id}-option-${active.value}` : null,
    ),
    /**
     * Keeps the query and opens the list.
     *
     * @param event - The input event.
     */
    oninput: (event: Event) => {
      value.value = (event.currentTarget as HTMLInputElement).value;
      chosen.value = -1;
      open.value = true;
    },
    /**
     * Opens the list again over a query that has results, after a press elsewhere closed it.
     */
    onclick: () => {
      if (results.value.length > 0) open.value = true;
    },
    /**
     * Closes the list when the focus leaves the field, so a list never stays over the page.
     */
    onblur: () => {
      open.value = false;
      chosen.value = -1;
    },
    onkeydown: onKey,
  });
  ref?.(field);
  const list: HTMLUListElement = ul(
    {
      class: listClass ? `c-list ${listClass}` : 'c-list',
      role: 'listbox',
      id: `${id}-list`,
      // the list is a control of its own, so that a press on it never picks up what holds the widget.
      tabindex: -1,
      'aria-label': resultsName,
      hidden: computed(() => !shown.value),
      /**
       * Keeps the focus in the field while the list or a result is pressed.
       *
       * @param event - The mouse event.
       */
      onmousedown: (event: MouseEvent) => {
        event.preventDefault();
      },
    },
    computed(() =>
      results.value.map((text, at) =>
        li(
          {
            class: 'c-opt',
            role: 'option',
            id: `${id}-option-${at}`,
            'aria-selected': computed(() => String(active.value === at)),
            /**
             * Chooses this result.
             */
            onclick: () => {
              choose(at);
            },
          },
          ...(render ? render(at, text) : [text]),
        ),
      ),
    ),
  );
  listRef?.(list);
  return div(
    { class: 'c-combo' },
    field,
    list,
    liveText(computed(() => (open.value ? countText(results.value.length) : ''))),
  );
};

/**
 * Tells whether the page runs on an Apple system, where the shortcut uses Command and not Control.
 *
 * @returns True on a Mac, an iPhone or an iPad.
 */
export const isApple = () => /Mac|iPhone|iPad|iPod/.test(navigator.userAgent);

/**
 * Writes the shortcut that applies, for the hint beside a field.
 *
 * @param key - The letter of the shortcut.
 * @returns For example `⌘K` on Apple systems, as the board writes it, and `Ctrl K` elsewhere.
 */
export const hotkeyLabel = (key: string) => `${isApple() ? '⌘' : 'Ctrl '}${key.toUpperCase()}`;

/**
 * Moves the focus when the shortcut is pressed anywhere on the page: Command and the key on Apple systems, Control
 * and the key elsewhere (C11).
 *
 * @param key - The letter of the shortcut.
 * @param focus - What to do when it is pressed, normally focusing the field; `false` leaves the key to the page.
 * @returns A function that takes the shortcut away again.
 */
export const bindHotkey = (key: string, focus: (event: KeyboardEvent) => unknown) => {
  /**
   * Reacts to a key of the page.
   *
   * @param event - The keyboard event.
   */
  const onKey = (event: KeyboardEvent) => {
    const modifier = isApple() ? event.metaKey && !event.ctrlKey : event.ctrlKey && !event.metaKey;
    if (!modifier || event.altKey || event.shiftKey) return;
    const typed = event.key.toLowerCase();
    // a letter of the layout wins; the physical key serves a layout whose key is not a Latin letter
    if (
      /^[a-z]$/.test(typed) ? typed !== key.toLowerCase() : event.code !== `Key${key.toUpperCase()}`
    )
      return;
    if (focus(event) !== false) event.preventDefault();
  };
  document.addEventListener('keydown', onKey);
  return () => {
    document.removeEventListener('keydown', onKey);
  };
};

/** What the picker needs. */
export interface PickerOptions {
  /** The accessible name of the picker and of its list. */
  name: string | ReadonlySignal<string>;
  /** The words of the options, in order. With none the picker is hidden. */
  options: string[] | ReadonlySignal<string[]>;
  /** The index of the chosen option. */
  index: Signal<number>;
  /** Classes that the button takes besides its own. */
  triggerClass?: string;
  /** Classes that the list takes besides its own. */
  listClass?: string;
}

/**
 * Picker: a `button` with `aria-haspopup="listbox"` and `aria-expanded` that opens a `listbox` of options. Enter, Space
 * and Down open it, the arrows move, Enter chooses, Escape and a press outside close it, and the focus returns to the
 * button (C12). It is built once, while the widget renders, so that what it takes from the page leaves with the
 * widget; a name or options that change are passed as signals.
 *
 * @param options - The name, the options and the signal that holds the choice.
 * @returns The picker.
 */
export const picker = ({ name, options, index, triggerClass, listClass }: PickerOptions) => {
  const id = makeId('pick');
  const title = typeof name === 'string' ? signal(name) : name;
  const words = Array.isArray(options) ? signal(options) : options;
  const open = signal(false);
  const active = signal(0);
  const trigger = button(
    {
      type: 'button',
      class: triggerClass,
      'aria-haspopup': 'listbox',
      'aria-expanded': computed(() => String(open.value)),
      'aria-controls': `${id}-list`,
      'aria-label': computed(() => `${title.value}: ${words.value[index.value] ?? ''}`),
      /**
       * Opens or closes the list.
       */
      onclick: () => {
        if (open.value) close(true);
        else show();
      },
      /**
       * Opens the list with the Down arrow.
       *
       * @param event - The keyboard event.
       */
      onkeydown: (event: KeyboardEvent) => {
        if (event.key !== 'ArrowDown') return;
        event.preventDefault();
        if (!open.value) show();
      },
    },
    computed(() => words.value[index.value] ?? ''),
  );
  const list = ul(
    {
      class: listClass ? `c-list ${listClass}` : 'c-list',
      role: 'listbox',
      id: `${id}-list`,
      tabindex: -1,
      hidden: computed(() => !open.value),
      'aria-label': title,
      'aria-activedescendant': computed(() => `${id}-option-${active.value}`),
      /**
       * Moves, chooses and closes by key.
       *
       * @param event - The keyboard event.
       */
      onkeydown: (event: KeyboardEvent) => {
        const next =
          event.key === 'ArrowDown' ||
          event.key === 'ArrowUp' ||
          event.key === 'Home' ||
          event.key === 'End'
            ? moveIndex(event.key, active.value, words.value.length)
            : undefined;
        if (next !== undefined) active.value = next;
        else if (event.key === 'Enter' || event.key === ' ') index.value = active.value;
        else if (event.key === 'Escape' || event.key === 'Tab') {
          if (event.key === 'Escape') close(true);
          else close(false);
          return;
        } else return;
        event.preventDefault();
        if (event.key === 'Enter' || event.key === ' ') close(true);
      },
    },
    computed(() =>
      words.value.map((text, at) =>
        li(
          {
            class: 'c-opt',
            role: 'option',
            id: `${id}-option-${at}`,
            'aria-selected': computed(() => String(active.value === at)),
            /**
             * Chooses this option.
             */
            onclick: () => {
              index.value = at;
              close(true);
            },
          },
          text,
        ),
      ),
    ),
  );
  /**
   * Closes the press-outside check when a press lands outside the picker.
   *
   * @param event - The pointer event.
   */
  const onOutside = (event: PointerEvent) => {
    if (!event.composedPath().includes(root)) close(false);
  };
  /**
   * Opens the list, puts the focus in it on the chosen option and starts to watch for a press outside.
   */
  const show = () => {
    active.value = index.value;
    open.value = true;
    document.addEventListener('pointerdown', onOutside);
    queueMicrotask(() => list.focus());
  };
  /**
   * Closes the list and stops watching.
   *
   * @param refocus - Whether the focus goes back to the button.
   */
  const close = (refocus: boolean) => {
    open.value = false;
    document.removeEventListener('pointerdown', onOutside);
    if (refocus) trigger.focus();
  };
  // the options can change while the list is open: the active place stays on one of them, and none closes it.
  effect(() => {
    const count = words.value.length;
    untracked(() => {
      if (count === 0) close(false);
      else if (active.value >= count) active.value = count - 1;
    });
  });
  // a widget that leaves with its list open takes the listener of the page with it.
  effect(() => () => document.removeEventListener('pointerdown', onOutside));
  const root: HTMLElement = div(
    { class: 'c-pick', hidden: computed(() => words.value.length === 0) },
    trigger,
    list,
  );
  return root;
};

/** One notice of the notice list. */
export interface Notice {
  /** Tells the notice from the others, so that its row stays when the list changes. */
  id: string;
  /** The words of the notice. */
  title: string;
  /** The word that tells assistive technology what kind of notice it is, such as "Warning". */
  kind?: string;
}

/**
 * Gives a notice its key, so that its row stays when the list changes.
 *
 * @param notice - The notice.
 * @returns The id.
 */
const noticeKey = (notice: Notice) => notice.id;

/** What the notice list needs. */
export interface NoticeListOptions {
  /** The accessible name of the region. */
  name: string | ReadonlySignal<string>;
  /** The notices, newest first. */
  items: ReadonlySignal<Notice[]>;
  /** Makes the name of the button of a notice, such as "Dismiss Saved". */
  dismissName: (notice: Notice) => string;
  /** Called with the id of the notice that was dismissed. */
  ondismiss: (id: string) => void;
  /** Draws what stands before the button, in place of the kind and the title as text. */
  draw?: (notice: Notice) => Node[];
  /** Makes what stands on a dismiss button; `×` when absent. */
  mark?: () => Node | string;
  /** Called with each new row, for the listeners that a widget adds to it. */
  onrow?: (row: HTMLElement, notice: Notice) => void;
}

/**
 * Notice list: a region with `role="log"` that exists before the first notice and announces each new one once,
 * politely. Each row has a `button` named after what it dismisses (C13).
 *
 * @param options - The name, the notices and the dismiss.
 * @returns The region.
 */
export const noticeList = ({
  name,
  items,
  dismissName,
  ondismiss,
  draw,
  mark,
  onrow,
}: NoticeListOptions) => {
  /**
   * Draws the words of a notice.
   *
   * @param notice - The notice.
   * @returns The kind, for assistive technology, and the title.
   */
  const words = (notice: Notice) => [
    notice.kind === undefined ? null : span({ class: 'c-vh' }, `${notice.kind}: `),
    span(notice.title),
  ];
  /**
   * Draws the row of a notice.
   *
   * @param notice - The notice.
   * @returns The row.
   */
  const rowOf = (notice: Notice) => {
    const row = div(
      { class: 'c-note' },
      draw ? draw(notice) : words(notice),
      button(
        {
          type: 'button',
          'aria-label': dismissName(notice),
          /**
           * Moves the focus to a neighbour, or to the region, so it does not fall to the page, then dismisses
           * this notice.
           *
           * @param event - The click event.
           */
          onclick: (event: MouseEvent) => {
            const own = (event.currentTarget as HTMLElement).parentElement as HTMLElement;
            const near = own.nextElementSibling ?? own.previousElementSibling;
            ((near?.querySelector('button') ?? own.parentElement) as HTMLElement).focus();
            ondismiss(notice.id);
          },
        },
        mark ? mark() : '×',
      ),
    );
    onrow?.(row, notice);
    return row;
  };
  return div(
    { class: 'c-notice', role: 'log', 'aria-live': 'polite', 'aria-label': name, tabindex: -1 },
    each(items, rowOf, { by: noticeKey }),
  );
};

/** What previous and next need. */
export interface PrevNextOptions {
  /** The accessible name of the group. */
  name: string;
  /** The name of the button that goes back. */
  prevName: string;
  /** The name of the button that goes on. */
  nextName: string;
  /** How many items there are; a signal is followed. With fewer than two, the buttons move nothing. */
  count: number | ReadonlySignal<number>;
  /** The index of the item that shows. */
  index: Signal<number>;
  /** Gives the words that announce an item, such as its title. */
  titleOf: (index: number) => string;
  /** The mark on the button that goes back. */
  prevMark?: string;
  /** The mark on the button that goes on. */
  nextMark?: string;
  /** A class of each of the two buttons, for the look of a widget. */
  buttonClass?: string;
}

/**
 * Previous and next: two named buttons that wrap around, and a polite live text that says the title of the item that
 * shows now. Enter and Space press a button; Left and Right move from anywhere in the group (C14).
 *
 * @param options - The names, the count, the position and the titles.
 * @returns The group.
 */
export const prevNext = ({
  name,
  prevName,
  nextName,
  count,
  index,
  titleOf,
  prevMark = '‹',
  nextMark = '›',
  buttonClass,
}: PrevNextOptions) => {
  const spoken = signal('');
  const speech = announcer(spoken);
  /**
   * Goes to the item before or after, wrapping around, and says its title.
   *
   * @param direction - -1 for the previous item, 1 for the next.
   */
  const go = (direction: number) => {
    const total = typeof count === 'number' ? count : count.peek();
    if (total < 2) return;
    index.value = (index.value + direction + total) % total;
    speech.say(titleOf(index.value));
  };
  /** Goes to the previous item. */
  const goBack = () => {
    go(-1);
  };
  /** Goes to the next item. */
  const goOn = () => {
    go(1);
  };
  return div(
    {
      class: 'c-prev',
      role: 'group',
      'aria-label': name,
      /**
       * Moves with the arrow keys from anywhere in the group.
       *
       * @param event - The keyboard event.
       */
      onkeydown: (event: KeyboardEvent) => {
        if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
        // with a modifier the arrows are the browser's own, such as back a page
        if (event.altKey || event.ctrlKey || event.metaKey) return;
        event.preventDefault();
        go(event.key === 'ArrowLeft' ? -1 : 1);
      },
    },
    button(
      { type: 'button', class: buttonClass, 'aria-label': prevName, onclick: goBack },
      prevMark,
    ),
    button({ type: 'button', class: buttonClass, 'aria-label': nextName, onclick: goOn }, nextMark),
    liveText(spoken),
  );
};

/** What the action needs. */
export interface ActionOptions {
  /** The words on the button or the link, which are also its name. */
  label: string;
  /** Called when a button is pressed. */
  onpress?: () => void;
  /** The address of a link. An address that `safeHref` refuses makes a button that is announced as unavailable. */
  href?: string;
  /** Whether it is unavailable now. */
  unavailable?: boolean;
}

/**
 * Action: a `button`, or an `a` when the caller gives an address that passes `safeHref`. A button that is unavailable
 * is announced so (`aria-disabled`), stays reachable and does nothing (C15).
 *
 * @param options - The label, the press or the address, and whether it is unavailable.
 * @returns The button or the link.
 */
export const action = ({ label: text, onpress, href, unavailable = false }: ActionOptions) => {
  const checked = href === undefined ? undefined : safeHref(href);
  if (checked !== undefined && !unavailable)
    return a({ class: 'c-btn', href: checked, rel: 'noopener noreferrer' }, text);
  const refused = unavailable || href !== undefined;
  return button(
    {
      type: 'button',
      class: 'c-btn',
      'aria-disabled': refused ? 'true' : null,
      /**
       * Presses the button, unless it is unavailable.
       */
      onclick: () => {
        if (!refused) onpress?.();
      },
    },
    text,
  );
};

/** What the copy action needs. A text or a word that is given as a signal is followed. */
export interface CopyActionOptions {
  /** The text that is copied. */
  text: string | ReadonlySignal<string>;
  /** The accessible name of the line that holds the text. */
  lineName: string | ReadonlySignal<string>;
  /** The words on the button; they stay when the copy did not happen. */
  label: string | ReadonlySignal<string>;
  /** The words on the button, and said, after the text was copied. */
  copiedText: string | ReadonlySignal<string>;
  /** The line said and shown when the clipboard refuses or is missing: copy it by hand. */
  handText: string | ReadonlySignal<string>;
  /** Called with the text once it is on the clipboard, and never when the clipboard refused. */
  oncopied?: (text: string) => void;
}

/**
 * Copy action: a read-only line of text and a button that copies it. When the clipboard refuses or is missing, the line takes the focus with
 * its text selected (a selection inside an input works in every engine, which one in a shadow root does not), one line says to copy it by hand, and the button keeps its label, so it never claims a copy that did not
 * happen (C16). A new text starts again, and an answer of the clipboard about the old one changes nothing. The three
 * parts are children of the element, so a widget may stand them apart; the status line carries the state in
 * `data-state` (`copied` or `hand`), so it can be seen for one and only heard for the other.
 *
 * @param options - The text, the label, the words for both outcomes and what to do after a copy.
 * @returns The element that holds the line, the button and the status line.
 */
export const copyAction = ({
  text,
  lineName,
  label: name,
  copiedText,
  handText,
  oncopied,
}: CopyActionOptions) => {
  /**
   * Reads a text of this moment.
   *
   * @param value - The text.
   * @returns The string.
   */
  const now = (value: string | ReadonlySignal<string>) =>
    typeof value === 'string' ? value : value.value;
  const state = signal<'idle' | 'copied' | 'hand'>('idle');
  let timer: ReturnType<typeof setTimeout> | undefined;
  // counts the presses and the changes of the text, so that a late answer of the clipboard is left alone.
  let turn = 0;
  const line = input({ class: 'c-line', type: 'text', readonly: true });
  // set by effects and not by bindings, which stop for a part that a widget moved out of a list it removed.
  effect(() => {
    line.setAttribute('aria-label', now(lineName));
  });
  effect(() => {
    line.value = now(text);
    turn++;
    clearTimeout(timer);
    state.value = 'idle';
  });
  effect(() => () => {
    turn++;
    clearTimeout(timer);
  });
  /**
   * Puts the text on the clipboard, or selects it for a copy by hand.
   */
  const press = async () => {
    const mine = ++turn;
    const copied = line.value;
    try {
      await navigator.clipboard.writeText(copied);
    } catch {
      if (mine !== turn) return;
      clearTimeout(timer);
      line.focus();
      line.select();
      state.value = 'hand';
      return;
    }
    if (mine !== turn) return;
    clearTimeout(timer);
    state.value = 'copied';
    timer = setTimeout(() => {
      state.value = 'idle';
    }, 3000);
    oncopied?.(copied);
  };
  const caption = computed(() => (state.value === 'copied' ? now(copiedText) : now(name)));
  const trigger = button({ type: 'button', class: 'c-btn', onclick: press }, caption);
  // a long word of the page can be shortened by a card, so the button repeats it whole.
  effect(() => {
    trigger.title = caption.value;
  });
  return div(
    { class: 'c-copy' },
    line,
    trigger,
    p(
      {
        class: 'c-hint',
        role: 'status',
        'aria-live': 'polite',
        'data-state': computed(() => (state.value === 'idle' ? null : state.value)),
      },
      computed(() =>
        state.value === 'copied' ? now(copiedText) : state.value === 'hand' ? now(handText) : '',
      ),
    ),
  );
};
