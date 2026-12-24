import type { AttributeInfo } from '@site/content/widgets';

/** The six sections of the gallery, in its order: the four of the cards, then the liquid and the editorial scenes. */
export const sections = ['show', 'ask', 'sell', 'build', 'liquid', 'editorial'] as const;

/** A section of the gallery. */
export type Section = (typeof sections)[number];

/** The six families of looks: five that share devices by design, and `own`, where each widget has a look of its own. */
export const families = ['brutal', 'hi-tech', 'organic', 'liquid', 'editorial', 'own'] as const;

/** A family of looks. */
export type Family = (typeof families)[number];

/** A widget of the new set, as the reference will list it. */
export interface WidgetSetRow {
  /** The tag; its source is `src/widgets/<tag in camel case>.ts`. */
  tag: string;
  /** The section of the gallery the widget stands in. */
  section: Section;
  /** The family of its look. */
  family: Family;
  /** The background colour of the widget, as a hex colour; two `own` widgets never share it (L03). */
  background: string;
  /** The main face of the widget; two `own` widgets never share it (L03). */
  face: string;
  /** The attributes it reads, in the order the element observes them. */
  attributes: AttributeInfo[];
  /** The attributes that hold a visible word, with the English default of each (S08). */
  words: AttributeInfo[];
  /** The events it fires. */
  events: string[];
  /** The custom properties it reads. */
  properties: string[];
  /** The origins of a service widget, and none for the others; `uptime-bar` lists the one of its gallery instance. */
  origins: string[];
  /** The tags of the widgets of the first gallery and the anchors of the first set that this one succeeds. */
  former: string[];
}

/** The most rows the set may hold by family, in the order of `families`; the set ends at exactly these (S01). */
export const familyLimits: Record<Family, number> = {
  brutal: 4,
  'hi-tech': 4,
  organic: 4,
  liquid: 3,
  editorial: 3,
  own: 10,
};

/** The most rows the set may hold by section, in the order of `sections`; the set ends at exactly these. */
export const sectionLimits: Record<Section, number> = {
  show: 6,
  ask: 5,
  sell: 6,
  build: 5,
  liquid: 3,
  editorial: 3,
};

/**
 * The widgets of the new set. Each widget story adds its row; nothing but the tests reads the list before the switch
 * (V03).
 */
