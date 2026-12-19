import { computed, defineWidget, effect, signal, tags, untracked } from 'ecmact';
import { fontFamily, plain, useFonts, widgetCss } from '@site/widgets/kit';

const { b, button, div, i, p, span, sup } = tags;

const css = `
  :host {
    display: block;
    max-width: 330px;
    font-family: var(--w-font, ${fontFamily('fira-sans')}, 'Gill Sans', 'Fira Sans', sans-serif);
  }
  .wg {
    --ink: #1f3150;
    --soft: #41567a;
    position: relative;
    isolation: isolate;
    box-sizing: border-box;
    padding: 18px 18px 16px;
    border-radius: 30px;
    overflow: hidden;
    color: var(--ink);
    background:
      radial-gradient(120% 70% at 85% 0%, #ffe4cf 0%, transparent 60%),
      linear-gradient(172deg, #bcd7f5 0%, #dfe6fb 48%, #f9dcc8 100%);
    box-shadow: inset 0 1px 0 #ffffffb3, 0 18px 40px -22px #3b5a8a80;
  }
  .wg *, .wg *::before, .wg *::after { box-sizing: border-box; }
  .sky { position: absolute; inset: 0; z-index: -1; pointer-events: none; }
  .sky::before {
    content: ''; position: absolute; top: 58px; right: 34px; width: 92px; height: 92px; border-radius: 50%;
    background: radial-gradient(circle, #ffc58f 0 45%, #ffd9b366 62%, transparent 72%);
  }
  .drift {
    position: absolute; top: 64px; left: 0; width: 58%; height: 92px; filter: blur(2px);
    background:
      radial-gradient(closest-side at 28% 66%, #fff 0 70%, transparent),
      radial-gradient(closest-side at 52% 42%, #fff 0 75%, transparent),
      radial-gradient(closest-side at 76% 66%, #fff 0 68%, transparent);
  }
  .cities {
    display: inline-flex; max-width: 100%; padding: 3px; gap: 2px; border-radius: 999px;
    background: #ffffff59; border: 1px solid #ffffffa6; backdrop-filter: blur(10px);
  }
  button { font: inherit; color: inherit; cursor: pointer; }
  .cities button {
    min-width: 0; padding: 5px 13px; border: 0; border-radius: 999px; background: none;
    font-size: 14px; font-weight: 500; color: var(--soft);
  }
  .cities button[aria-pressed='true'] { background: #fff; color: var(--ink); box-shadow: 0 2px 8px -3px #3b5a8a66; }
  .pane {
    display: flex; align-items: center; gap: 16px; margin: 14px 0; padding: 4px 18px 8px 14px; border-radius: 22px;
    background: #ffffff1f; border: 1px solid #ffffffb3; box-shadow: inset 0 1px 0 #fff; backdrop-filter: blur(10px) saturate(1.3);
  }
  .deg { display: flex; font-size: 104px; font-weight: 200; line-height: 0.95; letter-spacing: -0.05em; }
  .deg sup { font-size: 52px; font-weight: 200; line-height: 1; margin: 4px 0 0 2px; }
  .say { display: grid; gap: 2px; min-width: 0; font-size: 14px; color: var(--soft); }
  .say b { font-size: 21px; font-weight: 500; color: var(--ink); }
  .days { display: grid; grid-template-columns: repeat(5, 1fr); gap: 6px; }
  .days button {
    display: grid; justify-items: center; gap: 5px; min-width: 0; padding: 10px 0 12px; border-radius: 999px;
    border: 1px solid #ffffff80; background: #ffffff2e; font-size: 13px; color: var(--soft);
  }
  .days button:hover { background: #ffffff66; }
  .days b { font-size: 17px; font-weight: 500; color: var(--ink); }
  .days button[aria-pressed='true'] { background: #fff; border-color: #fff; color: var(--ink); box-shadow: 0 8px 18px -10px #3b5a8a99; }
  button:focus-visible { outline: 2px solid var(--ink); outline-offset: 2px; }
  .note { margin: 12px 4px 0; font-size: 12.5px; color: var(--soft); }
  .ic { position: relative; display: block; width: 24px; height: 24px; }
  .ic.sun::before { content: ''; position: absolute; inset: 5px; border-radius: 50%; background: #ffb867; }
  .ic.cloud, .ic.part, .ic.snow {
    background:
      radial-gradient(closest-side at 30% 64%, #c3d2ee 0 74%, transparent 80%),
      radial-gradient(closest-side at 52% 42%, #d6e1f5 0 76%, transparent 82%),
      radial-gradient(closest-side at 74% 64%, #c3d2ee 0 72%, transparent 78%);
  }
  .ic.part::before { content: ''; position: absolute; top: 0; left: 1px; width: 11px; height: 11px; border-radius: 50%; background: #ffb867; z-index: -1; }
  .ic.snow::after {
    content: ''; position: absolute; left: 6px; bottom: 0; width: 3px; height: 3px; border-radius: 50%; background: #7f97c2;
    box-shadow: 5px 2px 0 #7f97c2, 10px -1px 0 #7f97c2;
  }
  @media (prefers-reduced-motion: no-preference) {
    .drift { animation: drift 38s ease-in-out infinite alternate; }
    @keyframes drift { to { transform: translateX(70%); } }
    .days button { transition: background 0.2s; }
  }
`;

