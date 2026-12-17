import { afterEach, describe, expect, it, vi } from 'vitest';
import { copyButton } from '@site/ui/copyButton';
import { resetLocale, useLocale } from '@tests/helpers';

const execCommand = document.execCommand;

afterEach(() => {
  (document as { execCommand?: unknown }).execCommand = execCommand;
  vi.useRealTimers();
  vi.unstubAllGlobals();
  document.body.replaceChildren();
});

describe('copyButton', () => {
  it('copies the text and says so for a moment', async () => {
    vi.useFakeTimers();
    const writeText = vi.fn(async () => {});
    vi.stubGlobal('navigator', { clipboard: { writeText } });
    const inner = copyButton('npm i', 'code-copy');
    document.body.append(inner);
    expect(inner.localName).toBe('button');
    expect(inner.getAttribute('aria-label')).toBe('Copy to the clipboard');
    expect(inner.textContent).toBe('Copy');
    expect(inner.className).toBe('code-copy');
    inner.click();
    await vi.advanceTimersByTimeAsync(0);
    expect(writeText).toHaveBeenCalledWith('npm i');
    expect(inner.textContent).toBe('Copied');
    await vi.advanceTimersByTimeAsync(1500);
    expect(inner.textContent).toBe('Copy');
  });

  it('says so when copying fails', async () => {
    vi.useFakeTimers();
    vi.stubGlobal('navigator', {});
    document.execCommand = vi.fn(() => false);
    const inner = copyButton('x', 'c');
    document.body.append(inner);
    inner.click();
    await vi.advanceTimersByTimeAsync(0);
    expect(inner.textContent).toBe('Failed');
  });
});

describe('copyButton, a refused clipboard (C03, AC-05)', () => {
  it('says so in text and to assistive technology, and throws nothing', async () => {
    vi.useFakeTimers();
    vi.stubGlobal('navigator', {
      clipboard: {
        writeText: async () => {
          throw new Error('denied');
        },
      },
    });
    document.execCommand = vi.fn(() => false);
    const button = copyButton('x', 'c');
    document.body.append(button);
    button.click();
    await vi.advanceTimersByTimeAsync(20);
    expect(button.textContent).toBe('Failed');
    expect(document.querySelector('.sr-status')?.textContent).toBe('Failed');
    await vi.advanceTimersByTimeAsync(1500);
    expect(button.textContent).toBe('Copy');
  });
});

describe('copyButton accessibility', () => {
  it('has a name that tells what it copies, or the general name without one', () => {
    expect(copyButton('x', 'c', 'main.ts').getAttribute('aria-label')).toBe(
      'Copy to the clipboard: main.ts',
    );
    expect(copyButton('x', 'c').getAttribute('aria-label')).toBe('Copy to the clipboard');
  });

  it('announces the result to assistive technology and clears it again', async () => {
    vi.useFakeTimers();
    vi.stubGlobal('navigator', { clipboard: { writeText: async () => {} } });
    const button = copyButton('x', 'c');
    document.body.append(button);
    button.click();
    await vi.advanceTimersByTimeAsync(20);
    expect(document.querySelector('.sr-status')?.textContent).toBe('Copied');
    await vi.advanceTimersByTimeAsync(1500);
    expect(document.querySelector('.sr-status')?.textContent).toBe('');
  });
});

describe('copyButton in Russian', () => {
  it('says so in Russian', async () => {
    await useLocale('ru');
    expect(copyButton('x', 'c').textContent).toBe('Копировать');
    await resetLocale();
  });
});
