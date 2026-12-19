import type { DemoStyle } from '@site/demos/index';
import { policies } from '@site/widgets/net';

/** A page that embeds the widgets, in the gallery. */
export interface Host {
  /** The id, which names the page (`/hosts/<id>.html`) and its texts. */
  id: string;
  /** The widgets it embeds, by tag. */
  widgets: string[];
}

/** An attribute of a widget, as the reference lists it. */
export interface AttributeInfo {
  /** The name. */
  name: string;
  /** The value it has when the attribute is missing; an empty text is shown as "empty". */
  default: string;
}

/** A widget, as the reference lists it. */
export interface WidgetInfo {
  /** The tag. */
  tag: string;
  /** The job it does, in a word: the registry holds one widget for each. */
  kind: string;
  /** The look of the widget: its row of the style matrix. */
  style: DemoStyle;
  /** The tag of the widget of the first gallery that this one replaced; the reference keeps an anchor for it. A new widget has none. */
  former?: string;
  /** The attributes it reads, in the order the element observes them. */
  attributes: AttributeInfo[];
  /** The events it fires. */
  events: string[];
  /** The custom properties it reads. */
  properties: string[];
  /** For a network widget only: the sources, by directive, that a host policy has to allow for it (N08). */
  network?: Record<string, readonly string[]>;
}

/** The pages of the gallery. Every widget is on at least one of them (V08). */
export const hosts: Host[] = [
  { id: 'cafe', widgets: ['proof-clock', 'row-counter', 'clue-box', 'moon-dial'] },
  { id: 'terminal', widgets: ['feed-lamp', 'morse-key', 'fret-map', 'moon-dial'] },
  { id: 'zine', widgets: ['print-quote', 'proof-clock', 'clue-box', 'morse-key'] },
  { id: 'kids', widgets: ['row-counter', 'fret-map', 'feed-lamp', 'print-quote'] },
  { id: 'newsroom', widgets: ['news-wire', 'blog-roll', 'mail-slip', 'market-chart', 'sky-feed'] },
  {
    id: 'portfolio',
    widgets: ['name-badge', 'link-tree', 'code-sheet', 'project-card', 'now-playing'],
  },
  { id: 'travel', widgets: ['weather-strip', 'rate-swap', 'pin-pad', 'film-strip'] },
];

