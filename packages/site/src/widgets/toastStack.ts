import { computed, defineWidget, effect, signal, tags, untracked } from 'ecmact';
import { controlsCss, noticeList, type Notice } from '@site/widgets/controls';
import { glassCss, useGlass } from '@site/widgets/glass';
import { readNumber, readRecords, svg, widgetCss } from '@site/widgets/kit';
import { say, wordAttributes } from '@site/widgets/words';

const { p, span, div } = tags;

/** The default words of the widget, by the name of the attribute (S08, PL8). Each is the default of its row. */
const wordDefaults = {
  label: 'Notifications',
  'dismiss-name': 'Dismiss {title}',
  'ok-name': 'Done',
  'info-name': 'Note',
  'warn-name': 'Warning',
};

/** The kinds of a notice, the first of which stands for any other. */
const kinds = ['info', 'ok', 'warn'] as const;

/** The kind of a notice. */
export type ToastKind = (typeof kinds)[number];

/** One notice of the list. */
export interface Toast {
  /** Its id, which the event of a dismissal carries. */
  id: string;
  /** Its title, which may be empty. */
  title: string;
  /** Its line of text, which may be empty. */
  body: string;
  /** What kind of notice it is. */
  kind: ToastKind;
}

/** The most notices that are read from a list and that `max` can ask for. */
const most = { read: 100, shown: 20 };

/** The shortest time of a notice that runs out, in seconds (E08). */
const shortest = 5;

/** How long after it ran out a row that is still held is looked at again, in milliseconds. */
const recheck = 1000;

/** The longest time in seconds that a timer of the browser holds. */
const longest = 2_147_483;

/**
 * Reads the text of a part of a notice.
 *
 * @param value - The part.
 * @returns The text; empty for anything else.
 */
const textOf = (value: unknown) => (typeof value === 'string' ? value : '');

/**
 * Reads the list of section 7.5: `[{ "id", "title", "body", "kind" }]`, newest first. An item with no id, one with
 * neither a title nor a body, and a second item with the same id are left out; at most a hundred are read.
 *
 * @param value - The attribute.
 * @returns The notices; none for another shape.
 */
export const readToasts = (value: string): Toast[] => {
  const seen = new Set<string>();
  const read: Toast[] = [];
  for (const item of readRecords(value) ?? []) {
    if (read.length === most.read) break;
    const id = textOf(item.id).trim();
    const title = textOf(item.title).trim();
    const body = textOf(item.body).trim();
    if (id === '' || (title === '' && body === '') || seen.has(id)) continue;
    seen.add(id);
    read.push({ id, title, body, kind: kinds.find((known) => known === item.kind) ?? kinds[0] });
  }
  return read;
};

/** What a row that runs out keeps: what is left of its time and the timer that takes it. */
interface Countdown {
  /** The milliseconds left when the timer was last started. */
  left: number;
  /** When the timer was last started. */
  from: number;
  /** The timer, while it runs. */
  timer: ReturnType<typeof setTimeout> | undefined;
}

// the rows as the board draws them: the newest on top, each a little narrower than the one above it. The dismiss
// button is 44 by 44 pixels and takes the room of the 40 pixels that are drawn (section 2.6 row 5), which blur what
// is behind them, as the board does (D253).
const css = `
  :host { display: flex; flex-direction: column; flex: 1; min-width: 0; min-height: 0; }
  .c-notice { gap: 12px; min-height: 44px; line-height: normal; border-radius: var(--w-radius, 24px); }
  .c-note { justify-content: flex-start; gap: 14px; flex: none; padding: 12px 8px 12px 18px; border-radius: var(--w-radius, 24px); }
  .c-note:nth-child(2) { transform: scale(0.97); }
  .c-note:nth-child(n + 3) { transform: scale(0.94); }
  .dot { flex: none; width: 10px; height: 10px; border-radius: 50%; background: var(--dot); box-shadow: 0 0 12px var(--dot); }
  .dot.ok { --dot: #9dff6a; }
  .dot.info { --dot: var(--glass-accent); }
  .dot.warn { --dot: #ffb347; }
  :host([tone='light']) .dot.ok { --dot: #276c0f; }
  :host([tone='light']) .dot.warn { --dot: #9a5b00; }
  .text { flex: 1; min-width: 0; overflow-wrap: anywhere; }
  .title { margin: 0; font-size: 15px; font-weight: 600; line-height: 1.25; }
  .body { margin: 4px 0 0; font-size: 13px; line-height: 1.3; color: var(--w-fg, #d6eef5cc); }
  :host([tone='light']) .body { color: var(--w-fg, var(--glass-muted)); }
  .title:empty, .body:empty { display: none; }
  .title:empty + .body { margin: 0; }
  .c-notice .c-note button { flex: none; width: 44px; min-width: 44px; height: 44px; min-height: 44px; margin: -2px; padding: 0; border: 0; border-radius: 999px; background: transparent; color: var(--w-fg, var(--glass-ink)); position: relative; isolation: isolate; }
  .c-notice .c-note button::after { content: ''; position: absolute; inset: -2px; border-radius: inherit; }
  .c-notice .c-note button:hover { box-shadow: inset 0 0 0 100vmax var(--glass-hover); }
  @supports (backdrop-filter: blur(1px)) or (-webkit-backdrop-filter: blur(1px)) {
    .c-notice .c-note button::before { content: ''; position: absolute; inset: 2px; z-index: -1; border-radius: inherit; -webkit-backdrop-filter: blur(var(--w-glass-blur, 12px)) saturate(150%); backdrop-filter: blur(var(--w-glass-blur, 12px)) saturate(150%); }
    @media (prefers-reduced-transparency: reduce) {
      .c-notice .c-note button::before { -webkit-backdrop-filter: none; backdrop-filter: none; }
    }
  }
  .c-notice:focus-visible, .c-notice .c-note button:focus-visible { outline: 2px solid var(--w-focus, var(--glass-accent)); outline-offset: 3px; }
`;

