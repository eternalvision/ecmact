import { computed, defineWidget, effect, signal, tags, untracked } from 'ecmact';
import { controlsCss, segmented, stepper } from '@site/widgets/controls';
import { glassCss, glassFace, glassMono, useGlass } from '@site/widgets/glass';
import { readNumber, widgetCss } from '@site/widgets/kit';
import { reading } from '@site/widgets/reading';
import { say, wordAttributes } from '@site/widgets/words';

const { div, p } = tags;

/** The default words of the widget, by the name of the attribute (S08, PL8). Each is the default of its row. */
const wordDefaults = {
  'theme-labels': 'Night,Paper,Sepia',
  'themes-name': 'Page theme',
  'smaller-name': 'Smaller text',
  'larger-name': 'Larger text',
  'left-text': '{n} min left',
  'read-text': '{n}% read',
};

/** The steps of the text size, in percent, and the themes that stand for attributes that cannot be read. */
const defaults = { sizes: '88,94,100,112,124', themes: 'night,paper,sepia' };

/** The most steps and themes that are read. */
const most = { sizes: 12, themes: 6 };

/** The theme whose page is light, which the bar answers with the light glass (E03). */
const lightThemes = ['Paper'].map((name) => name.toLowerCase());

/** What the key of the storage starts with (B06). */
const storagePrefix = 'ecmact-reader:';

/** The attribute that the widget puts on the element it sets the text of. */
const themeAttribute = 'data-reader-theme';

/** What is kept under a key: the choice of the visitor. */
export interface ReaderChoice {
  /** The text size in percent. */
  size?: number;
  /** The name of the theme. */
  theme?: string;
}

/** What an element had before a bar set it, and how many bars set it now. */
interface Original {
  /** Its inline font size. */
  size: string;
  /** Its theme attribute, or `null`. */
  theme: string | null;
  /** The bars that set it. */
  bars: number;
}

/** The elements that bars set, so that the last bar to leave gives back what the first one found. */
const originals = new WeakMap<HTMLElement, Original>();

/**
 * Reads the font size that an element is drawn with.
 *
 * @param element - The element.
 * @returns The size in pixels.
 */
const pixels = (element: HTMLElement) => parseFloat(getComputedStyle(element).fontSize);

/**
 * Writes a font size in percent of the size that the element has of its own, so that a step larger than 100 is never
 * smaller than the element was. A percentage is resolved against the parent, hence the ratio of the two. A transition
 * of the element would answer with the size it starts from, so it is off while the sizes are read.
 *
 * @param element - The element.
 * @param original - Its own inline size.
 * @param percent - The step.
 */
const scale = (element: HTMLElement, original: string, percent: number) => {
  const { style } = element;
  if (percent === 100) {
    style.fontSize = original;
    return;
  }
  // the shorthand reads as nothing when only some longhands are inline, and the longhands read as nothing when the
  // shorthand holds a `var()`: the one that says something is kept.
  const names = style.getPropertyValue('transition')
    ? ['transition']
    : Array.from(style).filter((name) => name.startsWith('transition'));
  const transitions = names.map(
    (name) => [name, style.getPropertyValue(name), style.getPropertyPriority(name)] as const,
  );
  style.setProperty('transition', 'none', 'important');
  style.fontSize = original;
  const own = pixels(element);
  style.fontSize = '100%';
  const base = pixels(element);
  const ratio = own > 0 && base > 0 ? own / base : 1;
  style.fontSize = `${Math.round(percent * ratio * 100) / 100}%`;
  // read once more, so that the size is in place before the transition is back.
  pixels(element);
  style.removeProperty('transition');
  transitions.forEach(([name, value, priority]) => style.setProperty(name, value, priority));
};

/**
 * Takes an element for one bar and remembers what it had.
 *
 * @param element - The element.
 * @returns What it had before the first bar.
 */