/** The widgets of the gallery, in its order. */
export const widgets: WidgetInfo[] = [
  {
    tag: 'print-quote',
    kind: 'estimate',
    former: 'price-calculator',
    style: {
      shape: 'sharp',
      palette: 'candy',
      type: 'didone',
      surface: 'flat',
      control: 'radio cards',
      motion: 'odometer',
    },
    attributes: [
      { name: 'currency', default: 'EUR' },
      { name: 'base', default: '1.84' },
      { name: 'heading', default: 'Print quote' },
    ],
    events: ['quote'],
    properties: [
      '--w-bg',
      '--w-fg',
      '--w-accent',
      '--w-on-accent',
      '--w-font',
      '--w-display',
      '--w-radius',
    ],
  },
  {
    tag: 'moon-dial',
    kind: 'calendar',
    former: 'weather-now',
    style: {
      shape: 'concentric',
      palette: 'night dark',
      type: 'thin',
      surface: 'glow',
      control: 'dial',
      motion: 'terminator sweep',
    },
    attributes: [
      { name: 'date', default: '' },
      { name: 'hemisphere', default: 'north' },
    ],
    events: ['change'],
    properties: ['--w-bg', '--w-fg', '--w-accent', '--w-on-accent', '--w-font'],
  },
  {
    tag: 'proof-clock',
    kind: 'countdown',
    former: 'countdown-timer',
    style: {
      shape: 'arch',
      palette: 'gradient light',
      type: 'humanist',
      surface: 'layered',
      control: 'slider',
      motion: 'blob rise',
    },
    attributes: [
      { name: 'to', default: '' },
      { name: 'label', default: 'Sourdough' },
    ],
    events: ['done'],
    properties: ['--w-bg', '--w-fg', '--w-accent', '--w-on-accent', '--w-accent-text', '--w-font'],
  },
  {
    tag: 'row-counter',
    kind: 'tally',
    former: 'poll-widget',
    style: {
      shape: 'blob',
      palette: 'saturated',
      type: 'geometric',
      surface: 'clay',
      control: 'big round button',
      motion: 'spring bounce',
    },
    attributes: [
      { name: 'pattern', default: 'Pattern' },
      { name: 'repeat', default: '0' },
    ],
    events: ['row'],
    properties: ['--w-bg', '--w-fg', '--w-accent', '--w-font'],
  },
  {
    tag: 'feed-lamp',
    kind: 'status',
    former: 'repo-card',
    style: {
      shape: 'radius-sm',
      palette: 'neon dark',
      type: 'din',
      surface: 'glow',
      control: 'underline tabs',
      motion: 'breathing lamp',
    },
    attributes: [
      { name: 'src', default: '' },
      { name: 'feeds', default: '' },
      { name: 'retries', default: '2' },
      { name: 'slow', default: '1500' },
      { name: 'timeout', default: '8000' },
    ],
    events: ['loaded'],
    properties: ['--w-bg', '--w-fg', '--w-font', '--w-radius'],
  },
  {
    tag: 'morse-key',
    kind: 'signal',
    style: {
      shape: 'notch',
      palette: 'mono-accent dark',
      type: 'mono',
      surface: 'flat',
      control: 'hold key',
      motion: 'tape slide',
    },
    attributes: [{ name: 'wpm', default: '12' }],
    events: ['letter'],
    properties: ['--w-bg', '--w-fg', '--w-key', '--w-on-key', '--w-accent', '--w-font'],
  },
  {
    tag: 'fret-map',
    kind: 'chart',
    style: {
      shape: 'zigzag',
      palette: 'duotone',
      type: 'condensed display',
      surface: 'sticker',
      control: 'tap grid',
      motion: 'stagger pop',
    },
    attributes: [
      { name: 'key', default: 'A' },
      { name: 'scale', default: 'pentatonic' },
      { name: 'tuning', default: 'standard' },
      { name: 'preset', default: '' },
    ],
    events: ['change'],
    properties: ['--w-bg', '--w-fg', '--w-accent', '--w-on-accent', '--w-root', '--w-font'],
  },
  {
    tag: 'clue-box',
    kind: 'puzzle',
    style: {
      shape: 'leaf',
      palette: 'duotone',
      type: 'transitional serif',
      surface: 'pattern',
      control: 'letter cells',
      motion: 'flip wave',
    },
    attributes: [
      { name: 'clue', default: 'Fruit that sounds like a couple' },
      { name: 'answer', default: 'PEAR' },
    ],
    events: ['solved'],
    properties: [
      '--w-bg',
      '--w-fg',
      '--w-accent',
      '--w-on-accent',
      '--w-cell',
      '--w-wrong',
      '--w-font',
    ],
  },
  {
    tag: 'blog-roll',
    kind: 'posts',
    style: {
      shape: 'radius-md',
      palette: 'mono-accent light',
      type: 'old-style italic',
      surface: 'paper',
      control: 'list rows',
      motion: 'underline grow',
    },
    attributes: [
      { name: 'heading', default: 'Latest posts' },
      { name: 'intro', default: '' },
      { name: 'posts', default: '' },
      { name: 'all', default: '' },
      { name: 'all-label', default: 'Read all posts' },
    ],
    events: [],
    properties: ['--w-bg', '--w-fg', '--w-accent', '--w-font'],
  },
  {
    tag: 'news-wire',
    kind: 'releases',
    style: {
      shape: 'notch',
      palette: 'duotone',
      type: 'din',
      surface: 'pattern',
      control: 'timeline',
      motion: 'pin drop',
    },
    attributes: [
      { name: 'heading', default: 'Release notes' },
      { name: 'intro', default: '' },
      { name: 'releases', default: '' },
      { name: 'all', default: '' },
      { name: 'all-label', default: 'All releases' },
    ],
    events: ['toggle'],
    properties: ['--w-bg', '--w-fg', '--w-font'],
  },
  {
    tag: 'name-badge',
    kind: 'badge',
    style: {
      shape: 'pill',
      palette: 'candy',
      type: 'slab',
      surface: 'sticker',
      control: 'flip card',
      motion: 'card flip',
    },
    attributes: [
      { name: 'name', default: '' },
      { name: 'role', default: '' },
      { name: 'initials', default: '' },
      { name: 'href', default: '' },
      { name: 'link-label', default: 'Open portfolio' },
      { name: 'tags', default: '' },
      { name: 'bio', default: '' },
    ],
    events: ['flip'],
    properties: ['--w-bg', '--w-back', '--w-fg', '--w-accent', '--w-font'],
  },
  {
    tag: 'link-tree',
    kind: 'links',
    style: {
      shape: 'leaf',
      palette: 'pastel',
      type: 'rounded',
      surface: 'clay',
      control: 'icon row',
      motion: 'hop',
    },
    attributes: [
      { name: 'heading', default: '' },
      { name: 'intro', default: '' },
      { name: 'links', default: '' },
    ],
    events: [],
    properties: ['--w-bg', '--w-fg', '--w-font'],
  },
  {
    tag: 'market-chart',
    kind: 'market',
    style: {
      shape: 'radius-md',
      palette: 'night dark',
      type: 'din',
      surface: 'glass',
      control: 'range tabs',
      motion: 'line draw',
    },
    attributes: [
      { name: 'product', default: 'BTC-USD' },
      { name: 'range', default: '1D' },
    ],
    events: ['range-change'],
    properties: ['--w-bg', '--w-fg', '--w-accent', '--w-down', '--w-font'],
    network: policies['market-chart'],
  },
  {
    tag: 'sky-feed',
    kind: 'social feed',
    style: {
      shape: 'squircle',
      palette: 'saturated',
      type: 'grotesk',
      surface: 'flat',
      control: 'carousel arrows',
      motion: 'slide over',
    },
    attributes: [{ name: 'actor', default: 'esa.int' }],
    events: ['post-change'],
    properties: ['--w-bg', '--w-fg', '--w-accent', '--w-font'],
    network: policies['sky-feed'],
  },
  {
    tag: 'rate-swap',
    kind: 'converter',
    style: {
      shape: 'squircle',
      palette: 'mono-accent light',
      type: 'grotesk',
      surface: 'neumorphic',
      control: 'amount field',
      motion: 'digit roll',
    },
    attributes: [
      { name: 'amount', default: '100' },
      { name: 'from', default: 'EUR' },
      { name: 'to', default: 'CZK' },
    ],
    events: ['convert'],
    properties: ['--w-bg', '--w-fg', '--w-accent', '--w-font'],
  },
  {
    tag: 'project-card',
    kind: 'project',
    style: {
      shape: 'leaf',
      palette: 'gradient light',
      type: 'flare',
      surface: 'gradient mesh',
      control: 'card link',
      motion: 'tilt hover',
    },
    attributes: [
      { name: 'heading', default: 'Build with ECMact' },
      {
        name: 'text',
        default: 'A reactive UI library for plain TypeScript and native Web Components.',
      },
      { name: 'kind', default: 'Featured project' },
      { name: 'tags', default: 'TypeScript, Signals, MIT licence' },
      { name: 'href', default: '' },
      { name: 'cta', default: 'Explore the project' },
    ],
    events: [],
    properties: ['--w-bg', '--w-fg', '--w-accent', '--w-font', '--w-display'],
  },
  {
    tag: 'pin-pad',
    kind: 'keypad',
    style: {
      shape: 'radius-sm',
      palette: 'mono-accent light',
      type: 'mono',
      surface: 'glossy',
      control: 'pin pad',
      motion: 'dot fill',
    },
    attributes: [
      { name: 'code', default: '2580' },
      { name: 'heading', default: 'Enter the code' },
    ],
    events: ['check'],
    properties: ['--w-bg', '--w-fg', '--w-accent', '--w-font'],
  },
  {
    tag: 'weather-strip',
    kind: 'weather',
    style: {
      shape: 'pill',
      palette: 'gradient light',
      type: 'humanist',
      surface: 'glass',
      control: 'day strip',
      motion: 'cloud drift',
    },
    attributes: [
      { name: 'city', default: 'Prague' },
      { name: 'units', default: 'c' },
    ],
    events: ['change'],
    properties: ['--w-font'],
  },
  {
    tag: 'code-sheet',
    kind: 'code',
    style: {
      shape: 'sharp',
      palette: 'mono-accent dark',
      type: 'mono',
      surface: 'layered',
      control: 'file tabs',
      motion: 'type on',
    },
    attributes: [
      { name: 'files', default: '' },
      { name: 'file', default: '' },
    ],
    events: ['change', 'copy'],
    properties: ['--w-font'],
  },
  {
    tag: 'mail-slip',
    kind: 'newsletter',
    style: {
      shape: 'wobble',
      palette: 'saturated',
      type: 'clarendon',
      surface: 'paper',
      control: 'inline form',
      motion: 'envelope fold',
    },
    attributes: [
      { name: 'heading', default: '' },
      { name: 'text', default: '' },
      { name: 'button', default: '' },
    ],
    events: ['subscribe'],
    properties: ['--w-font'],
  },
  {
    tag: 'now-playing',
    kind: 'player',
    style: {
      shape: 'circle',
      palette: 'night dark',
      type: 'geometric',
      surface: 'glass',
      control: 'framed player',
      motion: 'equalizer bars',
    },
    attributes: [],
    events: [],
    properties: [],
    network: policies['now-playing'],
  },
  {
    tag: 'film-strip',
    kind: 'video',
    style: {
      shape: 'radius-md',
      palette: 'duotone',
      type: 'condensed display',
      surface: 'glossy',
      control: 'scrubber',
      motion: 'progress fill',
    },
    attributes: [],
    events: [],
    properties: [],
    network: policies['film-strip'],
  },
];
