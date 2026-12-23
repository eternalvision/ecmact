import { widgetFonts, type FontFamily } from '@site/widgets/fonts';

/**
 * What every widget stylesheet starts with: the page around the widget cannot restyle the host through inheritance
 * (`all: initial` leaves `direction` alone, so right-to-left pages still mirror the widget), and the `hidden`
 * attribute wins over the `display` rules of the widget.
 */
const baseCss = `
  :host { all: initial; }
  :host([hidden]) { display: none; }
  [hidden] { display: none !important; }
`;

/**
 * Makes the stylesheet of a widget, for the `css` option of `defineWidget`: the reset that every widget starts
 * with, then its own rules. The widget renders into a Shadow DOM, so the stylesheet cannot leak into the page and
 * the CSS of the page cannot reach it.
 *
 * @param css - The rules of the widget.
 * @returns The stylesheet text.
 */
export const widgetCss = (css: string) => `${baseCss}${css}`;

const formats = new Map<string, Intl.NumberFormat>();

/**
 * Reads the language of the page around the widget, so that numbers are written the way that page writes them.
 *
 * @returns The `lang` of the document, or `en`.
 */
const pageLocale = () => document.documentElement.lang || 'en';

/**
 * Finds a number formatter for the language of the page, creating it once. A language tag the browser rejects falls
 * back to English.
 *
 * @param options - The formatting options.
 * @returns The formatter.
 * @throws {RangeError} If the options are invalid, for example an unknown currency code.
 */
const numberFormat = (options: Intl.NumberFormatOptions) => {
  const locale = pageLocale();
  const id = `${locale}|${JSON.stringify(options)}`;
  const known = formats.get(id);
  if (known) return known;
  let format: Intl.NumberFormat;
  try {
    format = new Intl.NumberFormat(locale, options);
  } catch {
    format = new Intl.NumberFormat('en', options);
  }
  formats.set(id, format);
  return format;
};

/**
 * Formats an amount of money in a currency, and falls back to plain text for a currency the browser does not know.
 *
 * @param amount - The amount.
 * @param currency - An ISO 4217 code such as `EUR`.
 * @param digits - How many decimals to show.
 * @returns The formatted amount.
 */
export const money = (amount: number, currency: string, digits = 0) => {
  try {
    return numberFormat({
      style: 'currency',
      currency,
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    }).format(amount);
  } catch {
    return `${amount.toFixed(digits)} ${currency}`;
  }
};

/**
 * Gives the short symbol of a currency in the language of the page: `€` for the euro, `Kč` for the crown, the code for
 * a currency that has no shorter sign.
 *
 * @param currency - An ISO 4217 code such as `EUR`.
 * @returns The symbol, or the code when the browser does not know the currency.
 */
export const currencySign = (currency: string) => {
  try {
    return numberFormat({ style: 'currency', currency, currencyDisplay: 'narrowSymbol' })
      .formatToParts(0)
      .reduce((sign, part) => (part.type === 'currency' ? part.value : sign), currency);
  } catch {
    return currency;
  }
};

/**
 * Formats a plain number the way the language of the page writes it, with no unit.
 *
 * @param value - The number.
 * @param digits - How many decimals to show.
 * @returns The text.
 */
export const plain = (value: number, digits = 0) =>
  numberFormat({ minimumFractionDigits: digits, maximumFractionDigits: digits }).format(value);

/**
 * Chooses the item that an arrow key, Home or End moves to in a group of radios, tabs or other items that take
 * turns: the next and the previous wrap around.
 *
 * @param key - The `key` of the keyboard event.
 * @param index - The current item.
 * @param count - How many items there are.
 * @returns The new index, or `undefined` for a key that moves nothing.
 */
export const moveIndex = (key: string, index: number, count: number) => {
  if (key === 'ArrowRight' || key === 'ArrowDown') return (index + 1) % count;
  if (key === 'ArrowLeft' || key === 'ArrowUp') return (index + count - 1) % count;
  if (key === 'Home') return 0;
  if (key === 'End') return count - 1;
  return undefined;
};

/**
 * Reads a number from an attribute. An absent, empty or malformed value gives the fallback.
 *
 * @param value - The attribute value.
 * @param fallback - The number to use instead.
 * @param min - The smallest allowed number.
 * @returns A finite number that is not below `min`.
 */
export const readNumber = (value: string | null | undefined, fallback: number, min = 0) => {
  const parsed = value === null || value === undefined || value.trim() === '' ? NaN : Number(value);
  return Number.isFinite(parsed) && parsed >= min ? parsed : fallback;
};

