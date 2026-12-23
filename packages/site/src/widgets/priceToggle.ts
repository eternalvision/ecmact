import { computed, defineWidget, effect, signal, tags, untracked, type Signal } from 'ecmact';
import { card, cardCss } from '@site/widgets/card';
import { action, controlsCss, segmented } from '@site/widgets/controls';
import { fontFamily, money, useFonts, widgetCss } from '@site/widgets/kit';
import { wordAttributes } from '@site/widgets/words';

const { div, p } = tags;

/** The default words of the widget, by the name of the attribute (S08, PL8). Each is the default of its row. */
const wordDefaults = {
  'top-label': 'price-toggle',
  'group-name': 'Billing period',
  'monthly-label': 'Monthly',
  'yearly-label': 'Yearly',
  'monthly-note': 'a month, cancel any time',
  'yearly-note': 'a year, two months free',
  cta: 'Start the trial',
};

/**
 * The template state of the widget (D202): what the price shows while the host page gives none. The scan of the words
 * skips a record of this name.
 */
const sampleData = { price: '[PRICE]' };

/** The plans, in the order of the two segments. */
export const plans = ['monthly', 'yearly'] as const;

/** One of the two plans. */
export type Plan = (typeof plans)[number];

/** The largest price that the card shows; a larger number is read as no price. */
const mostPrice = 1_000_000_000;

/**
 * Reads the attributes `monthly` and `yearly` (AC-05): a number from 0 up. Anything else is no price, and the card
 * shows its template.
 *
 * @param value - The value of the attribute.
 * @returns The price, or `undefined`.
 */
export const readPrice = (value: string) => {
  const price = value.trim() === '' ? Number.NaN : Number(value);
  return Number.isFinite(price) && price >= 0 && price <= mostPrice ? price : undefined;
};

/**
 * Reads the attribute `currency`: three letters. Anything else is the default, EUR.
 *
 * @param value - The value of the attribute.
 * @returns The code in capitals.
 */
export const readCurrency = (value: string) =>
  /^[A-Za-z]{3}$/.test(value.trim()) ? value.trim().toUpperCase() : 'EUR';

/**
 * Writes a price in a currency, with no decimals for a whole number and two for the rest, or the template when there
 * is no price.
 *
 * @param price - The price, or `undefined` for none.
 * @param currency - The currency code.
 * @returns The text.
 */
export const priceText = (price: number | undefined, currency: string) =>
  price === undefined ? sampleData.price : money(price, currency, Number.isInteger(price) ? 0 : 2);

/**
 * Makes the radio group of the two plans, with each label whole in a title for when it is shortened with an ellipsis
 * (L06).
 *
 * @param name - The accessible name of the group.
 * @param labels - The words of the two segments.
 * @param index - The signal that holds the choice.
 * @returns The group.
 */
const segments = (name: string, labels: string[], index: Signal<number>) => {
  const group = segmented({ name, options: labels, index });
  group.querySelectorAll('button').forEach((segment, at) => {
    segment.title = labels[at] as string;
  });
  return group;
};

const face = `var(--w-font, '${fontFamily('familjen-grotesk')}', 'Familjen Grotesk', ui-sans-serif, system-ui, sans-serif)`;

const css = `
  .card { padding: 26px; border-radius: var(--w-radius, 28px 28px 28px 44px); background: var(--w-bg, #F2EFE6); color: var(--w-fg, #2533D9); box-shadow: var(--w-shadow, 0 34px 60px -24px #3a2a1a66, 0 10px 20px -10px #0000002e); font-family: ${face}; }
  .label { font-size: 15px; font-weight: 500; letter-spacing: normal; line-height: normal; text-transform: none; opacity: 1; }
  .body { display: contents; }
  .choice { flex: none; }
  .c-seg { flex-wrap: nowrap; gap: 0; padding: 4px; border-radius: 999px; background: #E2DFF2; }
  .c-seg button { display: block; flex: 1 1 0; min-width: 0; margin: -2px 0; padding: 0 8px; border: solid transparent; border-width: 2px 0; border-radius: 999px; background-clip: padding-box; font-size: 14px; font-weight: 700; line-height: 40px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .c-seg [aria-checked='true'] { border-color: transparent; background: var(--w-accent, #2533D9); background-clip: padding-box; color: var(--w-on-accent, #F2EFE6); }
  @media (forced-colors: active) { .c-seg [aria-checked='true'] { forced-color-adjust: none; background: Highlight; color: HighlightText; } }
  .price { margin: 0; font-family: var(--w-display, ${face}); font-size: 48px; font-weight: 700; line-height: 1; letter-spacing: -0.05em; overflow-wrap: anywhere; }
  .price.clamp { display: block; white-space: nowrap; text-overflow: ellipsis; padding: 6px 0; margin: -6px 0; }
  .price.mid { font-size: 34px; }
  .price.long { font-size: 22px; }
  .note { margin: 6px 0 0; font-size: 16px; font-weight: 500; line-height: 1.3; }
  .cta { flex: none; }
  .cta .c-btn { display: block; width: 100%; padding: 0 12px; border-color: var(--w-accent, #2533D9); border-radius: 999px; background: var(--w-accent, #2533D9); color: var(--w-on-accent, #F2EFE6); font-size: 15px; font-weight: 700; line-height: 42px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .c-vh { position: absolute; width: 1px; height: 1px; margin: -1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
`;

