import { computed, defineWidget, effect, signal, tags, untracked } from 'ecmact';
import { card, cardCss } from '@site/widgets/card';
import { controlsCss } from '@site/widgets/controls';
import { announcer, readNumber, svgIcon, widgetCss } from '@site/widgets/kit';
import { organicCss, organicFace, useOrganic } from '@site/widgets/organic';
import { say, wordAttributes } from '@site/widgets/words';

const { button, div, p, span } = tags;

/** The default words of the widget, by the name of the attribute (S08, PL8). Each is the default of its row. */
const wordDefaults = {
  'top-label': 'pomodoro-timer',
  'start-label': 'start focus',
  'pause-label': 'pause',
  'resume-label': 'resume',
  'round-text': 'round {n} of {total}',
  'break-text': 'break',
  'done-text': 'done for now',
  'started-text': 'round {n} of {total} started',
  'paused-text': 'paused',
  'ended-text': 'round {n} of {total} finished',
};

/** The usual round, break and number of rounds, and the largest of each. */
const usual = { minutes: 25, break: 5, rounds: 4 };
const largest = { minutes: 999, rounds: 99 };

/** The length of a minute. */
const minuteMs = 60_000;

/** The shortest round, a second, so that every round can be seen. */
const shortest = 1 / 60;

/** Where the timer stands. */
export interface Stand {
  /** A round of work, a break, or every round done. */
  phase: 'work' | 'break' | 'done';
  /** The round, from 1. In a break, the round that ended. */
  round: number;
  /** Whether the time goes. */
  running: boolean;
  /** When the time goes, the moment the phase ends. A paused phase keeps it, a phase that waits has 0. */
  endAt: number;
  /** When the time stands, what is left of the phase. */
  left: number;
}

/** The lengths of a session. */
export interface Plan {
  /** A round, in milliseconds. */
  work: number;
  /** A break, in milliseconds; 0 for none. */
  rest: number;
  /** How many rounds. */
  rounds: number;
}

/**
 * Reads the three attributes: `minutes` and `break` up to 999, `rounds` up to 99. A round shorter than a second, a
 * negative or larger value and no number give 25 minutes, a break of 5 and 4 rounds; a `break` of 0 is no break.
 *
 * @param minutes - The attribute `minutes`.
 * @param pause - The attribute `break`.
 * @param rounds - The attribute `rounds`.
 * @returns The plan.
 */
export const readPlan = (minutes: string, pause: string, rounds: string): Plan => {
  const work = readNumber(minutes, usual.minutes, shortest);
  const rest = readNumber(pause, usual.break);
  const total = Math.floor(readNumber(rounds, usual.rounds, 1));
  return {
    work: (work > largest.minutes ? usual.minutes : work) * minuteMs,
    rest: (rest > largest.minutes ? usual.break : rest) * minuteMs,
    rounds: total > largest.rounds ? usual.rounds : total,
  };
};

/**
 * Makes the stand of a round that waits to be started.
 *
 * @param plan - The plan.
 * @param round - The round.
 * @returns The stand.
 */
export const waiting = (plan: Plan, round: number): Stand => ({
  phase: 'work',
  round,
  running: false,
  endAt: 0,
  left: plan.work,
});

/**
 * Takes the stand to a moment. A round that has ended gives way to a break that runs from that moment on, or to the
 * next round when there is no break; a break that has ended gives way to the next round, which waits for the visitor.
 * The last round gives way to the end.
 *
 * @param stand - The stand.
 * @param plan - The plan.
 * @param now - The moment.
 * @returns The new stand and the round that ended on the way, if one did.
 */
export const advance = (stand: Stand, plan: Plan, now: number) => {
  let next = stand;
  let ended: number | undefined;
  while (next.running && now >= next.endAt) {
    if (next.phase === 'break') next = waiting(plan, next.round + 1);
    else {
      ended = next.round;
      if (next.round >= plan.rounds)
        next = { phase: 'done', round: next.round, running: false, endAt: 0, left: 0 };
      else if (plan.rest > 0)
        next = {
          phase: 'break',
          round: next.round,
          running: true,
          endAt: next.endAt + plan.rest,
          left: 0,
        };
      else next = waiting(plan, next.round + 1);
    }
  }
  return { stand: next, ended };
};

/**
 * Writes a time as minutes and seconds, the seconds rounded up.
 *
 * @param ms - The time.
 * @returns The text, such as `25:00`.
 */
