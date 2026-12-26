import { computed, defineWidget, effect, signal, tags, untracked } from 'ecmact';
import {
  action,
  bindHotkey,
  controlsCss,
  hotkeyLabel,
  picker,
  searchField,
} from '@site/widgets/controls';
import { glassCss, glassFace, glassMono, useGlass } from '@site/widgets/glass';
import { hostData, sharedWords } from '@site/widgets/hostData';
import { announcer, readNumber, readRecords, safeHref, svg, widgetCss } from '@site/widgets/kit';
import { readIndex, scopesOf, search, searchable, type IndexEntry } from '@site/widgets/search';
import { say, wordAttributes } from '@site/widgets/words';

const { button, div, span } = tags;

/** The default words of the widget, by the name of the attribute (S08, PL8). Each is the default of its row. */
const wordDefaults = {
  placeholder: 'Search the docs',
  'ask-placeholder': 'Search the docs or ask anything',
  hint: '',
  'count-text': '{n} in {scope}',
  'count-all-text': '{n} found',
  'none-text': 'Nothing found',
  'ask-text': 'Nothing yet, press Enter to ask',
  'empty-text': 'Nothing to search',
  'field-name': 'Search the docs',
  'clear-name': 'Clear the search',
  'results-name': 'Results',
  'scope-name': 'Search in',
};

/** A chip: what stands on it and what it puts into the field. */
export interface Suggestion {
  /** The words on the chip. */
  label: string;
  /** The query it writes. */
  query: string;
}

/** The most chips that are drawn. */
const chipLimit = 8;

/** The most scopes that the picker offers. */
const scopeLimit = 20;

/** The most results that `max` can ask for. */
const resultLimit = 20;

/** The docks with a shortcut that are on the page, each with its letter in lower case. */
const docks = new Map<Element, string>();

/**
 * Tells whether an element is drawn: neither it nor anything around it has `display: none`.
 *
 * @param element - The element.
 * @returns `true` when it is drawn.
 */
const rendered = (element: Element) => {
  let at: Element | null = element;
  while (at) {
    if (getComputedStyle(at).display === 'none') return false;
    at = at.parentElement ?? (at.getRootNode() as Partial<ShadowRoot>).host ?? null;
  }
  return true;
};

/**
 * Tells which of the drawn docks with a shortcut letter stands first in the document (E15).
 *
 * @param letter - The letter, in lower case.
 * @returns The first one; `undefined` when none is drawn.
 */
const firstDock = (letter: string) =>
  [...docks]
    .filter(([dock, own]) => own === letter && rendered(dock))
    .map(([dock]) => dock)
    .sort((one, other) =>
      one.compareDocumentPosition(other) & Node.DOCUMENT_POSITION_PRECEDING ? 1 : -1,
    )[0];

/**
 * Tells whether a key of the page was pressed while the visitor was typing somewhere outside a widget.
 *
 * @param event - The key.
 * @param host - The widget.
 * @returns `true` when the shortcut is not for the widget.
 */
const typesElsewhere = (event: KeyboardEvent, host: Element) => {
  const path = event.composedPath();
  const target = path[0];
  if (path.includes(host) || !(target instanceof HTMLElement)) return false;
  return (
    target.matches(
      'textarea, select, input:not([type=button], [type=checkbox], [type=radio], [type=range], [type=submit], [type=reset])',
    ) || target.isContentEditable
  );
};

/**
 * Reads the chips: `[{ "label": text, "query": text }]`. An item of another shape is left out, and at most eight are
 * drawn.
 *
 * @param value - The attribute.
 * @returns The chips; none for another shape.
 */
export const readSuggestions = (value: string): Suggestion[] =>
  (readRecords(value) ?? [])
    .flatMap(({ label, query }) =>
      typeof label === 'string' && label.trim() && typeof query === 'string'
        ? [{ label, query }]
        : [],
    )
    .slice(0, chipLimit);

/**
 * Reads the scopes that the page names: a JSON list of texts.
 *
 * @param value - The attribute.
 * @returns The names; none for another shape.
 */
