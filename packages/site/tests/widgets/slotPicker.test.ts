import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  defineSlotPicker,
  mostDays,
  mostTimes,
  readLength,
  readSlots,
  readZone,
} from '@site/widgets/slotPicker';
import { mountWidget } from '@tests/widgets/helpers';

defineSlotPicker();

/** Replaces `fetch` with a function that fails the test (B01): the widget contacts nothing. */
const noFetch = vi.fn(() => {
  throw new Error('slot-picker must not use the network');
});

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal('fetch', noFetch);
});

afterEach(() => {
  expect(noFetch).not.toHaveBeenCalled();
  document.body.replaceChildren();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const slots = JSON.stringify([
  { day: 'Mon 12', times: ['09:30', '11:00'] },
  { day: 'Wednesday 14', times: ['14:00', '15:00', '16:00'] },
  { day: 'Fri 16', times: [] },
]);

/**
 * Reads the radios of one group of the card.
 *
 * @param root - The shadow root.
 * @param group - `days` or `times`.
 * @returns The buttons.
 */
const radios = (root: ShadowRoot, group: 'days' | 'times') => [
  ...root.querySelectorAll<HTMLButtonElement>(`.${group} [role="radio"]`),
];

/**
 * Chooses a radio by a press and lets the card draw.
 *
 * @param root - The shadow root.
 * @param group - `days` or `times`.
 * @param at - The index.
 */
const choose = async (root: ShadowRoot, group: 'days' | 'times', at: number) => {
  radios(root, group)[at]?.click();
  await vi.advanceTimersByTimeAsync(0);
};

describe('the readers', () => {
  it('reads a list of one to four whole days', () => {
    expect(readSlots(slots)?.map((day) => day.day)).toEqual(['Mon 12', 'Wednesday 14', 'Fri 16']);
    expect(readSlots('[{"day":" Mon ","times":["00:00","23:59"]}]')).toEqual([
      { day: 'Mon', times: ['00:00', '23:59'] },
    ]);
    expect(mostDays).toBe(4);
    expect(mostTimes).toBe(6);
  });

  it('reads nothing from a list that is not whole', () => {
    const day = { day: 'Mon', times: ['09:00'] };
    [
      '',
      '  ',
      'nope',
      '{}',
      '[]',
      'null',
      JSON.stringify([day, day, day, day, day]),
      JSON.stringify([{ times: ['09:00'] }]),
      JSON.stringify([{ day: ' ', times: ['09:00'] }]),
      JSON.stringify([{ day: 'Mon' }]),
      JSON.stringify([{ day: 'Mon', times: ['9:00'] }]),
      JSON.stringify([{ day: 'Mon', times: ['24:00'] }]),
      JSON.stringify([{ day: 'Mon', times: ['12:60'] }]),
      JSON.stringify([{ day: 'Mon', times: [900] }]),
      JSON.stringify([
        { day: 'Mon', times: ['09:00', '09:10', '09:20', '09:30', '09:40', '09:50', '10:00'] },
      ]),
      JSON.stringify([day, 5]),
      JSON.stringify([day, null]),
      JSON.stringify(Array.from({ length: 2000 }, () => day)),
    ].forEach((text) => expect(readSlots(text), text.slice(0, 40)).toBeUndefined());
  });

  it('reads a length of whole minutes from 1 to a day, or 30', () => {
    expect(readLength('45')).toBe(45);
    expect(readLength('1440')).toBe(1440);
    ['', '0', '-5', '1.5', '1441', 'abc'].forEach((text) =>
      expect(readLength(text), text).toBe(30),
    );
  });

  it('reads a zone that the browser knows, or the zone of the browser', () => {
    const own = new Intl.DateTimeFormat().resolvedOptions().timeZone;
    expect(readZone('Europe/Prague')).toBe('Europe/Prague');
    expect(readZone(' Asia/Tokyo ')).toBe('Asia/Tokyo');
    ['', 'Mars/Base', '<b>x</b>'].forEach((text) => expect(readZone(text), text).toBe(own));
  });
});

describe('<slot-picker>', () => {
  it('shows the card of the board: its label, its slot and its note (AC-01)', async () => {
    const { root } = await mountWidget('slot-picker');
    expect(root.querySelector('.label')?.textContent).toBe('slot-picker');
    expect(radios(root, 'days').map((day) => day.textContent)).toEqual([
      'Mon 12',
      'Tue 13',
      'Wed 14',
      'Thu 15',
    ]);
    expect(radios(root, 'times').map((time) => time.textContent)).toEqual([
      '09:30',
      '11:00',
      '14:00',
      '16:30',
    ]);
    expect(radios(root, 'days')[1]?.getAttribute('aria-checked')).toBe('true');
    expect(radios(root, 'times')[2]?.getAttribute('aria-checked')).toBe('true');
    expect(root.querySelector('.caption')?.textContent).toBe('30 min call · Tue 13, 14:00 CET');
    // the sample is marked for a reader of the page, not on the board's face.
    expect(root.querySelector('.card > .c-vh')?.textContent).toBe('Sample data');
  });

  it('sends the sample slot with the zone of the sample, or with the zone of the page', async () => {
    const seen: unknown[] = [];
    const { element, root } = await mountWidget(
      'slot-picker',
      {},
      { pick: (event) => seen.push(event.detail) },
    );
    await choose(root, 'times', 2);
    expect(seen).toEqual([{ day: 'Tue 13', time: '14:00', zone: 'Europe/Prague' }]);
    element.setAttribute('zone', 'UTC');
    await vi.advanceTimersByTimeAsync(0);
    expect(root.querySelector('.caption')?.textContent).toBe('30 min call · Tue 13, 14:00 UTC');
    expect(root.querySelector('.card > .c-vh')?.textContent).toBe('Sample data');
  });

  it('shows the days of the page as two radio groups with one Tab stop each and no sample label', async () => {
    const { root } = await mountWidget('slot-picker', { slots });
    expect(root.querySelector('.label')?.textContent).toBe('slot-picker');
    expect(radios(root, 'days').map((day) => day.textContent)).toEqual([
      'Mon 12',
      'Wednesday 14',
      'Fri 16',
    ]);
    expect(radios(root, 'days').map((day) => day.title)).toEqual([
      'Mon 12',
      'Wednesday 14',
      'Fri 16',
    ]);
    const groups = [...root.querySelectorAll('[role="radiogroup"]')];
    expect(groups.map((group) => group.getAttribute('aria-label'))).toEqual(['Day', 'Time']);
    expect(radios(root, 'days').map((day) => day.tabIndex)).toEqual([0, -1, -1]);
    expect(radios(root, 'times').map((time) => time.tabIndex)).toEqual([0, -1]);
  });

  it('sends `pick` with the day, the time and the zone when the visitor chooses (AC-01)', async () => {
    const seen: unknown[] = [];
    const { root } = await mountWidget(
      'slot-picker',
      { slots, zone: 'Europe/Prague', length: '45' },
      { pick: (event) => seen.push(event.detail) },
    );
    expect(seen).toEqual([]);
    await choose(root, 'times', 1);
    expect(seen).toEqual([{ day: 'Mon 12', time: '11:00', zone: 'Europe/Prague' }]);
    expect(root.querySelector('.caption')?.textContent).toBe('45 min call · Mon 12, 11:00 CET');
    // a press on the time that is chosen already is still the visitor's word: it is sent again.
    await choose(root, 'times', 1);
    expect(seen).toHaveLength(2);
    await choose(root, 'days', 1);
    expect(seen.at(-1)).toEqual({ day: 'Wednesday 14', time: '14:00', zone: 'Europe/Prague' });
    expect(seen).toHaveLength(3);
    expect(radios(root, 'times').map((time) => time.textContent)).toEqual([
      '14:00',
      '15:00',
      '16:00',
    ]);
    expect(radios(root, 'times')[0]?.getAttribute('aria-checked')).toBe('true');
    await choose(root, 'days', 0);
    expect(seen.at(-1)).toEqual({ day: 'Mon 12', time: '09:30', zone: 'Europe/Prague' });
  });

  it('can send the slot that the card shows chosen from the start (AC-01)', async () => {
    const seen: unknown[] = [];
    const { root } = await mountWidget(
      'slot-picker',
      { slots: JSON.stringify([{ day: 'Mon 12', times: ['09:30'] }]), zone: 'UTC' },
      { pick: (event) => seen.push(event.detail) },
    );
    expect(seen).toEqual([]);
    await choose(root, 'times', 0);
    expect(seen).toEqual([{ day: 'Mon 12', time: '09:30', zone: 'UTC' }]);
    await choose(root, 'days', 0);
    expect(seen).toHaveLength(2);
  });

  it('keeps the spelling of the zone that the page wrote', async () => {
    expect(readZone(' Asia/Kolkata ')).toBe('Asia/Kolkata');
  });

  it('sends one `pick` for a day chosen while a later time was chosen', async () => {
    const seen: unknown[] = [];
    const { root } = await mountWidget(
      'slot-picker',
      { slots, zone: 'UTC' },
      { pick: (event) => seen.push(event.detail) },
    );
    await choose(root, 'days', 1);
    await choose(root, 'times', 2);
    await choose(root, 'days', 0);
    expect(seen).toEqual([
      { day: 'Wednesday 14', time: '14:00', zone: 'UTC' },
      { day: 'Wednesday 14', time: '16:00', zone: 'UTC' },
      { day: 'Mon 12', time: '09:30', zone: 'UTC' },
    ]);
  });

  it('moves and chooses by the arrows, Home and End in both groups', async () => {
    const seen: unknown[] = [];
    const { root } = await mountWidget(
      'slot-picker',
      { slots, zone: 'UTC' },
      { pick: (event) => seen.push(event.detail) },
    );
    const press = async (group: 'days' | 'times', key: string) => {
      root
        .querySelector(`.${group} [role="radiogroup"]`)
        ?.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
      await vi.advanceTimersByTimeAsync(0);
    };
    await press('times', 'End');
    expect(radios(root, 'times')[1]?.getAttribute('aria-checked')).toBe('true');
    await press('times', 'ArrowRight');
    expect(radios(root, 'times')[0]?.getAttribute('aria-checked')).toBe('true');
    await press('days', 'ArrowLeft');
    expect(radios(root, 'days')[2]?.getAttribute('aria-checked')).toBe('true');
    await press('days', 'Home');
    expect(radios(root, 'days')[0]?.getAttribute('aria-checked')).toBe('true');
    expect(seen.length).toBeGreaterThan(2);
  });

  it('says that a day has no free times and sends nothing for it (AC-06)', async () => {
    const seen: unknown[] = [];
    const { root } = await mountWidget(
      'slot-picker',
      { slots },
      { pick: (event) => seen.push(event.detail) },
    );
    await choose(root, 'days', 2);
    expect(radios(root, 'times')).toEqual([]);
    expect(root.querySelector('.caption')?.textContent).toBe('no free times');
    expect(seen).toEqual([]);
    await choose(root, 'days', 0);
    expect(seen).toHaveLength(1);
  });

  it('keeps the chosen time when the new day has it, as the board does', async () => {
    const seen: unknown[] = [];
    const { root } = await mountWidget(
      'slot-picker',
      {},
      { pick: (event) => seen.push(event.detail) },
    );
    await choose(root, 'days', 2);
    expect(radios(root, 'times')[2]?.getAttribute('aria-checked')).toBe('true');
    expect(seen).toEqual([{ day: 'Wed 14', time: '14:00', zone: 'Europe/Prague' }]);
    const caption = root.querySelector('.caption');
    expect(caption?.textContent).toBe('30 min call · Wed 14, 14:00 CET');
    expect(caption?.getAttribute('title')).toBe(caption?.textContent);
  });

  it('falls back to the sample for slots that are not whole, with nothing thrown (AC-06)', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    for (const bad of [
      'x',
      '[]',
      JSON.stringify([{ day: 'Mon', times: ['soon'] }]),
      JSON.stringify(Array.from({ length: 2000 }, () => ({ day: 'Mon', times: [] }))),
    ]) {
      const { root } = await mountWidget('slot-picker', { slots: bad, length: 'x', zone: '???' });
      expect(root.querySelector('.card > .c-vh')?.textContent).toBe('Sample data');
      expect(radios(root, 'days')).toHaveLength(4);
      expect(root.querySelector('.caption')?.textContent).toContain('30 min call');
    }
    expect(log).not.toHaveBeenCalled();
  });

  it('keeps markup as text and shortens a long day with the whole in its title (AC-07)', async () => {
    const long = 'Wednesday 14 of a very long month';
    const { root } = await mountWidget('slot-picker', {
      slots: JSON.stringify([{ day: `<b>${long}</b>`, times: ['09:00'] }]),
    });
    expect(root.querySelector('b')).toBeNull();
    const day = radios(root, 'days')[0] as HTMLElement;
    expect(day.title).toBe(`<b>${long}</b>`);
    expect(root.querySelector('.caption')?.getAttribute('title')).toContain(long);
  });

  it('follows every attribute on the page without a reload (W-2)', async () => {
    const seen: unknown[] = [];
    const { element, root } = await mountWidget(
      'slot-picker',
      { slots, zone: 'UTC' },
      { pick: (event) => seen.push(event.detail) },
    );
    await choose(root, 'days', 1);
    element.setAttribute('slots', JSON.stringify([{ day: 'Sun 1', times: ['08:00'] }]));
    await vi.advanceTimersByTimeAsync(0);
    expect(radios(root, 'days').map((day) => day.textContent)).toEqual(['Sun 1']);
    expect(radios(root, 'times')[0]?.getAttribute('aria-checked')).toBe('true');
    expect(seen).toHaveLength(1);
    element.setAttribute('length', '15');
    element.setAttribute('zone', 'Asia/Tokyo');
    await vi.advanceTimersByTimeAsync(0);
    expect(root.querySelector('.caption')?.textContent).toEqual(
      expect.stringMatching(/^15 min call · Sun 1, 08:00 (JST|GMT\+9)$/),
    );
    const words: Record<string, () => string | null | undefined> = {
      'top-label': () => root.querySelector('.label')?.textContent,
      'days-name': () =>
        root.querySelector('.days [role="radiogroup"]')?.getAttribute('aria-label'),
      'times-name': () =>
        root.querySelector('.times [role="radiogroup"]')?.getAttribute('aria-label'),
      note: () => root.querySelector('.caption')?.textContent,
    };
    for (const [name, read] of Object.entries(words)) {
      element.setAttribute(name, `other ${name}`);
      await vi.advanceTimersByTimeAsync(0);
      expect(read(), name).toBe(`other ${name}`);
    }
    element.setAttribute('slots', JSON.stringify([{ day: 'Sun 1', times: [] }]));
    element.setAttribute('empty-text', 'other empty-text');
    await vi.advanceTimersByTimeAsync(0);
    expect(root.querySelector('.caption')?.textContent).toBe('other empty-text');
    element.setAttribute('slots', '');
    element.setAttribute('sample-text', 'demo');
    await vi.advanceTimersByTimeAsync(0);
    expect(root.querySelector('.card > .c-vh')?.textContent).toBe('demo');
  });

  it('announces its caption politely and keeps the day labels tight', async () => {
    const { element, root } = await mountWidget('slot-picker');
    expect(root.querySelector('.caption')?.getAttribute('aria-live')).toBe('polite');
    const sheet = [...(element.shadowRoot?.adoptedStyleSheets[0]?.cssRules ?? [])]
      .map((rule) => rule.cssText)
      .join('\n');
    expect(sheet).toMatch(/word-spacing:\s*-0\.4em/);
  });

  it('draws no timer and keeps nothing after it is removed', async () => {
    const { element } = await mountWidget('slot-picker', { slots });
    expect(vi.getTimerCount()).toBe(0);
    element.remove();
    await vi.advanceTimersByTimeAsync(0);
    expect(vi.getTimerCount()).toBe(0);
  });

  it.each([
    '--w-bg',
    '--w-fg',
    '--w-accent',
    '--w-on-accent',
    '--w-font',
    '--w-radius',
    '--w-shadow',
  ])('reads %s in its stylesheet', async (name) => {
    const { element } = await mountWidget('slot-picker');
    const sheet = [...(element.shadowRoot?.adoptedStyleSheets[0]?.cssRules ?? [])]
      .map((rule) => rule.cssText)
      .join('\n');
    expect(sheet).toContain(`var(${name}`);
  });
});