/**
 * Registers `<price-toggle>`: a card with an own look that shows the price of a plan, a month or a year, with a
 * choice of the two and one action. The choice is a radio group of two segments (one Tab stop, the arrows, Home and
 * End move and choose); each segment is 44 pixels to hit and drawn 40. The price follows the choice and is spoken
 * politely. The action is a link when `href` passes the check of addresses, and a button otherwise.
 * Attributes: `monthly` and `yearly` (the price of each plan, a number; anything else shows the template `[PRICE]`),
 * `currency` (three letters, default EUR), `plan` (`monthly` or `yearly`; the plan that is chosen), `href` (the address
 * of the action; a refused address makes the action unavailable) and the words of the table of defaults (`top-label`,
 * `group-name`, `monthly-label`, `yearly-label`, `monthly-note`, `yearly-note`, `cta`).
 * Events: `plan`, with `{ plan, price }`, when the visitor chooses a plan; `start`, with `{ plan, price }`, when the
 * action is pressed. A listener that cancels `start` stops the link from going to its address.
 * Custom properties: `--w-bg`, `--w-fg`, `--w-accent`, `--w-on-accent`, `--w-font`, `--w-display`, `--w-radius`,
 * `--w-shadow`.
 *
 * @returns The registered element class.
 */
export const definePriceToggle = () =>
  defineWidget(
    'price-toggle',
    // deck:code
    ({ props, emit }) => {
      useFonts(['familjen-grotesk']);
      const chosen = signal(0);
      let settled = 0;
      // the attribute `plan` sets the choice without a `plan` event; a press of the visitor sends one.
      effect(() => {
        settled = props.plan === 'yearly' ? 1 : 0;
        chosen.value = settled;
      });
      const price = computed(() => readPrice(chosen.value === 0 ? props.monthly : props.yearly));
      /**
       * Makes what the events carry.
       *
       * @returns The plan and its price, or no price for the template.
       */
      const detail = () => ({
        plan: plans[chosen.peek()],
        price: price.peek() ?? null,
      });
      effect(() => {
        const at = chosen.value;
        untracked(() => {
          if (at !== settled) emit('plan', detail());
          settled = at;
        });
      });
      const shown = computed(() => priceText(price.value, readCurrency(props.currency)));
      const note = computed(() => (chosen.value === 0 ? props.monthlyNote : props.yearlyNote));
      const size = computed(() =>
        shown.value.length > 10 ? ' long' : shown.value.length > 7 ? ' mid' : '',
      );
      /**
       * Makes the action: a link that asks the page first, or a button that tells it.
       *
       * @returns The link or the button.
       */
      const start = () => {
        const element = action({
          label: props.cta,
          href: props.href.trim() === '' ? undefined : props.href,
          /**
           * Tells the page that the action was pressed.
           */
          onpress: () => {
            emit('start', detail());
          },
        });
        if (element instanceof HTMLAnchorElement)
          element.addEventListener('click', (event) => {
            if (!emit('start', detail())) event.preventDefault();
          });
        element.title = props.cta;
        return element;
      };
      return card(
        () => props.topLabel,
        [
          div({ class: 'choice' }, () =>
            segments(props.groupName, [props.monthlyLabel, props.yearlyLabel], chosen),
          ),
          div(
            { 'aria-live': 'polite' },
            p({ class: computed(() => `price clamp${size.value}`), title: shown }, shown),
            p({ class: 'note clamp', title: note }, note),
          ),
          div({ class: 'cta' }, start),
        ],
      );
    },
    // deck:end
    {
      attributes: {
        monthly: '',
        yearly: '',
        currency: 'EUR',
        plan: 'monthly',
        href: '',
        ...wordAttributes(wordDefaults),
      },
      css: widgetCss(cardCss + controlsCss + css),
    },
  );