/** How long a repeated message stays cleared before it is written again, so that a screen reader sees a new text. */
const announceGapMs = 60;

/**
 * Makes the writer of a live region. A screen reader speaks a live region when its text changes, so a message that
 * equals the one already there would stay silent: it is cleared first and written again after a short gap.
 *
 * @param target - The signal that the region shows.
 * @returns `say` writes a message (a different one at once, the same one again after the gap) and `stop` drops a
 * message that is still waiting.
 */
export const announcer = (target: { value: string }) => {
  let timer: ReturnType<typeof setTimeout> | undefined;
  /**
   * Drops the message that is waiting.
   */
  const stop = () => {
    clearTimeout(timer);
  };
  /**
   * Writes a message to the region.
   *
   * @param text - The message; an empty text clears the region.
   */
  const say = (text: string) => {
    stop();
    if (text === '' || target.value !== text) {
      target.value = text;
      return;
    }
    target.value = '';
    timer = setTimeout(() => {
      target.value = text;
    }, announceGapMs);
  };
  return { say, stop };
};

/** The prefix of every family name that the widgets register, so that a family never meets a font of the host page. */
export const fontPrefix = 'ecmact-w-';

/**
 * The address of the script that holds the widgets, read when the bundle starts: `document.currentScript` is set
 * only while a classic script runs. An empty text means that the widgets were not started by a script element (a
 * module, or a test), and then no font is registered and every look stays in its system stack.
 */
const bundleAddress =
  document.currentScript instanceof HTMLScriptElement ? document.currentScript.src : '';

/**
 * Names the family of a look for a stylesheet.
 *
 * @param key - The key of the family in the manifest, such as `newsreader`.
 * @returns The family name with the prefix of the project.
 */
export const fontFamily = (key: string) => `${fontPrefix}${key}`;

/**
 * Makes the address of a font file, beside the bundle in `fonts/`. This is the one place in the widgets that builds
 * a font address (D108, V06), and the one place that decides where it may point: only a plain `.woff2` name, and
 * only on the origin of the bundle, so no font is asked of another origin (F02).
 *
 * @param file - The name of the file.
 * @returns The address, or `undefined` when the bundle has none or the name is not a plain file name.
 */
export const fontAddress = (file: string) => {
  if (bundleAddress === '' || !/^[a-z0-9-]+\.woff2$/.test(file)) return undefined;
  try {
    const url = new URL(`fonts/${file}`, bundleAddress);
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : undefined;
  } catch {
    return undefined;
  }
};

/** The families that the page has been given already. */
const registered = new Set<string>();

/**
 * Gives the page the fonts of a look. A rule inside a Shadow DOM loads no font, so each file is registered with the
 * document under a family name with the prefix; the browser downloads a file only when text in that family is drawn
 * and, by `unicode-range`, only the subsets the text needs. A family is registered once, however many widgets use
 * it. While a font loads, when it fails, and when the policy of the host forbids it, the stack of the look draws the
 * text, and nothing is thrown.
 *
 * @param keys - The keys of the families that the widget uses.
 * @param families - The manifest; the committed one unless a test gives its own.
 */
export const useFonts = (keys: string[], families: Record<string, FontFamily> = widgetFonts) => {
  if (typeof FontFace === 'undefined' || !('fonts' in document)) return;
  keys.forEach((key) => {
    const family = families[key];
    if (!family || registered.has(key)) return;
    registered.add(key);
    family.files.forEach((font) => {
      try {
        const address = fontAddress(font.file);
        if (address === undefined) return;
        document.fonts.add(
          new FontFace(fontFamily(key), `url("${address}")`, {
            weight: font.weight,
            style: font.style,
            ...(font.stretch === undefined ? {} : { stretch: font.stretch }),
            unicodeRange: font.range,
            display: 'swap',
          }),
        );
      } catch {
        // The look stays in its system stack.
      }
    });
  });
};

/**
 * Checks an address that a visitor of the host page gave in an attribute. Only an `https:` address and a path of the
 * host are used; `javascript:`, `data:`, plain `http:`, a protocol-relative address (two slashes or a slash and a backslash at the start), a path with
 * a control character and anything that does not parse are dropped (N04, US4.5 AC-04).
 *
 * @param value - The attribute value.
 * @returns The address to put in `href`, or `undefined` when it must not be used.
 */
