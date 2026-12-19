import { computed, defineWidget, each, effect, signal, tags, untracked } from 'ecmact';
import { fontFamily, useFonts, widgetCss } from '@site/widgets/kit';

const { b, button, div, i, label, option, select, span } = tags;

const css = `
  :host {
    display: block;
    max-width: 21.25rem;
    font-family: var(--w-font, '${fontFamily('big-shoulders-text')}', 'Arial Narrow', 'Roboto Condensed', 'Helvetica Neue', Arial, sans-serif);
    font-size: 15px;
  }
  .card {
    --ink: var(--w-fg, #1e2fd6);
    --hot: var(--w-accent, #d6246e);
    --root: var(--w-root, #1e2fd6);
    --on: var(--w-on-accent, #ffffff);
    --on-root: #ffffff;
    font-weight: 500;
    --blush: color-mix(in srgb, var(--hot) 28%, var(--w-bg, #ffffff));
    --muted: color-mix(in srgb, var(--ink) 80%, var(--w-bg, #ffffff));
    --wire: color-mix(in srgb, var(--ink) 55%, var(--w-bg, #ffffff));
    --fret: color-mix(in srgb, var(--ink) 28%, var(--w-bg, #ffffff));
    box-sizing: border-box;
    padding: 0 0 16px;
    border-radius: 14px;
    background: var(--w-bg, #ffffff);
    color: var(--ink);
    box-shadow: 0 0 0 2px var(--ink), 6px 6px 0 2px var(--hot);
  }
  @supports (color: oklch(from red l c h)) {
    .card { --on: var(--w-on-accent, oklch(from var(--hot) clamp(0, (0.6 - l) * 1000, 1) 0 0)); --on-root: oklch(from var(--root) clamp(0, (0.6 - l) * 1000, 1) 0 0); }
  }
  .head { position: relative; padding: 16px 18px 22px; border-radius: 12px 12px 0 0; background: var(--blush); }
  .head::after {
    content: ''; position: absolute; left: 0; right: 0; bottom: -9px; height: 10px;
    background: conic-gradient(from -45deg at 50% 100%, var(--blush) 90deg, transparent 0) 0 0 / 18px 10px repeat-x;
  }
  .head b { display: block; font-family: var(--w-font, '${fontFamily('big-shoulders-display')}', 'Arial Narrow', 'Roboto Condensed', Arial, sans-serif); font-size: 38px; font-weight: 900; line-height: 0.9; letter-spacing: -0.01em; }
  .head span { display: block; margin-top: 8px; font-size: 14px; color: var(--muted); }
  .keys { display: flex; flex-wrap: wrap; align-items: center; gap: 4px; margin: 22px 16px 14px; }
  .keys button {
    min-width: 34px; height: 34px; padding: 0 4px; border: 2px solid var(--ink); border-radius: 8px; background: var(--w-bg, #ffffff); color: var(--ink);
    font: inherit; font-size: 15px; font-weight: 700; cursor: pointer;
  }
  .keys button[aria-pressed='true'] { background: var(--hot); color: var(--on); box-shadow: 2px 2px 0 var(--ink); }
  .scale { position: relative; display: inline-flex; align-items: center; margin-inline-start: 6px; }
  .scale select {
    box-sizing: border-box; height: 34px; padding: 0 30px 0 12px; border: 2px solid var(--ink); border-radius: 8px; background: var(--w-bg, #ffffff); color: var(--ink);
    font: inherit; font-size: 15px; font-weight: 700; appearance: none; -webkit-appearance: none; cursor: pointer;
  }
  .scale::after {
    content: ''; position: absolute; inset-inline-end: 13px; top: calc(50% - 6px); width: 6px; height: 6px; pointer-events: none;
    border: solid var(--ink); border-width: 0 2px 2px 0; transform: rotate(45deg);
  }
  .board { display: grid; grid-template-columns: 16px repeat(9, minmax(0, 1fr)); margin: 0 16px 0 14px; padding: 0 0 0 0; }
  .board > span { display: grid; place-items: center; font-size: 12px; font-weight: 700; color: var(--muted); }
  .board > div {
    position: relative; display: grid; place-items: center; height: 30px; border-inline-end: 2px solid var(--fret);
    background: linear-gradient(var(--wire), var(--wire)) center / 100% 2px no-repeat;
  }
  .board > div.nut { border-inline-end: 4px solid var(--ink); background: none; }
  .board > div.nut::before { content: ''; position: absolute; inset-inline: 0; top: 50%; height: 2px; background: var(--wire); }
  .board > div b {
    position: relative; display: grid; place-items: center; width: 24px; height: 24px; border-radius: 50%; background: var(--hot);
    color: var(--on); font-size: 12px; font-weight: 700; box-shadow: 0 0 0 2px var(--w-bg, #ffffff);
  }
  .board > div b.root { background: var(--root); color: var(--on-root); }
  .nums { display: grid; grid-template-columns: 16px repeat(9, minmax(0, 1fr)); margin: 4px 16px 0 14px; font-size: 12px; font-weight: 700; color: var(--muted); text-align: center; }
  .legend { display: flex; flex-wrap: wrap; gap: 4px 16px; margin: 12px 16px 0; font-size: 14px; }
  .legend i { display: inline-block; width: 12px; height: 12px; margin-inline-end: 6px; border-radius: 50%; background: var(--hot); vertical-align: -1px; }
  .legend i.root { background: var(--root); }
  button:focus-visible, select:focus-visible { outline: 3px solid var(--ink); outline-offset: 1px; }
  @media (prefers-reduced-motion: no-preference) {
    .board > div b { animation: pop 0.42s cubic-bezier(0.3, 1.6, 0.5, 1) both; animation-delay: calc(var(--i) * 28ms); }
    @keyframes pop { from { transform: scale(0); opacity: 0; } }
  }
`;

