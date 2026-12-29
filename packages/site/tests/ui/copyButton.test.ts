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
    expect(inner.textContent).toBe('');
    expect(inner.dataset.state).toBe('copy');
    expect(inner.querySelector('svg.copy-icon')?.getAttribute('aria-hidden')).toBe('true');
    const ready = inner.querySelector('path')!.getAttribute('d');
    expect(inner.className).toBe('code-copy');
    inner.click();
    await vi.advanceTimersByTimeAsync(0);
    expect(writeText).toHaveBeenCalledWith('npm i');
    expect(inner.dataset.state).toBe('copied');
    expect(inner.querySelector('path')!.getAttribute('d')).not.toBe(ready);
    await vi.advanceTimersByTimeAsync(1500);
    expect(inner.dataset.state).toBe('copy');
    expect(inner.querySelector('path')!.getAttribute('d')).toBe(ready);
  });

  it('keeps the check of a second press for its whole time', async () => {
    vi.useFakeTimers();
    vi.stubGlobal('navigator', { clipboard: { writeText: async () => {} } });
    const button = copyButton('x', 'c');
    document.body.append(button);
    button.click();
    await vi.advanceTimersByTimeAsync(1000);
    button.click();
    await vi.advanceTimersByTimeAsync(1000);
    expect(button.dataset.state).toBe('copied');
    await vi.advanceTimersByTimeAsync(500);
    expect(button.dataset.state).toBe('copy');
  });

  it('says so when copying fails', async () => {
    vi.useFakeTimers();
    vi.stubGlobal('navigator', {});
    document.execCommand = vi.fn(() => false);
    const inner = copyButton('x', 'c');
    document.body.append(inner);
    inner.click();
    await vi.advanceTimersByTimeAsync(0);
    expect(inner.dataset.state).toBe('failed');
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
    expect(button.dataset.state).toBe('failed');
    expect(document.querySelector('.sr-status')?.textContent).toBe('Failed');
    await vi.advanceTimersByTimeAsync(1500);
    expect(button.dataset.state).toBe('copy');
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
  it('names itself in Russian', async () => {
    await useLocale('ru');
    expect(copyButton('x', 'c').getAttribute('aria-label')).toBe('Копировать в буфер обмена');
    await resetLocale();
  });
});