const take = (element: HTMLElement) => {
  const original = originals.get(element) ?? {
    size: element.style.fontSize,
    theme: element.getAttribute(themeAttribute),
    bars: 0,
  };
  original.bars += 1;
  originals.set(element, original);
  return original;
};

/**
 * Lets an element go; the last bar gives it its size and attribute back.
 *
 * @param element - The element.
 * @param original - What it had.
 */
const giveBack = (element: HTMLElement, original: Original) => {
  original.bars -= 1;
  if (original.bars > 0) return;
  originals.delete(element);
  element.style.fontSize = original.size;
  if (original.theme === null) element.removeAttribute(themeAttribute);
  else element.setAttribute(themeAttribute, original.theme);
};

/**
 * Reads the steps of the text size: numbers between 1 and 1000, separated by commas, sorted, each once.
 *
 * @param value - The attribute.
 * @returns The steps; the default ones when the attribute holds none.
 */
export const readSizes = (value: string): number[] => {
  const sizes = [
    ...new Set(
      value
        .split(',')
        .map((part) => readNumber(part, 0, 1))
        .filter((size) => size > 0 && size <= 1000),
    ),
  ]
    .sort((one, other) => one - other)
    .slice(0, most.sizes);
  return sizes.length ? sizes : readSizes(defaults.sizes);
};

/**
 * Reads the names of the themes: texts separated by commas, each once.
 *
 * @param value - The attribute.
 * @returns The names; the default ones when the attribute holds none.
 */
export const readThemes = (value: string): string[] => {
  const themes = [
    ...new Set(
      value
        .split(',')
        .map((part) => part.trim())
        .filter(Boolean),
    ),
  ].slice(0, most.themes);
  return themes.length ? themes : readThemes(defaults.themes);
};

/**
 * Finds the element that `target` names. No selector, one that the browser rejects and one that matches nothing find
 * no element (E15).
 *
 * @param selector - The value of `target`.
 * @returns The element, or `null`.
 */
const findTarget = (selector: string) => {
  if (selector.trim() === '') return null;
  try {
    return document.querySelector<HTMLElement>(selector);
  } catch {
    return null;
  }
};

/**
 * Reads the choice that is stored under a key. A storage that is blocked, and a value of another shape, read as
 * nothing stored, in silence (B08).
 *
 * @param key - The `storage-key`.
 * @returns The choice.
 */
const readStored = (key: string): ReaderChoice => {
  try {
    const data: unknown = JSON.parse(localStorage.getItem(storagePrefix + key) ?? 'null');
    const { size, theme } = (data ?? {}) as { size?: unknown; theme?: unknown };
    return {
      size: typeof size === 'number' ? size : undefined,
      theme: typeof theme === 'string' ? theme : undefined,
    };
  } catch {
    return {};
  }
};

/**
 * Stores a choice. A storage that is blocked or full keeps nothing, in silence: the choice holds for the visit.
 *
 * @param key - The `storage-key`.
 * @param choice - The choice.
 */
const writeStored = (key: string, choice: ReaderChoice) => {
  try {
    localStorage.setItem(storagePrefix + key, JSON.stringify(choice));
  } catch {
    // the signals keep the choice for this visit.
  }
};

/**
 * Finds the step nearest to a size.
 *
 * @param sizes - The steps.
 * @param size - The size wanted.
 * @returns The place of the step.
 */
const nearest = (sizes: number[], size: number) =>
  sizes.reduce(
    (best, step, at) =>
      Math.abs(step - size) < Math.abs((sizes[best] as number) - size) ? at : best,
    0,
  );