/** One day of a forecast. */
export interface Day {
  /** The name of the day, as it stands on the strip. */
  day: string;
  /** The picture: `sun`, `cloud`, `part` (partly cloudy) or `snow`. */
  icon: 'sun' | 'cloud' | 'part' | 'snow';
  /** What the weather is, in a word or two. */
  say: string;
  /** The temperature in degrees Celsius. */
  now: number;
  /** What it feels like, in degrees Celsius. */
  feels: number;
  /** The highest temperature of the day, in degrees Celsius. */
  high: number;
  /** The lowest temperature of the day, in degrees Celsius. */
  low: number;
}

/**
 * Makes a day of the sample forecast.
 *
 * @param day - The name of the day.
 * @param icon - The picture.
 * @param say - The weather in words.
 * @param temperatures - Now, feels like, high and low, in degrees Celsius.
 * @returns The day.
 */
const sample = (day: string, icon: Day['icon'], say: string, temperatures: number[]): Day => ({
  day,
  icon,
  say,
  now: temperatures[0] as number,
  feels: temperatures[1] as number,
  high: temperatures[2] as number,
  low: temperatures[3] as number,
});

/** The sample forecasts of the three cities. They are made up for the gallery and never come from a service. */
export const forecasts: Record<string, Day[]> = {
  Prague: [
    sample('Today', 'cloud', 'Overcast', [2, -1, 4, -1]),
    sample('Thu', 'part', 'Partly cloudy', [4, 2, 6, 0]),
    sample('Fri', 'snow', 'Light snow', [1, -2, 2, -3]),
    sample('Sat', 'snow', 'Snow', [-2, -6, 0, -4]),
    sample('Sun', 'sun', 'Sunny', [3, 1, 5, -2]),
  ],
  Oslo: [
    sample('Today', 'snow', 'Snow', [-3, -8, -1, -6]),
    sample('Thu', 'cloud', 'Overcast', [-2, -6, 0, -5]),
    sample('Fri', 'part', 'Partly cloudy', [0, -3, 2, -4]),
    sample('Sat', 'sun', 'Sunny', [1, -2, 3, -3]),
    sample('Sun', 'cloud', 'Overcast', [-1, -4, 1, -4]),
  ],
  Lisbon: [
    sample('Today', 'sun', 'Sunny', [16, 15, 18, 11]),
    sample('Thu', 'part', 'Partly cloudy', [15, 14, 17, 10]),
    sample('Fri', 'cloud', 'Overcast', [14, 13, 16, 11]),
    sample('Sat', 'part', 'Partly cloudy', [17, 16, 19, 12]),
    sample('Sun', 'sun', 'Sunny', [18, 18, 20, 12]),
  ],
};

/** The cities of the sample, in the order of the buttons. */
const cityNames = Object.keys(forecasts);

/** How many days every forecast has, which is how many buttons the strip has. */
const dayCount = 5;

/**
 * Finds the city that a text names, in any case.
 *
 * @param name - The text of the attribute.
 * @returns The city of the sample, or Prague when the text names none.
 */
const findCity = (name: string) =>
  cityNames.find((city) => city.toLowerCase() === name.trim().toLowerCase()) ?? 'Prague';

