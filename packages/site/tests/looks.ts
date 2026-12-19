import { styleAxes, type DemoStyle, type StyleAxis } from '@site/demos/index';

/** The six axes of a look, in the order of the style matrix. */
export const axes = Object.keys(styleAxes) as StyleAxis[];

/**
 * Finds the pairs of looks that share more than two values.
 *
 * @param looks - The looks, by the id of the piece.
 * @returns The pairs that are too alike, with what they share.
 */
export const tooAlike = (looks: Record<string, DemoStyle>) => {
  const ids = Object.keys(looks);
  return ids.flatMap((a, index) =>
    ids.slice(index + 1).flatMap((b) => {
      const same = axes.filter((axis) => looks[a]![axis] === looks[b]![axis]);
      return same.length > 2 ? [`${a} and ${b} share ${same.join(', ')}`] : [];
    }),
  );
};

/**
 * Counts the pieces that use a value, and says which limit of the matrix a count breaks. The caps are those of D104:
 * three sharp corners, eight dark stages, three monospace main types, three sets of small uppercase monospace labels.
 *
 * @param looks - The looks, by the id of the piece.
 * @param dark - The ids of the pieces whose stage is dark.
 * @param labels - The ids of the pieces that set small uppercase labels in a monospace face.
 * @returns The limits that are broken.
 */
export const overLimits = (
  looks: Record<string, DemoStyle>,
  dark: string[],
  labels: string[] = [],
) => {
  const all = Object.values(looks);
  const broken: string[] = [];
  if (all.filter((look) => look.shape === 'sharp').length > 3) broken.push('sharp corners');
  if (dark.length > 8) broken.push('dark stages');
  if (all.filter((look) => look.type === 'mono').length > 3) broken.push('monospace');
  if (labels.length > 3) broken.push('uppercase monospace labels');
  return broken;
};

/**
 * Finds the pieces that set small labels in capitals in a monospace face: both devices in one source.
 *
 * @param all - The source of each piece, by id.
 * @returns The ids of the pieces that have both.
 */
export const monoLabels = (all: Record<string, string>) =>
  Object.entries(all).flatMap(([id, source]) =>
    /text-transform:\s*uppercase/.test(source) &&
    /monospace|Courier|Menlo|Consolas|Monaco|SF Mono|Liberation Mono/.test(source)
      ? [id]
      : [],
  );

/**
 * The twenty-two look rows of the approved sheet (`screens-2.html`, the list `rows`, PL23): the contract that the
 * widget stories fill in one by one. Together with the twelve examples they reach the caps of D104 exactly.
 */
export const sheetRows: Record<string, DemoStyle> = {
  'print-quote': {
    shape: 'sharp',
    palette: 'candy',
    type: 'didone',
    surface: 'flat',
    control: 'radio cards',
    motion: 'odometer',
  },
  'moon-dial': {
    shape: 'concentric',
    palette: 'night dark',
    type: 'thin',
    surface: 'glow',
    control: 'dial',
    motion: 'terminator sweep',
  },
  'proof-clock': {
    shape: 'arch',
    palette: 'gradient light',
    type: 'humanist',
    surface: 'layered',
    control: 'slider',
    motion: 'blob rise',
  },
  'row-counter': {
    shape: 'blob',
    palette: 'saturated',
    type: 'geometric',
    surface: 'clay',
    control: 'big round button',
    motion: 'spring bounce',
  },
  'feed-lamp': {
    shape: 'radius-sm',
    palette: 'neon dark',
    type: 'din',
    surface: 'glow',
    control: 'underline tabs',
    motion: 'breathing lamp',
  },
  'morse-key': {
    shape: 'notch',
    palette: 'mono-accent dark',
    type: 'mono',
    surface: 'flat',
    control: 'hold key',
    motion: 'tape slide',
  },
  'fret-map': {
    shape: 'zigzag',
    palette: 'duotone',
    type: 'condensed display',
    surface: 'sticker',
    control: 'tap grid',
    motion: 'stagger pop',
  },
  'clue-box': {
    shape: 'leaf',
    palette: 'duotone',
    type: 'transitional serif',
    surface: 'pattern',
    control: 'letter cells',
    motion: 'flip wave',
  },
  'market-chart': {
    shape: 'radius-md',
    palette: 'night dark',
    type: 'din',
    surface: 'glass',
    control: 'range tabs',
    motion: 'line draw',
  },
  'rate-swap': {
    shape: 'squircle',
    palette: 'mono-accent light',
    type: 'grotesk',
    surface: 'neumorphic',
    control: 'amount field',
    motion: 'digit roll',
  },
  'project-card': {
    shape: 'leaf',
    palette: 'gradient light',
    type: 'flare',
    surface: 'gradient mesh',
    control: 'card link',
    motion: 'tilt hover',
  },
  'pin-pad': {
    shape: 'radius-sm',
    palette: 'mono-accent light',
    type: 'mono',
    surface: 'glossy',
    control: 'pin pad',
    motion: 'dot fill',
  },
  'weather-strip': {
    shape: 'pill',
    palette: 'gradient light',
    type: 'humanist',
    surface: 'glass',
    control: 'day strip',
    motion: 'cloud drift',
  },
  'code-sheet': {
    shape: 'sharp',
    palette: 'mono-accent dark',
    type: 'mono',
    surface: 'layered',
    control: 'file tabs',
    motion: 'type on',
  },
  'mail-slip': {
    shape: 'wobble',
    palette: 'saturated',
    type: 'clarendon',
    surface: 'paper',
    control: 'inline form',
    motion: 'envelope fold',
  },
  'sky-feed': {
    shape: 'squircle',
    palette: 'saturated',
    type: 'grotesk',
    surface: 'flat',
    control: 'carousel arrows',
    motion: 'slide over',
  },
  'blog-roll': {
    shape: 'radius-md',
    palette: 'mono-accent light',
    type: 'old-style italic',
    surface: 'paper',
    control: 'list rows',
    motion: 'underline grow',
  },
  'news-wire': {
    shape: 'notch',
    palette: 'duotone',
    type: 'din',
    surface: 'pattern',
    control: 'timeline',
    motion: 'pin drop',
  },
  'now-playing': {
    shape: 'circle',
    palette: 'night dark',
    type: 'geometric',
    surface: 'glass',
    control: 'framed player',
    motion: 'equalizer bars',
  },
  'film-strip': {
    shape: 'radius-md',
    palette: 'duotone',
    type: 'condensed display',
    surface: 'glossy',
    control: 'scrubber',
    motion: 'progress fill',
  },
  'name-badge': {
    shape: 'pill',
    palette: 'candy',
    type: 'slab',
    surface: 'sticker',
    control: 'flip card',
    motion: 'card flip',
  },
  'link-tree': {
    shape: 'leaf',
    palette: 'pastel',
    type: 'rounded',
    surface: 'clay',
    control: 'icon row',
    motion: 'hop',
  },
};