// the bar as the board draws it. The buttons are at least 44 pixels high; a theme draws its 40 pixels in a layer under
// its word (section 2.6 row 5). The switch and its buttons have their own blur, as on the board (D253).
const light = `:host(:is([tone='light'], [data-tone='light']))`;
const filtered = `.c-seg, .c-step button, .c-seg button::before`;
const css = `
  :host { display: flex; flex-direction: column; justify-content: flex-end; min-width: 0; }
  .bar { display: flex; flex-direction: column; gap: 10px; padding: 12px; border-radius: var(--w-radius, 18px); line-height: normal; }
  .track { height: 4px; border-radius: 9px; background: #ffffff26; }
  .fill { height: 4px; width: 0; border-radius: 9px; background: var(--glass-accent); box-shadow: 0 0 10px var(--glass-accent); }
  .row { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px; }
  .c-step { flex-wrap: nowrap; gap: 6px; }
  .c-step button { width: 46px; min-width: 46px; min-height: 48px; padding: 0; border: 0; border-radius: 999px; background: #ffffff14; color: var(--w-fg, var(--glass-ink)); font: 500 14px/1 var(--w-font, ${glassFace}); }
  .c-step button:last-child { font-size: 18px; }
  .c-step button[aria-disabled='true'] { border: 0; opacity: 0.45; }
  .c-step output { min-width: 44px; font: 600 13px/1 ${glassMono}; }
  .themes { min-width: 0; max-width: 100%; }
  .c-seg { flex-wrap: wrap; gap: 0; padding: 4px; border-radius: 999px; background: #00000033; }
  .c-seg button { position: relative; isolation: isolate; flex: 0 1 auto; max-width: 100%; min-width: 44px; min-height: 44px; margin: -2px 0; padding: 0 14px; overflow-wrap: anywhere; border: 0; border-radius: 999px; background: transparent; color: var(--w-fg, var(--glass-ink)); font: 500 13px/1 var(--w-font, ${glassFace}); }
  .c-seg button::before { content: ''; position: absolute; inset: 2px 0; z-index: -1; border-radius: 999px; }
  .c-seg button:hover::before { box-shadow: inset 0 0 0 100vmax var(--glass-hover); }
  .c-seg button[aria-checked='true'] { background: transparent; color: var(--w-fg, var(--glass-ink)); border: 0; }
  .c-seg button[aria-checked='true']::before { background: #ffffff33; box-shadow: inset 0 1px 0 #ffffff55; }
  .c-step button:hover { box-shadow: inset 0 0 0 100vmax var(--glass-hover); }
  .line { margin: 0; overflow-wrap: anywhere; color: var(--glass-muted); font: 500 12px/1 ${glassMono}; }
  ${light} .track, ${light} .c-step button, ${light} .c-seg { background-color: #0000000f; }
  ${light} .c-seg button[aria-checked='true']::before { background-color: #ffffffd9; box-shadow: 0 0 0 1px #0000001f; }
  @supports (backdrop-filter: blur(1px)) or (-webkit-backdrop-filter: blur(1px)) {
    ${filtered} { -webkit-backdrop-filter: blur(var(--w-glass-blur, 12px)) saturate(150%); backdrop-filter: blur(var(--w-glass-blur, 12px)) saturate(150%); }
    @media (prefers-reduced-transparency: reduce) {
      ${filtered} { -webkit-backdrop-filter: none; backdrop-filter: none; }
    }
  }
  .bar :is(.c-step button, .c-seg button):focus-visible { outline: 2px solid var(--w-focus, var(--glass-accent)); outline-offset: 3px; }
`;

/**
 * Registers `<reader-controls>`: a glass bar for an article. A line shows how much of it is read, two buttons make its
 * text smaller and larger with the size in percent between them, a radio group chooses one of three themes, and the
 * last line gives the minutes left and the share read, computed as `read-meter` computes them. It sets the font size
 * of the element that `target` names, in percent of the size it has of its own (at 100 it keeps that size), and `data-reader-theme` on
 * it; the colours of a theme are rules of the host page. When the widget leaves the page, or `target` names another
 * element, the element gets its own size and attribute back. Without an element the widget changes nothing and shows
 * no numbers. With `storage-key` the choice is kept under `ecmact-reader:<key>` in `localStorage`; a storage that is
 * blocked says nothing. The bar takes the light glass in the Paper theme, unless `tone` is given or `clear` is set:
 * the clear glass is the one of the board and stays dark, and the page that sets it answers for the contrast.
 * Attributes: `target` (a selector), `sizes` (`88,94,100,112,124`), `size` (100), `themes` (`night,paper,sepia`),
 * `theme` (the first), `wpm` (200), `storage-key`, `tone`, `clear` and the words of the table of defaults.
 * Events: `change` (`{ size, theme }`), after a choice of the visitor.
 * Custom properties: `--w-fg`, `--w-accent`, `--w-font`, `--w-radius`, `--w-focus`, `--w-glass-tint`,
 * `--w-glass-blur`.
 *
 * @returns The registered element class.
 */
