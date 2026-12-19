import { computed, defineWidget, effect, signal, tags, untracked } from 'ecmact';
import { fontFamily, useFonts, widgetCss } from '@site/widgets/kit';

const { b, div, input, label, li, ol, small, span } = tags;

const css = `
  :host {
    display: block;
    max-width: 24rem;
    font-family: var(--w-font, '${fontFamily('alegreya-sans')}', 'Gill Sans', 'Gill Sans MT', Calibri, sans-serif);
  }
  .dough {
    container-type: inline-size;
    --soft: color-mix(in srgb, var(--w-fg, #392a55) 82%, #ffffff);
    box-sizing: border-box;
    padding: 10px;
    border-radius: 30px;
    background: var(--w-bg, linear-gradient(150deg, #ffd6bd 0%, #e3dafd 55%, #cfe6ff 100%));
    color: var(--w-fg, #392a55);
    --hot: var(--w-accent, #6d4cf5);
    --on: var(--w-on-accent, #ffffff);
  }
  .plate {
    padding: 18px 18px 16px; border-radius: 22px; background: #ffffff99;
    box-shadow: 0 1px 0 #fff inset, 0 10px 30px -12px #5a3e9a55;
    backdrop-filter: blur(6px);
  }
  .top { display: grid; grid-template-columns: 112px minmax(0, 1fr); gap: 18px; align-items: end; }
  .name { grid-column: 1 / -1; margin: 0 0 -6px; font-size: 16px; font-weight: 700; }
  .oven { position: relative; width: 112px; height: 150px; }
  .oven .back, .oven .win { position: absolute; inset: 0; border-radius: 56px 56px 12px 12px; }
  .oven .back { transform: translate(8px, 6px); background: linear-gradient(180deg, #ffd1bb, #ffb594); opacity: 0.7; }
  .oven .win { overflow: hidden; background: linear-gradient(180deg, color-mix(in srgb, var(--hot) 12%, #ffffff) 0%, color-mix(in srgb, var(--hot) 38%, #ffffff) 100%); box-shadow: inset 0 0 0 1.5px #ffffffcc; }
  .oven .line { position: absolute; left: 12px; right: 12px; top: 34%; border-top: 1.5px dashed var(--hot); opacity: 0.7; }
  .oven .rise {
    position: absolute; left: -14%; right: -14%; bottom: -6%; height: calc(40% + var(--rise, 0) * 5%);
    border-radius: 50% 50% 18% 18% / 58% 62% 10% 10%;
    background: radial-gradient(ellipse 30% 22% at 38% 20%, #ffffffd0, transparent), linear-gradient(180deg, #fff6e6, #ffe2bf);
    box-shadow: inset 0 -16px 22px -6px #eaa96c, inset 0 0 0 1.5px #f3cf9f, 0 -4px 14px #fff3e080;
    transform-origin: 50% 100%;
  }
  .blob { display: grid; gap: 2px; min-width: 0; }
  .blob small { font-size: 15px; font-weight: 700; }
  .blob b {
    display: block; font-size: 34px; line-height: 0.95; font-weight: 800; letter-spacing: -0.02em; font-variant-numeric: lining-nums tabular-nums;
    color: var(--w-fg, #392a55);
  }
  @supports (-webkit-background-clip: text) or (background-clip: text) {
    .blob b {
      background: linear-gradient(180deg, var(--w-fg, #392a55), var(--w-accent-text, #5a35e0));
      -webkit-background-clip: text; background-clip: text; color: transparent;
    }
  }
  .blob span { font-size: 14.5px; line-height: 1.25; color: var(--soft); }
  @container (max-width: 22rem) {
    .top { grid-template-columns: 84px minmax(0, 1fr); gap: 12px; }
    .oven { width: 84px; height: 112px; }
    .oven .back, .oven .win { border-radius: 42px 42px 10px 10px; }
    .blob b { font-size: 26px; }
  }
  ol { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 4px; margin: 20px 0 0; padding: 0; list-style: none; }
  li { position: relative; padding-top: 10px; font-size: 13px; text-align: center; color: var(--soft); }
  li::before { content: ''; position: absolute; top: 0; left: 0; right: 0; height: 4px; border-radius: 4px; background: #3a2a5520; }
  li.done::before { background: color-mix(in srgb, var(--w-fg, #392a55) 55%, transparent); }
  li.now { margin-top: -2px; padding-top: 12px; padding-bottom: 3px; border-radius: 4px 4px 8px 8px; background: var(--hot); color: var(--on); font-weight: 700; }
  li.now::before { background: var(--hot); }
  .temp {
    display: grid; grid-template-columns: auto 1fr auto; align-items: center; gap: 12px; margin-top: 18px; padding: 10px 14px;
    border-radius: 16px; background: #ffffffb0; font-size: 14px; color: var(--soft);
  }
  .temp b { font-size: 15px; font-weight: 700; font-variant-numeric: tabular-nums; color: var(--w-accent-text, #5a35e0); }
  input[type='range'] { appearance: none; -webkit-appearance: none; width: 100%; height: 22px; margin: 0; background: transparent; }
  input[type='range']::-webkit-slider-runnable-track { height: 6px; border-radius: 6px; background: linear-gradient(90deg, var(--hot) 0 var(--fill, 50%), color-mix(in srgb, var(--hot) 22%, #ffffff) var(--fill, 50%)); }
  input[type='range']::-moz-range-track { height: 6px; border-radius: 6px; background: linear-gradient(90deg, var(--hot) 0 var(--fill, 50%), color-mix(in srgb, var(--hot) 22%, #ffffff) var(--fill, 50%)); }
  input[type='range']::-webkit-slider-thumb {
    -webkit-appearance: none; width: 20px; height: 20px; margin-top: -7px; border-radius: 50%; background: var(--w-fg, #392a55); border: 3px solid #ffffff; box-sizing: border-box;
    box-shadow: 0 3px 8px #392a5540;
  }
  input[type='range']::-moz-range-thumb { width: 20px; height: 20px; border-radius: 50%; background: var(--w-fg, #392a55); border: 3px solid #ffffff; box-sizing: border-box; box-shadow: 0 3px 8px #392a5540; }
  input:focus-visible { outline: 2px solid var(--w-fg, #392a55); outline-offset: 4px; border-radius: 8px; }
  .hint { margin: 10px 2px 0; font-size: 13.5px; font-style: italic; color: var(--soft); }
  @media (prefers-reduced-motion: no-preference) {
    .oven .rise { transition: height 1.2s cubic-bezier(0.34, 1.15, 0.5, 1); animation: lift 3.2s cubic-bezier(0.34, 1.15, 0.5, 1) both 0.2s; }
    @keyframes lift { from { transform: scale(0.82, 0.5); } }
    li, li::before { transition: background 0.4s ease, color 0.4s ease; }
  }
`;

