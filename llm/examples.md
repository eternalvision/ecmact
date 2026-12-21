# Examples

## state

<a id="exposure"></a>
### Exposure triangle

Aperture, shutter and ISO are three signals; the exposure value is computed from them. Guide: [signals](signals.md). Running: https://ecmact.dev/examples#exposure

```ts title="exposure.ts"
import { batch, computed, effect, em, signal, tags, untracked, type Signal } from 'ecmact';

const { b, button, div, em: emphasis, output, small, span } = tags;

const css = `
  :host {
    display: block;
    color-scheme: light;
    padding: 20px;
    background: #e6eaf0;
    color: #1f2933;
    font-family: ui-rounded, 'SF Pro Rounded', 'Arial Rounded MT Bold', 'Hiragino Maru Gothic ProN', Quicksand, Comfortaa, Manjari, Calibri, sans-serif;
  }
  .glass {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 14px;
  }
  .glass > div:not(.ev) {
    position: relative;
    padding: 14px 6px 12px;
    border-radius: 22px;
    text-align: center;
    background: #e6eaf0;
    box-shadow: 6px 6px 14px #c3cad5, -6px -6px 14px #ffffff;
  }
  small {
    display: block;
    font-size: 12.5px;
    font-weight: 600;
    color: #52606d;
    text-transform: lowercase;
  }
  small::first-letter {
    text-transform: capitalize;
  }
  .glass > div:nth-child(3) small {
    text-transform: none;
  }
  b, output {
    display: block;
    font-weight: 800;
    font-size: clamp(20px, 6.4vw, 25px);
    letter-spacing: -0.02em;
    line-height: 1.25;
  }
  em {
    position: absolute;
    top: -7px;
    right: -5px;
    padding: 1px 7px;
    border-radius: 999px;
    background: #fff;
    color: #b83a00;
    font-style: normal;
    font-size: 12px;
    font-weight: 700;
    box-shadow: 2px 2px 5px #c3cad5;
  }
  .ev {
    grid-column: 1 / -1;
    position: relative;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 2px 12px;
    padding: 12px 20px;
    border-radius: 24px;
    box-shadow: inset 5px 5px 10px #c3cad5, inset -5px -5px 10px #ffffff;
  }
  .ev output {
    font-size: clamp(26px, 8vw, 34px);
    color: #b83a00;
  }
  .ev em {
    position: static;
  }
  .tape {
    flex-basis: 100%;
    font-size: 12.5px;
    font-weight: 600;
    color: #52606d;
    text-transform: lowercase;
    overflow-wrap: anywhere;
  }
  .keys {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 14px;
    margin-top: 18px;
  }
  .pair {
    display: flex;
    border-radius: 999px;
    box-shadow: 5px 5px 12px #c3cad5, -5px -5px 12px #ffffff;
  }
  .pair button {
    flex: 1;
    min-height: 44px;
    padding: 0;
    border: 0;
    background: transparent;
    color: #1f2933;
    font: inherit;
    font-size: 22px;
    font-weight: 800;
    cursor: pointer;
  }
  .pair button:first-child {
    border-radius: 999px 0 0 999px;
  }
  .pair button:last-child {
    border-radius: 0 999px 999px 0;
    box-shadow: inset 2px 0 0 #d3d9e2;
  }
  .pair button:active {
    box-shadow: inset 4px 4px 8px #c3cad5, inset -4px -4px 8px #ffffff;
  }
  .lock {
    grid-column: 1 / -1;
    display: flex;
    align-items: center;
    justify-content: space-between;
    min-height: 50px;
    padding: 0 10px 0 20px;
    border: 0;
    border-radius: 999px;
    background: #e6eaf0;
    box-shadow: 5px 5px 12px #c3cad5, -5px -5px 12px #ffffff;
    color: #1f2933;
    font: inherit;
    font-size: 15px;
    font-weight: 700;
    cursor: pointer;
  }
  .lock::after {
    content: '';
    width: 54px;
    height: 30px;
    border-radius: 999px;
    background: radial-gradient(circle closest-side, #fff 76%, transparent 82%) 0 0 / 30px 30px no-repeat #75808f;
    box-shadow: inset 2px 2px 4px rgba(31, 41, 51, 0.28);
  }
  .lock[aria-pressed='true']::after {
    background-position: 24px 0;
    background-color: #e24a08;
  }
  :focus-visible {
    outline: 3px solid #1f2933;
    outline-offset: 3px;
  }
  @media (prefers-reduced-motion: no-preference) {
    .lock::after {
      transition: background-position 0.2s;
    }
  }
`;

const apertures = ['1.4', '2', '2.8', '4', '5.6', '8', '11', '16'];
const shutters = ['15', '30', '60', '125', '250', '500', '1000'];
const isos = ['100', '200', '400', '800', '1600', '3200'];

interface Axis {
    value: Signal<number>;
    size: number;
    partner: 'aperture' | 'shutter';
    sign: 1 | -1;
}

export const create = () => {
  const aperture = signal(4);
  const shutter = signal(3);
  const iso = signal(2);
  const lock = signal(false);
  const tape = signal<number[]>([]);
  const ev = computed(() => aperture.value + 1 + 4 + shutter.value - iso.value);
  const axes: Record<'aperture' | 'shutter' | 'iso', Axis> = {
    aperture: { value: aperture, size: apertures.length, partner: 'shutter', sign: -1 },
    shutter: { value: shutter, size: shutters.length, partner: 'aperture', sign: -1 },
    iso: { value: iso, size: isos.length, partner: 'shutter', sign: 1 },
  };

    const counted = (read: () => string) => {
    const runs = signal(0);
    return {
      runs,
      text: () => {
        const text = read();
        untracked(() => {
          runs.value++;
        });
        return text;
      },
    };
  };

    const press = (name: keyof typeof axes, delta: number) => {
    const axis = axes[name];
    const partner = axes[axis.partner];
    const next = axis.value.peek() + delta;
    if (next < 0 || next >= axis.size) return;
    if (!lock.peek()) {
      axis.value.value = next;
      return;
    }
    const other = partner.value.peek() + delta * axis.sign;
    if (other < 0 || other >= partner.size) return;
    batch(() => {
      axis.value.value = next;
      partner.value.value = other;
    });
  };

  const readouts = {
    aperture: counted(() => `f/${apertures[aperture.value]}`),
    shutter: counted(() => `1/${shutters[shutter.value]}`),
    iso: counted(() => `${isos[iso.value]}`),
    ev: counted(() => `EV ${ev.value.toFixed(1)}`),
  };

    const cell = (label: string, name: keyof typeof readouts) =>
    div(
      small(label),
      b({ 'data-readout': name }, readouts[name].text),
      emphasis({ 'data-runs': name }, () => `x${readouts[name].runs.value}`),
    );

    const keys = (name: keyof typeof axes, less: string, more: string) =>
    div(
      { class: 'pair' },
      button({ type: 'button', 'aria-label': less, onclick: () => press(name, -1) }, '-'),
      button({ type: 'button', 'aria-label': more, onclick: () => press(name, 1) }, '+'),
    );

  return em.Exposure(
    {
      css,
      mounted: () => {
        effect(() => {
          const value = ev.value;
          untracked(() => {
            if (tape.value.at(-1) !== value) tape.value = [...tape.value, value].slice(-6);
          });
        });
      },
    },
    div(
      { class: 'glass' },
      cell('APERTURE', 'aperture'),
      cell('SHUTTER', 'shutter'),
      cell('ISO', 'iso'),
      div(
        { class: 'ev' },
        small('EXPOSURE VALUE'),
        output({ 'data-readout': 'ev' }, readouts.ev.text),
        emphasis({ 'data-runs': 'ev' }, () => `x${readouts.ev.runs.value}`),
        span({ class: 'tape', 'data-tape': '' }, () => `TAPE ${tape.value.join(' > ')}`),
      ),
    ),
    div(
      { class: 'keys' },
      keys('aperture', 'Wider aperture', 'Narrower aperture'),
      keys('shutter', 'Slower shutter', 'Faster shutter'),
      keys('iso', 'Lower ISO', 'Higher ISO'),
      button(
        {
          type: 'button',
          class: 'lock',
          'aria-pressed': () => String(lock.value),
          onclick: () => {
            lock.value = !lock.value;
          },
        },
        () => (lock.value ? 'EV lock: on' : 'EV lock: off'),
      ),
    ),
  );
};
```

<a id="setlist"></a>
### Setlist for tonight

A band's running order: reorder the songs and keep an eye on the curfew. Guide: [components](components.md). Running: https://ecmact.dev/examples#setlist

```ts title="setlist.ts"
import { computed, createStore, each, em, signal, tags } from 'ecmact';

const { button, div, form, input, li, ol, p, span } = tags;

const css = `
  :host {
    display: block;
    color-scheme: light;
    padding: 18px;
    background: #ff5ca8;
    color: #111111;
    font-family: system-ui, -apple-system, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
  }
  ol {
    display: grid;
    gap: 10px;
    margin: 0;
    padding: 0;
    list-style: none;
    counter-reset: song;
  }
  li {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px 8px;
    padding: 7px 8px 7px 10px;
    border: 3px solid #111111;
    border-radius: 14px;
    background: #ffffff;
    box-shadow: 4px 4px 0 #111111;
    font-size: 16px;
    font-weight: 800;
  }
  li:hover,
  li:focus-within {
    transform: translate(-2px, -2px);
    box-shadow: 7px 7px 0 #111111;
  }
  li::before {
    counter-increment: song;
    content: counter(song);
    display: grid;
    place-items: center;
    width: 26px;
    height: 26px;
    border-radius: 50%;
    background: #111111;
    color: #ffffff;
    font-size: 13px;
  }
  li.empty {
    justify-content: center;
    padding: 14px 12px;
    text-align: center;
  }
  li.empty::before {
    display: none;
  }
  .title {
    flex: 1 1 96px;
    min-width: 0;
    letter-spacing: -0.01em;
    overflow-wrap: anywhere;
  }
  li > span:nth-child(2) {
    padding: 1px 8px;
    border: 2px solid #111111;
    border-radius: 999px;
    background: #c6ff3d;
    font-size: 13px;
  }
  .controls {
    display: flex;
    gap: 4px;
    margin-left: auto;
  }
  button {
    min-width: 32px;
    min-height: 32px;
    padding: 0;
    border: 2px solid #111111;
    border-radius: 50%;
    background: #ffe14a;
    color: #111111;
    font: inherit;
    font-size: 15px;
    font-weight: 900;
    cursor: pointer;
  }
  .controls button[aria-pressed='true'] {
    background: #111111;
    color: #c6ff3d;
  }
  li.played {
    background: #ffe1ef;
    box-shadow: 2px 2px 0 #111111;
  }
  .played .title {
    text-decoration: line-through;
    text-decoration-thickness: 3px;
  }
  form {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin: 16px 0 0;
  }
  input {
    min-width: 0;
    padding: 8px 10px;
    border: 3px solid #111111;
    border-radius: 12px;
    background: #ffffff;
    color: #111111;
    font: inherit;
    font-size: 15px;
    font-weight: 700;
  }
  input::placeholder {
    color: #595959;
    opacity: 1;
  }
  input[name='title'] {
    flex: 1 1 9rem;
  }
  input[name='minutes'] {
    width: 58px;
  }
  form button {
    padding: 8px 16px;
    border-radius: 12px;
    background: #c6ff3d;
    box-shadow: 3px 3px 0 #111111;
    font-weight: 900;
  }
  .sum {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 6px 10px;
    margin: 14px 0 0;
    padding: 7px 8px 7px 16px;
    border-radius: 26px;
    background: #111111;
    color: #ffffff;
    font-size: 15px;
    font-weight: 800;
  }
  .sum.over .total {
    color: #ff9fa0;
  }
  .curfew {
    display: flex;
    gap: 4px;
  }
  .curfew button {
    min-width: 40px;
    padding: 0 8px;
    border-color: #ffffff;
    border-radius: 999px;
    font-size: 13px;
  }
  :focus-visible {
    outline: 3px solid #111111;
    outline-offset: 3px;
  }
  .sum :focus-visible {
    outline-color: #ffffff;
  }
  @media (prefers-reduced-motion: no-preference) {
    li {
      transition: transform 0.12s, box-shadow 0.12s;
    }
  }
`;

interface Song {
    id: number;
    title: string;
    minutes: number;
    played: boolean;
}

export const create = () => {
  let next = 5;
  const store = createStore(
    {
      songs: [
        { id: 1, title: 'Opening drone', minutes: 4, played: false },
        { id: 2, title: 'Harbour lights', minutes: 6, played: false },
        { id: 3, title: 'The long one', minutes: 11, played: false },
        { id: 4, title: 'Encore, maybe', minutes: 5, played: false },
      ] as Song[],
      curfew: 45,
    },
    (set) => ({
      add: (title: string, minutes: number) =>
        set(({ songs }) => ({ songs: [...songs, { id: next++, title, minutes, played: false }] })),
      move: (id: number, offset: number) =>
        set((state) => {
          const from = state.songs.findIndex((song) => song.id === id);
          const to = from + offset;
          if (from < 0 || to < 0 || to >= state.songs.length) return state;
          const songs = [...state.songs];
          [songs[from], songs[to]] = [songs[to] as Song, songs[from] as Song];
          return { songs };
        }),
      toggle: (id: number) =>
        set(({ songs }) => ({
          songs: songs.map((song) => (song.id === id ? { ...song, played: !song.played } : song)),
        })),
      remove: (id: number) => set(({ songs }) => ({ songs: songs.filter((s) => s.id !== id) })),
      stretch: (minutes: number) =>
        set(({ curfew }) => ({ curfew: Math.max(5, curfew + minutes) })),
    }),
  );
  const title = signal('');
  const minutes = signal(4);
  const total = computed(() => store.songs.reduce((sum, song) => sum + song.minutes, 0));

    const control = (
    name: string,
    symbol: string,
    action: (event: Event) => void,
    pressed?: boolean,
  ) =>
    button(
      {
        type: 'button',
        'aria-label': name,
        'aria-pressed': pressed === undefined ? undefined : String(pressed),
        onclick: action,
      },
      symbol,
    );

    const dismiss = (event: Event, id: number) => {
    const row = (event.currentTarget as HTMLElement).closest('li') as HTMLElement;
    const near = row.nextElementSibling ?? row.previousElementSibling;
    const root = row.getRootNode() as ShadowRoot;
    store.remove(id);
    const target =
      near?.querySelector<HTMLElement>('[aria-label^="Remove"]') ??
      root.querySelector<HTMLElement>('input[name="title"]');
    target?.focus();
  };

  return em.Setlist(
    { css },
    ol(
      each(
        () => store.songs,
        (song) =>
          li(
            { class: { played: song.played } },
            span({ class: 'title' }, song.title),
            span(`${song.minutes}'`),
            span(
              { class: 'controls' },
              control(`Move ${song.title} up`, '↑', () => store.move(song.id, -1)),
              control(`Move ${song.title} down`, '↓', () => store.move(song.id, 1)),
              control(`Played ${song.title}`, '✓', () => store.toggle(song.id), song.played),
              control(`Remove ${song.title}`, '×', (event) => dismiss(event, song.id)),
            ),
          ),
        {
          by: (song) => song.id,
          empty: li({ class: 'empty' }, 'The set list is empty. Add a song.'),
        },
      ),
    ),
    form(
      {
        onsubmit: (event) => {
          event.preventDefault();
          const name = title.value.trim();
          if (name === '' || !(minutes.value >= 1)) return;
          store.add(name, Math.round(minutes.value));
          title.value = '';
        },
      },
      input({ name: 'title', bind: title, placeholder: 'Song title', 'aria-label': 'Song title' }),
      input({
        name: 'minutes',
        type: 'number',
        min: 1,
        max: 30,
        bind: minutes,
        'aria-label': 'Minutes',
      }),
      button({ type: 'submit' }, 'Add'),
    ),
    div(
      { class: { sum: true, over: () => total.value > store.curfew } },
      p(
        { class: 'total', style: { margin: 0 } },
        () =>
          `SET ${total.value}' · CURFEW ${store.curfew}'` +
          (total.value > store.curfew ? ` · OVER BY ${total.value - store.curfew}'` : ''),
      ),
      span(
        { class: 'curfew' },
        control('Curfew 5 minutes earlier', '-5', () => store.stretch(-5)),
        control('Curfew 5 minutes later', '+5', () => store.stretch(5)),
      ),
    ),
  );
};
```

<a id="fieldbook"></a>
### Field notebook

A bird-watcher's tally that is still there after a reload. Guide: [state](state.md). Running: https://ecmact.dev/examples#fieldbook

```ts title="fieldbook.ts"
import { createJSONStorage, createStore, each, em, shallow, signal, tags } from 'ecmact';

