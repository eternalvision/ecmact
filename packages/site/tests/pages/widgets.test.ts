import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { messages } from '@site/content/messages';
import { retiredTags, widgets } from '@site/content/widgets';
import { widgetScriptAddress } from '@site/lib/widgetScript';
import { widgetsPage } from '@site/pages/widgets';
import { inventory } from '@tests/inventory';
import { resetLocale, useLocale } from '@tests/helpers';

/** The script elements of the document with the address of the widgets. */
const added = () =>
  [...document.querySelectorAll('script')].filter(
    (element) => element.getAttribute('src') === widgetScriptAddress(),
  );

/** Waits for the tasks that build the page, the wait for a script that does not come included. */
const settle = () => vi.advanceTimersByTimeAsync(2000);

/** Enters the route: builds the page and puts it in the document, as the router does. */
const enter = (hash = '') => {
  window.history.replaceState(null, '', `/widgets${hash}`);
  const page = widgetsPage();
  document.body.append(page);
  return page;
};

/** The ids of the elements that were scrolled to. */
let scrolled: string[];

beforeEach(() => {
  vi.useFakeTimers();
  // happy-dom would report every script it does not fetch.
  (window as unknown as { happyDOM: { settings: Record<string, boolean> } }).happyDOM.settings[
    'handleDisabledFileLoadingAsSuccess'
  ] = true;
  scrolled = [];
  vi.spyOn(Element.prototype, 'scrollIntoView').mockImplementation(function (this: Element) {
    scrolled.push(this.id);
  });
});

afterEach(async () => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  added().forEach((element) => element.remove());
  document.body.replaceChildren();
  window.history.replaceState(null, '', '/');
  await resetLocale();
});

describe('widgets page', () => {
  it('adds the public script once however often the route is entered (AC-02)', async () => {
    enter().remove();
    const page = enter();
    await settle();
    expect(added()).toHaveLength(1);
    expect(page.querySelectorAll('.deck-slot')).toHaveLength(28);
    expect(page.querySelectorAll('.widget-reference')).toHaveLength(28);
  });

  it('fills the address of the page without its anchor into the gallery', async () => {
    const page = enter('#qr-share');
    await settle();
    expect(page.querySelector('#list')).not.toBeNull();
    expect(page.textContent).toContain('qr-share');
  });

  it('speaks Russian', async () => {
    await useLocale('ru');
    const page = enter();
    await settle();
    expect(page.querySelector('#reference')?.textContent).toBe(messages.ru.deck.reference.title);
    expect(page.textContent).not.toContain('`');
  });

  it('scrolls nowhere without an anchor, or with one that names nothing', async () => {
    enter();
    enter('#nothing-of-this');
    await settle();
    expect(scrolled).toEqual([]);
  });

  it('lands on the entry of a widget once the part under the stage is there (AC-05)', async () => {
    const page = enter('#cart-chip');
    expect(page.querySelector('#cart-chip')).toBeNull();
    await settle();
    expect(scrolled).toEqual(['cart-chip']);
  });

  it('goes on waiting while other parts of the page arrive', async () => {
    const page = enter('#cart-chip');
    await vi.advanceTimersByTimeAsync(0);
    page.append(document.createElement('div'));
    await vi.advanceTimersByTimeAsync(0);
    expect(scrolled).toEqual([]);
    await settle();
    expect(scrolled).toEqual(['cart-chip']);
  });

  it.each(widgets.flatMap((row) => row.former.map((old) => [old, row.tag])))(
    'lands the old anchor %s on %s',
    async (old, tag) => {
      enter(`#${old}`);
      await settle();
      expect(scrolled).toEqual([tag]);
    },
  );

  it.each(retiredTags)('lands the old anchor %s on the top of the reference', async (old) => {
    enter(`#${old}`);
    await settle();
    expect(scrolled).toEqual(['reference']);
  });
});

describe('the old host addresses (PL11, AC-11)', () => {
  const directory = join(import.meta.dirname, '../../public/hosts');
  const moved = readFileSync(
    join(import.meta.dirname, '../../../../docs/sessions/19122026-WidgetSet/pages/moved.html'),
    'utf8',
  );

  it('has the seven addresses and nothing else', () => {
    expect(readdirSync(directory).sort()).toEqual(
      inventory.hosts.map((path) => path.replace('/hosts/', '')).sort(),
    );
  });

  it.each(inventory.hosts)(
    'answers %s with the page that says it moved, in both languages',
    (path) => {
      const html = readFileSync(join(directory, path.replace('/hosts/', '')), 'utf8');
      expect(html).toBe(moved);
      expect(html).toContain('href="/widgets"');
      expect(html).toContain('lang="ru"');
      expect(html).not.toContain('<script');
    },
  );
});