export const readScopes = (value: string): string[] => {
  try {
    const data: unknown = JSON.parse(value);
    if (!Array.isArray(data)) return [];
    return data
      .filter((item): item is string => typeof item === 'string' && item.trim() !== '')
      .slice(0, scopeLimit);
  } catch {
    return [];
  }
};

// the dock as the board draws it; the results lie over the chips and grow upwards, so that three of them stand where
// the board has them and a short host still shows them.
const css = `
  :host { display: flex; flex-direction: column; justify-content: flex-end; flex: 1; min-width: 0; min-height: 0; }
  .dock { position: relative; display: flex; flex-direction: column; gap: 14px; line-height: normal; }
  .chips { display: flex; gap: 10px; overflow-x: auto; scrollbar-width: none; padding: 2px; }
  .chips::-webkit-scrollbar { display: none; }
  .chips, .panel { position: relative; }
  .chips .gbtn { flex: none; min-height: 56px; }
  .chips .clear { width: 56px; padding: 0; }
  @supports (backdrop-filter: blur(1px)) or (-webkit-backdrop-filter: blur(1px)) {
    .chips .gbtn, .results .c-opt, .c-pick .c-opt { -webkit-backdrop-filter: blur(var(--w-glass-blur, 12px)) saturate(150%); backdrop-filter: blur(var(--w-glass-blur, 12px)) saturate(150%); }
    @media (prefers-reduced-transparency: reduce) {
      .chips .gbtn, .results .c-opt, .c-pick .c-opt { -webkit-backdrop-filter: none; backdrop-filter: none; }
    }
  }
  .panel { display: flex; flex-direction: column; gap: 16px; border-radius: var(--w-radius, 32px); padding: 20px 22px 16px; }
  .top { display: flex; align-items: center; gap: 14px; }
  .c-combo { position: static; flex: 1; min-width: 0; display: flex; }
  .c-combo input { flex: 1; min-width: 0; width: auto; min-height: 0; appearance: none; border: 0; border-radius: 8px; background: transparent; margin: -10px 0; padding: 10px 0; color: var(--w-fg, var(--glass-ink)); caret-color: var(--glass-accent); font: 400 20px/1.2 var(--w-font, ${glassFace}); text-overflow: ellipsis; }
  .c-combo input::placeholder { color: var(--glass-muted); opacity: 1; }
  .key { flex: none; padding: 6px 8px; border: 1px solid #ffffff3d; border-radius: 8px; color: var(--glass-muted); font: 500 12px/1 ${glassMono}; }
  .row { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 10px; }
  .status { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; min-width: 0; overflow-wrap: anywhere; }
  .status .gbtn { min-height: 44px; }
  .scope { margin-inline-start: auto; min-width: 0; max-width: 100%; }
  .c-pick > button.gbtn { justify-content: space-between; min-width: 132px; min-height: 48px; padding: 0 20px; border: 1px solid #ffffff3d; border-radius: 999px; font: 500 16px/1 var(--w-font, ${glassFace}); white-space: normal; overflow-wrap: anywhere; max-width: 100%; }
  .c-pick > button::after { content: '▼'; content: '▼' / ''; font-size: 12px; }
  .c-pick > button[aria-expanded='true']::after { content: '▲'; content: '▲' / ''; }
  .c-pick .c-list { inset-inline: auto 0; bottom: 58px; margin: 0; min-width: 164px; max-width: 220px; padding: 6px; border-radius: 22px; display: flex; flex-direction: column; }
  .c-pick .c-opt { flex: none; justify-content: flex-start; padding: 0 20px; border-radius: 16px; font: 500 16px/1 var(--w-font, ${glassFace}); cursor: pointer; overflow-wrap: anywhere; min-height: 48px; }
  .c-pick .c-opt[aria-selected='true'] { background: #5FE3FF33; color: var(--w-fg, var(--glass-ink)); }
  .dock > .c-list { position: absolute; z-index: auto; inset-inline: 0; top: -152px; bottom: auto; margin: 0; padding: 10px; border-radius: 28px; display: flex; flex-direction: column; gap: 4px; max-height: 176px; overflow: auto; scroll-padding-block-end: 24px; overscroll-behavior: contain; touch-action: pan-y; }
  .results .c-opt { flex: none; flex-wrap: wrap; justify-content: space-between; align-content: center; gap: 4px 10px; min-height: 48px; padding: 4px 20px; border-radius: 18px; font: 500 16px/1 var(--w-font, ${glassFace}); cursor: pointer; }
  .results .c-opt:hover, .c-pick .c-opt:hover { box-shadow: inset 0 0 0 100vmax var(--glass-hover); }
  .results .c-opt[aria-selected='true'] { background: var(--glass-hover); color: var(--w-fg, var(--glass-ink)); box-shadow: inset 3px 0 0 var(--glass-accent); }
  .results .c-opt span { min-width: 0; overflow-wrap: anywhere; }
  .results .c-opt .kind { color: var(--glass-accent); font: 500 12px/1 ${glassMono}; }
  .results .c-opt:is(:hover, [aria-selected='true']) .kind { color: var(--w-fg, var(--glass-ink)); }
  [hidden] { display: none !important; }
  .dock :is(.c-combo input, .c-list, .c-pick > button, .gbtn):focus-visible { outline: 2px solid var(--w-focus, var(--glass-accent)); outline-offset: 3px; }
`;