const { button, div, form, input, p, s, span } = tags;

const css = `
  :host {
    position: relative;
    display: block;
    color-scheme: light;
    padding: 38px 22px 20px;
    background: #fff27a;
    color: #1b3bff;
    font-family: 'Bradley Hand', 'Segoe Print', 'Chalkboard SE', 'Comic Sans MS', 'Comic Neue', cursive;
    font-size: 19px;
    font-weight: 700;
    line-height: 1.3;
  }
  :host::before {
    content: '';
    position: absolute;
    top: 6px;
    left: 50%;
    width: 108px;
    height: 24px;
    transform: translateX(-50%) rotate(-2deg);
    background: rgba(255, 255, 255, 0.55);
    box-shadow: 0 1px 2px rgba(60, 50, 0, 0.18);
  }
  :host::after {
    content: '';
    position: absolute;
    right: 0;
    bottom: 0;
    width: 34px;
    height: 34px;
    background: linear-gradient(135deg, #e9d84e 50%, #f4f4f4 50%);
    box-shadow: -2px -2px 4px rgba(60, 50, 0, 0.14);
  }
  p {
    margin: 0;
  }
  .heading {
    margin: 0 0 6px;
    font-size: 26px;
    text-decoration: underline wavy #c81e4a 2px;
    text-underline-offset: 6px;
  }
  .row {
    display: flex;
    align-items: center;
    gap: 10px;
    min-height: 44px;
    border-bottom: 2px solid rgba(27, 59, 255, 0.22);
  }
  .name {
    flex: 0 0 4.6em;
    min-width: 0;
    overflow-wrap: anywhere;
  }
  .tally {
    flex: 1;
    min-width: 0;
    letter-spacing: 0.16em;
    overflow-wrap: anywhere;
  }
  .tally s {
    margin-right: 0.4em;
    text-decoration-thickness: 2.5px;
  }
  button {
    border: 2.5px solid #1b3bff;
    background: transparent;
    color: #1b3bff;
    font: inherit;
    cursor: pointer;
  }
  .row:nth-of-type(even) button {
    border-radius: 58% 42% 55% 45% / 44% 58% 42% 56%;
    transform: rotate(-4deg);
  }
  .row button {
    width: 34px;
    height: 32px;
    padding: 0;
    border-radius: 46% 54% 42% 58% / 56% 44% 58% 42%;
    font-size: 20px;
    line-height: 1;
  }
  form {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 10px 12px;
    margin-top: 16px;
  }
  input {
    flex: 1 1 100%;
    min-width: 0;
    padding: 4px 2px;
    border: 0;
    border-bottom: 2.5px dashed #1b3bff;
    border-radius: 2px;
    background: transparent;
    color: #1b3bff;
    font: inherit;
  }
  input::placeholder {
    color: #1b3bff;
    font-style: italic;
    opacity: 1;
  }
  form button {
    padding: 5px 16px;
    border-radius: 255px 15px 225px 15px / 15px 225px 15px 255px;
    background: #1b3bff;
    color: #fff27a;
    font-size: 17px;
  }
  form .tear {
    border-style: dashed;
    border-color: #a8103a;
    border-radius: 15px 225px 15px 255px / 255px 15px 225px 15px;
    background: transparent;
    color: #a8103a;
  }
  .status {
    margin: 14px 28px 0 0;
    font-size: 16.5px;
  }
  .status.lost {
    color: #a8103a;
    font-weight: 800;
    text-decoration: underline wavy;
    text-underline-offset: 4px;
  }
  :focus-visible {
    outline: 3px solid #1b3bff;
    outline-offset: 3px;
  }
  .tear:focus-visible {
    outline-color: #a8103a;
  }
  @media (prefers-reduced-motion: no-preference) {
    .row {
      animation: write 0.45s ease-out;
    }
    @keyframes write {
      from { clip-path: inset(0 100% 0 0); }
      to { clip-path: inset(0 0 0 0); }
    }
  }
`;

interface Bird {
    name: string;
    count: number;
}

interface Tally {
    tally: Record<string, number>;
}

const storageKey = 'ecmact-site-fieldbook';

const firstPage = (): Bird[] => [
  { name: 'Wren', count: 7 },
  { name: 'Curlew', count: 2 },
  { name: 'Heron', count: 1 },
];

const migrate = (stored: unknown, version: number) =>
  version === 1
    ? {
        birds: Object.entries((stored as Tally).tally).map(([name, count]) => ({
          name: name.charAt(0).toUpperCase() + name.slice(1),
          count,
        })),
      }
    : { birds: firstPage() };

export const create = () => {
  const kept = signal(true);
  const draft = signal('');

    const careful = <T>(run: () => T) => {
    try {
      return run();
    } catch {
      kept.value = false;
      return null;
    }
  };

  const written = signal(careful(() => localStorage.getItem(storageKey)) !== null);

  const store = createStore(
    { birds: firstPage() },
    (set) => ({
      see: (name: string) =>
        set(({ birds }) => ({
          birds: birds.map((bird) =>
            bird.name === name ? { ...bird, count: bird.count + 1 } : bird,
          ),
        })),
      add: (name: string) =>
        set(({ birds }) =>
          birds.some((bird) => bird.name.toLowerCase() === name.toLowerCase())
            ? { birds }
            : { birds: [...birds, { name, count: 1 }] },
        ),
    }),
    {
      persist: {
        name: storageKey,
        version: 2,
        partialize: ({ birds }) => ({ birds }),
        migrate,
        storage: createJSONStorage(() => ({
          getItem: (key) => careful(() => localStorage.getItem(key)),
          setItem: (key, value) => careful(() => localStorage.setItem(key, value)),
          removeItem: (key) => careful(() => localStorage.removeItem(key)),
        })),
      },
    },
  );
  const counts = store.select(({ birds }) => birds.map((bird) => bird.count), shallow);
  const total = () => counts.value.reduce((sum, count) => sum + count, 0);
  store.watch(
    ({ birds }) => birds.map((bird) => `${bird.name}${bird.count}`).join(),
    () => {
      written.value = true;
    },
  );

    const marks = (count: number) => [
    Array.from({ length: Math.floor(count / 5) }, () => s('||||')),
    '|'.repeat(count % 5),
  ];

    const tear = () => {
    store.setState({ birds: firstPage() });
    careful(() => store.persist?.clearStorage());
    written.value = false;
  };

  return em.Fieldbook(
    { css },
    p({ class: 'heading' }, 'Saltmarsh, Thursday'),
    each(
      () => store.birds,
      (bird) =>
        div(
          { class: 'row' },
          span({ class: 'name' }, bird.name),
          span(
            { class: 'tally', role: 'img', 'aria-label': `${bird.count} ${bird.name}` },
            marks(bird.count),
          ),
          button(
            {
              type: 'button',
              'aria-label': `One more ${bird.name}`,
              onclick: () => store.see(bird.name),
            },
            '+',
          ),
        ),
      { by: (bird) => bird.name },
    ),
    form(
      {
        onsubmit: (event) => {
          event.preventDefault();
          const name = draft.value.trim();
          if (name === '') return;
          store.add(name.charAt(0).toUpperCase() + name.slice(1));
          draft.value = '';
        },
      },
      input({ bind: draft, placeholder: 'another bird', 'aria-label': 'Another bird' }),
      button({ type: 'submit' }, 'write it down'),
      button({ type: 'button', class: 'tear', onclick: tear }, 'tear out the page'),
    ),
    p({ class: { status: true, lost: () => !kept.value }, role: 'status' }, () =>
      !kept.value
        ? 'Storage is blocked: this page will not be kept after the visit.'
        : written.value
          ? `${total()} seen. Written in pencil: reload the page and it stays.`
          : `${total()} seen so far. Add a sighting, then reload the page.`,
    ),
  );
};
```

## interface

<a id="typecase"></a>
### Wood-type poster

Set a headline, choose the ink and the stock, pull a proof. Guide: [styled](styled.md). Running: https://ecmact.dev/examples#typecase

```ts title="typecase.ts"
import {
  computed,
  css,
  keyframes,
  signal,
  styled,
  tags,
  ThemeProvider,
  useTheme,
  type Theme,
} from 'ecmact';