/**
 * Registers `<weather-strip>`: a frosted pane over a dawn sky with a thin numeral, three cities and a strip of five
 * days, with one cloud that drifts behind the glass. It shows a sample forecast that is made up, never live weather,
 * says so under the strip and asks for nothing.
 * Attributes: `city` (`Prague`, `Oslo` or `Lisbon`, in any case; `Prague` when missing or unknown; a change of it
 * takes back the choice of the visitor), `units` (`c` for Celsius, or `f` for Fahrenheit; anything else counts as `c`).
 * Event: `change` with `{ city, day, units }`, when the visitor chooses a city or a day.
 * Custom properties: `--w-font`.
 *
 * @returns The registered element class.
 */
export const defineWeatherStrip = () =>
  defineWidget(
    'weather-strip',
    ({ props, emit }) => {
      useFonts(['fira-sans']);
      const chosen = signal<string | null>(null);
      const picked = signal(0);
      effect(() => {
        void props.city;
        untracked(() => {
          chosen.value = null;
          picked.value = 0;
        });
      });
      const city = computed(() => chosen.value ?? findCity(props.city));
      const fahrenheit = computed(() => props.units.trim().toLowerCase() === 'f');
      const list = computed(() => forecasts[city.value] as Day[]);
      const today = computed(() => list.value[picked.value] as Day);
      /**
       * Writes a temperature in the unit that is chosen, without the degree sign.
       *
       * @param celsius - The temperature in degrees Celsius.
       * @returns The text.
       */
      const temp = (celsius: number) =>
        plain(fahrenheit.value ? Math.round((celsius * 9) / 5 + 32) : celsius);
      /**
       * Writes a temperature in the unit that is chosen, with the degree sign.
       *
       * @param celsius - The temperature in degrees Celsius.
       * @returns The text.
       */
      const degrees = (celsius: number) => `${temp(celsius)}°`;
      /** Says what the visitor chose. */
      const tell = () => {
        emit('change', {
          city: city.value,
          day: today.value.day,
          units: fahrenheit.value ? 'f' : 'c',
        });
      };
      /**
       * Makes the button of a city.
       *
       * @param name - The city.
       * @returns The button.
       */
      const cityButton = (name: string) => {
        /** Chooses the city, from its first day. */
        const choose = () => {
          chosen.value = name;
          picked.value = 0;
          tell();
        };
        return button(
          {
            type: 'button',
            'aria-pressed': computed(() => String(city.value === name)),
            onclick: choose,
          },
          name,
        );
      };
      /**
       * Makes the button of a day on the strip.
       *
       * @param _ - Nothing; the buttons follow the places of the days.
       * @param index - The place of the day.
       * @returns The button.
       */
      const dayButton = (_: unknown, index: number) => {
        /**
         * Reads the day of this button, which follows the city.
         *
         * @returns The day.
         */
        const day = () => list.value[index] as Day;
        /** Chooses the day. */
        const choose = () => {
          picked.value = index;
          tell();
        };
        return button(
          {
            type: 'button',
            'aria-pressed': computed(() => String(picked.value === index)),
            'aria-label': computed(() => `${day().day}, ${day().say}, ${degrees(day().now)}`),
            onclick: choose,
          },
          span(() => day().day),
          i({ class: computed(() => `ic ${day().icon}`), 'aria-hidden': 'true' }),
          b(() => degrees(day().now)),
        );
      };

      return div(
        { class: 'wg' },
        div({ class: 'sky', 'aria-hidden': 'true' }, i({ class: 'drift' })),
        div({ class: 'cities', role: 'group', 'aria-label': 'City' }, ...cityNames.map(cityButton)),
        div(
          { class: 'pane', 'aria-live': 'polite', 'aria-atomic': 'true' },
          span({ class: 'deg' }, () => temp(today.value.now), sup('°')),
          div(
            { class: 'say' },
            b(() => today.value.say),
            span(() => `Feels like ${degrees(today.value.feels)}`),
            span(() => `High ${degrees(today.value.high)}, low ${degrees(today.value.low)}`),
          ),
        ),
        div(
          { class: 'days', role: 'group', 'aria-label': 'Day' },
          ...Array.from({ length: dayCount }, dayButton),
        ),
        p({ class: 'note' }, 'Sample forecast, not live weather'),
      );
    },
    { attributes: { city: 'Prague', units: 'c' }, css: widgetCss(css) },
  );
