import { beforeEach, describe, expect, it, vi } from 'vitest';

const createEditor = vi.hoisted(() => vi.fn(() => Promise.resolve({ getCode: () => '' })));
const runner = vi.hoisted(() => ({ run: vi.fn(), onRun: vi.fn(), onReset: vi.fn() }));
const setupRun = vi.hoisted(() => vi.fn(() => runner));
const setupSession = vi.hoisted(() => vi.fn(() => Promise.resolve()));
const data = vi.hoisted(() => ({ examples: [], groupTitles: {} }));
vi.mock('@play/editor', () => ({ createEditor }));
vi.mock('@play/run', () => ({ setupRun }));
vi.mock('@play/session', () => ({ setupSession }));
vi.mock('virtual:examples', () => ({ default: data }));
vi.mock('@play/shell.css', () => ({}));

beforeEach(() => {
  document.head.innerHTML = '';
  createEditor.mockClear();
});

describe('meta', () => {
  it('reads a fact of the build and knows a missing one', async () => {
    const { meta } = await import('@play/main');
    document.head.innerHTML = '<meta name="play-types" content="/t.json">';

    expect(meta(document, 'types')).toBe('/t.json');
    expect(meta(document, 'docs')).toBeUndefined();
  });
});

describe('start', () => {
  it('mounts the shell with the facts of the build and opens the editor in it', async () => {
    const { start } = await import('@play/main');
    document.head.innerHTML = [
      '<meta name="play-types" content="/runtime/x/types.json">',
      '<meta name="play-version" content="3.1.2">',
      '<meta name="play-commit" content="abc1234">',
      '<meta name="play-docs" content="https://docs.test/">',
    ].join('');

    await start(document);

    expect(document.body.dataset.ready).toBe('true');
    expect(document.body.textContent).toContain('ecmact 3.1.2 · abc1234');
    expect(document.querySelector('a')?.getAttribute('href')).toBe('https://docs.test/');
    expect(setupRun).toHaveBeenCalledWith(
      expect.objectContaining({ doc: document, editor: { getCode: expect.any(Function) } }),
    );
    expect(setupSession).toHaveBeenCalledWith(
      expect.objectContaining({ runner, data, version: '3.1.2' }),
    );
    expect(createEditor).toHaveBeenCalledWith(
      expect.objectContaining({
        typesUrl: '/runtime/x/types.json',
        container: document.querySelector('.editor'),
      }),
    );
  });

  it('shows a build with no facts as a development build', async () => {
    const { start } = await import('@play/main');

    await start(document);

    expect(document.body.textContent).toContain('ecmact dev · dev');
    expect(document.querySelector('a')?.getAttribute('href')).toBe(
      'https://eternalvision.github.io/ecmact/',
    );
    expect(setupSession).toHaveBeenCalledWith(expect.objectContaining({ version: 'dev' }));
  });
});