const { div, span } = tags;

const press = keyframes`
  0% { opacity: 0.1; transform: scale(1.03); }
  100% { opacity: 1; transform: none; }
`;

const display = css`
  font-family:
    Impact, Haettenschweiler, 'Franklin Gothic Bold', 'Arial Narrow Bold', 'Arial Black', sans-serif;
`;

const Bench = styled.div`
  color-scheme: light;
  padding: 22px 26px 18px 18px;
  background: ${(props) => String(props.theme.stock)};
  color: ${(props) => String(props.theme.ink)};
  font-family:
    system-ui,
    -apple-system,
    'Segoe UI',
    Roboto,
    'Helvetica Neue',
    Arial,
    sans-serif;
`;

const Poster = styled.div<{ $pressing: boolean }>`
  ${display}
  padding: 18px 14px 20px;
  background: ${(props) => String(props.theme.ink)};
  color: ${(props) => String(props.theme.stock)};
  box-shadow: 10px 10px 0
    color-mix(
      in srgb,
      ${(props) => String(props.theme.ink)} 30%,
      ${(props) => String(props.theme.stock)}
    );
  text-align: center;
  text-transform: uppercase;
  animation: ${(props) => (props.$pressing ? press : 'none')} 0.5s ease-out;

  @media (prefers-reduced-motion: reduce) {
    animation: none;
  }
`;

const Small = styled.div`
  font-size: 16px;
  letter-spacing: 0.14em;
`;

const Headline = styled.div`
  margin: 6px 0 4px;
  font-size: clamp(46px, 16vw, 70px);
  line-height: 0.92;
  overflow-wrap: anywhere;
`;

const Tools = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px 14px;
  margin-top: 24px;
`;

const Swatch = styled.button<{ $color: string; $on: boolean }>`
  width: 30px;
  height: 30px;
  padding: 0;
  border: 3px solid ${(props) => String(props.theme.ink)};
  border-radius: 0;
  background: ${(props) => props.$color};
  box-shadow: ${(props) => (props.$on ? `4px 4px 0 ${String(props.theme.ink)}` : 'none')};
  transform: ${(props) => (props.$on ? 'translate(-2px, -2px)' : 'none')};
  cursor: pointer;

  &:focus-visible {
    outline: 3px solid ${(props) => String(props.theme.ink)};
    outline-offset: 5px;
  }
`;

const Pull = styled.button`
  ${display}
  margin-left: auto;
  padding: 8px 16px;
  border: 0;
  border-radius: 0;
  background: ${(props) => String(props.theme.ink)};
  color: ${(props) => String(props.theme.stock)};
  font-size: 18px;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  cursor: pointer;

  &:focus-visible {
    outline: 3px solid ${(props) => String(props.theme.ink)};
    outline-offset: 3px;
  }
`;

const Field = styled.label`
  display: flex;
  flex: 1 1 100%;
  min-width: 0;
  align-items: center;
  gap: 10px;
  font-size: 14px;
  font-weight: 700;

  input {
    flex: 1;
    min-width: 0;
    padding: 8px 10px;
    border: 0;
    border-bottom: 4px solid ${(props) => String(props.theme.ink)};
    border-radius: 0;
    background: color-mix(
      in srgb,
      ${(props) => String(props.theme.ink)} 5%,
      ${(props) => String(props.theme.stock)}
    );
    color: ${(props) => String(props.theme.ink)};
    font: inherit;
    font-size: 16px;
    font-weight: 700;
  }

  input:focus-visible {
    outline: 3px solid ${(props) => String(props.theme.ink)};
    outline-offset: 3px;
  }
`;

const Colophon = styled.p`
  margin: 14px 0 0;
  font-size: 13.5px;
  font-weight: 600;
`;

const inks = [
  { name: 'Black', color: '#111111' },
  { name: 'Red', color: '#c4161c' },
  { name: 'Blue', color: '#2b2bff' },
];

const stocks = [
  { name: 'Mint', color: '#c8f7dc' },
  { name: 'White', color: '#ffffff' },
  { name: 'Lemon', color: '#fff27a' },
];

export const create = () => {
  const theme = signal<Theme>({
    ink: '#2b2bff',
    inkName: 'Blue',
    stock: '#c8f7dc',
    stockName: 'Mint',
  });
  const headline = signal('Grand opening');
  const pressing = signal(false);

    const proof = () => {
    pressing.value = !matchMedia('(prefers-reduced-motion: reduce)').matches;
  };
  const colophon = signal<Element | undefined>(undefined);

    const choose = (change: Theme) => {
    theme.value = { ...theme.value, ...change };
    proof();
  };

    const swatches = (kind: 'ink' | 'stock', choices: typeof inks) =>
    choices.map(({ name, color }) => {
      const on = computed(() => theme.value[kind] === color);
      return Swatch({
        type: 'button',
        $color: color,
        $on: on,
        'aria-label': `${name} ${kind}`,
        'aria-pressed': () => String(on.value),
        onclick: () => choose({ [kind]: color, [`${kind}Name`]: name }),
      });
    });

  return ThemeProvider(
    { theme },
    Bench(
      Poster(
        {
          $pressing: pressing,
          onanimationend: () => {
            pressing.value = false;
          },
          onanimationcancel: () => {
            pressing.value = false;
          },
        },
        Small('One night only'),
        Headline(headline),
        Small('Doors at eight'),
      ),
      Tools(
        Field(
          span('Headline'),
          tags.input({ bind: headline, maxlength: 24, 'aria-label': 'Headline' }),
        ),
      ),
      Tools(
        div(
          { role: 'group', 'aria-label': 'Ink', style: { display: 'flex', gap: '8px' } },
          swatches('ink', inks),
        ),
        div(
          { role: 'group', 'aria-label': 'Stock', style: { display: 'flex', gap: '8px' } },
          swatches('stock', stocks),
        ),
        Pull({ type: 'button', onclick: proof }, 'Pull a proof'),
      ),
      Colophon({ ref: (element) => (colophon.value = element) }, () => {
        const current = colophon.value && useTheme(colophon.value)?.value;
        return current ? `Set in ${current.inkName} ink on ${current.stockName} stock.` : '';
      }),
    ),
  );
};
```

<a id="customs"></a>
### Customs declaration

Shadow DOM fields that a native form validates, submits and resets. Guide: [forms](forms.md). Running: https://ecmact.dev/examples#customs

