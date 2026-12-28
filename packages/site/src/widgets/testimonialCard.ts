import { computed, defineWidget, tags } from 'ecmact';
import { card, cardCss } from '@site/widgets/card';
import { fontFamily, useFonts, widgetCss } from '@site/widgets/kit';
import { say, wordAttributes } from '@site/widgets/words';

const { div, p, span } = tags;

/** The default words of the widget, by the name of the attribute (S08, PL8). Each is the default of its row. */
const wordDefaults = {
  'top-label': 'testimonial',
  'rating-name': '{n} of 5 stars',
};

/** The template state of the board card (D202): what it shows while the page gives no quote. */
const sampleData = {
  quote: '[A sentence your customer really said]',
  name: '[NAME]',
  job: '[ROLE]',
  rating: 5,
};

/**
 * Reads the attribute `rating`: a whole number from 1 to 5. Anything else is no rating, and no star is drawn.
 *
 * @param value - The value of the attribute.
 * @returns The rating, or 0.
 */
export const readRating = (value: string) => (/^[1-5]$/.test(value.trim()) ? Number(value) : 0);

/**
 * The notch of the board at each side: a circle of 28 pixels, its centre on the edge, 250 pixels from the top.
 *
 * @param side - The side of the card.
 * @returns The layer of the mask.
 */
const notch = (side: string) =>
  `radial-gradient(circle at ${side} 250px, #0000 13.5px, #000 14.5px) ${side} / 50.5% 100% no-repeat`;
const mask = `${notch('left')}, ${notch('right')}`;

const face = `var(--w-font, '${fontFamily('marcellus')}', 'Marcellus', ui-serif, Georgia, serif)`;
const radius = 'var(--w-radius, 18px)';

const css = `
  .paper { position: relative; width: 100%; height: 100%; filter: drop-shadow(0 18px 20px #3a2a1a40) drop-shadow(0 5px 7px #0000001f); }
  .paper::before { content: ''; position: absolute; inset: 0; border-radius: ${radius}; box-shadow: var(--w-shadow, none); pointer-events: none; }
  .card { position: relative; gap: 0; padding: 26px; border-radius: ${radius}; background: var(--w-bg, #ECE7DF); color: var(--w-fg, #2E2A24); box-shadow: none; font-family: ${face}; line-height: normal; }
  @supports (mask: linear-gradient(#000, #000)) { .card { -webkit-mask: ${mask}; mask: ${mask}; } }
  .label { padding: 0; font-size: 15px; font-weight: 400; letter-spacing: normal; line-height: normal; text-transform: none; opacity: 1; }
  .body { display: contents; }
  .said { flex: 0 1 auto; min-height: 0; display: flex; flex-direction: column; }
  .said:has(.mid, .long, .longest) { padding-top: 6px; }
  .mark { flex: none; height: 34px; font-family: var(--w-display, ${face}); font-size: 72px; line-height: 0.6; }
  .quote { margin: 0; font-family: var(--w-display, ${face}); font-size: 24px; line-height: 1.2; }
  .quote.clamp { flex: 0 1 auto; min-height: 0; -webkit-line-clamp: 6; line-clamp: 6; }
  .quote.mid { font-size: 18px; }
  .quote.mid.clamp { -webkit-line-clamp: 7; line-clamp: 7; }
  .quote.long { font-size: 15px; line-height: 1.25; }
  .quote.long.clamp { -webkit-line-clamp: 8; line-clamp: 8; }
  .quote.longest { font-size: 12px; line-height: 1.2; }
  .quote.longest.clamp { -webkit-line-clamp: 11; line-clamp: 11; }
  .sign { flex: none; padding-top: 14px; border-top: 2px dashed color-mix(in srgb, var(--w-fg, #2E2A24) 40%, transparent); }
  .who { margin: 0; font-size: 15px; line-height: normal; }
  .stars { display: block; margin-top: 4px; font-size: 14px; letter-spacing: 0.2em; line-height: normal; }
`;

/**
 * Registers `<testimonial-card>`: a card with an own look that shows one quote on a ticket with a notch at each side.
 * Without a `quote` it shows the template of the board, all in brackets, with its five stars, which a screen reader
 * is not told. With a quote it shows only what the page gave: a name and a job when there are any, and stars only
 * with a `rating`, so the widget never makes up a review.
 * Attributes: `quote`, `name`, `job`, `rating` (a whole number from 1 to 5) and the words of the table of defaults
 * (`top-label`, `rating-name`).
 * Events: none.
 * Custom properties: `--w-bg`, `--w-fg`, `--w-font`, `--w-display` (the quote), `--w-radius`, `--w-shadow`.
 *
 * @returns The registered element class.
 */
export const defineTestimonialCard = () =>
  defineWidget(
    'testimonial-card',
    ({ props }) => {
      useFonts(['marcellus']);
      const real = computed(() => props.quote.trim() !== '');
      const quote = computed(() => (real.value ? props.quote.trim() : sampleData.quote));
      const who = computed(() =>
        (real.value ? [props.name.trim(), props.job.trim()] : [sampleData.name, sampleData.job])
          .filter((part) => part !== '')
          .join(', '),
      );
      const rating = computed(() => (real.value ? readRating(props.rating) : sampleData.rating));
      const size = computed(() => {
        const { length } = quote.value;
        const step = length > 260 ? 'longest' : length > 150 ? 'long' : length > 70 ? 'mid' : '';
        return `quote clamp ${step}`;
      });
      /**
       * Makes the row of stars.
       *
       * @returns The stars, or `null` when there is no rating.
       */
      const starRow = () => {
        const value = rating.value;
        if (value === 0) return null;
        const marks = '★'.repeat(value) + '☆'.repeat(5 - value);
        if (!real.value) return span({ class: 'stars', 'aria-hidden': 'true' }, marks);
        return span(
          {
            class: 'stars',
            role: 'img',
            'aria-label': computed(() => say(props.ratingName, { n: value })),
          },
          marks,
        );
      };
      return div(
        { class: 'paper' },
        card(
          () => props.topLabel,
          [
            div(
              { class: 'said' },
              div({ class: 'mark', 'aria-hidden': 'true' }, '“'),
              p({ class: size, title: quote }, quote),
            ),
            div(
              { class: 'sign' },
              () => (who.value === '' ? null : p({ class: 'who clamp', title: who }, who)),
              starRow,
            ),
          ],
        ),
      );
    },
    {
      attributes: { quote: '', name: '', job: '', rating: '', ...wordAttributes(wordDefaults) },
      css: widgetCss(cardCss + css),
    },
  );