/**
 * Registers `<toast-stack>`: the notices of the host page as a stack of glass rows, the newest on top, at most `max`.
 * A row has a dot in the colour of its kind, a word for that kind that assistive technology reads, a title, a line and
 * a button that dismisses it. A dismissed notice leaves the stack, sends `dismiss` and stays hidden while its id is in
 * the list. The stack is a log that exists before the first notice. Nothing runs out unless `duration` is set (in
 * seconds, at least 5), and a row under the pointer or the focus does not run out; a row that runs out sends
 * `dismiss` too.
 * Attributes: `items` (a JSON list of `{ id, title, body, kind }`, newest first; `kind` is `ok`, `info` or `warn`),
 * `max` (3, at most 20), `duration` (0), `tone`, `clear` and the words of the table of defaults.
 * Events: `dismiss` (`{ id }`).
 * Custom properties: `--w-fg`, `--w-accent`, `--w-font`, `--w-radius`, `--w-focus`, `--w-glass-tint`,
 * `--w-glass-blur`.
 *
 * @returns The registered element class.
 */
export const defineToastStack = () =>
  defineWidget(
    'toast-stack',
    ({ props, emit }) => {
      useGlass();
      const list = computed(() => readToasts(props.items));
      const gone = signal<ReadonlySet<string>>(new Set());
      /** The rows that were made: a row is drawn anew only when what it shows changes. */
      const made = new Map<string, { shows: string; notice: Notice }>();
      /** The words that each id has announced: a row that is made again with the same words is not announced again. */
      const announced = new Map<string, string>();
      /** The row of each id, as it is drawn now. */
      const drawn = new Map<string, HTMLElement>();
      // an id stays hidden only while the list holds it, so a page may show it again later, as a new notice.
      effect(() => {
        const held = new Set(list.value.map((toast) => toast.id));
        [made, announced, drawn].forEach((kept) =>
          kept.forEach((_, id) => {
            if (!held.has(id)) kept.delete(id);
          }),
        );
        const before = gone.peek();
        const next = new Set([...before].filter((id) => held.has(id)));
        if (next.size !== before.size) gone.value = next;
      });
      const max = computed(() => Math.min(most.shown, Math.floor(readNumber(props.max, 3, 1))));
      const shown = computed(() =>
        list.value.filter((toast) => !gone.value.has(toast.id)).slice(0, max.value),
      );
      /**
       * Takes a notice off the stack and tells the page.
       *
       * @param id - Its id.
       */
      const dismiss = (id: string) => {
        gone.value = new Set([...gone.peek(), id]);
        emit('dismiss', { id });
      };

      const seconds = computed(() => {
        const asked = readNumber(props.duration, 0);
        return asked > 0 ? Math.min(longest, Math.max(shortest, asked)) : 0;
      });
      /** The rows that the pointer is on, or that hold the focus. */
      const under = new Set<string>();
      const focused = new Set<string>();
      const runs = new Map<string, Countdown>();
      /**
       * Says whether the pointer or the focus is on the row of a notice. A screen with no hover leaves `:hover` on what
       * was tapped last, which would hold a notice for good, so the pointer is asked about only where it hovers.
       *
       * @param id - Its id.
       * @returns Whether it is held.
       */
      const onRow = (id: string) =>
        drawn
          .get(id)
          ?.matches(
            window.matchMedia('(hover: hover)').matches ? ':hover, :focus-within' : ':focus-within',
          );
      /**
       * Starts the timer of a row. A row that was drawn anew under a still pointer was told nothing of it, so the row
       * itself is asked before it leaves, and is looked at again while the pointer or the focus is on it (WCAG 2.2.1).
       *
       * @param id - Its id.
       * @param run - The countdown.
       */
      const start = (id: string, run: Countdown) => {
        run.from = Date.now();
        run.timer = setTimeout(() => {
          if (!onRow(id)) return dismiss(id);
          run.left = recheck;
          start(id, run);
        }, run.left);
      };
      /**
       * Stops the timer of a row and keeps what is left of its time.
       *
       * @param run - The countdown.
       */
      const pause = (run: Countdown) => {
        if (run.timer === undefined) return;
        clearTimeout(run.timer);
        run.timer = undefined;
        run.left -= Date.now() - run.from;
      };
      /** Starts or stops the timer of every row, by the pointer and the focus. */
      const keepTime = () => {
        runs.forEach((run, id) => {
          if (under.has(id) || focused.has(id)) pause(run);
          else if (run.timer === undefined) start(id, run);
        });
      };
      let timed = 0;
      effect(() => {
        const time = seconds.value * 1000;
        const ids = shown.value.map((toast) => toast.id);
        runs.forEach((run, id) => {
          if (time === timed && ids.includes(id)) return;
          pause(run);
          runs.delete(id);
        });
        timed = time;
        [under, focused].forEach((held) =>
          held.forEach((id) => {
            if (!ids.includes(id)) held.delete(id);
          }),
        );
        if (time === 0) return;
        ids.forEach((id) => {
          if (!runs.has(id)) runs.set(id, { left: time, from: 0, timer: undefined });
        });
        untracked(keepTime);
      });
      effect(() => () => {
        runs.forEach(pause);
        runs.clear();
      });

      /**
       * Makes the word for a kind.
       *
       * @param kind - The kind.
       * @returns The word of the page.
       */
      const wordOf = (kind: ToastKind) =>
        ({ ok: props.okName, info: props.infoName, warn: props.warnName })[kind];
      const byId = computed(() => new Map(list.value.map((toast) => [toast.id, toast])));
      const rows = computed<Notice[]>(() =>
        shown.value.map((toast) => {
          const shows = JSON.stringify([toast, props.dismissName]);
          let row = made.get(toast.id);
          if (row?.shows !== shows) {
            row = { shows, notice: { id: toast.id, title: toast.title } };
            made.set(toast.id, row);
          }
          return row.notice;
        }),
      );
      /**
       * Draws the dot and the words of a notice.
       *
       * @param notice - The notice.
       * @returns The parts.
       */
      const draw = ({ id }: Notice) => {
        const { title, body, kind } = byId.peek().get(id) as Toast;
        return [
          span({ class: `dot ${kind}`, 'aria-hidden': 'true' }),
          div(
            { class: 'text' },
            span({ class: 'c-vh' }, () => `${wordOf(kind)}: `),
            p({ class: 'title' }, title),
            p({ class: 'body' }, body),
          ),
        ];
      };
      /**
       * Names the dismiss button after what it dismisses: the title, else the line.
       *
       * @param notice - The notice.
       * @returns The name.
       */
      const dismissName = ({ id }: Notice) => {
        const toast = byId.peek().get(id) as Toast;
        return say(props.dismissName, { title: toast.title || toast.body });
      };
      /**
       * Makes the cross of a button.
       *
       * @returns The drawing.
       */
      const cross = () => {
        const lines = svg('path', { d: 'M6 6l12 12M18 6L6 18' });
        return svg(
          'svg',
          {
            viewBox: '0 0 24 24',
            width: '16',
            height: '16',
            fill: 'none',
            stroke: 'currentColor',
            'stroke-width': '2',
            'stroke-linecap': 'round',
            'aria-hidden': 'true',
          },
          lines,
        );
      };
      /**
       * Watches the pointer and the focus on a row.
       *
       * @param row - The row.
       * @param notice - Its notice.
       */
      const watch = (row: HTMLElement, { id }: Notice) => {
        row.classList.add('glass');
        drawn.set(id, row);
        const { title, body, kind } = byId.peek().get(id) as Toast;
        const words = JSON.stringify([title, body, kind]);
        if (announced.get(id) === words) row.setAttribute('aria-live', 'off');
        announced.set(id, words);
        // the row that this one replaces never says that the pointer or the focus left it.
        under.delete(id);
        focused.delete(id);
        keepTime();
        /**
         * Holds or frees the row and starts or stops its timer.
         *
         * @param held - The set that the event belongs to.
         * @param on - Whether the row is held.
         * @returns The listener.
         */
        const hold = (held: Set<string>, on: boolean) => () => {
          if (on) held.add(id);
          else held.delete(id);
          keepTime();
        };
        row.addEventListener('pointerenter', hold(under, true));
        row.addEventListener('pointerleave', hold(under, false));
        row.addEventListener('focusin', hold(focused, true));
        row.addEventListener('focusout', hold(focused, false));
      };
      return noticeList({
        name: computed(() => props.label),
        items: rows,
        dismissName,
        ondismiss: dismiss,
        draw,
        mark: cross,
        onrow: watch,
      });
    },
    {
      attributes: {
        items: '',
        max: '3',
        duration: '0',
        tone: 'dark',
        clear: false,
        ...wordAttributes(wordDefaults),
      },
      css: widgetCss(controlsCss + glassCss + css),
    },
  );