export const safeHref = (value: string) => {
  const text = value.trim();
  // eslint-disable-next-line no-control-regex
  if (/[\u0000-\u001f\u007f]/.test(text)) return undefined;
  if (/^\/(?![/\\])/.test(text)) return text;
  try {
    const url = new URL(text);
    return url.protocol === 'https:' && url.hostname !== '' ? url.href : undefined;
  } catch {
    return undefined;
  }
};

/**
 * Reads a list of records from an attribute that holds JSON. Items that are not plain objects are skipped.
 *
 * @param value - The attribute value.
 * @returns The records, or `undefined` for an empty, malformed or non-array value, so that the widget can show its
 * sample.
 */
export const readRecords = (value: string) => {
  if (value.trim() === '') return undefined;
  try {
    const data: unknown = JSON.parse(value);
    if (!Array.isArray(data)) return undefined;
    return data.filter(
      (item): item is Record<string, unknown> =>
        typeof item === 'object' && item !== null && !Array.isArray(item),
    );
  } catch {
    return undefined;
  }
};

/** The description of an SVG element of a widget: its tag, its attributes and its children. */
export type SvgSpec = [tag: string, attributes: Record<string, string>, children?: SvgSpec[]];

/**
 * Makes an SVG element from a description written in the source of the widget (never from text of the page). It
 * builds the nodes one by one, because `tags` makes no SVG and a parser of markup (`innerHTML`) throws on a host page
 * that enforces Trusted Types.
 *
 * @param spec - The description.
 * @param root - Whether this is the outermost element, which is hidden from assistive technology.
 * @returns A new element.
 */
export const svgIcon = (spec: SvgSpec, root = true): SVGElement => {
  const [tag, attributes, children = []] = spec;
  const element = document.createElementNS(svgNamespace, tag) as SVGElement;
  Object.entries(attributes).forEach(([name, value]) => element.setAttribute(name, value));
  children.forEach((child) => element.append(svgIcon(child, false)));
  if (root) element.setAttribute('aria-hidden', 'true');
  return element;
};

/** The namespace that gives an element the meaning of SVG. */
const svgNamespace = 'http://www.w3.org/2000/svg';

/** The elements that `svg` refuses: each can run a script or load something by address. */
const unsafeSvg = /^(script|foreignobject|use|image|a|style|animate|set)$/i;

/**
 * Makes an SVG element, which `tags` cannot make: an element made without the namespace of SVG is drawn as nothing.
 * Every value is set as an attribute, so nothing here is read as markup; and for the widgets' sake it refuses what
 * could run or load something: the elements `script`, `foreignObject`, `use`, `image`, `a`, `style`, `animate` and
 * `set`, and the attributes that start with `on` or are `href` or `xlink:href`.
 *
 * @param name - The element name, such as `path`.
 * @param attributes - Its attributes.
 * @param children - Its children.
 * @returns The element.
 * @throws {Error} For an element or an attribute that is refused.
 */
export const svg = (
  name: string,
  attributes: Record<string, string> = {},
  ...children: Element[]
) => {
  if (unsafeSvg.test(name)) throw new Error(`svg: the element ${name} is refused`);
  const element = document.createElementNS(svgNamespace, name);
  Object.entries(attributes).forEach(([key, value]) => {
    if (/^(on|href$|xlink:href$)/i.test(key))
      throw new Error(`svg: the attribute ${key} is refused`);
    element.setAttribute(key, value);
  });
  element.append(...children);
  return element;
};

/**
 * Names a zone the short way, as the browser writes it for the language of the page: `CET`, `GMT+1`.
 *
 * @param zone - The name of the zone.
 * @param moment - The moment, in milliseconds.
 * @returns The short name.
 */
export const shortZone = (zone: string, moment: number) => {
  const tag = document.documentElement.lang || 'en';
  /**
   * Asks one language for the name.
   *
   * @param language - The tag of the language.
   * @returns The name.
   */
  const named = (language: string) =>
    (
      new Intl.DateTimeFormat(language, { timeZone: zone, timeZoneName: 'short' })
        .formatToParts(moment)
        .find((part) => part.type === 'timeZoneName') as Intl.DateTimeFormatPart
    ).value;
  let name: string;
  try {
    name = named(tag);
  } catch {
    name = named('en');
  }
  // American English names its own zones only, British English the European ones: an offset in an English page is
  // asked for again there, so that Prague reads `CET` as on the board and New York stays `EST`.
  if (!/^GMT[+-]/.test(name) || !/^en\b/i.test(tag)) return name;
  const british = named('en-GB');
  return /^GMT[+-]/.test(british) ? name : british;
};