```ts title="customs.ts"
import { em, signal, tags } from 'ecmact';

const { button, div, fieldset, form, h4, input, label, legend, p, pre, span } = tags;

const switchRule = `
  input[type='checkbox'] {
    flex: none;
    appearance: none;
    -webkit-appearance: none;
    width: 44px;
    height: 26px;
    margin: 0;
    border-radius: 999px;
    background: radial-gradient(circle closest-side, #ffffff 74%, transparent 80%) 0 0 / 26px 26px
      no-repeat #7a80aa;
    box-shadow: inset 0 1px 3px rgba(27, 31, 59, 0.3);
    cursor: pointer;
  }
  input[type='checkbox']:checked {
    background-position: 18px 0;
    background-color: #3b5bff;
  }
  input[type='checkbox']:disabled {
    cursor: not-allowed;
  }
  @media (prefers-reduced-motion: no-preference) {
    input[type='checkbox'] {
      transition: background-position 0.2s;
    }
  }
`;

const css = `
  :host {
    display: block;
    position: relative;
    container-type: inline-size;
    color-scheme: light;
    padding: 18px;
    background:
      radial-gradient(70% 55% at 0% 0%, #ffb3d9 0, transparent 70%),
      radial-gradient(60% 55% at 100% 25%, #8fd0ff 0, transparent 70%),
      radial-gradient(70% 60% at 55% 100%, #8ff0d2 0, transparent 70%), #eef0ff;
    color: #1b1f3b;
    font-family: system-ui, -apple-system, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
  }
  form {
    box-sizing: border-box;
    max-width: 520px;
    margin: 0 auto;
    padding: 20px 18px 18px;
    border-radius: 28px;
    background: #ffffff;
    box-shadow: 0 12px 30px rgba(60, 50, 140, 0.18);
  }
  @supports (backdrop-filter: blur(1px)) or (-webkit-backdrop-filter: blur(1px)) {
    form {
      background: rgba(255, 255, 255, 0.5);
      -webkit-backdrop-filter: blur(18px) saturate(1.4);
      backdrop-filter: blur(18px) saturate(1.4);
      box-shadow:
        0 12px 30px rgba(60, 50, 140, 0.18),
        inset 0 1px 0 rgba(255, 255, 255, 0.95),
        inset 0 0 0 1px rgba(255, 255, 255, 0.5);
    }
  }
  h4 {
    margin: 0;
    font-size: 21px;
    font-weight: 700;
    letter-spacing: -0.02em;
  }
  .no {
    margin: 2px 0 6px;
    font-size: 13.5px;
    color: #4a4f78;
  }
  label {
    display: block;
    margin-top: 12px;
    font-size: 13.5px;
    font-weight: 600;
  }
  fieldset {
    display: flex;
    flex-wrap: wrap;
    gap: 8px 18px;
    margin: 14px 0 0;
    padding: 12px 14px;
    border: 0;
    border-radius: 20px;
    background: rgba(255, 255, 255, 0.45);
  }
  legend {
    float: left;
    width: 100%;
    padding: 0;
    font-size: 13.5px;
    font-weight: 600;
  }
  fieldset:disabled {
    opacity: 0.7;
  }
  fieldset label,
  .nothing {
    display: flex;
    align-items: center;
    gap: 9px;
    margin-top: 0;
    font-size: 15px;
    font-weight: 500;
  }
  .nothing {
    margin-top: 12px;
    padding-left: 14px;
  }
  ${switchRule}
  .acts {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 10px;
    margin-top: 18px;
  }
  button {
    min-height: 44px;
    padding: 0 22px;
    border: 0;
    border-radius: 999px;
    font: inherit;
    font-size: 15px;
    font-weight: 650;
    cursor: pointer;
  }
  button[type='submit'] {
    background: linear-gradient(135deg, #3b5bff, #5b5bf0);
    color: #ffffff;
    box-shadow: 0 6px 14px rgba(59, 91, 255, 0.4);
  }
  button[type='reset'] {
    background: rgba(255, 255, 255, 0.8);
    color: #1b1f3b;
  }
  :focus-visible {
    outline: 3px solid #1b1f3b;
    outline-offset: 3px;
  }
  .stamp {
    margin-left: auto;
    padding: 3px 12px;
    border: 3px solid currentColor;
    border-radius: 12px;
    color: #9c0f45;
    font-size: 15px;
    font-weight: 800;
    letter-spacing: 0.08em;
    transform: rotate(-8deg);
  }
  .stamp.cleared {
    color: #08593c;
  }
  @container (min-width: 440px) {
    .stamp {
      position: absolute;
      right: 14px;
      top: 30px;
      transform: rotate(-12deg);
    }
  }
  .receipt {
    margin: 14px 0 0;
    padding: 10px 14px;
    border-radius: 16px;
    background: rgba(255, 255, 255, 0.8);
    white-space: pre-wrap;
    overflow-wrap: anywhere;
    font: inherit;
    font-size: 14px;
  }
  @media (prefers-reduced-motion: no-preference) {
    .stamp {
      animation: thud 0.35s cubic-bezier(0.2, 1.4, 0.4, 1);
    }
    @keyframes thud {
      from {
        opacity: 0;
        transform: rotate(-24deg) scale(1.6);
      }
    }
  }
`;

const fieldCss = `
  :host {
    display: block;
  }
  :host(.inline) {
    display: inline-flex;
    vertical-align: middle;
  }
  input[type='text'],
  input[type='date'] {
    box-sizing: border-box;
    display: block;
    width: 100%;
    margin-top: 6px;
    padding: 11px 16px;
    border: 0;
    border-radius: 999px;
    background: rgba(255, 255, 255, 0.82);
    box-shadow:
      inset 0 0 0 2px #6a70a0,
      inset 0 1px 3px rgba(27, 31, 59, 0.16);
    color: #1b1f3b;
    font: inherit;
    font-size: 16px;
    font-weight: 500;
    letter-spacing: 0.04em;
  }
  input:disabled {
    background: rgba(255, 255, 255, 0.5);
    box-shadow: none;
    color: #4a4f78;
    cursor: not-allowed;
  }
  input:user-invalid {
    box-shadow: inset 0 0 0 3px #b3261e;
  }
  ${switchRule}
  input:focus-visible,
  input[type='date']:focus-within {
    outline: 3px solid #1b1f3b;
    outline-offset: 3px;
  }
`;

export const create = () => {
  const nothing = signal(false);
  const stamp = signal<'cleared' | 'refused' | ''>('');
  const receipt = signal('');
  const transit = signal(false);

    const Field = (name: string, control: HTMLInputElement, inline = false) =>
    em.Field({ css: fieldCss, field: true, name, class: inline ? 'inline' : undefined }, control);

    const good = (value: string, title: string) =>
    label(
      Field('goods', input({ type: 'checkbox', value, 'aria-label': title }), true),
      span(title),
    );

  return em.Customs(
    { css },
    form(
      {
        novalidate: true,
        onsubmit: (event) => {
          event.preventDefault();
          const target = event.currentTarget as HTMLFormElement;
          if (!target.checkValidity()) {
            stamp.value = 'refused';
            receipt.value = '';
            target.reportValidity();
            return;
          }
          stamp.value = 'cleared';
          receipt.value = [...new FormData(target)]
            .map(([key, value]) => `${key}=${value}`)
            .join('\n');
        },
        onreset: () => {
          stamp.value = '';
          receipt.value = '';
          nothing.value = false;
          transit.value = false;
        },
      },
      h4('Customs declaration'),
      p({ class: 'no' }, 'Form C-12 · sample'),
      label(
        'Passport, two letters and six digits',
        Field(
          'passport',
          input({
            type: 'text',
            required: true,
            pattern: '[A-Za-z]{2}[0-9]{6}',
            maxlength: 8,
            'aria-label': 'Passport, two letters and six digits',
          }),
        ),
      ),
      label(
        'Arrival date',
        Field(
          'arrival',
          input({
            type: 'date',
            required: true,
            value: '2026-11-21',
            disabled: transit,
            'aria-label': 'Arrival date',
          }),
        ),
      ),
      fieldset(
        { disabled: nothing },
        legend('Goods to declare'),
        good('seeds', 'Seeds'),
        good('cheese', 'Cheese'),
      ),
      label(
        { class: 'nothing' },
        input({ type: 'checkbox', bind: nothing }),
        ' Nothing to declare',
      ),
      label(
        { class: 'nothing' },
        input({ type: 'checkbox', bind: transit }),
        ' In transit: no arrival date',
      ),
      div(
        { class: 'acts' },
        button({ type: 'submit' }, 'Submit'),
        button({ type: 'reset' }, 'Reset'),
        div(
          {
            class: () => ({ stamp: true, cleared: stamp.value === 'cleared' }),
            hidden: () => stamp.value === '',
            role: 'status',
          },
          () => stamp.value.toUpperCase(),
        ),
      ),
      pre({ class: 'receipt', hidden: () => receipt.value === '' }, receipt),
    ),
  );
};
```

<a id="gels"></a>
### Lighting plot

Nested zones of a stage, each able to put a gel in front of its lamps. Guide: [context](context.md). Running: https://ecmact.dev/examples#gels

```ts title="gels.ts"
import {
  computed,
  createContext,
  em,
  signal,
  tags,
  type Child,
  type ReadonlySignal,
  type Signal,
} from 'ecmact';

const { button, div, span } = tags;

const css = `
  :host {
    display: block;
    color-scheme: dark;
    --c: #9aa0b5;
    margin-top: 14px;
    padding: 14px 14px 16px;
    border-radius: 1em;
    font-size: 0.75em;
    line-height: 1.3;
    background:
      radial-gradient(
        120% 90% at 50% 0,
        color-mix(in srgb, var(--c) 24%, transparent),
        transparent 72%
      ),
      #0e0e18;
    box-shadow:
      0 0 0 2.5px color-mix(in srgb, var(--c) 80%, transparent),
      0 0 26px color-mix(in srgb, var(--c) 50%, transparent),
      inset 0 0 26px color-mix(in srgb, var(--c) 16%, transparent);
    color: #f4f4ff;
    font-family: Futura, 'Century Gothic', 'Avenir Next', Avenir, 'URW Gothic', sans-serif;
  }
  .head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    padding-left: 8px;
  }
  .head span {
    font-size: 17px;
    font-weight: 500;
    letter-spacing: 0.03em;
  }
  button {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    min-height: 34px;
    padding: 0 14px 0 10px;
    border: 0;
    border-radius: 999px;
    background: var(--c);
    color: #07070d;
    font: inherit;
    font-size: 14.5px;
    font-weight: 600;
    cursor: pointer;
  }
  button::before {
    content: '';
    width: 12px;
    height: 12px;
    border-radius: 50%;
    background: #07070d;
  }
  button[aria-label$='no gel'] {
    background: #23232f;
    box-shadow: inset 0 0 0 2px #9aa0b5;
    color: #f4f4ff;
  }
  button[aria-label$='no gel']::before {
    background: transparent;
    box-shadow: inset 0 0 0 2px #9aa0b5;
  }
  .actor {
    display: inline-flex;
    align-items: center;
    gap: 9px;
    margin: 10px 0 0 8px;
    color: var(--c);
    font-size: 15.5px;
    font-weight: 500;
    text-shadow: 0 0 14px color-mix(in srgb, var(--c) 80%, transparent);
  }
  .actor::before {
    content: '';
    width: 20px;
    height: 20px;
    border-radius: 50%;
    background: var(--c);
    box-shadow: 0 0 16px var(--c);
  }
  :focus-visible {
    outline: 3px solid #f4f4ff;
    outline-offset: 3px;
  }
  @media (prefers-reduced-motion: no-preference) {
    :host {
      transition:
        box-shadow 0.4s,
        background 0.4s;
    }
  }
`;

const stageCss = `
  :host {
    display: block;
    color-scheme: dark;
    padding: 4px 18px 20px;
    background: #07070d;
    font-size: 53.34px;
  }
`;

interface Gel {
    name: string;
    color: string;
}

const gels: Gel[] = [
  { name: 'rose', color: '#ff5d73' },
  { name: 'sky', color: '#57c7ff' },
  { name: 'amber', color: '#ffd166' },
  { name: 'mint', color: '#8aff9c' },
];

const Light = createContext<ReadonlySignal<string | undefined>>('light');

const Zone = (name: string, gel: Signal<number>, actor: string, inner?: Child) => {
  const self = signal<Element | undefined>(undefined);
  const light = computed(
    () => gels[gel.value]?.color ?? (self.value ? Light.use(self.value)?.value : undefined),
  );

  return em.Zone(
    {
      css,
      provide: Light.provide(light),
      ref: (element) => {
        self.value = element;
      },
      style: { '--c': () => light.value ?? '#9aa0b5' },
    },
    div(
      { class: 'head' },
      span(name),
      button(
        {
          type: 'button',
          'aria-label': () =>
            `Change the ${name.toLowerCase()} gel, now ${gels[gel.value]?.name ?? 'no gel'}`,
          onclick: () => {
            gel.value = gel.value >= gels.length - 1 ? -1 : gel.value + 1;
          },
        },
        () => gels[gel.value]?.name ?? 'no gel',
      ),
    ),
    span({ class: 'actor', style: { '--c': () => Light.use()?.value ?? '#9aa0b5' } }, actor),
    inner,
  );
};

export const create = () => {
  const house = signal(2);
  const stage = signal(-1);
  const spot = signal(1);

  return em.Stage(
    { css: stageCss },
    Zone('House', house, 'Usher', Zone('Stage', stage, 'Chorus', Zone('Spot', spot, 'Soloist'))),
  );
};
```

## requests

<a id="switchboard"></a>
### Telephone exchange

Four lines, four fates of a request: answered, canceled, retried, refused. Guide: [http](http.md). Running: https://ecmact.dev/examples#switchboard

```ts title="switchboard.ts"
import { createHttp, em, signal, tags, type HttpError } from 'ecmact';

const { button, div, p, span } = tags;

const css = `
  :host {
    display: block;
    color-scheme: light;
    padding: 22px 16px 18px;
    background: #ece7ff;
    color: #241b4b;
    font-family: Seravek, 'Gill Sans Nova', 'Gill Sans', Ubuntu, Calibri, 'DejaVu Sans', sans-serif;
  }
  .jacks {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 10px;
  }
  .line {
    position: relative;
    padding: 8px 8px 12px;
    border-radius: 999px 999px 22px 22px;
    background: #ffffff;
  }
  .lamp {
    display: block;
    position: absolute;
    top: 8px;
    left: 8px;
    right: 8px;
    aspect-ratio: 1;
    border-radius: 50%;
    background: #d9d2f5;
  }
  .jack {
    position: relative;
    display: grid;
    justify-items: center;
    gap: 10px;
    width: 100%;
    margin: 0;
    padding: 0;
    border: 0;
    border-radius: 999px 999px 16px 16px;
    background: none;
    color: inherit;
    font: inherit;
    font-size: 14.5px;
    font-weight: 600;
    cursor: pointer;
  }
  .disc {
    width: calc(100% - 14px);
    aspect-ratio: 1;
    margin-top: 7px;
    border-radius: 50%;
    background: radial-gradient(circle, #1b1340 0 24%, #5b3df5 26%);
  }
  .name {
    overflow-wrap: anywhere;
  }
  .ringing {
    background: #fff1d6;
  }
  .ringing .lamp {
    background: #ffb020;
    box-shadow: 0 0 18px 4px rgba(255, 176, 32, 0.75);
  }
  .ringing .disc {
    background: radial-gradient(circle, #ffb020 0 24%, #1b1340 26% 40%, #5b3df5 42%);
  }
  .ok {
    background: #e3fbef;
  }
  .ok .lamp {
    background: #19c37d;
    box-shadow: 0 0 16px 3px rgba(25, 195, 125, 0.6);
  }
  .bad {
    background: #ffe4e4;
  }
  .bad .lamp {
    background: #ff4d4f;
    box-shadow: 0 0 16px 3px rgba(255, 77, 79, 0.6);
  }
  .cut {
    background: #f1eff7;
  }
  .cut .lamp {
    background: #bdb6d9;
  }
  .cut .disc {
    background: radial-gradient(circle, #1b1340 0 24%, #8d84b8 26%);
  }
  .strip {
    margin-top: 16px;
    padding: 12px 16px;
    border-radius: 20px 20px 20px 4px;
    background: #ffffff;
    font-size: 15.5px;
    line-height: 1.4;
    min-height: 3.4em;
    overflow-wrap: anywhere;
  }
  .strip p {
    margin: 0 0 4px;
  }
  :focus-visible {
    outline: 3px solid #241b4b;
    outline-offset: 3px;
  }
  @media (max-width: 480px) {
    :host {
      padding: 20px 12px 16px;
    }
    .jacks {
      gap: 6px;
    }
    .line {
      padding: 6px 4px 10px;
    }
    .lamp {
      top: 6px;
      left: 4px;
      right: 4px;
    }
    .jack {
      font-size: 13px;
    }
  }
  @media (prefers-reduced-motion: no-preference) {
    .ringing .lamp {
      animation: ring 1.4s ease-out infinite;
    }
    @keyframes ring {
      from {
        box-shadow: 0 0 0 0 rgba(255, 176, 32, 0.9);
      }
      to {
        box-shadow: 0 0 0 14px rgba(255, 176, 32, 0);
      }
    }
  }
`;

interface Line {
    name: string;
    path: string;
}

const lines: Line[] = [
  { name: 'Clear', path: '/line/1' },
  { name: 'Slow', path: '/line/2' },
  { name: 'Crackly', path: '/line/3' },
  { name: 'Dead', path: '/line/4' },
];

type Lamp = 'idle' | 'ringing' | 'ok' | 'bad' | 'cut';

type Ring = (attempt: number) => { after: number; status: number | null };

const exchange: Record<string, Ring> = {
  '/line/1': () => ({ after: 400, status: 200 }),
  '/line/2': () => ({ after: 600000, status: 200 }),
  '/line/3': (attempt) => ({ after: 200, status: attempt < 3 ? null : 200 }),
  '/line/4': () => ({ after: 200, status: 503 }),
};

const makeExchange =
  (trail: Record<string, string[]>): typeof fetch =>
  (input, init) =>
    new Promise<Response>((resolve, reject) => {
      const signal = (init as RequestInit).signal as AbortSignal;
      const path = String(input);
      const history = trail[path] as string[];
      const { after, status } = (exchange[path] as Ring)(history.length + 1);
      const cut = () => reject(new DOMException('The plug was pulled', 'AbortError'));
      const timer = setTimeout(() => {
        history.push(status === null ? 'failed' : String(status));
        if (status === null) return reject(new TypeError('Failed to fetch'));
        resolve(
          new Response(JSON.stringify({ status }), {
            status,
            headers: { 'content-type': 'application/json' },
          }),
        );
      }, after);
      signal.addEventListener('abort', () => {
        clearTimeout(timer);
        cut();
      });
    });

export const create = () => {
  const lamps = signal<Record<string, Lamp>>({});
  const log = signal<string[]>([]);
  const plugs = new Map<string, AbortController>();
  const trail: Record<string, string[]> = {};

  const api = createHttp({ fetch: makeExchange(trail), retry: { retries: 2, delay: 300 } });

    const say = (text: string) => {
    log.value = [...log.value, text].slice(-4);
  };

  api.interceptors.response.use(
    (response) => {
      const path = response.config.url as string;
      const tries = trail[path] as string[];
      say(
        `GET ${path} ... ` +
          (tries.length === 1
            ? `${response.status} after ${Math.round(response.duration)} ms.`
            : `${tries.slice(0, -1).join(', ')}, ${response.status} on attempt ${tries.length} of ${tries.length}.`),
      );
      return response;
    },
    (error) => {
      const { code, config, status } = error as HttpError;
      const path = config.url as string;
      say(
        `GET ${path} ... ` +
          (code === 'ERR_CANCELED'
            ? 'ERR_CANCELED, nothing retried.'
            : `${(trail[path] as string[]).join(', ')}: refused with status ${status} after 2 retries. HttpError.`),
      );
      return Promise.reject(error);
    },
  );

    const toggle = ({ name, path }: Line) => {
    const plug = plugs.get(name);
    if (plug) {
      plug.abort();
      return;
    }
    const controller = new AbortController();
    plugs.set(name, controller);
    trail[path] = [];
    lamps.value = { ...lamps.value, [name]: 'ringing' };
    api.get(path, { signal: controller.signal }).then(
      () => {
        lamps.value = { ...lamps.value, [name]: 'ok' };
        plugs.delete(name);
      },
      (error: HttpError) => {
        lamps.value = { ...lamps.value, [name]: error.code === 'ERR_CANCELED' ? 'cut' : 'bad' };
        plugs.delete(name);
      },
    );
  };

  return em.Switchboard(
    { css },
    div(
      { class: 'jacks' },
      lines.map((line) =>
        div(
          { class: () => `line ${lamps.value[line.name] ?? 'idle'}` },
          span({ class: 'lamp', 'aria-hidden': 'true' }),
          button(
            {
              type: 'button',
              class: 'jack',
              'aria-label': `${line.name} line`,
              'aria-pressed': () => String(lamps.value[line.name] === 'ringing'),
              onclick: () => toggle(line),
            },
            span({ class: 'disc', 'aria-hidden': 'true' }),
            span({ class: 'name' }, line.name),
          ),
        ),
      ),
    ),
    div({ class: 'strip', 'aria-live': 'polite' }, () =>
      log.value.length > 0 ? log.value.map((line) => p(line)) : p('No call yet.'),
    ),
  );
};
```

<a id="catalog"></a>
### Library card catalog

Search the drawer, borrow a book, and meet a desk that closes and a rate limit. Guide: [http](http.md). Running: https://ecmact.dev/examples#catalog

```ts title="catalog.ts"
import {
  computed,
  createHttp,
  each,
  effect,
  em,
  signal,
  tags,
  type HttpError,
  type Signal,
} from 'ecmact';

const { b, button, div, input, p, small, span } = tags;

const css = `
  :host {
    display: grid;
    gap: 14px;
    color-scheme: light;
    padding: 18px;
    background: #ffffff;
    color: #18181b;
    font-family: Optima, Candara, 'Noto Sans', 'Segoe UI', sans-serif;
  }
  .find {
    box-sizing: border-box;
    width: 100%;
    padding: 13px 20px;
    border: 0;
    border-radius: 999px;
    background: #f1f1f4;
    box-shadow: 0 0 0 3px #18181b;
    color: inherit;
    font: inherit;
    font-size: 17px;
  }
  .find::placeholder {
    color: #52525b;
  }
  .list {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(140px, 1fr));
    align-content: start;
    gap: 22px 12px;
    max-height: 340px;
    padding: 18px 6px 6px;
    overflow-y: auto;
  }
  .card {
    --spine: #ff5a36;
    --tint: #ffede8;
    position: relative;
    display: grid;
    align-content: start;
    gap: 4px;
    padding: 14px 12px 12px 14px;
    border-left: 10px solid var(--spine);
    border-radius: 4px 20px 20px 4px;
    background: var(--tint);
  }
  .card:nth-of-type(4n + 2) {
    --spine: #2f5bff;
    --tint: #e9eeff;
  }
  .card:nth-of-type(4n + 3) {
    --spine: #0fa968;
    --tint: #e3f7ee;
  }
  .card:nth-of-type(4n + 4) {
    --spine: #ffb800;
    --tint: #fff5d6;
  }
  .card b {
    font-size: 17.5px;
    line-height: 1.15;
    font-weight: 700;
    overflow-wrap: anywhere;
  }
  .card small {
    font-size: 13.5px;
    color: #52525b;
  }
  .card button {
    justify-self: start;
    min-height: 34px;
    margin-top: 8px;
    padding: 0 16px;
    border: 0;
    border-radius: 999px;
    background: #18181b;
    color: #ffffff;
    font: inherit;
    font-size: 14.5px;
    font-weight: 700;
    cursor: pointer;
  }
  .due {
    position: absolute;
    top: -13px;
    right: 10px;
    padding: 2px 10px;
    border-radius: 999px;
    background: #18181b;
    color: #ffffff;
    font-size: 12.5px;
    font-weight: 700;
    text-transform: lowercase;
    transform: rotate(4deg);
  }
  .due[hidden] {
    display: none;
  }
  .none {
    grid-column: 1 / -1;
    margin: 0;
    font-size: 15px;
  }
  .notice {
    margin: 0;
    padding: 10px 14px;
    border-radius: 16px;
    background: #ffede8;
    color: #8a1c14;
    font-size: 15px;
  }
  .notice:empty {
    display: none;
  }
  .foot {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    margin: 0;
    font-size: 14.5px;
  }
  .desk {
    padding: 7px 14px;
    border-radius: 999px;
    background: #f1f1f4;
  }
  .desk.wait {
    background: #ffedb3;
    font-weight: 700;
  }
  .open {
    min-height: 34px;
    padding: 0 16px;
    border: 0;
    border-radius: 999px;
    background: #f1f1f4;
    color: #18181b;
    font: inherit;
    font-size: 14.5px;
    font-weight: 700;
    cursor: pointer;
  }
  :focus-visible {
    outline: 3px solid #18181b;
    outline-offset: 3px;
  }
  .find:focus-visible {
    outline-color: #2f5bff;
    outline-offset: 6px;
  }
  @media (prefers-reduced-motion: no-preference) {
    .find {
      transition: box-shadow 0.18s;
    }
    .find:focus-visible {
      box-shadow: 0 0 0 6px #18181b;
    }
  }
`;

interface Book {
    id: number;
    title: string;
    shelf: string;
    year: number;
}

const shelf: Book[] = [
  { id: 1, title: 'Marsh Birds of the North Shore', shelf: '598.2', year: 1961 },
  { id: 2, title: 'A Short History of Knots', shelf: '623.8', year: 1974 },
  { id: 3, title: 'Tides and the People Who Read Them', shelf: '551.4', year: 1958 },
  { id: 4, title: "The Lighthouse Keeper's Cookbook", shelf: '641.5', year: 1983 },
  { id: 5, title: 'Salt, Slowly', shelf: '553.6', year: 1969 },
  { id: 6, title: 'Pressed Seaweed: A Field Guide', shelf: '579.8', year: 1977 },
];

const limit = 5;

const period = 10000;

const makeLibrary = (open: Signal<boolean>): typeof fetch => {
  let hits: number[] = [];

    const json = (status: number, headers: Record<string, string> = {}) =>
    new Response(JSON.stringify({ status }), {
      status,
      headers: { 'content-type': 'application/json', ...headers },
    });

    const desk = () => {
    const now = Date.now();
    hits = hits.filter((at) => now - at < period);
    const allowed = hits.length < limit;
    if (allowed) hits.push(now);
    const reset = Math.ceil(((hits[0] as number) + period - now) / 1000);
    const rate = { 'x-ratelimit-used': String(hits.length), 'x-ratelimit-reset': String(reset) };
    if (!allowed) return json(429, { ...rate, 'retry-after': String(reset) });
    return json(open.value ? 200 : 503, rate);
  };

  return (input, init) =>
    new Promise<Response>((resolve, reject) => {
      const [path, ...rest] = String(input).split('?');
      const asked = new URLSearchParams(rest.join('?')).getAll('q').join('');
      const drawer = path === '/books';
      const wait = drawer ? (asked === '' ? 100 : 700 - 150 * Math.min(asked.length, 4)) : 250;
      const timer = setTimeout(
        () =>
          resolve(
            drawer
              ? new Response(
                  JSON.stringify(shelf.filter((book) => book.title.toLowerCase().includes(asked))),
                  { headers: { 'content-type': 'application/json' } },
                )
              : desk(),
          ),
        wait,
      );
      ((init as RequestInit).signal as AbortSignal).addEventListener('abort', () => {
        clearTimeout(timer);
        reject(new DOMException('The search was replaced', 'AbortError'));
      });
    });
};

export const create = () => {
  const open = signal(true);
  const query = signal('');
  const found = signal<{ q: string; books: Book[] }>({ q: '', books: [] });
  const searching = signal(true);
  const loans = signal<ReadonlySet<number>>(new Set());
  const notice = signal('');
  const used = signal(0);
  const resetAt = signal(0);
  const waitUntil = signal(0);
  const now = signal(Date.now());

  const api = createHttp({ fetch: makeLibrary(open) });

    const read = (headers: Record<string, string>) => {
    if (headers['x-ratelimit-used'] === undefined) return;
    now.value = Date.now();
    used.value = Number(headers['x-ratelimit-used']);
    resetAt.value = now.value + Number(headers['x-ratelimit-reset']) * 1000;
    if (headers['retry-after'] !== undefined) {
      waitUntil.value = now.value + Number(headers['retry-after']) * 1000;
    }
  };

  api.interceptors.request.use(
    (config) => ({
      ...config,
      params: {
        q: String((config.params as { q: string }).q)
          .trim()
          .toLowerCase(),
      },
    }),
    undefined,
    { runWhen: (config) => config.method === 'get' },
  );
  api.interceptors.response.use(
    (response) => {
      read(response.headers);
      return response;
    },
    (error) => {
      const { response } = error as HttpError;
      if (response) read(response.headers);
      return Promise.reject(error);
    },
  );

  const inWindow = computed(() => (now.value >= resetAt.value ? 0 : used.value));
  const waiting = computed(() => Math.max(0, Math.ceil((waitUntil.value - now.value) / 1000)));

    const setLoan = (id: number, on: boolean) => {
    const next = new Set(loans.value);
    if (on) next.add(id);
    else next.delete(id);
    loans.value = next;
  };

    const toggle = (book: Book) => {
    const had = loans.value.has(book.id);
    notice.value = '';
    setLoan(book.id, !had);
    (had ? api.delete(`/loans/${book.id}`) : api.post('/loans', { id: book.id })).catch(
      (error: HttpError) => {
        setLoan(book.id, had);
        notice.value = `The desk is ${error.status === 503 ? 'closed' : 'busy'}, so "${book.title}" was not ${had ? 'returned' : 'borrowed'}. The loan is rolled back.`;
      },
    );
  };

  return em.Catalog(
    {
      css,
      mounted: () => {
        const clock = setInterval(() => {
          now.value = Date.now();
        }, 1000);
        const stop = effect(() => {
          const asked = query.value;
          const controller = new AbortController();
          searching.value = true;
          api.get<Book[]>('/books', { params: { q: asked }, signal: controller.signal }).then(
            (response) => {
              if (controller.signal.aborted) return;
              found.value = { q: asked.trim(), books: response.data };
              searching.value = false;
            },
            () => undefined,
          );
          return () => controller.abort();
        });
        return () => {
          clearInterval(clock);
          stop();
        };
      },
    },
    input({
      class: 'find',
      bind: query,
      placeholder: 'search the drawer',
      'aria-label': 'Search the catalogue',
    }),
    div(
      { class: 'list', role: 'region', tabindex: 0, 'aria-label': 'Cards' },
      each(
        () => found.value.books,
        (book) =>
          div(
            { class: 'card' },
            b(book.title),
            small(`Shelf ${book.shelf} · ${book.year}`),
            button(
              {
                type: 'button',
                'aria-label': () =>
                  `${loans.value.has(book.id) ? 'Return' : 'Borrow'} ${book.title}`,
                onclick: () => toggle(book),
              },
              () => (loans.value.has(book.id) ? 'Return' : 'Borrow'),
            ),
            span({ class: 'due', hidden: () => !loans.value.has(book.id) }, 'ON LOAN'),
          ),
        {
          by: (book) => book.id,
          empty: p({ class: 'none' }, () =>
            searching.value ? 'Looking in the drawer...' : `No card matches "${found.value.q}".`,
          ),
        },
      ),
    ),
    p({ class: 'notice', role: 'status' }, notice),
    div(
      { class: 'foot' },
      span({ class: { desk: true, wait: () => waiting.value > 0 }, 'aria-live': 'polite' }, () =>
        waiting.value > 0
          ? `desk: too many requests, wait ${waiting.value} s`
          : `desk: ${inWindow.value} of ${limit} requests in this window`,
      ),
      button(
        {
          type: 'button',
          class: 'open',
          onclick: () => {
            open.value = !open.value;
          },
        },
        () => (open.value ? 'Close the desk' : 'Open the desk'),
      ),
    ),
  );
};
```

<a id="departures"></a>
### Ferry departures

A board that shows the departures of the chosen harbor and drops an answer it no longer needs. Guide: [data](data.md). Running: https://ecmact.dev/examples#departures

```ts title="departures.ts"
import { each, em, resource, signal, tags } from 'ecmact';

const { button, div, p, small, span } = tags;

const css = `
  :host {
    display: block;
    color-scheme: light;
    padding: 18px;
    background: #ff8a1f;
    color: #111111;
    font-family: 'DIN Alternate', Bahnschrift, 'DIN Condensed', 'Franklin Gothic Medium', 'Roboto Condensed', 'Arial Narrow', sans-serif;
  }
  button {
    border: 0;
    border-radius: 999px;
    font: inherit;
    font-weight: 700;
    cursor: pointer;
  }
  .tabs {
    display: flex;
    gap: 2px;
    padding: 6px;
    border-radius: 999px;
    background: #111111;
  }
  .tabs button {
    flex: 1;
    min-width: 0;
    min-height: 40px;
    padding: 0 4px;
    background: transparent;
    color: #ffffff;
    font-size: 15.5px;
  }
  .tabs button[aria-pressed='true'] {
    background: #ff8a1f;
    color: #111111;
  }
  .controls {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin: 12px 0 14px;
  }
  .controls button {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    min-height: 36px;
    padding: 0 14px;
    background: #ffffff;
    color: #111111;
    font-size: 15px;
  }
  .controls button[aria-pressed]::before {
    content: '';
    width: 12px;
    height: 12px;
    border-radius: 50%;
    box-shadow: inset 0 0 0 2.5px #111111;
  }
  .controls button[aria-pressed='true'] {
    background: #111111;
    color: #ffffff;
  }
  .controls button[aria-pressed='true']::before {
    background: #ff8a1f;
    box-shadow: none;
  }
  .controls button:not([aria-pressed]) {
    margin-left: auto;
    background: #111111;
    color: #ff8a1f;
  }
  .rows {
    display: grid;
    align-content: start;
    gap: 8px;
    min-height: 122px;
  }
  .rows[aria-busy='true'] {
    border-radius: 999px;
    background: linear-gradient(100deg, rgba(255, 255, 255, 0.4) 35%, rgba(255, 255, 255, 0.75) 50%, rgba(255, 255, 255, 0.4) 65%);
    background-size: 220% 100%;
  }
  .loading,
  .error {
    margin: 0;
    font-size: 19px;
    font-weight: 700;
    line-height: 1.2;
  }
  .loading {
    padding: 18px 22px;
  }
  .error {
    padding: 14px 20px;
    border-radius: 28px;
    background: #ffffff;
    color: #b00020;
  }
  .error button {
    display: block;
    min-height: 36px;
    margin-top: 10px;
    padding: 0 18px;
    background: #111111;
    color: #ff8a1f;
    font-size: 15px;
  }
  .sailing {
    display: grid;
    grid-template-columns: auto 1fr auto;
    align-items: center;
    gap: 14px;
    min-height: 56px;
    padding: 8px 8px 8px 20px;
    border-radius: 999px;
    background: #ffffff;
  }
  .sailing > span:first-child {
    font-size: 27px;
    font-weight: 700;
    font-variant-numeric: tabular-nums;
  }
  .sailing > span:nth-child(2) {
    font-size: 17px;
    font-weight: 700;
    line-height: 1.15;
    overflow-wrap: anywhere;
  }
  .sailing small {
    display: block;
    font-size: 13px;
    color: #b00020;
  }
  .sailing > span:last-child {
    display: grid;
    place-items: center;
    width: 40px;
    height: 40px;
    border-radius: 50%;
    background: #111111;
    color: #ff8a1f;
    font-size: 17px;
    font-weight: 700;
  }
  .sailing.off > span:first-child {
    text-decoration: line-through;
    text-decoration-thickness: 3px;
  }
  .foot {
    margin: 14px 0 0;
    font-size: 14.5px;
    font-weight: 700;
  }
  :focus-visible {
    outline: 3px solid #111111;
    outline-offset: 3px;
  }
  .tabs button:focus-visible {
    outline-color: #ffffff;
    outline-offset: 0;
  }
  @media (prefers-reduced-motion: no-preference) {
    .rows[aria-busy='true'] {
      animation: shimmer 1.2s linear infinite;
    }
    @keyframes shimmer {
      from {
        background-position: 100% 0;
      }
      to {
        background-position: -120% 0;
      }
    }
  }
`;

interface Sailing {
    at: string;
    to: string;
    pier: string;
    off?: string;
}

const harbours = [
  { id: 'north', name: 'North Pier' },
  { id: 'salt', name: 'Saltmarsh' },
  { id: 'light', name: 'Lighthouse' },
];

const timetable: Record<string, Sailing[]> = {
  north: [
    { at: '07:10', to: 'Saltmarsh', pier: 'A' },
    { at: '07:45', to: 'Lighthouse', pier: 'B' },
    { at: '08:20', to: 'Saltmarsh', pier: 'A' },
  ],
  salt: [
    { at: '07:30', to: 'North Pier', pier: 'C' },
    { at: '09:00', to: 'North Pier', pier: 'C' },
  ],
  light: [
    { at: '08:05', to: 'North Pier', pier: 'D', off: 'cancelled, fog' },
    { at: '10:40', to: 'North Pier', pier: 'D' },
  ],
};

export const create = () => {
  const harbour = signal('north');
  const rough = signal(false);
  const fog = signal(false);
  const aborted = signal(0);
  let rows: HTMLElement;

  const board = resource<Sailing[]>(
    ({ signal: stop }) => {
      const name = harbour.value;
      const wait = rough.peek() ? 1500 : 300;
      const foggy = fog.peek();
      return new Promise<Sailing[]>((resolve, reject) => {
        const timer = setTimeout(() => {
          stop.removeEventListener('abort', cancel);
          if (foggy) reject(new Error('Fog: the harbour office is not answering.'));
          else resolve(timetable[name] as Sailing[]);
        }, wait);
        const cancel = () => {
          clearTimeout(timer);
          aborted.value = aborted.peek() + 1;
          reject(new DOMException('A newer request replaced this one', 'AbortError'));
        };
        stop.addEventListener('abort', cancel, { once: true });
      });
    },
    { initial: [] },
  );

    const switchButton = (label: string, on: typeof rough) =>
    button(
      {
        type: 'button',
        'aria-pressed': () => String(on.value),
        onclick: () => {
          on.value = !on.value;
        },
      },
      label,
    );

  return em.Departures(
    { css },
    div(
      { class: 'tabs' },
      harbours.map(({ id, name }) =>
        button(
          {
            type: 'button',
            'aria-pressed': () => String(harbour.value === id),
            onclick: () => {
              harbour.value = id;
            },
          },
          name,
        ),
      ),
    ),
    div(
      { class: 'controls' },
      switchButton('Rough sea', rough),
      switchButton('Fog', fog),
      button({ type: 'button', onclick: () => board.refetch() }, 'Ask again'),
    ),
    div(
      {
        class: 'rows',
        tabindex: -1,
        'aria-label': 'Departures',
        'aria-busy': () => String(board.loading),
        ref: (element) => {
          rows = element as HTMLElement;
        },
      },
      () => board.loading && p({ class: 'loading' }, 'Loading the board...'),
      () =>
        !board.loading &&
        board.error !== undefined &&
        div(
          { class: 'error', role: 'alert' },
          (board.error as Error).message,
          button(
            {
              type: 'button',
              onclick: () => {
                board.refetch();
                rows.focus();
              },
            },
            'Retry',
          ),
        ),
      each(
        () => (board.loading || board.error !== undefined ? [] : (board.data as Sailing[])),
        (sailing) =>
          div(
            { class: { sailing: true, off: sailing.off !== undefined } },
            span(sailing.at),
            span(sailing.to, sailing.off !== undefined && small(sailing.off)),
            span(sailing.pier),
          ),
        { by: (sailing) => sailing.at },
      ),
    ),
    p({ class: 'foot' }, () => `requests aborted: ${aborted.value}`),
  );
};
```

## lifecycle

<a id="darkroom"></a>
### Darkroom trays

A print goes through developer, stop bath and fixer; every hook leaves a line in the log. Guide: [lifecycle](lifecycle.md). Running: https://ecmact.dev/examples#darkroom

```ts title="darkroom.ts"
import { effect, em, signal, tags } from 'ecmact';

const { button, div, li, ol } = tags;

const css = `
  :host {
    display: block;
    color-scheme: dark;
    padding: 20px;
    background: radial-gradient(120% 70% at 50% 0, #2a0403 0, #0a0000 62%);
    color: #ff3b2f;
    font-family: 'Helvetica Neue', 'Segoe UI', Roboto, 'Noto Sans', Arial, sans-serif;
    font-weight: 300;
  }
  .trays {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 10px;
  }
  .tray {
    min-height: 164px;
    padding: 14px 10px 12px;
    border-radius: 26px;
    background: linear-gradient(#140101, #2b0403);
    box-shadow:
      inset 0 10px 18px #000000,
      inset 0 -2px 0 rgba(255, 59, 47, 0.45),
      0 1px 0 rgba(255, 59, 47, 0.2);
    font-size: 17px;
    text-align: center;
    overflow-wrap: anywhere;
  }
  .acts {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin-top: 18px;
  }
  button {
    min-height: 44px;
    padding: 0 20px;
    border: 0;
    border-radius: 999px;
    background: #2b0605;
    color: #ff6a5e;
    font: inherit;
    font-size: 15.5px;
    font-weight: 400;
    cursor: pointer;
  }
  .acts button:first-child {
    background: #ff3b2f;
    color: #0a0000;
    font-weight: 500;
  }
  button[aria-disabled='true'] {
    background: transparent;
    box-shadow: inset 0 0 0 2px #5c1a16;
    color: #c4665d;
    cursor: default;
  }
  .log ol {
    display: grid;
    gap: 6px;
    margin: 18px 0 0;
    padding: 0;
    list-style: none;
    font-size: 15.5px;
    overflow-wrap: anywhere;
  }
  .log li {
    display: flex;
    align-items: baseline;
    gap: 12px;
    color: #e0584c;
  }
  .log li::before {
    content: '';
    flex: none;
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: currentColor;
  }
  .log li:last-child {
    color: #ff3b2f;
  }
  .log li:last-child::before {
    box-shadow: 0 0 12px 3px rgba(255, 59, 47, 0.7);
  }
  :focus-visible {
    outline: 3px solid #ff6a5e;
    outline-offset: 3px;
  }
  @media (max-width: 480px) {
    :host {
      padding: 16px 12px;
    }
    .trays {
      gap: 6px;
    }
    .tray {
      padding: 12px 6px 10px;
      font-size: 14px;
    }
  }
`;

const printCss = `
  :host {
    display: block;
    width: 84%;
    margin: 12px auto 0;
    padding: 5px 5px 14px;
    box-sizing: border-box;
    border-radius: 8px;
    background: #ffd9d4;
    box-shadow: 0 0 26px rgba(255, 59, 47, 0.55);
  }
  .picture {
    aspect-ratio: 5 / 4;
    border-radius: 4px;
    background:
      radial-gradient(circle at 68% 34%, #ffe3de 0 13%, transparent 14%),
      linear-gradient(168deg, transparent 0 56%, #7a0f08 57%),
      linear-gradient(192deg, transparent 0 66%, #3a0503 67%), linear-gradient(#ff8a7e, #d5281c);
    opacity: calc(0.15 + var(--d, 0) / 150);
  }
  @media (prefers-reduced-motion: no-preference) {
    .picture {
      transition: opacity 0.4s;
    }
  }
`;

const trayNames = ['Developer', 'Stop bath', 'Fixer'];

export const create = () => {
  const density = signal(0);
  const present = signal(false);
  const lines = signal<string[]>([]);
  const trays: HTMLElement[] = [];
  let at = 0;
  let fumbling = false;

    const say = (text: string) => {
    lines.value = [...lines.peek(), text].slice(-5);
  };

  const print = em.Print(
    {
      css: printCss,
      error: (error, { phase }) => say(`error in ${phase}: ${(error as Error).message}`),
      mounted: () => {
        present.value = true;
        say('mounted: timer started');
        const timer = setInterval(() => {
          density.value = Math.min(100, density.peek() + 10);
        }, 500);
        effect(() => {
          if (density.value === 100) say('effect: the print is fully developed');
        });
        return () => {
          clearInterval(timer);
          say('cleanup: timer stopped');
          if (fumbling) {
            fumbling = false;
            throw new Error('the tongs slipped');
          }
        };
      },
      unmounted: () => {
        present.value = false;
        say('unmounted');
      },
    },
    div({ class: 'picture', style: { '--d': () => density.value } }),
  );

    const move = () => {
    at = present.peek() ? (at + 1) % trayNames.length : 0;
    (trays[at] as HTMLElement).append(print);
  };

    const takeOut = (slip: boolean) => {
    if (!present.peek()) return;
    fumbling = slip;
    print.remove();
  };

  return em.Darkroom(
    { css },
    div(
      { class: 'trays' },
      trayNames.map((name, index) =>
        div(
          {
            class: 'tray',
            ref: (element) => {
              trays[index] = element as HTMLElement;
            },
          },
          name,
          index === 0 && print,
        ),
      ),
    ),
    div(
      { class: 'acts' },
      button({ type: 'button', onclick: move }, () =>
        present.value ? 'Move to the next tray' : 'Put the print in',
      ),
      button(
        {
          type: 'button',
          'aria-disabled': () => String(!present.value),
          onclick: () => takeOut(false),
        },
        'Pull out',
      ),
      button(
        {
          type: 'button',
          'aria-disabled': () => String(!present.value),
          onclick: () => takeOut(true),
        },
        'Drop it',
      ),
    ),
    div(
      { class: 'log', 'aria-live': 'polite' },
      ol(() => lines.value.map((line) => li(line))),
    ),
  );
};
```

<a id="seedpacket"></a>
### Seed packet

A custom element that a page configures with attributes and hears through an event. Guide: [widgets](widgets.md). Running: https://ecmact.dev/examples#seedpacket

```ts title="seedpacket.ts"
import { defineWidget, em, signal, tags } from 'ecmact';

const { button, code, div, input, label, option, p, select } = tags;

const css = `
  :host {
    display: grid;
    grid-template-columns: minmax(0, 200px) minmax(0, 1fr);
    gap: 18px;
    align-items: start;
    color-scheme: light;
    padding: 20px 18px;
    background:
      radial-gradient(rgba(14, 122, 70, 0.28) 2px, transparent 2.6px) 0 0 / 26px 26px,
      radial-gradient(rgba(255, 138, 31, 0.5) 2px, transparent 2.6px) 13px 9px / 26px 26px,
      #eaf8ee;
    color: #14321f;
    font-family: system-ui, -apple-system, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
  }
  .side {
    display: grid;
    gap: 9px;
    min-width: 0;
    padding: 14px;
    border-radius: 18px;
    background: #ffffff;
    box-shadow: 0 6px 16px rgba(14, 90, 50, 0.14);
    font-size: 13.5px;
    font-weight: 600;
  }
  .side label {
    display: grid;
    gap: 4px;
  }
  .side input:not([type='checkbox']),
  .side select {
    box-sizing: border-box;
    width: 100%;
    min-width: 0;
    height: 36px;
    padding: 0 10px;
    border: 2px solid #5f7d6b;
    border-radius: 10px;
    background: #eef4f0;
    color: #14321f;
    font: inherit;
    font-size: 15px;
    font-weight: 500;
  }
  .side .check {
    display: flex;
    align-items: center;
    gap: 8px;
  }
  .side input[type='checkbox'] {
    width: 24px;
    height: 24px;
    margin: 0;
    accent-color: #0e7a46;
  }
  .side input[type='checkbox']:not(:focus-visible) {
    outline: 2px solid #5f7d6b;
    outline-offset: -2px;
  }
  .inks {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
    margin: 4px 0;
  }
  .inks button {
    min-height: 30px;
    padding: 0 14px;
    border: 0;
    border-radius: 999px;
    color: #ffffff;
    font: inherit;
    font-size: 13.5px;
    font-weight: 700;
    cursor: pointer;
  }
  .inks button[data-ink='Green'] {
    background: #0e7a46;
  }
  .inks button[data-ink='Rust'] {
    background: #c92a1e;
  }
  .inks button[data-ink='Indigo'] {
    background: #6d28d9;
  }
  .inks button[aria-pressed='true'] {
    box-shadow:
      0 0 0 3px #ffffff,
      0 0 0 5.5px #14321f;
  }
  .tag {
    margin: 0;
    padding: 8px 10px;
    border-radius: 10px;
    background: #14321f;
    color: #b9f5cf;
    font-size: 13px;
    font-weight: 500;
    overflow-wrap: anywhere;
  }
  .event {
    margin: 0;
    font-size: 13.5px;
    overflow-wrap: anywhere;
  }
  :focus-visible {
    outline: 3px solid #14321f;
    outline-offset: 3px;
  }
  @media (max-width: 520px) {
    :host {
      grid-template-columns: minmax(0, 1fr);
      padding: 18px 14px;
    }
  }
`;

const widgetCss = `
  :host {
    display: block;
    color-scheme: light;
    --ink: var(--packet-ink, #0e7a46);
    filter: drop-shadow(0 8px 12px rgba(14, 90, 50, 0.28));
  }
  .packet {
    --s: 8px;
    padding: 22px 12px 16px;
    border-radius: 0 0 14px 14px;
    background: #ffffff;
    color: var(--ink);
    font-family: Superclarendon, 'Bookman Old Style', 'URW Bookman', 'URW Bookman L', 'Georgia Pro', Georgia, serif;
    text-align: center;
    -webkit-mask: conic-gradient(from 135deg at top, #0000, #000 1deg 89deg, #0000 90deg) 50% / calc(2 * var(--s)) 100%;
    mask: conic-gradient(from 135deg at top, #0000, #000 1deg 89deg, #0000 90deg) 50% / calc(2 * var(--s)) 100%;
  }
  .co {
    font-size: 13.5px;
    font-style: italic;
  }
  .orn {
    display: grid;
    place-items: center;
    width: 74px;
    height: 74px;
    margin: 10px auto 8px;
    border-radius: 50%;
    background: color-mix(in srgb, var(--ink) 10%, #ffffff);
    font-size: 42px;
    line-height: 1;
  }
  .nm {
    font-size: 30px;
    font-weight: 700;
    line-height: 1.05;
    overflow-wrap: anywhere;
  }
  .sow {
    margin-top: 4px;
    font-family: system-ui, -apple-system, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
    font-size: 13.5px;
    font-weight: 600;
  }
  button {
    min-height: 38px;
    margin-top: 12px;
    padding: 0 18px;
    border: 0;
    border-radius: 999px;
    background: var(--ink);
    color: #ffffff;
    font-family: system-ui, -apple-system, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
    font-size: 14.5px;
    font-weight: 700;
    cursor: pointer;
  }
  :focus-visible {
    outline: 3px solid #14321f;
    outline-offset: 3px;
  }
  .status {
    margin: 8px 0 0;
    min-height: 3.4em;
    font-family: system-ui, -apple-system, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
    font-size: 13px;
    font-weight: 600;
  }
  .packet:has(.status:not(:empty)) {
    transform: rotate(-2deg);
    transform-origin: 50% 0;
  }
  @media (prefers-reduced-motion: no-preference) {
    .packet {
      transition: transform 0.35s cubic-bezier(0.2, 1.4, 0.4, 1);
    }
  }
`;

const months = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const green = '#0e7a46';

const inks = [
  { name: 'Green', color: green },
  { name: 'Rust', color: '#c92a1e' },
  { name: 'Indigo', color: '#6d28d9' },
];

const register = () => {
  if (customElements.get('seed-packet')) return;
  defineWidget(
    'seed-packet',
    ({ props, emit }) => {
      const status = signal('');
      return div(
        { class: 'packet' },
        div({ class: 'co' }, () => (props.organic ? 'Organic heirloom seeds' : 'Heirloom seeds')),
        div({ class: 'orn', 'aria-hidden': 'true' }, '✿'),
        div({ class: 'nm' }, () => props.plant),
        div(
          { class: 'sow' },
          () =>
            `Sow in ${months[Math.min(11, Math.max(0, props.sow - 1))]} · ${Number.isFinite(props.depth) ? props.depth : 1} cm deep`,
        ),
        button(
          {
            type: 'button',
            onclick: () => {
              const taken = emit('sow', { plant: props.plant, month: props.sow });
              status.value = taken
                ? 'Sown. The page took the event.'
                : 'Not now. The page cancelled the event: emit returned false.';
            },
          },
          'Tear open',
        ),
        p({ class: 'status', 'aria-live': 'polite' }, status),
      );
    },
    {
      attributes: { plant: 'Borage', sow: 4, depth: 1, organic: false },
      css: widgetCss,
    },
  );
};

export const create = () => {
  register();
  const plant = signal('Borage');
  const sow = signal(4);
  const depth = signal(1);
  const organic = signal(false);
  const today = signal(4);
  const ink = signal(green);
  const heard = signal('no event yet');

  const monthOptions = () =>
    months.map((name, index) => option({ value: String(index + 1) }, name));

  return em.Seedpacket(
    { css },
    tags['seed-packet']({
      plant,
      sow,
      depth,
      organic,
      style: { '--packet-ink': ink },
            onsow: (event: CustomEvent) => {
        const taken = event.detail.month === today.value;
        if (!taken) event.preventDefault();
        heard.value = `sow: { plant: "${event.detail.plant}", month: ${event.detail.month} } - ${taken ? 'accepted' : 'cancelled by the page'}`;
      },
    }),
    div(
      { class: 'side' },
      label('Plant', input({ type: 'text', bind: plant })),
      label('Sowing month', select({ bind: sow }, monthOptions())),
      label('Depth, cm', input({ type: 'number', min: '1', max: '9', bind: depth })),
      label({ class: 'check' }, input({ type: 'checkbox', bind: organic }), 'Organic'),
      div(
        { class: 'inks', role: 'group', 'aria-label': 'Ink, a custom property' },
        inks.map((choice) =>
          button(
            {
              type: 'button',
              'data-ink': choice.name,
              'aria-pressed': () => String(ink.value === choice.color),
              onclick: () => {
                ink.value = choice.color;
              },
            },
            choice.name,
          ),
        ),
      ),
      label('Today is', select({ bind: today }, monthOptions())),
      p(
        { class: 'tag' },
        code(
          () =>
            `<seed-packet plant="${plant.value}" sow="${sow.value}" depth="${depth.value}"${organic.value ? ' organic' : ''}>`,
        ),
      ),
      p({ class: 'event', 'aria-live': 'polite' }, heard),
    ),
  );
};
```

<a id="atlas"></a>
### Pocket atlas

An island with a page per place: nested routes, a guard and a lazy view. Guide: [routing](routing.md). Running: https://ecmact.dev/examples#atlas

```ts title="atlas.ts"
import { em, signal, tags, type Route, type RouteContext, type Router } from 'ecmact';

const { button, div, h3, nav, p, span } = tags;

const css = `
  :host {
    display: block;
    color-scheme: light;
    padding: 16px;
    background: #f1faff;
    color: #0b2b3a;
    font-family: Seravek, 'Gill Sans Nova', 'Gill Sans', Ubuntu, Calibri, 'DejaVu Sans', sans-serif;
  }
  .addr {
    position: relative;
    margin: 0 0 12px;
    padding: 8px 14px 8px 34px;
    border-radius: 999px;
    background: #ffffff;
    box-shadow: 0 2px 8px rgba(0, 70, 110, 0.14);
    color: #44606c;
    font-size: 14.5px;
    overflow-wrap: anywhere;
  }
  .addr::before {
    content: '';
    position: absolute;
    left: 14px;
    top: 50%;
    width: 10px;
    height: 10px;
    margin-top: -5px;
    border-radius: 50%;
    background: #19c37d;
  }
  .sea {
    position: relative;
    height: 216px;
    border-radius: 26px;
    background:
      radial-gradient(70px 16px at 78% 16%, #c4eeff 97%, transparent),
      radial-gradient(54px 12px at 86% 82%, #c4eeff 97%, transparent),
      radial-gradient(40px 10px at 8% 92%, #c4eeff 97%, transparent), #8fdbff;
    overflow: hidden;
  }
  .isle {
    position: absolute;
    inset: 22px 76px 30px 26px;
    border-radius: 58% 42% 55% 45% / 48% 60% 40% 52%;
    background: #8ee06b;
    box-shadow:
      inset -12px -16px 0 #6fcb4e,
      0 0 0 9px #f7e8a6,
      0 10px 0 9px #6cc6ec;
  }
  .place {
    position: absolute;
    display: inline-flex;
    align-items: center;
    gap: 7px;
    padding: 6px 12px 6px 9px;
    border-radius: 999px;
    background: #ffffff;
    color: #0b2b3a;
    font-size: 14.5px;
    font-weight: 600;
    text-decoration: none;
    white-space: nowrap;
    box-shadow: 0 4px 0 rgba(11, 60, 40, 0.28);
  }
  .place::before {
    content: '';
    flex: none;
    width: 13px;
    height: 13px;
    border-radius: 50% 50% 50% 0;
    background: #ff5a47;
    transform: rotate(-45deg);
  }
  .place[aria-current='page'] {
    background: #0b2b3a;
    color: #ffffff;
    box-shadow:
      0 4px 0 rgba(11, 60, 40, 0.28),
      0 0 0 6px rgba(255, 90, 71, 0.35);
  }
  .rose {
    position: absolute;
    top: 12px;
    right: 12px;
    display: grid;
    place-items: center;
    width: 40px;
    height: 40px;
    border-radius: 50%;
    background: #ffffff;
    color: #ff5a47;
    font-size: 20px;
    box-shadow: 0 4px 0 rgba(0, 70, 110, 0.2);
  }
  .note {
    margin: 12px 0 0;
    font-size: 15.5px;
  }
  .controls {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
    margin: 12px 0;
  }
  .controls a,
  button {
    display: inline-flex;
    align-items: center;
    min-height: 36px;
    padding: 0 14px;
    border: 0;
    border-radius: 999px;
    background: #ddf2fd;
    color: #0b2b3a;
    font: inherit;
    font-size: 14.5px;
    font-weight: 600;
    text-decoration: none;
    cursor: pointer;
  }
  .controls a[aria-current='page'] {
    background: #0b2b3a;
    color: #ffffff;
  }
  .controls button {
    margin-left: auto;
    gap: 8px;
    background: #ffe27a;
    color: #3b2e00;
  }
  .controls button::before {
    content: '';
    width: 14px;
    height: 14px;
    border-radius: 50%;
    background: #ff9f1a;
  }
  .controls button[aria-pressed='true'] {
    background: #0b2b3a;
    color: #ffffff;
  }
  .controls button[aria-pressed='true']::before {
    background: transparent;
    box-shadow: inset -4px -2px 0 #ffe27a;
  }
  .sheet {
    position: relative;
    min-height: 120px;
    padding: 22px 18px 16px;
    border-radius: 24px 24px 14px 14px;
    background: #ffffff;
    box-shadow: 0 10px 24px rgba(0, 70, 110, 0.16);
  }
  .sheet::before {
    content: '';
    position: absolute;
    top: 8px;
    left: 50%;
    width: 38px;
    height: 4px;
    margin-left: -19px;
    border-radius: 999px;
    background: #c9d9e0;
  }
  .sheet h3 {
    margin: 0 0 4px;
    font-size: 21px;
  }
  .sheet p {
    margin: 0 0 10px;
    font-size: 15.5px;
    line-height: 1.45;
  }
  .sheet p:last-child {
    margin-bottom: 0;
  }
  .sheet a {
    display: inline-flex;
    align-items: center;
    min-height: 24px;
    color: #0e6b85;
    font-weight: 600;
  }
  .layers {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    margin: 0 0 10px;
  }
  .layers button {
    min-height: 34px;
    border-radius: 14px 4px 14px 4px;
    background: #e6f6ff;
    font-size: 14.5px;
  }
  .layers button[aria-pressed='true'] {
    background: #0e6b85;
    color: #ffffff;
  }
  .notice {
    padding: 10px 14px;
    border-radius: 14px;
    background: #ffeeeb;
    color: #8a1c14;
  }
  :focus-visible {
    outline: 3px solid #0b2b3a;
    outline-offset: 3px;
  }
  @media (prefers-reduced-motion: no-preference) {
    .waiting {
      animation: unroll 1.2s ease-in-out infinite alternate;
    }
    .place[aria-current='page']::after {
      content: '';
      position: absolute;
      inset: 0;
      border-radius: inherit;
      animation: ping 1.8s ease-out infinite;
    }
    @keyframes unroll {
      to {
        opacity: 0.72;
      }
    }
    @keyframes ping {
      from {
        box-shadow: 0 0 0 0 rgba(255, 90, 71, 0.6);
      }
      to {
        box-shadow: 0 0 0 16px rgba(255, 90, 71, 0);
      }
    }
  }
  @media (max-width: 480px) {
    :host {
      padding: 14px 12px;
    }
  }
`;

interface Place {
    id: string;
    name: string;
    left: number;
    top: number;
    story: string;
}

const places: Place[] = [
  {
    id: 'north-shoal',
    name: 'North Shoal',
    left: 12,
    top: 14,
    story: 'Seals rest on the bar at low water. The sheet is loaded on demand.',
  },
  {
    id: 'saltmarsh',
    name: 'Saltmarsh',
    left: 38,
    top: 46,
    story: 'Reeds, creeks and a boardwalk that floods twice a day.',
  },
  {
    id: 'lighthouse',
    name: 'The Lighthouse',
    left: 8,
    top: 70,
    story: 'The keeper is at the lamp, and the stairs are open.',
  },
];

const [, , lamp] = places as [Place, Place, Place];

const layers = [
  {
    id: 'tides',
    name: 'Tides',
    text: 'High water at 06:40 and 19:05. The boardwalk is under water an hour either side.',
  },
  {
    id: 'birds',
    name: 'Birds',
    text: 'Avocets on the creeks, a marsh harrier over the reeds, waders on the flats.',
  },
  { id: 'paths', name: 'Paths', text: 'The boardwalk to the hide, and a sea wall that stays dry.' },
];

const unroll = () => new Promise<void>((resolve) => setTimeout(resolve, 700));

const stay = (router: Router, to: string, after?: () => void) => (event: MouseEvent) => {
  if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
    return;
  event.preventDefault();
  void router.navigate(to, { scroll: false }).then(after);
};

const island = (name: (place: Place) => Node) =>
  div(
    { class: 'sea' },
    div(
      { class: 'isle' },
      places.map((place) => name(place)),
    ),
    span({ class: 'rose', 'aria-hidden': 'true' }, '✦'),
  );

export const create = () =>
  em.Atlasplate(
    { css },
    p({ class: 'addr' }, '/examples/atlas'),
    island((place) =>
      span({ class: 'place', style: { left: `${place.left}%`, top: `${place.top}%` } }, place.name),
    ),
    p({ class: 'note' }, 'The whole island. Open the atlas to walk it.'),
  );

export const atlasRoute = (frame: (stage: Node) => Node = (stage) => stage): Route => {
  const night = signal(true);
  const waiting = signal('');
  let ticket = 0;
  let sheet: HTMLElement;

    const enter = (name: string) => {
    waiting.value = name;
    return ++ticket;
  };

    const whole = ({ query }: RouteContext) => {
    enter('');
    return div(
      h3('The whole island'),
      p('Choose a place, or turn Night off to see the lighthouse open.'),
      query.get('closed') === 'lighthouse' &&
        p(
          { class: 'notice' },
          'The lighthouse is closed at night: the guard sent you back to the island.',
        ),
    );
  };

    const lighthouse = () => {
    enter('');
    return div(h3('The Lighthouse'), p(lamp.story));
  };

    const missing = (name: string, router: Router) => {
    enter('');
    return div(
      { class: 'missing' },
      h3('No such place'),
      p(`The atlas has no sheet called "${name}".`),
      router.link(
        {
          to: '/examples/atlas',
                    onclick: stay(router, '/examples/atlas', () => sheet.focus()),
        },
        'Back to the island',
      ),
    );
  };

    const withLayers = (place: Place, { query, router }: RouteContext) => {
    enter('');
    const asked = query.get('layer');
    const chosen = layers.find((layer) => layer.id === asked) ?? (layers[0] as (typeof layers)[0]);
    return div(
      h3(place.name),
      p(place.story),
      div(
        { class: 'layers', role: 'group', 'aria-label': 'Layer' },
        layers.map((layer) =>
          button(
            {
              type: 'button',
              'data-layer': layer.id,
              'aria-pressed': String(layer.id === chosen.id),
                            onclick: () => {
                void router
                  .navigate(`/examples/atlas/${place.id}?layer=${layer.id}`, { scroll: false })
                  .then(() =>
                    sheet.querySelector<HTMLElement>(`[data-layer="${layer.id}"]`)?.focus(),
                  );
              },
            },
            layer.name,
          ),
        ),
      ),
      p(chosen.text),
    );
  };

    const placeView = (context: RouteContext) => {
    const place = places.find((candidate) => candidate.id === context.params.place);
    if (!place) return missing(context.params.place as string, context.router);
    if (place.id === 'saltmarsh') return withLayers(place, context);
    const own = enter(place.name);
    return unroll().then(() => {
      if (own === ticket) waiting.value = '';
      return div(h3(place.name), p(place.story));
    });
  };

    const layout = ({ router }: RouteContext) =>
    frame(
      em.Atlas(
        { css },
        p({ class: 'addr' }, () => {
          const { path, query } = router.location.value;
          const search = query.toString();
          return search ? `${path}?${search}` : path;
        }),
        nav(
          { 'aria-label': 'Places' },
          island((place) =>
            router.link(
              {
                to: `/examples/atlas/${place.id}`,
                onclick: stay(router, `/examples/atlas/${place.id}`),
                class: 'place',
                style: { left: `${place.left}%`, top: `${place.top}%` },
              },
              place.name,
            ),
          ),
        ),
        div(
          { class: 'controls' },
          router.link(
            { to: '/examples/atlas', onclick: stay(router, '/examples/atlas') },
            'The whole island',
          ),
          button(
            {
              type: 'button',
              'aria-pressed': () => String(night.value),
              onclick: () => {
                night.value = !night.value;
              },
            },
            'Night',
          ),
        ),
        div(
          {
            class: 'sheet',
            tabindex: -1,
            'aria-live': 'polite',
            'aria-busy': () => String(waiting.value !== ''),
            ref: (element) => {
              sheet = element as HTMLElement;
            },
          },
          p(
            { class: 'waiting', hidden: () => waiting.value === '' },
            () => `Unrolling the sheet of ${waiting.value}...`,
          ),
          div({ hidden: () => waiting.value !== '' }, router.outlet()),
        ),
      ),
    );

  return {
    path: '/examples/atlas',
    view: layout,
    children: [
      { path: '', view: whole },
      {
        path: 'lighthouse',
        view: lighthouse,
                beforeEnter: () => (night.value ? '/examples/atlas?closed=lighthouse' : true),
      },
      { path: ':place', view: placeView },
    ],
  };
};
```