export const widgetSet: WidgetSetRow[] = [
  {
    tag: 'uptime-bar',
    section: 'show',
    family: 'hi-tech',
    background: '#05080A',
    face: 'Chakra Petch',
    attributes: [
      { name: 'days', default: '90' },
      { name: 'src', default: '' },
      { name: 'data', default: '' },
      { name: 'sample-text', default: '' },
      { name: 'unavailable-text', default: '' },
      { name: 'retry-label', default: '' },
    ],
    words: [
      { name: 'top-label', default: 'UPTIME-BAR' },
      { name: 'label', default: 'API' },
      { name: 'ok-text', default: 'ALL SYSTEMS GO' },
      { name: 'degraded-text', default: 'DEGRADED' },
      { name: 'down-text', default: 'DOWN' },
      { name: 'from-text', default: '{n} DAY AGO|{n} DAYS AGO' },
      { name: 'to-text', default: 'TODAY' },
      { name: 'incidents-text', default: '{n} INCIDENT|{n} INCIDENTS' },
      {
        name: 'chart-name',
        default:
          'Uptime {uptime} in the last {n} day, {incidents}|Uptime {uptime} in the last {n} days, {incidents}',
      },
    ],
    events: [],
    properties: [
      '--w-bg',
      '--w-fg',
      '--w-accent',
      '--w-font',
      '--w-display',
      '--w-radius',
      '--w-shadow',
      '--w-focus',
      '--w-ok',
      '--w-warn',
      '--w-down',
    ],
    origins: ['https://www.githubstatus.com'],
    former: ['feed-lamp'],
  },
  {
    tag: 'read-meter',
    section: 'show',
    family: 'organic',
    background: '#DDE5CF',
    face: 'Fraunces',
    attributes: [
      { name: 'target', default: '' },
      { name: 'wpm', default: '200' },
    ],
    words: [
      { name: 'top-label', default: 'read-meter' },
      { name: 'left-text', default: '{n} min left' },
      { name: 'total-text', default: 'of {a} {n} min read' },
      { name: 'done-text', default: 'read to the end' },
    ],
    events: ['done'],
    properties: [
      '--w-bg',
      '--w-fg',
      '--w-accent',
      '--w-track',
      '--w-font',
      '--w-display',
      '--w-radius',
      '--w-shadow',
    ],
    origins: [],
    former: [],
  },
  {
    tag: 'repo-pulse',
    section: 'show',
    family: 'brutal',
    background: '#FFFFFF',
    face: 'Archivo Black',
    attributes: [
      { name: 'repo', default: '' },
      { name: 'unavailable-text', default: '' },
      { name: 'retry-label', default: '' },
    ],
    words: [
      { name: 'top-label', default: 'REPO-PULSE' },
      { name: 'sample-footer', default: 'OWNER/REPO · SAMPLE' },
      { name: 'weeks-text', default: '{n} WEEK|{n} WEEKS' },
      { name: 'stars-name', default: '{n} star|{n} stars' },
      {
        name: 'activity-name',
        default:
          'Commits a day over {weeks}, {n} commit in all|Commits a day over {weeks}, {n} commits in all',
      },
    ],
    events: [],
    properties: [
      '--w-bg',
      '--w-fg',
      '--w-accent',
      '--w-font',
      '--w-display',
      '--w-radius',
      '--w-shadow',
    ],
    origins: ['https://api.github.com'],
    former: ['project-card', 'repo-card'],
  },
  {
    tag: 'local-price',
    section: 'show',
    family: 'own',
    background: '#DCD6FF',
    face: 'Bricolage Grotesque',
    attributes: [
      { name: 'amount', default: '49' },
      { name: 'currency', default: 'EUR' },
      { name: 'to', default: '' },
      { name: 'unavailable-text', default: '' },
      { name: 'retry-label', default: '' },
    ],
    words: [
      { name: 'top-label', default: 'local-price' },
      { name: 'local-text', default: '≈ {amount} {symbol} where you are' },
      { name: 'note', default: 'rate of the day, cached' },
      { name: 'rate-name', default: 'Rate of {date}: 1 {from} is {rate} {to}' },
    ],
    events: ['convert'],
    properties: [
      '--w-bg',
      '--w-fg',
      '--w-accent',
      '--w-font',
      '--w-display',
      '--w-radius',
      '--w-shadow',
    ],
    origins: ['https://api.frankfurter.dev'],
    former: ['rate-swap'],
  },
  {
    tag: 'team-clock',
    section: 'show',
    family: 'own',
    background: '#16205A',
    face: 'Instrument Serif',
    attributes: [
      { name: 'zones', default: '' },
      { name: 'hours', default: '06:00-22:00' },
    ],
    words: [
      { name: 'top-label', default: 'team-clock' },
      { name: 'count-text', default: '{n} of {total}' },
      { name: 'awake-text', default: 'awake now' },
      { name: 'away-text', default: 'away' },
      { name: 'overlap-text', default: 'overlap {from}–{to} {zone}' },
      { name: 'no-overlap-text', default: 'no shared hours' },
      { name: 'zones-name', default: 'Local time of the team' },
    ],
    events: [],
    properties: [
      '--w-bg',
      '--w-fg',
      '--w-accent',
      '--w-font',
      '--w-display',
      '--w-radius',
      '--w-shadow',
    ],
    origins: [],
    former: ['moon-dial', 'weather-now'],
  },
  {
    tag: 'price-toggle',
    section: 'show',
    family: 'own',
    background: '#F2EFE6',
    face: 'Familjen Grotesk',
    attributes: [
      { name: 'monthly', default: '' },
      { name: 'yearly', default: '' },
      { name: 'currency', default: 'EUR' },
      { name: 'plan', default: 'monthly' },
      { name: 'href', default: '' },
    ],
    words: [
      { name: 'top-label', default: 'price-toggle' },
      { name: 'group-name', default: 'Billing period' },
      { name: 'monthly-label', default: 'Monthly' },
      { name: 'yearly-label', default: 'Yearly' },
      { name: 'monthly-note', default: 'a month, cancel any time' },
      { name: 'yearly-note', default: 'a year, two months free' },
      { name: 'cta', default: 'Start the trial' },
    ],
    events: ['plan', 'start'],
    properties: [
      '--w-bg',
      '--w-fg',
      '--w-accent',
      '--w-on-accent',
      '--w-font',
      '--w-display',
      '--w-radius',
      '--w-shadow',
    ],
    origins: [],
    former: ['print-quote', 'price-calculator'],
  },
  {
    tag: 'slot-picker',
    section: 'ask',
    family: 'own',
    background: '#1C1C1C',
    face: 'Space Mono',
    attributes: [
      { name: 'slots', default: '' },
      { name: 'length', default: '30' },
      { name: 'zone', default: '' },
      { name: 'sample-text', default: '' },
    ],
    words: [
      { name: 'top-label', default: 'slot-picker' },
      { name: 'note', default: '{n} min call · {day}, {time} {zone}' },
      { name: 'empty-text', default: 'no free times' },
      { name: 'days-name', default: 'Day' },
      { name: 'times-name', default: 'Time' },
    ],
    events: ['pick'],
    properties: [
      '--w-bg',
      '--w-fg',
      '--w-accent',
      '--w-on-accent',
      '--w-font',
      '--w-radius',
      '--w-shadow',
      '--w-control-radius',
    ],
    origins: [],
    former: [],
  },
  {
    tag: 'waitlist-card',
    section: 'ask',
    family: 'brutal',
    background: '#FFE500',
    face: 'Archivo Black',
    attributes: [{ name: 'position', default: '' }],
    words: [
      { name: 'top-label', default: 'WAITLIST' },
      { name: 'heading', default: 'Join the line.' },
      { name: 'field-label', default: 'EMAIL' },
      { name: 'placeholder', default: 'you@domain.com' },
      { name: 'cta', default: 'GET MY SPOT →' },
      { name: 'position-text', default: "YOU'LL BE #{n} IN LINE" },
      { name: 'error-text', default: 'ENTER A FULL EMAIL ADDRESS' },
      { name: 'done-text', default: "YOU'RE ON THE LIST" },
    ],
    events: ['join'],
    properties: [
      '--w-bg',
      '--w-fg',
      '--w-accent',
      '--w-font',
      '--w-display',
      '--w-radius',
      '--w-shadow',
    ],
    origins: [],
    former: ['mail-slip'],
  },
  {
    tag: 'otp-input',
    section: 'ask',
    family: 'hi-tech',
    background: '#0B0F0C',
    face: 'Chakra Petch',
    attributes: [
      { name: 'length', default: '6' },
      { name: 'sent-to', default: '' },
      { name: 'resend', default: '30' },
    ],
    words: [
      { name: 'top-label', default: 'OTP-INPUT // VERIFY' },
      { name: 'sent-text', default: 'Code sent to {to}' },
      { name: 'cta', default: '[ CONFIRM ]' },
      { name: 'wait-text', default: 'RESEND IN {time}' },
      { name: 'resend-label', default: 'RESEND' },
      { name: 'hint', default: 'PASTE WORKS' },
      { name: 'field-name', default: 'Verification code' },
    ],
    events: ['complete', 'resend'],
    properties: [
      '--w-bg',
      '--w-fg',
      '--w-accent',
      '--w-font',
      '--w-radius',
      '--w-shadow',
      '--w-focus',
      '--w-control-radius',
    ],
    origins: [],
    former: ['pin-pad'],
  },
  {
    tag: 'poll-card',
    section: 'ask',
    family: 'organic',
    background: '#EADFC3',
    face: 'Fraunces',
    attributes: [
      { name: 'question', default: '' },
      { name: 'options', default: '' },
      { name: 'votes', default: '' },
      { name: 'voted', default: '' },
    ],
    words: [
      { name: 'top-label', default: 'poll' },
      { name: 'votes-text', default: '{n} vote|{n} votes' },
      { name: 'thanks-text', default: 'thanks' },
      { name: 'mine-name', default: 'your vote' },
      { name: 'sample-text', default: 'sample' },
    ],
    events: ['vote'],
    properties: [
      '--w-bg',
      '--w-fg',
      '--w-accent',
      '--w-font',
      '--w-display',
      '--w-radius',
      '--w-shadow',
    ],
    origins: [],
    former: ['poll-widget'],
  },
  {
    tag: 'consent-card',
    section: 'ask',
    family: 'own',
    background: '#D9B98B',
    face: 'Courier Prime',
    attributes: [{ name: 'categories', default: '' }],
    words: [
      { name: 'top-label', default: 'consent-card' },
      { name: 'stamp', default: 'GDPR' },
      { name: 'heading', default: 'Only the cookies we really need.' },
      { name: 'locked-text', default: 'always on' },
      { name: 'cta', default: 'Save my choice' },
      { name: 'done-text', default: 'Saved' },
    ],
    events: ['save'],
    properties: [
      '--w-bg',
      '--w-fg',
      '--w-accent',
      '--w-on-accent',
      '--w-font',
      '--w-radius',
      '--w-shadow',
    ],
    origins: [],
    former: [],
  },
  {
    tag: 'cart-chip',
    section: 'sell',
    family: 'own',
    background: '#E9513A',
    face: 'Inter Tight',
    attributes: [
      { name: 'qty', default: '2' },
      { name: 'min', default: '0' },
      { name: 'max', default: '99' },
      { name: 'free-at', default: '4' },
    ],
    words: [
      { name: 'top-label', default: 'cart-chip' },
      { name: 'less-name', default: 'One less' },
      { name: 'more-name', default: 'One more' },
      { name: 'more-text', default: '{n} more for free shipping' },
      { name: 'free-text', default: 'Free shipping unlocked' },
    ],
    events: ['change'],
    properties: [
      '--w-bg',
      '--w-fg',
      '--w-accent',
      '--w-on-accent',
      '--w-font',
      '--w-display',
      '--w-radius',
      '--w-shadow',
    ],
    origins: [],
    former: ['row-counter'],
  },
  {
    tag: 'launch-countdown',
    section: 'sell',
    family: 'own',
    background: '#0B0B0B',
    face: 'Bebas Neue',
    attributes: [{ name: 'to', default: '' }],
    words: [
      { name: 'top-label', default: 'launch-countdown' },
      { name: 'label', default: 'TO LAUNCH' },
      { name: 'days-label', default: 'DAYS' },
      { name: 'hours-label', default: 'HRS' },
      { name: 'minutes-label', default: 'MIN' },
      { name: 'done-label', default: 'LAUNCHED' },
    ],
    events: ['done'],
    properties: [
      '--w-bg',
      '--w-fg',
      '--w-accent',
      '--w-font',
      '--w-display',
      '--w-radius',
      '--w-shadow',
    ],
    origins: [],
    former: ['proof-clock', 'countdown-timer'],
  },
  {
    tag: 'before-after',
    section: 'sell',
    family: 'own',
    background: '#FFFFFF',
    face: 'Unbounded',
    attributes: [{ name: 'split', default: '50' }],
    words: [
      { name: 'top-label', default: 'before-after' },
      { name: 'before-label', default: 'BEFORE' },
      { name: 'after-label', default: 'AFTER' },
      { name: 'hint', default: 'drag to compare' },
      { name: 'divider-name', default: 'Move the divider' },
      { name: 'spoken-text', default: 'Before {n} percent' },
    ],
    events: ['change'],
    properties: [
      '--w-bg',
      '--w-fg',
      '--w-accent',
      '--w-font',
      '--w-radius',
      '--w-shadow',
      '--w-focus',
    ],
    origins: [],
    former: [],
  },
  {
    tag: 'audio-clip',
    section: 'sell',
    family: 'own',
    background: '#3B0A45',
    face: 'Space Grotesk',
    attributes: [
      { name: 'src', default: '' },
      { name: 'label', default: '' },
      { name: 'peaks', default: '' },
    ],
    words: [
      { name: 'top-label', default: 'audio-clip' },
      { name: 'clip-text', default: '{time} clip' },
      { name: 'play-name', default: 'Play the clip' },
      { name: 'pause-name', default: 'Pause the clip' },
      { name: 'failed-text', default: 'clip unavailable' },
      { name: 'seek-name', default: 'Position in the clip' },
      { name: 'time-text', default: '{time} of {length}' },
    ],
    events: ['play', 'pause', 'ended'],
    properties: [
      '--w-bg',
      '--w-fg',
      '--w-accent',
      '--w-on-accent',
      '--w-font',
      '--w-radius',
      '--w-shadow',
      '--w-focus',
    ],
    origins: [],
    former: ['now-playing'],
  },
  {
    tag: 'testimonial-card',
    section: 'sell',
    family: 'own',
    background: '#ECE7DF',
    face: 'Marcellus',
    attributes: [
      { name: 'quote', default: '' },
      { name: 'name', default: '' },
      { name: 'job', default: '' },
      { name: 'rating', default: '' },
    ],
    words: [
      { name: 'top-label', default: 'testimonial' },
      { name: 'rating-name', default: '{n} of 5 stars' },
    ],
    events: [],
    properties: ['--w-bg', '--w-fg', '--w-font', '--w-display', '--w-radius', '--w-shadow'],
    origins: [],
    former: [],
  },
];