/**
 * Registers `<ask-dock>`: a search field on glass over an index that the host page gives. Chips put a query into the
 * field, a line says what the search found, a picker chooses the scope, and the results lie above the field. Typing
 * filters the index with no request. Choosing a result sends `pick`, which a listener may cancel, and opens its
 * address through `safeHref`. With `ask`, the placeholder and the empty line offer to ask, and Enter on an empty
 * result sends `ask`; the widget itself sends the query nowhere. With `hotkey` the shortcut (Command on Apple systems,
 * Control elsewhere) moves the focus into the field, from the first dock of the page.
 * Attributes: `items` (a JSON list of `{ title, hint, href, scope }`, which wins over `src`), `src` (the address of
 * such a list), `scopes` (a JSON list of names; the scopes of the items without it; at most 20 either way), `scope` (the chosen one),
 * `suggestions` (a JSON list of `{ label, query }`), `max` (3, at most 20), `hotkey` (a letter), `ask`, `tone`, `clear`, the words
 * of the table of defaults and the shared words `unavailable-text` and `retry-label`.
 * Events: `search` (`{ query, scope, count }`), `pick` (`{ title, href, scope }`, can be cancelled), `ask`
 * (`{ query, scope }`).
 * Custom properties: `--w-fg`, `--w-accent`, `--w-font`, `--w-radius`, `--w-focus`, `--w-glass-tint`,
 * `--w-glass-blur`.
 *
 * @returns The registered element class.
 */
