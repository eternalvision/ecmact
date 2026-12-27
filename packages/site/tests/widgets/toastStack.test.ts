import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineToastStack, readToasts } from '@site/widgets/toastStack';
import source from '@site/widgets/toastStack.ts?raw';
import { mountWidget } from '@tests/widgets/helpers';

defineToastStack();

const list = [
  { id: 'a', title: 'Saved', body: 'Your draft is safe.', kind: 'ok' },
  { id: 'b', title: 'Deployed', body: 'Build finished in 41 s', kind: 'info' },
  { id: 'c', title: 'New comment', body: '"Ship it"', kind: 'warn' },
  { id: 'd', title: 'Older', body: 'Fourth', kind: 'nonsense' },
];
const items = JSON.stringify(list);

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal('fetch', () => {
    throw new Error('this widget contacts nothing');
  });
});

afterEach(() => {
  document.body.replaceChildren();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

/** Mounts the widget and collects the ids that it dismissed. */
const mounted = async (attributes: Record<string, string> = { items }) => {
  const dismissed: string[] = [];
  const widget = await mountWidget('toast-stack', attributes, {
    dismiss: (event) => dismissed.push((event.detail as { id: string }).id),
  });
  return { ...widget, dismissed };
};

const rows = (root: ShadowRoot) => [...root.querySelectorAll<HTMLElement>('.c-note')];
const titles = (root: ShadowRoot) =>
  rows(root).map((row) => row.querySelector('.title')!.textContent);
const buttons = (root: ShadowRoot) => [...root.querySelectorAll<HTMLButtonElement>('button')];
const stack = (root: ShadowRoot) => root.querySelector<HTMLElement>('[role=log]')!;
const wait = (ms: number) => vi.advanceTimersByTimeAsync(ms);
const fire = (target: Element, type: string) =>
  target.dispatchEvent(new Event(type, { bubbles: true, composed: true }));

describe('reading the list', () => {
  it('keeps the notices with an id and a text, each id once, at most a hundred', () => {
    expect(
      readToasts(
        JSON.stringify([
          { id: 'x', body: 'Only a line' },
          { id: 'x', title: 'Again' },
          { id: '', title: 'No id' },
          { id: 'y' },
          { id: 5, title: 'Number id' },
          null,
          7,
        ]),
      ),
    ).toEqual([{ id: 'x', title: '', body: 'Only a line', kind: 'info' }]);
    const many = Array.from({ length: 2000 }, (_, at) => ({ id: `n${at}`, title: 'T' }));
    expect(readToasts(JSON.stringify(many))).toHaveLength(100);
  });

  it.each(['', '<b>', '12', '{}', 'null', '"text"'])('reads %j as no notice', (value) => {
    expect(readToasts(value)).toEqual([]);
  });
});

describe('the rows (AC-01)', () => {
  it('shows the newest on top, at most three, with a dot, a title, a line and a named button', async () => {
    const { root } = await mounted();
    expect(titles(root)).toEqual(['Saved', 'Deployed', 'New comment']);
    expect(rows(root)[0]!.querySelector('.body')!.textContent).toBe('Your draft is safe.');
    expect(buttons(root).map((b) => b.getAttribute('aria-label'))).toEqual([
      'Dismiss Saved',
      'Dismiss Deployed',
      'Dismiss New comment',
    ]);
    expect(rows(root).map((row) => row.querySelector('.dot')!.className)).toEqual([
      'dot ok',
      'dot info',
      'dot warn',
    ]);
    expect(rows(root).map((row) => row.querySelector('.c-vh')!.textContent)).toEqual([
      'Done: ',
      'Note: ',
      'Warning: ',
    ]);
    expect(rows(root)[0]!.classList.contains('glass')).toBe(true);
    expect(buttons(root)[0]!.querySelector('svg')!.getAttribute('aria-hidden')).toBe('true');
  });

  it('shows as many as max says and follows a change of it', async () => {
    const { element, root } = await mounted({ items, max: '1' });
    expect(titles(root)).toEqual(['Saved']);
    element.setAttribute('max', '40');
    await wait(0);
    expect(titles(root)).toHaveLength(4);
    element.setAttribute('max', 'nonsense');
    await wait(0);
    expect(titles(root)).toHaveLength(3);
  });

  it('follows a change of items and of every word', async () => {
    const { element, root } = await mounted();
    element.setAttribute('items', JSON.stringify([{ id: 'a', title: 'Changed', kind: 'ok' }]));
    await wait(0);
    expect(titles(root)).toEqual(['Changed']);
    element.setAttribute('label', 'Alerts');
    element.setAttribute('dismiss-name', 'Close {title}');
    element.setAttribute('ok-name', 'Fine');
    await wait(0);
    expect(stack(root).getAttribute('aria-label')).toBe('Alerts');
    expect(buttons(root)[0]!.getAttribute('aria-label')).toBe('Close Changed');
    expect(rows(root)[0]!.querySelector('.c-vh')!.textContent).toBe('Fine: ');
    element.setAttribute('info-name', 'Info');
    element.setAttribute('warn-name', 'Care');
    element.setAttribute('items', items);
    await wait(0);
    expect(rows(root).map((row) => row.querySelector('.c-vh')!.textContent)).toEqual([
      'Fine: ',
      'Info: ',
      'Care: ',
    ]);
  });

  it('takes a dismissed notice off, tells the page and keeps it hidden while its id is listed', async () => {
    const { element, root, dismissed } = await mounted();
    buttons(root)[1]!.click();
    await wait(0);
    expect(dismissed).toEqual(['b']);
    expect(titles(root)).toEqual(['Saved', 'New comment', 'Older']);
    element.setAttribute('items', JSON.stringify([...list].reverse()));
    await wait(0);
    expect(titles(root)).not.toContain('Deployed');
    // without the id in the list the mark is dropped, so the page may show it again.
    element.setAttribute('items', JSON.stringify([list[0]]));
    await wait(0);
    element.setAttribute('items', items);
    await wait(0);
    expect(titles(root)).toContain('Deployed');
  });

  it('draws the light tone and the glass of the family', async () => {
    const { element, root } = await mounted({ items, tone: 'light' });
    expect(element.getAttribute('tone')).toBe('light');
    expect(rows(root)).toHaveLength(3);
    expect(source).toContain('glassCss');
  });
});

describe('the log (AC-02)', () => {
  it('exists before the first notice and announces a new one once', async () => {
    const { element, root } = await mounted({ items: '' });
    const log = stack(root);
    expect(log.getAttribute('aria-live')).toBe('polite');
    expect(rows(root)).toEqual([]);
    element.setAttribute('items', items);
    await wait(0);
    expect(stack(root)).toBe(log);
    expect(rows(root).every((row) => !row.hasAttribute('aria-live'))).toBe(true);
    // a row that leaves the stack and comes back is not announced again.
    element.setAttribute('max', '1');
    await wait(0);
    element.setAttribute('max', '3');
    await wait(0);
    expect(rows(root).map((row) => row.getAttribute('aria-live'))).toEqual([null, 'off', 'off']);
  });

  it('announces a notice again when its words change or its id comes back', async () => {
    const one = [list[0]!];
    const { element, root } = await mounted({ items: JSON.stringify(one) });
    const say = async (value: unknown) => {
      element.setAttribute('items', JSON.stringify(value));
      await wait(0);
    };
    await say([{ ...one[0], title: 'Upload failed', kind: 'warn' }]);
    expect(rows(root)[0]!.hasAttribute('aria-live')).toBe(false);
    element.setAttribute('dismiss-name', 'Close {title}');
    await wait(0);
    expect(rows(root)[0]!.getAttribute('aria-live')).toBe('off');
    await say([]);
    await say([{ ...one[0], title: 'Upload failed', kind: 'warn' }]);
    expect(rows(root)[0]!.hasAttribute('aria-live')).toBe(false);
  });

  it('frees a row that is drawn anew under the pointer', async () => {
    const { element, root, dismissed } = await mounted({
      items: JSON.stringify([list[0]]),
      duration: '5',
    });
    fire(rows(root)[0]!, 'pointerenter');
    element.setAttribute('items', JSON.stringify([{ ...list[0], body: 'Short.' }]));
    await wait(5000);
    expect(dismissed).toEqual(['a']);
  });

  it('asks the row before it runs out, and looks again while it is held', async () => {
    const { root, dismissed } = await mounted({ items: JSON.stringify([list[0]]), duration: '5' });
    const under = vi.spyOn(rows(root)[0]!, 'matches').mockReturnValue(true);
    await wait(7000);
    expect(dismissed).toEqual([]);
    under.mockReturnValue(false);
    await wait(1000);
    expect(dismissed).toEqual(['a']);
  });

  it('does not take the hover of a tap for a pointer on a screen with no hover', async () => {
    vi.stubGlobal('matchMedia', () => ({ matches: false }));
    const { root, dismissed } = await mounted({ items: JSON.stringify([list[0]]), duration: '5' });
    const asked = vi.spyOn(rows(root)[0]!, 'matches').mockReturnValue(false);
    await wait(5000);
    expect(asked).toHaveBeenCalledWith(':focus-within');
    expect(dismissed).toEqual(['a']);
  });

  it('keeps a notice with a duration longer than a timer holds', async () => {
    const { root } = await mounted({ items: JSON.stringify([list[0]]), duration: '9999999' });
    await wait(60_000);
    expect(rows(root)).toHaveLength(1);
  });

  it('lets nothing run out without duration', async () => {
    const { root, dismissed } = await mounted();
    await wait(3_600_000);
    expect(rows(root)).toHaveLength(3);
    expect(dismissed).toEqual([]);
  });

  it('runs a notice out after duration, at least five seconds', async () => {
    const { root, dismissed } = await mounted({ items: JSON.stringify([list[0]]), duration: '1' });
    await wait(4999);
    expect(rows(root)).toHaveLength(1);
    await wait(1);
    expect(dismissed).toEqual(['a']);
    expect(rows(root)).toEqual([]);
  });

  it('does not run out a row under the pointer or the focus, and keeps the time that was left', async () => {
    const { root, dismissed } = await mounted({ items: JSON.stringify([list[0]]), duration: '10' });
    await wait(6000);
    fire(rows(root)[0]!, 'pointerenter');
    await wait(60_000);
    expect(dismissed).toEqual([]);
    fire(rows(root)[0]!, 'focusin');
    fire(rows(root)[0]!, 'pointerleave');
    await wait(60_000);
    expect(dismissed).toEqual([]);
    fire(rows(root)[0]!, 'focusout');
    await wait(3999);
    expect(dismissed).toEqual([]);
    await wait(1);
    expect(dismissed).toEqual(['a']);
  });

  it('keeps the time of a notice whose words change', async () => {
    const one = [list[0]!];
    const { element, dismissed } = await mounted({ items: JSON.stringify(one), duration: '10' });
    await wait(6000);
    element.setAttribute('items', JSON.stringify([{ ...one[0], title: 'Changed' }]));
    await wait(4000);
    expect(dismissed).toEqual(['a']);
  });

  it('starts the time over when duration changes, and stops it when it is taken away', async () => {
    const { element, root, dismissed } = await mounted({
      items: JSON.stringify([list[0]]),
      duration: '10',
    });
    await wait(9000);
    element.setAttribute('duration', '20');
    await wait(19_000);
    expect(dismissed).toEqual([]);
    element.setAttribute('duration', '0');
    await wait(60_000);
    expect(rows(root)).toHaveLength(1);
  });

  it('times a row only while it shows, and forgets the hold of a row that left', async () => {
    const { element, root, dismissed } = await mounted({ items, duration: '5', max: '1' });
    fire(rows(root)[0]!, 'pointerenter');
    element.setAttribute('items', JSON.stringify(list.slice(1)));
    await wait(0);
    element.setAttribute('items', items);
    await wait(5000);
    expect(dismissed).toEqual(['a']);
  });

  it('holds one row while the others keep their time', async () => {
    const { root, dismissed } = await mounted({ items, duration: '10' });
    fire(rows(root)[0]!, 'pointerenter');
    fire(rows(root)[0]!, 'focusin');
    fire(rows(root)[1]!, 'pointerenter');
    fire(rows(root)[1]!, 'pointerleave');
    await wait(10_000);
    expect(dismissed).toEqual(['c', 'b']);
    // the row that came into view has its own time, and the held one stays.
    await wait(10_000);
    expect(dismissed).toEqual(['c', 'b', 'd']);
    expect(titles(root)).toEqual(['Saved']);
  });

  it('leaves no timer after the element is removed', async () => {
    const { element, dismissed } = await mounted({ items, duration: '5' });
    element.remove();
    await wait(60_000);
    expect(dismissed).toEqual([]);
    expect(vi.getTimerCount()).toBe(0);
  });
});

describe('the edges (AC-07)', () => {
  it('draws a notice with no title and names its button after the line', async () => {
    const { root } = await mounted({
      items: JSON.stringify([{ id: 'x', body: 'Only a line' }]),
    });
    expect(rows(root)[0]!.querySelector('.title')!.textContent).toBe('');
    expect(buttons(root)[0]!.getAttribute('aria-label')).toBe('Dismiss Only a line');
  });

  it('takes forty notices at once', async () => {
    const many = Array.from({ length: 40 }, (_, at) => ({ id: `n${at}`, title: `T${at}` }));
    const { root } = await mounted({ items: JSON.stringify(many) });
    expect(titles(root)).toEqual(['T0', 'T1', 'T2']);
  });

  it('moves the focus to a neighbour, and after the last to the stack', async () => {
    const { root } = await mounted({ items: JSON.stringify(list.slice(0, 2)) });
    buttons(root)[0]!.focus();
    buttons(root)[0]!.click();
    await wait(0);
    expect(root.activeElement).toBe(buttons(root)[0]);
    buttons(root)[0]!.click();
    await wait(0);
    expect(root.activeElement).toBe(stack(root));
    expect(rows(root)).toEqual([]);
  });

  it('shows nothing for items that are not a list, and keeps markup as text', async () => {
    const { element, root } = await mounted({ items: '<img src=x onerror=alert(1)>' });
    expect(rows(root)).toEqual([]);
    element.setAttribute('items', JSON.stringify([{ id: 'x', title: '<img src=x>' }]));
    await wait(0);
    expect(titles(root)).toEqual(['<img src=x>']);
    expect(root.querySelector('img')).toBeNull();
  });
});
