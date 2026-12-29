import { mount } from 'ecmact';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { text } from '@site/content/messages';
import * as clipboard from '@site/lib/clipboard';
import { headingLink } from '@site/ui/headingLink';

/**
 * Puts a heading link in the document.
 *
 * @returns The anchor.
 */
const show = () => {
  const link = headingLink('api', 'The API');
  mount(document.body, link);
  return link;
};

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
  document.body.replaceChildren();
});

describe('headingLink', () => {
  it('links to its section and is named by it', () => {
    const link = show();
    expect(link.getAttribute('href')).toBe('#api');
    expect(link.getAttribute('aria-label')).toBe(`${text().docs.headingLink}: The API`);
    expect(link.textContent).toBe('');
  });

  it('copies the address of the section, says so and takes the note away', async () => {
    vi.useFakeTimers();
    const copy = vi.spyOn(clipboard, 'copyText').mockResolvedValue(true);
    const link = show();
    link.click();
    await vi.advanceTimersByTimeAsync(0);
    expect(copy).toHaveBeenCalledWith(new URL('#api', window.location.href).href);
    expect(link.getAttribute('data-note')).toBe(text().docs.headingCopied);
    await vi.advanceTimersByTimeAsync(1500);
    expect(link.getAttribute('data-note')).toBe('');
  });

  it('keeps the note of a second press for its whole time', async () => {
    vi.useFakeTimers();
    vi.spyOn(clipboard, 'copyText').mockResolvedValue(true);
    const link = show();
    link.click();
    await vi.advanceTimersByTimeAsync(1000);
    link.click();
    await vi.advanceTimersByTimeAsync(1000);
    expect(link.getAttribute('data-note')).toBe(text().docs.headingCopied);
    await vi.advanceTimersByTimeAsync(500);
    expect(link.getAttribute('data-note')).toBe('');
  });

  it('says when the address could not be copied', async () => {
    vi.useFakeTimers();
    vi.spyOn(clipboard, 'copyText').mockResolvedValue(false);
    const link = show();
    link.click();
    await vi.advanceTimersByTimeAsync(0);
    expect(link.getAttribute('data-note')).toBe(text().docs.headingFailed);
  });
});