export const clockText = (ms: number) => {
  const total = Math.ceil(Math.max(0, ms) / 1000);
  const minutes = Math.floor(total / 60);
  return `${String(minutes).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
};

/**
 * Draws the two leaves of the board card.
 *
 * @returns The drawing.
 */
const leaves = () =>
  svgIcon([
    'svg',
    { viewBox: '0 0 40 30', width: '40', height: '30', class: 'leaf' },
    [
      ['path', { d: 'M20 28C20 18 22 8 34 2C34 16 28 24 20 28Z', fill: '#5E7A4D' }],
      ['path', { d: 'M20 28C18 20 12 14 4 12C6 22 12 26 20 28Z', fill: '#8FA77A' }],
    ],
  ]);

const css = `
  .card { gap: 0; padding: 44px 34px 36px; border-radius: var(--w-radius, 50% 50% 46% 54% / 42% 40% 60% 58%); background: var(--w-bg, #F3C9B4); color: var(--w-fg, #5A2412); box-shadow: var(--w-shadow, 0 34px 60px -24px #3a2a1a66, 0 10px 20px -10px #0000002e); line-height: normal; }
  .body { display: contents; }
  .leaf { flex: none; align-self: center; order: -1; }
  .label { line-height: normal; }
  .time { flex: none; font-size: 64px; font-weight: 600; line-height: 1; letter-spacing: -0.03em; font-family: var(--w-display, ${organicFace}); }
  .time.long { font-size: 46px; }
  .act { flex: none; display: flex; flex-direction: column; align-items: center; gap: 8px; max-width: 100%; }
  .go { min-height: 44px; max-width: 100%; padding: 0 26px; border: 0; border-radius: 46% 54% 52% 48% / 60% 50% 50% 40%; background: var(--w-accent, #5A2412); color: var(--w-on-accent, #FBE7DC); font-style: italic; font-size: 17px; line-height: 1; overflow: hidden; }
  .word { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; padding-block: 0.2em; margin-block: -0.2em; }
  .card .go:focus-visible { outline: 3px solid var(--w-focus, var(--w-accent, #5A2412)); outline-offset: 2px; }
  .round { font-size: 14px; line-height: normal; margin: 0; font-style: italic; box-sizing: border-box; max-width: 100%; padding-inline: 0.2em; }
  .c-vh { position: absolute; width: 1px; height: 1px; margin: -1px; overflow: hidden; clip-path: inset(50%); }
`;

/**
 * Registers `<pomodoro-timer>`: a card of the organic family that counts `rounds` rounds of `minutes` minutes with
 * breaks of `break` minutes between them. The visitor starts, pauses and resumes; a break runs by itself after a round,
 * and the next round waits for the visitor. The time is counted from the clock, so a tab that was away shows the right
 * time when it comes back, and the seconds are drawn only while the card is near the window and the tab is visible.
 * A screen reader is told the start, the pause and the end of a round, and not the seconds. A change of one of the
 * three numbers starts the session again. No sound.
 * Attributes: `minutes` (default 25), `break` (5; 0 is none), `rounds` (4) and the words of the table of defaults
 * (`top-label`, `start-label`, `pause-label`, `resume-label`, `round-text`, `break-text`, `done-text`, `started-text`,
 * `paused-text`, `ended-text`).
 * Events: `round` (`{ round }`) at the end of each round, `done` at the end of the last.
 * Custom properties: `--w-bg`, `--w-fg`, `--w-accent` (the button), `--w-on-accent`, `--w-font`, `--w-display` (the
 * time), `--w-radius`, `--w-shadow`, `--w-focus`.
 *
 * @returns The registered element class.
 */
export const definePomodoroTimer = () =>
  defineWidget(
    'pomodoro-timer',
    ({ host, props, emit }) => {
      useOrganic();
      const plan = computed(() => readPlan(props.minutes, props.break, props.rounds));
      const stand = signal<Stand>(waiting(plan.peek(), 1));
      const now = signal(Date.now());
      const said = signal('');
      const voice = announcer(said);
      effect(() => voice.stop);
      // a change of the plan starts the session again.
      effect(() => {
        const next = plan.value;
        untracked(() => {
          now.value = Date.now();
          stand.value = waiting(next, 1);
          voice.say('');
        });
      });
      /**
       * Says a word with the numbers of a round.
       *
       * @param text - The word.
       * @param round - The round.
       */
      const tell = (text: string, round: number) => {
        voice.say(say(text, { n: round, total: plan.value.rounds }));
      };
      /** Takes the time of this moment and follows the phases that ended. */
      const tick = () => {
        now.value = Date.now();
        const before = stand.peek();
        const { stand: next, ended } = advance(before, plan.peek(), now.peek());
        stand.value = next;
        if (ended === undefined) {
          // the break is over: the visitor is told whose turn it is.
          if (before.phase === 'break' && next.phase === 'work') tell(props.roundText, next.round);
          return;
        }
        const last = next.phase === 'done';
        tell(last ? props.doneText : props.endedText, ended);
        emit('round', { round: ended });
        if (last) emit('done');
      };
      let near = typeof IntersectionObserver === 'undefined';
      /**
       * Tells whether the time can be seen.
       *
       * @returns True while the card is near the window and the tab is visible.
       */
      const seen = () => near && !document.hidden;
      // the end of a phase waits with a timer of its own, which draws nothing while the card is not seen.
      effect(() => {
        const { running, endAt } = stand.value;
        if (!running) return undefined;
        let timer: ReturnType<typeof setTimeout>;
        /**
         * Sleeps no longer than a timer can: a longer wait would fire at once.
         *
         * @param rest - The time to the end.
         * @returns The handle of the timer.
         */
        const sleep = (rest: number) => setTimeout(wait, Math.min(Math.max(0, rest), 2 ** 31 - 1));
        /** Waits for the end; a clock that was set back gives a longer wait, not a lost end. */
        const wait = () => {
          const rest = endAt - Date.now();
          if (rest > 0) timer = sleep(rest);
          else untracked(tick);
        };
        timer = sleep(endAt - Date.now());
        return () => clearTimeout(timer);
      });
      effect(() => {
        const { running, endAt } = stand.value;
        let timer: ReturnType<typeof setTimeout> | undefined;
        /** Draws what is left and waits for the next second, only while the card is seen. */
        const run = () => {
          clearTimeout(timer);
          timer = undefined;
          if (!running || !seen()) return;
          now.value = Date.now();
          const left = endAt - now.peek();
          // an end that the clock jumped over is followed at once.
          timer = left > 0 ? setTimeout(run, left % 1000 || 1000) : setTimeout(tick, 0);
        };
        /** Brings the card up to the time when the tab comes back. */
        const back = () => {
          const before = stand.peek();
          if (!document.hidden) tick();
          // a phase that ended restarts this effect, which arms its own timer.
          if (stand.peek() === before) run();
        };
        const observer =
          typeof IntersectionObserver === 'undefined'
            ? undefined
            : new IntersectionObserver((entries) => {
                near = (entries[entries.length - 1] as IntersectionObserverEntry).isIntersecting;
                run();
              });
        observer?.observe(host);
        document.addEventListener('visibilitychange', back);
        untracked(run);
        return () => {
          clearTimeout(timer);
          observer?.disconnect();
          document.removeEventListener('visibilitychange', back);
        };
      });
      const left = computed(() => {
        const { running, endAt, left: rest } = stand.value;
        return running ? endAt - now.value : rest;
      });
      const time = computed(() => clockText(left.value));
      const goLabel = computed(() => {
        const { running, phase, endAt } = stand.value;
        if (running) return props.pauseLabel;
        // a phase that was paused keeps its end; one that waits has none.
        return phase !== 'done' && endAt > 0 ? props.resumeLabel : props.startLabel;
      });
      const caption = computed(() => {
        const { phase, round } = stand.value;
        if (phase === 'break') return props.breakText;
        if (phase === 'done') return props.doneText;
        return say(props.roundText, { n: round, total: plan.value.rounds });
      });
      /** Starts, pauses or resumes; after the last round it starts the session again. */
      const press = () => {
        const before = stand.peek();
        tick();
        // a press at the very end of a phase only shows what follows; it acts on nothing that was not seen.
        const current = stand.peek();
        if (current !== before) return;
        if (current.running) {
          stand.value = { ...current, running: false, left: current.endAt - Date.now() };
          voice.say(props.pausedText);
          return;
        }
        const next = current.phase === 'done' ? waiting(plan.peek(), 1) : current;
        now.value = Date.now();
        stand.value = { ...next, running: true, endAt: now.peek() + next.left };
        if (next.phase === 'work') tell(props.startedText, next.round);
        else voice.say(props.breakText);
      };
      const top = computed(() => props.topLabel);
      return card(
        () => top.value,
        [
          leaves(),
          div(
            {
              class: computed(() => (time.value.length > 5 ? 'time long' : 'time')),
              role: 'timer',
            },
            () => time.value,
          ),
          div(
            { class: 'act' },
            button(
              { type: 'button', class: 'c-btn go', title: goLabel, onclick: press },
              span({ class: 'word' }, goLabel),
            ),
            p({ class: 'round clamp', title: caption }, caption),
          ),
          span({ class: 'c-vh', role: 'status' }, said),
        ],
      );
    },
    {
      attributes: {
        minutes: '25',
        break: '5',
        rounds: '4',
        ...wordAttributes(wordDefaults),
      },
      css: widgetCss(cardCss + organicCss + controlsCss + css),
    },
  );
