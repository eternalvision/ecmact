import { beforeEach, describe, expect, it } from 'vitest';
import { createConsole, maxMessages, maxText } from '@play/console';
import { messages, type Locale } from '@play/messages';

let host: HTMLElement;
let locale: Locale;

beforeEach(() => {
  document.body.innerHTML = '<div id="host"></div>';
  host = document.getElementById('host') as HTMLElement;
  locale = 'en';
});

/**
 * Opens a console of the document in `locale`.
 *
 * @returns The console.
 */
const open = () => createConsole(document, host, () => messages[locale]);

/**
 * Reads the lines of the console.
 *
 * @returns The text of each line.
 */
const lines = (): string[] =>
  [...host.querySelectorAll('.lines li')].map((line) => line.textContent ?? '');

describe('createConsole (P05)', () => {
  it('shows a message as text with its level and the line it names', () => {
    const view = open();

    view.add('log', '{"a":1}');
    view.add('error', 'Error: x', 3);

    expect(lines()).toEqual(['{"a":1}', 'Error: x (line 3)']);
    expect(
      [...host.querySelectorAll('.lines li')].map((line) => line.getAttribute('data-level')),
    ).toEqual(['log', 'error']);
    expect(host.querySelector('.count')?.textContent).toBe('2 messages');
  });

  it('keeps the list role, wraps it in the log and names a warning and an error in the language', () => {
    const view = open();
    view.add('warn', 'w');
    view.add('log', 'l');
    view.add('error', 'e');

    expect(host.querySelector('[role="log"] > ol')).not.toBeNull();
    expect(host.querySelector('ol')?.getAttribute('role')).toBeNull();
    const labels = [...host.querySelectorAll<HTMLElement>('.lines li')].map((i) => i.dataset.label);
    expect(labels).toEqual(['Warning', undefined, 'Error']);
    locale = 'ru';
    view.relabel();
    expect(host.querySelector<HTMLElement>('.lines li')?.dataset.label).toBe('Предупреждение');
  });

  it('renders markup as characters and never as elements (H08)', () => {
    const view = open();

    view.add('log', '<img src=x onerror=alert(1)>');

    expect(host.querySelector('.lines img')).toBeNull();
    expect(lines()).toEqual(['<img src=x onerror=alert(1)>']);
  });

  it('cuts a long value at the cap and says so', () => {
    const view = open();

    view.add('log', 'a'.repeat(maxText + 50));

    expect(lines()[0]).toBe(`${'a'.repeat(maxText)}…`);
    view.add('log', 'b'.repeat(maxText));
    expect(lines()[1]).toBe('b'.repeat(maxText));
  });

  it('shows 500 lines of 1 000 messages, then "and 500 more", and counts all of them', () => {
    const view = open();

    for (let index = 0; index < 1000; index += 1) view.add('log', String(index));

    expect(host.querySelectorAll('.lines li.line')).toHaveLength(maxMessages);
    expect(host.querySelector('.lines li.more')?.textContent).toBe('and 500 more');
    expect(host.querySelector('.count')?.textContent).toBe('1000 messages');
    expect(view.count()).toBe(1000);
  });

  it('clears on the button and on the call, and starts counting again', () => {
    const view = open();
    for (let index = 0; index < 501; index += 1) view.add('log', 'x');

    host.querySelector<HTMLButtonElement>('button')?.click();

    expect(lines()).toEqual([]);
    expect(host.querySelector('.count')?.textContent).toBe('0 messages');
    view.add('log', 'one');
    expect(host.querySelector('.count')?.textContent).toBe('1 message');
    view.clear();
    expect(lines()).toEqual([]);
  });

  it('writes its labels again in the language in use', () => {
    const view = open();
    view.add('error', 'boom', 2);
    for (let index = 0; index < maxMessages; index += 1) view.add('log', 'x');

    locale = 'ru';
    view.relabel();

    expect(host.querySelector('button')?.textContent).toBe('Очистить');
    expect(host.querySelector('.count')?.textContent).toBe('501 сообщение');
    expect(lines()[0]).toBe('boom (строка 2)');
    expect(host.querySelector('.lines li.more')?.textContent).toBe('и ещё 1');
  });
});
