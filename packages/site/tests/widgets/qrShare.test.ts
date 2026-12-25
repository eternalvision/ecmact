import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { brand } from '@site/lib/brand';
import { qrCode, type QrCode } from '@site/widgets/qrCode';
import { defineQrShare, longestAddress, readAddress } from '@site/widgets/qrShare';
import { mountWidget } from '@tests/widgets/helpers';

defineQrShare();

/** Replaces `fetch` with a function that fails the test (B01): the widget contacts nothing. */
const noFetch = vi.fn(() => {
  throw new Error('qr-share must not use the network');
});

/** The clipboard of the test. */
const writeText = vi.fn<(text: string) => Promise<void>>();

beforeEach(() => {
  vi.useFakeTimers();
  writeText.mockReset().mockResolvedValue(undefined);
  vi.stubGlobal('fetch', noFetch);
  vi.stubGlobal('navigator', { clipboard: { writeText }, userAgent: '' });
});

afterEach(() => {
  expect(noFetch).not.toHaveBeenCalled();
  document.body.replaceChildren();
  document.head.querySelector('base')?.remove();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

/** The address of the board card. */
const board = 'https://site.com/p/42';

/**
 * Mounts the card with an address.
 *
 * @param attributes - The attributes.
 * @returns The mounted widget.
 */
const mount = (attributes: Record<string, string> = { href: board }) =>
  mountWidget('qr-share', attributes);

/**
 * Reads the dark modules that the card drew, from its path.
 *
 * @param root - The shadow root.
 * @returns The modules as `x,y`.
 */
const drawn = (root: ShadowRoot) =>
  [...(root.querySelector('.modules path')?.getAttribute('d') ?? '').matchAll(/M(\d+) (\d+)/g)].map(
    (match) => `${match[1]},${match[2]}`,
  );

/**
 * Reads the dark modules of the code of an address.
 *
 * @param address - The address.
 * @returns The modules as `x,y`.
 */
const expected = (address: string) =>
  (qrCode(address) as QrCode).modules.flatMap((row, y) =>
    row.flatMap((dark, x) => (dark ? [`${x},${y}`] : [])),
  );

/**
 * Reads the side of the plate in pixels.
 *
 * @param root - The shadow root.
 * @returns The side, or 0 without a plate.
 */
const plateSide = (root: ShadowRoot) =>
  parseFloat((root.querySelector('.plate') as HTMLElement | null)?.style.width ?? '0');

/**
 * Reads the text of the address line of the card.
 *
 * @param root - The shadow root.
 * @returns The text.
 */
const shown = (root: ShadowRoot) => root.querySelector('.url')?.textContent;

/**
 * Presses the button and lets the clipboard answer.
 *
 * @param root - The shadow root.
 */
const press = async (root: ShadowRoot) => {
  (root.querySelector('.c-btn') as HTMLButtonElement).click();
  await vi.advanceTimersByTimeAsync(0);
};

/**
 * Makes an address of a length in bytes.
 *
 * @param bytes - The length.
 * @returns The address.
 */
const addressOf = (bytes: number) => `https://a.dev/${'x'.repeat(bytes - 14)}`;

describe('readAddress', () => {
  it('takes the page for an empty, refused or malformed value', () => {
    const here = location.href;
    [
      '',
      '  ',
      'javascript:alert(1)',
      'data:text/html,x',
      'http://plain.example/',
      '//other.example/x',
      '\\\\other.example',
      '/\\other.example',
      'a\nb',
      'https://',
    ].forEach((value) => expect(readAddress(value), value).toBe(here));
  });

  it('resolves a relative address against the base of the document (R09, AC-06)', () => {
    const base = document.createElement('base');
    base.href = 'https://ecmact.dev/widgets/sub/';
    document.head.append(base);
    expect(readAddress('p/1')).toBe('https://ecmact.dev/widgets/sub/p/1');
    expect(readAddress('../p/2')).toBe('https://ecmact.dev/widgets/p/2');
    expect(readAddress('?q=3')).toBe('https://ecmact.dev/widgets/sub/?q=3');
    expect(readAddress('/p/4')).toBe('https://ecmact.dev/p/4');
    expect(readAddress(' https://site.com/a b ')).toBe('https://site.com/a%20b');
  });

  it('takes the page where the base cannot resolve or gives no web address', () => {
    const base = document.createElement('base');
    base.href = 'data:text/plain,x';
    document.head.append(base);
    expect(readAddress('p/1')).toBe(location.href);
    base.href = 'ftp://files.example/';
    expect(readAddress('p/1')).toBe(location.href);
  });
});

/** The sizes that carry a plate, at level H, from the tables of the standard: data and correction codewords, blocks. */
const tables = [
  { size: 2, data: 16, correction: 28, blocks: 1 },
  { size: 3, data: 26, correction: 22, blocks: 2 },
  { size: 4, data: 36, correction: 16, blocks: 4 },
  { size: 5, data: 46, correction: 22, blocks: 4 },
  { size: 6, data: 60, correction: 28, blocks: 4 },
];

/** The bytes that the sizes hold at level H. */
const capacityOf: Record<number, number> = { 2: 14, 3: 24, 4: 34, 5: 44, 6: 58 };

/** The whole numbers from 0 up to a length. */
const range = (length: number) => Array.from({ length }, (_, index) => index);

/**
 * Tells whether a module of the sizes 2 to 6 belongs to a function pattern: the finders with their separators and the
 * format, the timing, the dark module and the one alignment pattern.
 *
 * @param x - The column.
 * @param y - The row.
 * @param width - The side of the code.
 * @returns Whether it does.
 */
const reserved = (x: number, y: number, width: number) =>
  (x < 9 && y < 9) ||
  (x >= width - 8 && y < 9) ||
  (x < 9 && y >= width - 8) ||
  x === 6 ||
  y === 6 ||
  (Math.abs(x - (width - 7)) <= 2 && Math.abs(y - (width - 7)) <= 2);

/**
 * Says which block each codeword belongs to in the order of placement, data first, then correction.
 *
 * @param table - The size of the code.
 * @returns The block of every codeword.
 */
const blockOrder = ({ data, correction, blocks }: (typeof tables)[number]) => {
  const lengths = range(blocks).map(
    (block) => Math.floor(data / blocks) + Number(block >= blocks - (data % blocks)),
  );
  const interleaved = (sizes: number[]) =>
    range(Math.max(...sizes)).flatMap((at) => range(blocks).filter((block) => at < sizes[block]!));
  return [...interleaved(lengths), ...interleaved(range(blocks).map(() => correction))];
};

/**
 * Walks the free modules in the order the standard fills them: pairs of columns from the right, up and down in turn.
 *
 * @param width - The side of the code.
 * @returns The places as `x,y`.
 */
const route = (width: number) =>
  range((width - 1) / 2).flatMap((pair) => {
    const right = width - 1 - 2 * pair - Number(width - 1 - 2 * pair <= 6);
    return range(width).flatMap((step) => {
      const y = pair % 2 === 0 ? width - 1 - step : step;
      return [right, right - 1].filter((x) => !reserved(x, y, width)).map((x) => `${x},${y}`);
    });
  });

describe('<qr-share>', () => {
  it('draws the card of the board: the label, the code with its name, the address and the button', async () => {
    const { root, text } = await mount();
    expect(root.querySelector('.label')!.textContent).toBe('QR-SHARE');
    const picture = root.querySelector('[role="img"]')!;
    expect(picture.getAttribute('aria-label')).toBe(`QR code of ${board}`);
    expect(drawn(root)).toEqual(expected(board));
    expect(shown(root)).toBe('site.com/p/42');
    expect(root.querySelector('.url')!.getAttribute('title')).toBe('site.com/p/42');
    expect(root.querySelector('input')!.value).toBe(board);
    expect(root.querySelector('input')!.tabIndex).toBe(-1);
    expect(root.querySelector('.c-btn')!.textContent).toBe('COPY');
    expect(text()).not.toContain('TOO LONG');
  });

  it('gives the code a ground of four modules on each side (R02)', async () => {
    const { root } = await mount();
    const side = (qrCode(board) as QrCode).modules.length + 8;
    expect(root.querySelector('.modules')!.getAttribute('viewBox')).toBe(`-4 -4 ${side} ${side}`);
  });

  it('shares the address of the page without `href`, and the resolved one with a relative one', async () => {
    const { root } = await mount({});
    expect(root.querySelector('input')!.value).toBe(location.href);
    const base = document.createElement('base');
    base.href = 'https://ecmact.dev/a/';
    document.head.append(base);
    const other = await mount({ href: '../b' });
    expect(other.root.querySelector('input')!.value).toBe('https://ecmact.dev/b');
    expect(drawn(other.root)).toEqual(expected('https://ecmact.dev/b'));
    expect(shown(other.root)).toBe('ecmact.dev/b');
  });

  it('follows `href` and `label`, and keeps the whole address in the title', async () => {
    const { element, root } = await mount();
    element.setAttribute('href', 'https://ecmact.dev/x');
    element.setAttribute('label', 'My page');
    await vi.advanceTimersByTimeAsync(0);
    expect(shown(root)).toBe('My page');
    expect(root.querySelector('.url')!.getAttribute('title')).toBe('My page');
    expect(root.querySelector('input')!.value).toBe('https://ecmact.dev/x');
    expect(drawn(root)).toEqual(expected('https://ecmact.dev/x'));
    expect(root.querySelector('[role="img"]')!.getAttribute('aria-label')).toContain('/x');
  });

  it('changes every word with its attribute', async () => {
    const { root } = await mount({
      href: board,
      'top-label': 'SHARE',
      'copy-label': 'KOPIE',
      'copied-label': 'DONE',
      'code-name': 'Code for {href}',
      'address-name': 'Link',
    });
    expect(root.querySelector('.label')!.textContent).toBe('SHARE');
    expect(root.querySelector('.c-btn')!.textContent).toBe('KOPIE');
    expect(root.querySelector('[role="img"]')!.getAttribute('aria-label')).toBe(
      `Code for ${board}`,
    );
    expect(root.querySelector('input')!.getAttribute('aria-label')).toBe('Link');
    await press(root);
    expect(root.querySelector('.c-btn')!.textContent).toBe('DONE');
  });

  it('copies the address, says so and reports it (AC-04)', async () => {
    const copied = vi.fn();
    const { root } = await mountWidget(
      'qr-share',
      { href: board },
      { copy: (e) => copied(e.detail) },
    );
    await press(root);
    expect(writeText).toHaveBeenCalledWith(board);
    expect(copied.mock.calls).toEqual([[{ href: board }]]);
    expect(root.querySelector('.c-btn')!.textContent).toBe('COPIED ✓');
    const hint = root.querySelector('[role="status"]')!;
    expect(hint.textContent).toBe('COPIED ✓');
    expect(hint.getAttribute('data-state')).toBe('copied');
    await vi.advanceTimersByTimeAsync(3000);
    expect(root.querySelector('.c-btn')!.textContent).toBe('COPY');
  });

  it('selects the address and says to copy it by hand when the clipboard refuses (AC-05)', async () => {
    writeText.mockRejectedValue(new Error('denied'));
    const copied = vi.fn();
    const { root } = await mountWidget(
      'qr-share',
      { href: board, 'manual-text': 'BY HAND' },
      { copy: copied },
    );
    await press(root);
    const line = root.querySelector('input')!;
    expect(root.activeElement).toBe(line);
    expect(line.value.slice(line.selectionStart!, line.selectionEnd!)).toBe(board);
    expect(root.querySelector('[role="status"]')!.textContent).toBe('BY HAND');
    expect(root.querySelector('.c-btn')!.textContent).toBe('COPY');
    expect(copied).not.toHaveBeenCalled();
  });

  it('runs no timer once it is removed', async () => {
    const { element, root } = await mount();
    await press(root);
    element.remove();
    await vi.advanceTimersByTimeAsync(0);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('keeps the `copy` of the browser from the listeners of its own `copy`', async () => {
    const copied = vi.fn();
    const { root } = await mountWidget('qr-share', { href: board }, { copy: copied });
    root.querySelector('.url')!.dispatchEvent(new Event('copy', { bubbles: true, composed: true }));
    expect(copied).not.toHaveBeenCalled();
  });

  it('puts the signal fan on a plate from the geometry of the logo (R03, AC-02)', async () => {
    const { root } = await mount();
    const code = qrCode(board) as QrCode;
    const side = (code.plate * 196) / (code.modules.length + 8);
    expect(plateSide(root)).toBeCloseTo(side);
    const fan = root.querySelector('.mark svg')!;
    expect(fan.querySelectorAll('rect')).toHaveLength(brand.bars.length);
    expect(fan.querySelectorAll('circle')).toHaveLength(brand.nodes.length + 1);
    expect(fan.querySelector('.ring')!.getAttribute('stroke-width')).toBe(
      String(brand.ringStroke.tile),
    );
    expect(Number(fan.getAttribute('width'))).toBeGreaterThanOrEqual(16);
    expect(Number(fan.getAttribute('width'))).toBeLessThanOrEqual(side - 6);
  });

  it('keeps every mark under 24 pixels, where `lib/brand.ts` gives the stroke of the tile', async () => {
    for (const bytes of [15, 20, 30, 40, 50, 60]) {
      const { root } = await mount({ href: addressOf(bytes) });
      const mark = root.querySelector('.mark svg');
      if (mark) expect(Number(mark.getAttribute('width')), String(bytes)).toBeLessThan(24);
    }
  });

  it.each(tables)(
    'hides at most half of what each block of size $size can correct (AC-02)',
    async (table) => {
      const width = 17 + 4 * table.size;
      const { root } = await mount({ href: addressOf(capacityOf[table.size]!) });
      expect(root.querySelector('.modules')!.getAttribute('viewBox')).toContain(`${width + 8}`);
      const side = (plateSide(root) * (width + 8)) / 196;
      expect(side).toBeCloseTo(Math.round(side));
      const plate = Math.round(side);
      expect(plate).toBeGreaterThan(0);
      expect(plate * 21).toBeLessThanOrEqual(width * 5);
      const start = (width - plate) / 2;
      const under = range(plate).flatMap((y) =>
        range(plate).map((x) => [start + x, start + y] as const),
      );
      under.forEach(([x, y]) => expect(reserved(x, y, width), `${x},${y}`).toBe(false));
      const order = blockOrder(table);
      const places = route(width);
      // the walk itself: every codeword has its eight modules, and fewer than eight are left over.
      expect(Math.floor(places.length / 8)).toBe(order.length);
      const hidden = new Set(under.map(([x, y]) => Math.floor(places.indexOf(`${x},${y}`) / 8)));
      range(table.blocks).forEach((block) => {
        const lost = [...hidden].filter((codeword) => order[codeword] === block).length;
        expect(lost * 2, `block ${block}`).toBeLessThanOrEqual(Math.floor(table.correction / 2));
      });
    },
  );

  it('draws no plate for `mark="none"`, and draws it again without it', async () => {
    const { element, root } = await mount({ href: board, mark: 'none' });
    expect(root.querySelector('.plate')).toBeNull();
    element.setAttribute('mark', 'ecmact');
    await vi.advanceTimersByTimeAsync(0);
    expect(root.querySelector('.plate')).not.toBeNull();
  });

  it('shows a mark of the host page in the slot, on the same plate', async () => {
    const element = document.createElement('qr-share');
    element.setAttribute('href', board);
    element.innerHTML = '<span slot="mark">Z</span>';
    document.body.append(element);
    await vi.advanceTimersByTimeAsync(0);
    const assigned = element.shadowRoot!.querySelector('slot')!.assignedElements();
    expect(assigned.map((node) => node.textContent)).toEqual(['Z']);
  });

  it('draws the code without a plate where the mark would be under 16 pixels (AC-05)', async () => {
    const { root } = await mount({ href: 'https://a' });
    expect((qrCode('https://a/') as QrCode).size).toBe(2);
    expect(root.querySelector('.modules')).not.toBeNull();
    // the sizes above 6 have no plate at all: the standard puts an alignment pattern in the centre.
    const large = await mount({ href: addressOf(70) });
    expect((qrCode(addressOf(70)) as QrCode).plate).toBe(0);
    expect(large.root.querySelector('.plate')).toBeNull();
    expect(large.root.querySelector('.modules')).not.toBeNull();
  });

  it('draws a code up to the longest address and none above it (AC-03)', async () => {
    for (const bytes of [longestAddress - 1, longestAddress]) {
      const { root } = await mount({ href: addressOf(bytes) });
      expect(drawn(root), String(bytes)).toEqual(expected(addressOf(bytes)));
    }
    const over = addressOf(longestAddress + 1);
    const { root, text } = await mount({ href: over });
    expect(root.querySelector('.modules')).toBeNull();
    expect(root.querySelector('[role="img"]')).toBeNull();
    expect(text()).toContain('TOO LONG FOR A CODE');
    expect(root.querySelector('input')!.value).toBe(over);
    await press(root);
    expect(writeText).toHaveBeenCalledWith(over);
  });

  it('keeps its default for hostile values, with nothing thrown or logged (S06)', async () => {
    const logged = vi.spyOn(console, 'error');
    const warned = vi.spyOn(console, 'warn');
    for (const value of ['', '<img src=x>', '42', 'javascript:1', 'x,'.repeat(2000)]) {
      const { root } = await mount({ href: value, label: value, mark: value });
      expect(root.querySelector('.label')!.textContent).toBe('QR-SHARE');
      expect(root.querySelector('img')).toBeNull();
    }
    expect(logged).not.toHaveBeenCalled();
    expect(warned).not.toHaveBeenCalled();
  });

  it('reads the custom properties that it documents', async () => {
    const { root } = await mount();
    const css = [...(root.adoptedStyleSheets[0]?.cssRules ?? [])]
      .map((rule) => rule.cssText)
      .join('');
    ['bg', 'fg', 'accent', 'on-accent', 'font', 'radius', 'shadow'].forEach((name) =>
      expect(css, name).toContain(`var(--w-${name}`),
    );
  });
});
