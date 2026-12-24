import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineContrastCheck, readColour, readPair, writeRatio } from '@site/widgets/contrastCheck';
import { mountWidget } from '@tests/widgets/helpers';

defineContrastCheck();

/** Replaces `fetch` with a function that fails the test (B01): the widget contacts nothing. */
const noFetch = vi.fn(() => {
  throw new Error('contrast-check must not use the network');
});

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal('fetch', noFetch);
});

afterEach(() => {
  expect(noFetch).not.toHaveBeenCalled();
  document.body.replaceChildren();
  document.documentElement.removeAttribute('lang');
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

/**
 * Reads the card.
 *
 * @param root - The shadow root.
 * @returns The ratio, the line of the pair and the two verdicts.
 */
const read = (root: ShadowRoot) => ({
  ratio: root.querySelector('.ratio')?.textContent,
  pair: root.querySelector('.colours')?.textContent,
  verdicts: [...root.querySelectorAll('.verdict')].map((cell) => cell.textContent),
});

describe('the reader', () => {
  it('reads hex colours of three, four, six and eight digits', () => {
    expect(readColour('#000')).toEqual({ rgb: [0, 0, 0], opacity: 1 });
    expect(readColour(' #FfE500 ')).toEqual({ rgb: [255, 229, 0], opacity: 1 });
    expect(readColour('#fff8')?.opacity).toBeCloseTo(0x88 / 255);
    expect(readColour('#00000080')).toEqual({ rgb: [0, 0, 0], opacity: 128 / 255 });
    ['', 'red', '#12', '#12345', '#1234567', '#ggg', 'rgb(0,0,0)', '000', '<b>'].forEach((value) =>
      expect(readColour(value), value).toBeUndefined(),
    );
  });

  it('lays a colour that lets light through over white, and the text over that (AC-06)', () => {
    expect(readPair('#000000', '#00000000')).toMatchObject({ ground: 'rgb(255, 255, 255)' });
    expect(readPair('#00000000', '#FFFFFF').ratio).toBe(1);
    // half of white over black is a middle grey; over white it would stay white, with the ratio 21.
    expect(readPair('#FFFFFF80', '#000000').ratio).toBeCloseTo(5.32, 1);
  });

  it('gives the default pair when one colour is not a colour (AC-06)', () => {
    for (const [fg, bg] of [
      ['red', '#fff'],
      ['#fff', ''],
    ] as const) {
      expect(readPair(fg, bg)).toMatchObject({ fg: '#000000', bg: '#FFE500' });
    }
  });

  it('writes one decimal, and never rounds up to a level that the pair misses', () => {
    expect(writeRatio(16.46)).toBe('16.5:1');
    expect(writeRatio(21)).toBe('21:1');
    expect(writeRatio(4.499)).toBe('4.4:1');
    expect(writeRatio(6.97)).toBe('6.9:1');
    expect(writeRatio(4.56)).toBe('4.6:1');
    document.documentElement.lang = 'ru';
    expect(writeRatio(16.46)).toBe('16,5:1');
  });
});

describe('<contrast-check>', () => {
  it('shows the card of the board without attributes (AC-02)', async () => {
    const { root, text } = await mountWidget('contrast-check');
    expect(text()).toContain('CONTRAST-CHECK');
    expect(read(root)).toEqual({
      ratio: '16.5:1',
      pair: '#000000 ON #FFE500',
      verdicts: ['AA ✓passes', 'AAA ✓passes'],
    });
    const card = root.querySelector<HTMLElement>('.card')!;
    expect(card.style.background).toContain('rgb(255, 229, 0)');
    expect(card.style.color).toBe('rgb(0, 0, 0)');
    expect(root.querySelector('.verdict [aria-hidden="true"]')?.textContent).toBe('✓');
    expect(root.querySelector('.verdict .c-vh')?.textContent).toBe('passes');
  });

  it('says in words and by a mark that a pair fails, and sends `result` for each pair (AC-02)', async () => {
    const seen: unknown[] = [];
    const { element, root } = await mountWidget(
      'contrast-check',
      {},
      { result: (event) => seen.push(event.detail) },
    );
    element.setAttribute('fg', '#777');
    element.setAttribute('bg', '#fff');
    expect(read(root)).toEqual({
      ratio: '4.4:1',
      pair: '#777 ON #FFF',
      verdicts: ['AA ✗fails', 'AAA ✗fails'],
    });
    element.setAttribute('fg', '#666666');
    expect(read(root).verdicts).toEqual(['AA ✓passes', 'AAA ✗fails']);
    element.setAttribute('fg', '#666666 ');
    expect(seen).toEqual([
      { ratio: 16.45, aa: true, aaa: true },
      // `fg` and `bg` change one after the other, so the pair between them is a result too.
      expect.objectContaining({ aa: false }),
      expect.objectContaining({ aa: false, aaa: false }),
      { ratio: 5.74, aa: true, aaa: false },
    ]);
  });

  it('follows its words without a reload, and keeps markup as text', async () => {
    const { element, root, text } = await mountWidget('contrast-check', {
      fg: '<img src=x>',
    });
    Object.entries({
      'top-label': '<i>KONTRAST</i>',
      'on-text': '{fg} на {bg}',
      'pass-name': 'да',
      'fail-name': 'нет',
    }).forEach(([name, value]) => element.setAttribute(name, value));
    expect(text()).toContain('<i>KONTRAST</i>');
    expect(read(root).pair).toBe('#000000 на #FFE500');
    expect(read(root).verdicts[0]).toBe('AA ✓да');
    element.setAttribute('fg', '#FFE500');
    expect(read(root).verdicts[0]).toBe('AA ✗нет');
    expect(root.querySelector('img, i')).toBeNull();
  });

  it('reads the custom properties that it documents', async () => {
    const { root } = await mountWidget('contrast-check');
    const css = [...(root.adoptedStyleSheets[0]?.cssRules ?? [])]
      .map((rule) => rule.cssText)
      .join('');
    ['bg', 'fg', 'accent', 'font', 'display', 'radius', 'shadow'].forEach((name) =>
      expect(css, name).toContain(`var(--w-${name}`),
    );
  });
});

describe('the code of <contrast-check> (PL9)', () => {
  it('holds one pair of marks around its render function, and that function reads alone', async () => {
    const source = (await import('@site/widgets/contrastCheck?raw')).default as string;
    expect(source.match(/\/\/ deck:code/g)).toHaveLength(1);
    expect(source.match(/\/\/ deck:end/g)).toHaveLength(1);
    const cut = source.slice(
      source.indexOf('// deck:code') + '// deck:code'.length,
      source.indexOf('// deck:end'),
    );
    expect(cut).toContain('({ props, emit }) =>');
    expect(cut).not.toContain('defineWidget');
    expect(cut.split('\n').length).toBeLessThan(80);
  });
});