/** One stage of the schedule: its name, its length at 24 °C in hours, and whether warmth shortens it. */
const stages = [
  { name: 'Autolyse', hours: 0.5, warm: false },
  { name: 'Bulk', hours: 4.5, warm: true },
  { name: 'Shape', hours: 0.5, warm: false },
  { name: 'Proof', hours: 1.5, warm: true },
  { name: 'Bake', hours: 1, warm: false },
];

/** Where the schedule stands at a moment. */
export interface Standing {
  /** The stage that is running, or -1 before the first one starts and `stages.length` once the loaf is out. */
  stage: number;
  /** The seconds until the stage ends (or, before the start, until it starts). */
  left: number;
  /** Whether the loaf is out. */
  done: boolean;
}

/**
 * Reads the moment the loaf comes out. A date without a time, `2027-01-01`, means the start of that day in the
 * visitor's time zone, as a date with a time and no offset does; `Date.parse` alone would read it as UTC.
 *
 * @param value - The attribute value.
 * @param fallback - The moment to use when the value is missing or invalid, in milliseconds.
 * @returns The moment in milliseconds.
 */
export const parseTarget = (value: string | null | undefined, fallback: number) => {
  const text = (value ?? '').trim();
  const day = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
  const parsed = day
    ? new Date(Number(day[1]), Number(day[2]) - 1, Number(day[3])).getTime()
    : Date.parse(text);
  return Number.isNaN(parsed) ? fallback : parsed;
};

/**
 * Works back from the moment the loaf comes out: the stages follow each other and the last one ends then. A warmer
 * kitchen shortens the stages that rise, a cooler one lengthens them, by a factor of two for each 6 degrees.
 *
 * @param target - When the loaf comes out, in milliseconds.
 * @param now - The current moment, in milliseconds.
 * @param temperature - The temperature of the kitchen, in degrees Celsius.
 * @returns Where the schedule stands.
 */
export const standing = (target: number, now: number, temperature: number): Standing => {
  const scale = 2 ** ((24 - temperature) / 6);
  const lengths = stages.map((stage) => stage.hours * 3600000 * (stage.warm ? scale : 1));
  if (now >= target) return { stage: stages.length, left: 0, done: true };
  const start = target - lengths.reduce((sum, length) => sum + length, 0);
  if (now < start) return { stage: -1, left: Math.ceil((start - now) / 1000), done: false };
  const ends = lengths.map(
    (_, index) => start + lengths.slice(0, index + 1).reduce((sum, length) => sum + length, 0),
  );
  /* The last stage ends at the target itself, so that rounding cannot leave a moment that no stage holds. */
  ends[ends.length - 1] = target;
  const stage = ends.findIndex((end) => now < end);
  return { stage, left: Math.ceil(((ends[stage] as number) - now) / 1000), done: false };
};

/**
 * Writes seconds as `02:14:09`; the hours go past 24 instead of turning into days.
 *
 * @param seconds - The seconds.
 * @returns The text.
 */