/** The twelve notes, with sharps. */
export const noteNames = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

/** The scales: the name in the title, the name on the chip and the steps from the key in semitones. */
const scales = {
  major: { name: 'major', chip: 'Major', steps: [0, 2, 4, 5, 7, 9, 11] },
  minor: { name: 'minor', chip: 'Minor', steps: [0, 2, 3, 5, 7, 8, 10] },
  pentatonic: { name: 'minor pentatonic', chip: 'Pentatonic', steps: [0, 3, 5, 7, 10] },
  blues: { name: 'blues', chip: 'Blues', steps: [0, 3, 5, 6, 7, 10] },
};

/** The tunings: the name in the subtitle and the open strings from the lowest, as notes of the octave. */
const tunings = {
  standard: { name: 'standard', open: [4, 9, 2, 7, 11, 4] },
  'drop-d': { name: 'drop D', open: [2, 9, 2, 7, 11, 4] },
  dadgad: { name: 'DADGAD', open: [2, 9, 2, 7, 9, 2] },
};

/** A scale of the list. */
type ScaleId = keyof typeof scales;
/** A tuning of the list. */
type TuningId = keyof typeof tunings;

/** Whole presets: a key and a scale that the `preset` attribute sets together. */
const presets: Record<string, { key: number; scale: ScaleId }> = {
  'a-minor-pentatonic': { key: 9, scale: 'pentatonic' },
  'e-blues': { key: 4, scale: 'blues' },
  'c-major': { key: 0, scale: 'major' },
  'd-minor': { key: 2, scale: 'minor' },
};

/** The keys that have a chip of their own. */
const chipKeys = [9, 0, 2, 4, 7];
/** The last fret that is drawn. */
const lastFret = 8;
/** The key, the scale and the tuning that a missing or unknown value gives. */
const fallback = { key: 9, scale: 'pentatonic' as ScaleId, tuning: 'standard' as TuningId };

/**
 * Reads a key: a letter from A to G with an optional sharp or flat (`C#`, `Bb`), in either case.
 *
 * @param value - The attribute value.
 * @returns The note, 0 for C to 11 for B; A when the value is no key.
 */