export const defineAskDock = () =>
  defineWidget(
    'ask-dock',
    ({ host, props, emit }) => {
      useGlass();
      const feed = hostData(
        host,
        () => props.items,
        () => props.src,
        readIndex,
      );
      const entries = computed(() => feed.data.value ?? []);
      const index = computed(() => searchable(entries.value));
      const named = computed(() => readScopes(props.scopes));
      const scopes = computed(() =>
        named.value.length ? named.value : scopesOf(entries.value).slice(0, scopeLimit),
      );
      const pickAt = signal(0);
      /** The place of the scope as it was last set here, so that only a choice of the visitor is reported. */
      let knownAt = 0;
      /** The name of the chosen scope, which a new index keeps while it holds it. */
      let kept = '';
      /** The `scope` of the page as it was last read: only a change of it takes the choice back. */
      let asked: string | undefined;
      effect(() => {
        const names = scopes.value;
        const wanted = props.scope;
        if (wanted !== asked) {
          asked = wanted;
          kept = wanted;
        }
        if (names.length === 0) return;
        const at = names.indexOf(kept);
        knownAt = at >= 0 ? at : Math.max(0, names.indexOf(wanted));
        kept = names[knownAt] as string;
        pickAt.value = knownAt;
      });
      const scope = computed(() => scopes.value[pickAt.value]);
      const query = signal('');
      const max = computed(() => Math.min(resultLimit, Math.floor(readNumber(props.max, 3, 1))));
      const found = computed(() => search(index.value, query.value, scope.value, max.value));
      const titles = computed(() => found.value.map((entry) => entry.title));
      const words = computed(() => sharedWords({ ...props, sampleText: '' }));
      /** Whether the address could not be read; a text of the page that cannot be used is an empty index (AC-06). */
      const failed = computed(
        () => feed.state.value === 'unavailable' && props.items.trim() === '',
      );
      const loading = computed(
        () => feed.state.value === 'sample' && props.src.trim() !== '' && !feed.data.value,
      );
      const line = computed(() => {
        if (failed.value) return words.value.unavailable;
        if (!loading.value && entries.value.length === 0) return props.emptyText;
        if (query.value.trim() === '') return say(props.hint, {});
        if (loading.value) return '';
        const count = found.value.length;
        if (count > 0) {
          const part = scope.value;
          return part === undefined
            ? say(props.countAllText, { n: count })
            : say(props.countText, { n: count, scope: part });
        }
        return props.ask ? props.askText : props.noneText;
      });

      let previous = '';
      /** Tells the page what is searched and how many results there are, once there is an index to count in. */
      const report = () => {
        if (loading.value) return;
        emit('search', { query: query.value, scope: scope.value ?? '', count: found.value.length });
      };
      effect(() => {
        const next = query.value;
        if (next === previous) return;
        previous = next;
        untracked(report);
      });
      /** Whether a query may still have to be reported, because the index is on its way. */
      let waiting = false;
      effect(() => {
        if (loading.value) {
          waiting = true;
          return;
        }
        if (!waiting || !feed.data.value) return;
        waiting = false;
        if (previous !== '') untracked(report);
      });

      /**
       * Opens the address of a result, unless the page takes it over.
       *
       * @param entry - The entry.
       */
      const open = (entry: IndexEntry) => {
        const { title, href, scope: part } = entry;
        if (!emit('pick', { title, href, scope: part })) return;
        const address = safeHref(href);
        if (address !== undefined) window.location.assign(address);
      };

      let field!: HTMLInputElement;
      /**
       * Writes a query as if the visitor had typed it, which opens the list.
       *
       * @param text - The query.
       */
      const write = (text: string) => {
        field.focus();
        field.value = text;
        field.dispatchEvent(new Event('input'));
      };
      /**
       * Draws the title and the hint of a result.
       *
       * @param at - The place of the result.
       * @returns The two parts.
       */
      const drawResult = (at: number) => {
        const entry = found.peek()[at] as IndexEntry;
        return [span(entry.title), span({ class: 'kind' }, entry.hint)];
      };
      /**
       * Opens the result that was chosen.
       *
       * @param at - The place of the result.
       */
      const choose = (at: number) => {
        open(found.peek()[at] as IndexEntry);
      };
      /**
       * Asks about a query that found nothing, on a host that offers it.
       *
       * @param text - The query.
       */
      const askAbout = (text: string) => {
        if (props.ask && !loading.value) emit('ask', { query: text, scope: scope.value ?? '' });
      };
      /** Drops what was said after a choice of scope; the line of a failed address stays. */
      const hush = () => {
        if (!failed.peek()) voice.say('');
      };
      /**
       * Keeps the field, so that the shortcut and the chips reach it.
       *
       * @param input - The field.
       */
      const keep = (input: HTMLInputElement) => {
        field = input;
        input.addEventListener('focus', hush);
      };
      let list!: HTMLUListElement;
      /**
       * Keeps the list of results, which is drawn outside the panel: a panel of glass would hold it inside itself.
       *
       * @param made - The list.
       */
      const keepList = (made: HTMLUListElement) => {
        list = made;
      };
      /**
       * Says what the search found, which the field reads out.
       *
       * @returns The line.
       */
      const countText = () => (failed.value ? '' : line.value);
      const combo = searchField({
        label: computed(() => props.fieldName),
        resultsName: computed(() => props.resultsName),
        value: query,
        results: titles,
        countText,
        listClass: 'glass results',
        render: drawResult,
        onchoose: choose,
        onempty: askAbout,
        ref: keep,
        listRef: keepList,
      });
      effect(() => {
        field.placeholder = props.ask ? props.askPlaceholder : props.placeholder;
      });

      const key = computed(() => {
        const letter = props.hotkey.trim();
        return /^[a-z]$/i.test(letter) ? letter : '';
      });
      effect(() => {
        if (key.value === '') return undefined;
        const letter = key.value.toLowerCase();
        docks.set(host, letter);
        const unbind = bindHotkey(key.value, (event) => {
          if (firstDock(letter) !== host || typesElsewhere(event, host)) return false;
          field.focus();
          field.select();
          return true;
        });
        return () => {
          docks.delete(host);
          unbind();
        };
      });

      const said = signal('');
      const voice = announcer(said);
      effect(() => voice.stop);
      effect(() => {
        const text = failed.value ? words.value.unavailable : '';
        untracked(() => voice.say(text));
      });
      effect(() => {
        const at = pickAt.value;
        if (at === knownAt) return;
        knownAt = at;
        untracked(() => {
          kept = scopes.value[at] as string;
          report();
          // the list is closed by now, so the field does not read the new count.
          if (query.value.trim() !== '') voice.say(countText());
        });
      });

      const clearName = computed(() => props.clearName);
      const fieldName = computed(() => props.fieldName);
      const cross = svg('path', { d: 'M12 5v14M5 12h14' });
      const plus = svg(
        'svg',
        {
          viewBox: '0 0 24 24',
          width: '20',
          height: '20',
          fill: 'none',
          stroke: 'currentColor',
          'stroke-width': '1.8',
          'stroke-linecap': 'round',
          'stroke-linejoin': 'round',
          'aria-hidden': 'true',
        },
        cross,
      );
      const clear = button(
        {
          type: 'button',
          class: 'gbtn glass clear',
          'aria-label': clearName,
          /** Empties the field and puts the focus in it. */
          onclick: () => {
            write('');
          },
        },
        plus,
      );
      /**
       * Makes the button of one chip.
       *
       * @param suggestion - The chip.
       * @returns The button.
       */
      const chip = ({ label, query: text }: Suggestion) => {
        const made = button({ type: 'button', class: 'gbtn glass' }, label);
        made.addEventListener('click', () => write(text));
        return made;
      };
      /**
       * Draws the clear button and the chips of the page.
       *
       * @returns The buttons.
       */
      const row = () => [clear, ...readSuggestions(props.suggestions).map(chip)];
      const chips = div({ class: 'chips' }, row);
      const scopePicker = picker({
        name: computed(() => props.scopeName),
        options: scopes,
        index: pickAt,
        triggerClass: 'gbtn glass',
        listClass: 'glass',
      });
      /** Asks the address again and puts the focus back in the field. */
      const again = () => {
        voice.say('');
        feed.retry();
        field.focus();
      };

      return div(
        {
          class: 'dock',
          role: 'search',
          'aria-label': fieldName,
        },
        list,
        chips,
        div(
          { class: 'panel glass' },
          div({ class: 'top' }, combo, () =>
            key.value
              ? span({ class: 'key', 'aria-hidden': 'true' }, hotkeyLabel(key.value))
              : null,
          ),
          div(
            { class: 'row' },
            span({ class: 'status glass-label' }, span(line), () => {
              if (!failed.value) return null;
              const retry = action({ label: words.value.retry, onpress: again });
              retry.classList.add('gbtn', 'glass');
              return retry;
            }),
            div({ class: 'scope' }, scopePicker),
          ),
        ),
        span({ class: 'c-vh', role: 'status' }, said),
      );
    },
    {
      attributes: {
        items: '',
        src: '',
        scopes: '',
        scope: '',
        suggestions: '',
        max: '3',
        hotkey: '',
        ask: false,
        tone: 'dark',
        clear: false,
        ...wordAttributes(wordDefaults),
        unavailableText: '',
        retryLabel: '',
      },
      css: widgetCss(controlsCss + glassCss + css),
    },
  );