export const clockText = (seconds: number) =>
  [Math.floor(seconds / 3600), Math.floor((seconds % 3600) / 60), seconds % 60]
    .map((value) => String(value).padStart(2, '0'))
    .join(':');

/** The clocks that have announced the end of their schedule, so that one that is put back does not say it again. */
const announced = new WeakSet<HTMLElement>();

/**
 * Registers `<proof-clock>`: the schedule of a sourdough loaf, worked back from the moment it comes out of the oven,
 * with a slider for the temperature of the kitchen. The clock ticks only while the tab is visible and before the
 * loaf is out.
 * Attributes: `to` (when the loaf comes out: a date such as `2027-01-01T18:00:00` or `2027-01-01`, or a moment with
 * an offset such as `2027-01-01T18:00:00Z`; ten hours from now when missing or invalid, and a moment in the past
 * shows the loaf as out), `label` (the title above the clock).
 * Event: `done`, when the loaf is out; again if `to` is changed to a later moment and that passes too.
 * Custom properties: `--w-bg`, `--w-fg`, `--w-accent`, `--w-on-accent`, `--w-accent-text`, `--w-font`.
 *
 * @returns The registered element class.
 */
export const defineProofClock = () =>
  defineWidget(
    'proof-clock',
    ({ host, props, emit }) => {
      useFonts(['alegreya-sans']);
      const now = signal(Date.now());
      const fallback = Date.now() + 10 * 3600000;
      const temperature = signal(24);
      const target = computed(() => parseTarget(props.to, fallback));
      const state = computed(() => standing(target.value, now.value, temperature.value));
      /**
       * Names the moment the loaf comes out, as a time of day.
       *
       * @returns The text.
       */
      const outAt = () =>
        new Date(target.value).toLocaleTimeString(document.documentElement.lang || 'en', {
          hour: '2-digit',
          minute: '2-digit',
        });
      /**
       * Names what the big shape says is running.
       *
       * @returns The text.
       */
      const heading = () => {
        const { stage, done } = state.value;
        if (done) return 'Out of the oven';
        return stage < 0 ? 'Starts in' : (stages[stage] as { name: string }).name;
      };

      let timer: ReturnType<typeof setInterval> | undefined;
      /** Moves the clock to the current moment. */
      const tick = () => {
        now.value = Date.now();
      };
      /** Runs the timer only while the tab is visible and the loaf is not out. */
      const sync = () => {
        const run = !document.hidden && !state.peek().done;
        if (run && timer === undefined) {
          timer = setInterval(tick, 1000);
          tick();
        } else if (!run && timer !== undefined) {
          clearInterval(timer);
          timer = undefined;
        }
      };
      effect(() =>
        untracked(() => {
          document.addEventListener('visibilitychange', sync);
          return () => {
            clearInterval(timer);
            timer = undefined;
            document.removeEventListener('visibilitychange', sync);
          };
        }),
      );
      effect(() => {
        const { done } = state.value;
        sync();
        if (!done) {
          announced.delete(host);
        } else if (!announced.has(host)) {
          announced.add(host);
          emit('done');
        }
      });

      const rise = computed(() => Math.max(0, state.value.stage));
      const timeLeft = computed(() => clockText(state.value.left));
      const outText = computed(() => `loaf out at ${outAt()}`);
      const fill = computed(() => `${((temperature.value - 16) / 14) * 100}%`);
      const degrees = computed(() => `${temperature.value} °C`);
      /**
       * Makes the bar of a stage: done, running or still to come.
       *
       * @param stage - The stage.
       * @param index - Its place in the schedule.
       * @returns The pill.
       */
      const pill = (stage: { name: string }, index: number) =>
        li(
          {
            class: computed(() => ({
              done: index < state.value.stage,
              now: index === state.value.stage,
            })),
            'aria-current': computed(() => (index === state.value.stage ? 'step' : undefined)),
          },
          stage.name,
        );

      return div(
        { class: 'dough', style: { '--rise': rise } },
        div(
          { class: 'plate' },
          div(
            { class: 'top' },
            div({ class: 'name' }, () => props.label),
            div(
              { class: 'oven', 'aria-hidden': 'true' },
              span({ class: 'back' }),
              span({ class: 'win' }, span({ class: 'line' }), span({ class: 'rise' })),
            ),
            div({ class: 'blob' }, small(heading), b({ role: 'timer' }, timeLeft), span(outText)),
          ),
          ol({ 'aria-label': 'Stages' }, stages.map(pill)),
          label(
            { class: 'temp' },
            span('Kitchen'),
            input({
              type: 'range',
              min: 16,
              max: 30,
              bind: temperature,
              'aria-label': 'Kitchen temperature',
              style: { '--fill': fill },
            }),
            b(degrees),
          ),
          div({ class: 'hint' }, 'A warmer kitchen proofs faster.'),
        ),
      );
    },
    { attributes: { to: '', label: 'Sourdough' }, css: widgetCss(css) },
  );