export const parseKey = (value: string | null | undefined) => {
  const found = /^([a-g])([#b]?)$/i.exec((value ?? '').trim());
  if (!found) return fallback.key;
  const natural = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 }[
    (found[1] as string).toLowerCase()
  ] as number;
  const shift = found[2] === '#' ? 1 : found[2] === 'b' ? -1 : 0;
  return (natural + shift + 12) % 12;
};

/**
 * Reads a scale by its id (`pentatonic`) or by the name in the title (`minor pentatonic`).
 *
 * @param value - The attribute value.
 * @returns The scale; the pentatonic when the value is none.
 */
export const parseScale = (value: string | null | undefined): ScaleId => {
  const text = (value ?? '').trim().toLowerCase();
  const found = (Object.keys(scales) as ScaleId[]).find(
    (id) => id === text || scales[id].name === text,
  );
  return found ?? fallback.scale;
};

/**
 * Reads a tuning by its id.
 *
 * @param value - The attribute value.
 * @returns The tuning; the standard one when the value is none.
 */
export const parseTuning = (value: string | null | undefined): TuningId => {
  const text = (value ?? '').trim().toLowerCase();
  return (Object.keys(tunings) as TuningId[]).find((id) => id === text) ?? fallback.tuning;
};

/**
 * Lists the notes of a scale from its key.
 *
 * @param key - The key, 0 for C to 11 for B.
 * @param scale - The scale.
 * @returns The notes, in order from the key.
 */
export const scaleNotes = (key: number, scale: ScaleId) =>
  scales[scale].steps.map((step) => (key + step) % 12);

/** What a visitor chose, and the attributes it was chosen against. */
interface Choice {
  /** The key. */
  key: number;
  /** The scale. */
  scale: ScaleId;
  /** The attributes at that moment: a later change of one of them takes the choice back. */
  from: string;
}

/**
 * Registers `<fret-map>`: a guitar fretboard (frets 0 to 8) with the notes of a key and a scale marked and the root
 * in another colour, key chips above it and a list of scales. The notes pop in fret by fret when they change; where
 * motion is reduced they are there at once.
 * Attributes: `key` (`A`, `C#`, `Bb`; `A` when unknown), `scale` (`major`, `minor`, `pentatonic` or `blues`;
 * `pentatonic` when unknown), `tuning` (`standard`, `drop-d` or `dadgad`; `standard` when unknown), `preset` (a whole
 * key and scale at once: `a-minor-pentatonic`, `e-blues`, `c-major`, `d-minor`; it wins over `key` and `scale`, and an
 * unknown one is ignored). A change of an attribute takes back what a visitor chose.
 * Event: `change` with `{ key, scale, tuning, notes }`, when the visitor chooses another key or scale.
 * Custom properties: `--w-bg`, `--w-fg`, `--w-accent`, `--w-on-accent`, `--w-root`, `--w-font`.
 *
 * @returns The registered element class.
 */
export const defineFretMap = () =>
  defineWidget(
    'fret-map',
    ({ props, emit }) => {
      useFonts(['big-shoulders-display', 'big-shoulders-text']);
      const chosen = signal<Choice | null>(null);
      /**
       * Names the attributes that a choice is made against.
       *
       * @returns The text.
       */
      const snapshot = () => `${props.key}|${props.scale}|${props.tuning}|${props.preset}`;
      const preset = computed(() => presets[props.preset.trim().toLowerCase()]);
      const current = computed(() => {
        const pick = chosen.value;
        if (pick && pick.from === snapshot()) return pick;
        return {
          key: preset.value?.key ?? parseKey(props.key),
          scale: preset.value?.scale ?? parseScale(props.scale),
        };
      });
      effect(() => {
        snapshot();
        untracked(() => {
          chosen.value = null;
        });
      });
      const tuning = computed(() => parseTuning(props.tuning));
      const notes = computed(() => scaleNotes(current.value.key, current.value.scale));
      /**
       * Chooses a key and a scale, and says so; the key and the scale that are already in use say nothing.
       *
       * @param key - The key.
       * @param scale - The scale.
       */
      const choose = (key: number, scale: ScaleId) => {
        if (key === current.peek().key && scale === current.peek().scale) return;
        chosen.value = { key, scale, from: snapshot() };
        emit('change', {
          key: noteNames[key],
          scale,
          tuning: tuning.peek(),
          notes: scaleNotes(key, scale).map((note) => noteNames[note]),
        });
      };
      const title = computed(
        () => `${noteNames[current.value.key]} ${scales[current.value.scale].name}`,
      );
      const subtitle = computed(
        () => `${tunings[tuning.value].name} tuning · frets 0 to ${lastFret}`,
      );
      const boardLabel = computed(
        () =>
          `${title.value} on frets 0 to ${lastFret}: ${notes.value.map((note) => noteNames[note]).join(', ')}`,
      );
      const chips = computed(() =>
        chipKeys.includes(current.value.key) ? chipKeys : [...chipKeys, current.value.key],
      );
      /**
       * Names a chip by its key, so that a chip keeps its button (and the focus) while the list of chips changes.
       *
       * @param key - The key.
       * @returns The name.
       */
      const byKey = (key: number) => key;
      /**
       * Makes the chip of a key.
       *
       * @param key - The key.
       * @returns The button.
       */
      const chip = (key: number) => {
        /** Chooses the key of the chip. */
        const pick = () => {
          choose(key, current.peek().scale);
        };
        return button(
          {
            type: 'button',
            'aria-pressed': computed(() => String(current.value.key === key)),
            onclick: pick,
          },
          noteNames[key],
        );
      };
      /**
       * Makes the option of a scale.
       *
       * @param id - The scale.
       * @returns The option.
       */
      const scaleOption = (id: ScaleId) => option({ value: id }, scales[id].chip);
      /**
       * Keeps the list on the scale that is in use, after its options are in place.
       *
       * @param list - The list.
       */
      const showScale = (list: HTMLSelectElement) => {
        effect(() => {
          list.value = current.value.scale;
        });
      };
      /**
       * Takes the scale that the list shows, unless it is none of ours.
       *
       * @param event - The change of the list.
       */
      const pickScale = (event: Event) => {
        const id = (event.currentTarget as HTMLSelectElement).value;
        if (id in scales) choose(current.peek().key, id as ScaleId);
      };
      /**
       * Draws the six strings of the board, from the highest, with a label and nine frets each.
       *
       * @returns The cells.
       */
      const strings = () => {
        const { key } = current.value;
        const inScale = new Set(notes.value);
        const open = [...tunings[tuning.value].open].reverse();
        return open.flatMap((base, row) => [
          span(row === 0 ? (noteNames[base] as string).toLowerCase() : (noteNames[base] as string)),
          ...Array.from({ length: lastFret + 1 }, (_, fret) => {
            const note = (base + fret) % 12;
            return div(
              { class: fret === 0 ? 'nut' : undefined },
              inScale.has(note) &&
                b(
                  { class: note === key ? 'root' : undefined, style: { '--i': fret } },
                  noteNames[note],
                ),
            );
          }),
        ]);
      };

      return div(
        { class: 'card' },
        div({ class: 'head' }, b(title), span(subtitle)),
        div(
          { class: 'keys' },
          each(chips, chip, { by: byKey }),
          label(
            { class: 'scale' },
            select(
              {
                'aria-label': 'Scale',
                ref: showScale,
                onchange: pickScale,
              },
              (Object.keys(scales) as ScaleId[]).map(scaleOption),
            ),
          ),
        ),
        div({ class: 'board', role: 'img', 'aria-label': boardLabel }, strings),
        div(
          { class: 'nums', 'aria-hidden': 'true' },
          span(),
          Array.from({ length: lastFret + 1 }, (_, fret) => span(String(fret))),
        ),
        div(
          { class: 'legend' },
          span(i({ class: 'root' }), 'root'),
          span(i(), 'note of the scale'),
        ),
      );
    },
    {
      attributes: { key: 'A', scale: 'pentatonic', tuning: 'standard', preset: '' },
      css: widgetCss(css),
    },
  );