export const defineReaderControls = () =>
  defineWidget(
    'reader-controls',
    ({ host, props, emit }) => {
      useGlass();
      const sizes = computed(() => readSizes(props.sizes));
      const themes = computed(() => readThemes(props.themes));
      const sizeAt = signal(0);
      const themeAt = signal(0);
      /** The places as they were last set here, so that only a choice of the visitor is reported. */
      const known = { size: 0, theme: 0 };
      /** The choice that is wanted: new steps and names resolve it anew, and do not overwrite it. */
      const kept: { size: number; theme: string } = { size: 100, theme: '' };
      /** The attributes as they were last read: only a change of one takes the choice back. */
      const asked: { size?: string; theme?: string; key?: string } = {};
      const key = computed(() => props.storageKey.trim());
      effect(() => {
        const steps = sizes.value;
        const names = themes.value;
        const { size, theme } = props;
        const under = key.value;
        if (size !== asked.size) {
          asked.size = size;
          kept.size = readNumber(size, 100, 1);
        }
        if (theme !== asked.theme) {
          asked.theme = theme;
          kept.theme = theme;
        }
        if (under !== asked.key) {
          asked.key = under;
          const stored = under ? readStored(under) : {};
          kept.size = stored.size ?? kept.size;
          kept.theme = stored.theme ?? kept.theme;
        }
        known.size = nearest(steps, kept.size);
        const at = names.indexOf(kept.theme);
        known.theme = at >= 0 ? at : Math.max(0, names.indexOf(theme));
        sizeAt.value = known.size;
        themeAt.value = known.theme;
      });
      // a list that shrank is read before the places are set anew, so the places are held inside it.
      /**
       * Reads a step, held inside the list.
       *
       * @param at - The place of the step.
       * @returns The size in percent.
       */
      const step = (at: number) => sizes.value[Math.min(at, sizes.value.length - 1)] as number;
      const size = computed(() => step(sizeAt.value));
      const theme = computed(
        () => themes.value[Math.min(themeAt.value, themes.value.length - 1)] as string,
      );

      effect(() => {
        const at = sizeAt.value;
        const on = themeAt.value;
        if (at === known.size && on === known.theme) return;
        known.size = at;
        known.theme = on;
        untracked(() => {
          kept.size = size.value;
          kept.theme = theme.value;
          const choice = { size: kept.size, theme: kept.theme };
          if (key.value) writeStored(key.value, choice);
          emit('change', choice);
        });
      });

      // the bar answers a light page with the light glass, unless the page chose the tone itself (AC-04) or asked for
      // the glass of the board, which is dark in every theme (D254).
      effect(() => {
        const own =
          !props.clear &&
          props.tone.trim() === '' &&
          lightThemes.includes(theme.value.toLowerCase());
        if (own) host.setAttribute('data-tone', 'light');
        else host.removeAttribute('data-tone');
      });

      const target = signal<HTMLElement | null>(null);
      const tick = signal(0);
      /** Measures again. */
      const measure = () => {
        tick.value = tick.peek() + 1;
      };
      effect(() => {
        const selector = props.target;
        /** Looks for the element again. */
        const find = () => {
          target.value = findTarget(selector);
        };
        untracked(find);
        if (selector.trim() === '') return undefined;
        let near = typeof IntersectionObserver === 'undefined';
        /** Measures again, when the bar is in view. */
        const moved = () => {
          if (near) measure();
        };
        const observer =
          typeof IntersectionObserver === 'undefined'
            ? undefined
            : new IntersectionObserver((entries) => {
                near = (entries[entries.length - 1] as IntersectionObserverEntry).isIntersecting;
                moved();
              });
        observer?.observe(host);
        // an element that leaves the page, or comes to it, and a text that changes, are seen without a scroll.
        const changes = new MutationObserver((records) => {
          find();
          const element = target.peek();
          if (element && records.some((record) => element.contains(record.target))) moved();
        });
        changes.observe(document.documentElement, {
          childList: true,
          characterData: true,
          subtree: true,
        });
        window.addEventListener('scroll', moved, { passive: true });
        window.addEventListener('resize', moved, { passive: true });
        return () => {
          observer?.disconnect();
          changes.disconnect();
          window.removeEventListener('scroll', moved);
          window.removeEventListener('resize', moved);
        };
      });

      effect(() => {
        const element = target.value;
        const percent = size.value;
        const name = theme.value;
        if (!element) return undefined;
        const original = take(element);
        // the theme comes first: the rules of the page may give it a size of its own.
        element.setAttribute(themeAttribute, name);
        scale(element, original.size, percent);
        untracked(measure);
        /** Reads the size of the element again: a rule of the page may give it another at this width. */
        const again = () => {
          // one bar at 100 wrote nothing of its own: a size that the page has set since then stays.
          if (percent === 100 && original.bars === 1) return;
          scale(element, original.size, percent);
        };
        // at every step, so that the bar that wrote last writes last again.
        window.addEventListener('resize', again, { passive: true });
        return () => {
          window.removeEventListener('resize', again);
          giveBack(element, original);
        };
      });

      const outcome = computed(() => {
        void tick.value;
        const element = target.value;
        return element ? reading(element, Number(props.wpm)) : undefined;
      });
      const percentRead = computed(() => Math.floor((outcome.value?.share ?? 0) * 100));
      const line = computed(() => {
        const now = outcome.value;
        if (!now) return '';
        const left = say(props.leftText, { n: now.left });
        return `${left} · ${say(props.readText, { n: percentRead.value })}`;
      });

      const fill = div({ class: 'fill' });
      effect(() => {
        fill.style.width = `${percentRead.value}%`;
      });
      const steps = stepper({
        name: computed(() => `${props.smallerName}, ${props.largerName}`),
        lessName: computed(() => props.smallerName),
        moreName: computed(() => props.largerName),
        lessMark: 'A−',
        moreMark: 'A+',
        value: sizeAt,
        min: 0,
        max: computed(() => sizes.value.length - 1),
        /**
         * Writes a step as its percentage.
         *
         * @param at - The place of the step.
         * @returns The text.
         */
        format: (at) => `${step(at)}%`,
      });
      /**
       * Makes the choice of themes anew when its words or the themes change.
       *
       * @returns The radio group.
       */
      const choice = () => {
        const labels = props.themeLabels.split(',').map((label) => label.trim());
        return segmented({
          name: props.themesName,
          options: themes.value.map((name, at) => labels[at] || name),
          index: themeAt,
        });
      };

      return div(
        { class: 'bar glass' },
        div({ class: 'track', 'aria-hidden': 'true' }, fill),
        div({ class: 'row' }, steps, div({ class: 'themes' }, choice)),
        p({ class: 'line', hidden: computed(() => line.value === '') }, line),
      );
    },
    {
      attributes: {
        target: '',
        sizes: defaults.sizes,
        size: '100',
        themes: defaults.themes,
        theme: '',
        wpm: '200',
        storageKey: '',
        tone: '',
        clear: false,
        ...wordAttributes(wordDefaults),
      },
      css: widgetCss(controlsCss + glassCss + css),
    },
  );
