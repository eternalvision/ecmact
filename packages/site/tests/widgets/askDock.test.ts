import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineAskDock, readScopes, readSuggestions } from '@site/widgets/askDock';
import source from '@site/widgets/askDock.ts?raw';
import { glassTones } from '@site/widgets/glass';
import { mountWidget, stubFetch } from '@tests/widgets/helpers';
import { answerOnce, hang, NearObserver, settle, stubNear } from '@tests/widgets/network';

defineAskDock();

const index = [
  { title: 'Signals', hint: 'signal()', href: '/signals', scope: 'Docs' },
  { title: 'Computed values', hint: 'computed()', href: '/computed', scope: 'Docs' },
  { title: 'Effects', hint: 'effect()', href: 'javascript:alert(1)', scope: 'Docs' },
  { title: 'Sky feed', hint: '<sky-feed>', href: '/sky', scope: 'Widgets' },
];
const items = JSON.stringify(index);
const suggestions = JSON.stringify([
  { label: 'Explain signals', query: 'signal' },
  { label: 'Theme', query: 'theme' },
]);

const apple = 'Mozilla/5.0 (Macintosh; Intel Mac OS X)';
const linux = 'Mozilla/5.0 (X11; Linux x86_64)';

beforeEach(() => {
  vi.useFakeTimers();
  stubNear();
  NearObserver.near = true;
  vi.stubGlobal('navigator', { userAgent: linux });
});

afterEach(() => {
  document.body.replaceChildren();
  document.documentElement.lang = '';
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

/** Mounts the widget and collects its events. */
const mounted = async (attributes: Record<string, string> = {}) => {
  const events: [string, unknown][] = [];
  const keep = (event: CustomEvent) => events.push([event.type, event.detail]);
  const widget = await mountWidget('ask-dock', attributes, {
    search: keep,
    pick: keep,
    ask: keep,
  });
  return { ...widget, events };
};

const $ = <E extends Element = HTMLElement>(root: ShadowRoot, selector: string) =>
  root.querySelector<E>(selector)!;
const field = (root: ShadowRoot) => $<HTMLInputElement>(root, 'input');
const line = (root: ShadowRoot) => $(root, '.status > span').textContent;
const options = (root: ShadowRoot) => [...root.querySelectorAll('.results [role=option]')];
const results = (root: ShadowRoot) => $(root, '.results');
const trigger = (root: ShadowRoot) => $<HTMLButtonElement>(root, '.c-pick > button');
const scopeOptions = (root: ShadowRoot) => [...root.querySelectorAll<HTMLElement>('.c-pick li')];
const chips = (root: ShadowRoot) => [...root.querySelectorAll<HTMLButtonElement>('.chips button')];
const said = (root: ShadowRoot) =>
  [...root.querySelectorAll('[role=status]')].map((node) => node.textContent);

/** Types into the field as a visitor does. */
const type = async (root: ShadowRoot, text: string) => {
  const input = field(root);
  input.focus();
  input.value = text;
  input.dispatchEvent(new Event('input'));
  await vi.advanceTimersByTimeAsync(0);
};

const press = async (target: Element, key: string) => {
  const event = new KeyboardEvent('keydown', {
    key,
    bubbles: true,
    cancelable: true,
    composed: true,
  });
  target.dispatchEvent(event);
  await vi.advanceTimersByTimeAsync(0);
  return event;
};

const shortcut = async (target: EventTarget, init: KeyboardEventInit = {}) => {
  const event = new KeyboardEvent('keydown', {
    key: 'k',
    code: 'KeyK',
    ctrlKey: true,
    bubbles: true,
    cancelable: true,
    composed: true,
    ...init,
  });
  target.dispatchEvent(event);
  await vi.advanceTimersByTimeAsync(0);
  return event;
};

describe('the readers', () => {
  it('reads at most eight chips, and another shape as none', () => {
    expect(readSuggestions(suggestions)).toHaveLength(2);
    expect(readSuggestions('[{"label":" ","query":"a"},{"label":"b","query":1},{}]')).toEqual([]);
    ['', '{}', 'x', '7'].forEach((value) => expect(readSuggestions(value)).toEqual([]));
    const many = JSON.stringify(Array.from({ length: 2000 }, () => ({ label: 'a', query: 'a' })));
    expect(readSuggestions(many)).toHaveLength(8);
  });

  it('reads the names of the scopes', () => {
    expect(readScopes('["A", " ", 7, "B"]')).toEqual(['A', 'B']);
    ['', '{}', 'x', '7'].forEach((value) => expect(readScopes(value)).toEqual([]));
  });
});

describe('ask-dock', () => {
  it('draws the field, the chips, the clear button, the line and the picker (AC-01)', async () => {
    const { root } = await mounted({ items, suggestions, hint: 'Try "signal"', hotkey: 'k' });
    expect(chips(root).map((chip) => chip.textContent)).toEqual(['', 'Explain signals', 'Theme']);
    expect(chips(root)[0]!.getAttribute('aria-label')).toBe('Clear the search');
    expect(field(root).getAttribute('role')).toBe('combobox');
    expect(field(root).getAttribute('aria-label')).toBe('Search the docs');
    expect(field(root).placeholder).toBe('Search the docs');
    expect($(root, '.key').textContent).toBe('Ctrl K');
    expect($(root, '.key').getAttribute('aria-hidden')).toBe('true');
    expect(line(root)).toBe('Try "signal"');
    expect(trigger(root).getAttribute('aria-label')).toBe('Search in: Docs');
    expect($(root, '.dock').getAttribute('role')).toBe('search');
    expect($(root, '.dock').getAttribute('aria-label')).toBe('Search the docs');
    expect(results(root).hasAttribute('hidden')).toBe(true);
    expect(results(root).getAttribute('aria-label')).toBe('Results');
  });

  it('gives the field a target of 44 pixels without moving its text (C10)', async () => {
    const { root } = await mounted({ items });
    const { paddingTop, paddingBottom, marginTop, marginBottom } = getComputedStyle(field(root));
    expect([paddingTop, paddingBottom, marginTop, marginBottom]).toEqual([
      '10px',
      '10px',
      '-10px',
      '-10px',
    ]);
  });

  it('draws its own focus mark and keeps the hint of the active result readable (AC-08, A03)', async () => {
    const { root } = await mounted({ items });
    await type(root, 's');
    await press(field(root), 'ArrowDown');
    const kind = $(root, '.results [aria-selected=true] .kind');
    expect(getComputedStyle(kind).color).toBe(getComputedStyle(field(root)).color);
    // the shared focus rule of the controls weighs (0,3,0): the dock's own has to weigh more.
    const focus = [...root.adoptedStyleSheets]
      .flatMap((sheet) => [...sheet.cssRules])
      .map((made) => made.cssText)
      .filter((text) => text.includes(':focus-visible') && text.startsWith('.dock :is('));
    expect(focus).toHaveLength(1);
  });

  it('wraps a long name of a scope inside the dock (S07, AC-09)', async () => {
    const { root } = await mounted({ items, scopes: '["A very long name of a scope"]' });
    const button = getComputedStyle(trigger(root));
    expect([button.whiteSpace, button.overflowWrap]).toEqual(['normal', 'anywhere']);
    expect(getComputedStyle($(root, '.scope')).minWidth).toBe('0');
  });

  it('filters the chosen scope with no request and says how many (AC-02, AC-03)', async () => {
    const fetch = vi.fn();
    vi.stubGlobal('fetch', fetch);
    const { root, events } = await mounted({ items });
    await type(root, 's');
    expect(options(root).map((option) => option.textContent)).toEqual([
      'Signalssignal()',
      'Computed valuescomputed()',
      'Effectseffect()',
    ]);
    expect(line(root)).toBe('3 in Docs');
    expect(field(root).getAttribute('aria-expanded')).toBe('true');
    expect(said(root)).toContain('3 in Docs');
    expect(events).toEqual([['search', { query: 's', scope: 'Docs', count: 3 }]]);
    expect(fetch).not.toHaveBeenCalled();
  });

  it('keeps at most `max` results and follows a change of it', async () => {
    const { element, root } = await mounted({ items, max: '1' });
    await type(root, 's');
    expect(options(root)).toHaveLength(1);
    element.setAttribute('max', '2');
    await vi.advanceTimersByTimeAsync(0);
    expect(options(root)).toHaveLength(2);
    element.setAttribute('max', 'x');
    await vi.advanceTimersByTimeAsync(0);
    expect(options(root)).toHaveLength(3);
  });

  it('writes the query of a chip into the field and empties it by the clear button', async () => {
    const { root, events } = await mounted({ items, suggestions });
    chips(root)[1]!.click();
    await vi.advanceTimersByTimeAsync(0);
    expect(field(root).value).toBe('signal');
    expect(root.activeElement).toBe(field(root));
    expect(options(root)).toHaveLength(1);
    chips(root)[0]!.click();
    await vi.advanceTimersByTimeAsync(0);
    expect(field(root).value).toBe('');
    expect(results(root).hasAttribute('hidden')).toBe(true);
    expect(events.map(([, detail]) => (detail as { query: string }).query)).toEqual(['signal', '']);
  });

  it('chooses by Down, Up and Enter, sends pick and opens the address (AC-02, AC-03)', async () => {
    const assign = vi.spyOn(window.location, 'assign').mockImplementation(() => {});
    const { root, events } = await mounted({ items });
    await type(root, 's');
    await press(field(root), 'ArrowDown');
    expect(field(root).getAttribute('aria-activedescendant')).toBe(options(root)[0]!.id);
    await press(field(root), 'ArrowDown');
    await press(field(root), 'ArrowUp');
    await press(field(root), 'Enter');
    expect(events.at(-1)).toEqual(['pick', { title: 'Signals', href: '/signals', scope: 'Docs' }]);
    expect(assign).toHaveBeenCalledWith('/signals');
    expect(results(root).hasAttribute('hidden')).toBe(true);
  });

  it('opens nothing for a cancelled pick or an unsafe address', async () => {
    const assign = vi.spyOn(window.location, 'assign').mockImplementation(() => {});
    const { element, root } = await mounted({ items });
    await type(root, 'eff');
    (options(root)[0] as HTMLElement).click();
    expect(assign).not.toHaveBeenCalled();
    element.addEventListener('pick', (event) => event.preventDefault());
    await type(root, 'sig');
    (options(root)[0] as HTMLElement).click();
    expect(assign).not.toHaveBeenCalled();
  });

  it('closes the list by Escape and then clears the field', async () => {
    const { root } = await mounted({ items, hint: 'Try it' });
    await type(root, 's');
    await press(field(root), 'Escape');
    expect(results(root).hasAttribute('hidden')).toBe(true);
    expect(field(root).value).toBe('s');
    await press(field(root), 'Escape');
    expect(field(root).value).toBe('');
    expect(line(root)).toBe('Try it');
  });

  it('keeps the focus in the field while the list is pressed, and lets no press pick the list up', async () => {
    const { root } = await mounted({ items });
    await type(root, 's');
    const down = new MouseEvent('mousedown', { bubbles: true, cancelable: true });
    options(root)[0]!.dispatchEvent(down);
    expect(down.defaultPrevented).toBe(true);
    expect(results(root).getAttribute('tabindex')).toBe('-1');
  });

  it('opens the picker by Enter, Space or Down and returns the focus (C12)', async () => {
    const { root, events } = await mounted({ items });
    await type(root, 's');
    events.length = 0;
    await press(trigger(root), 'ArrowDown');
    const list = $(root, '.c-pick ul');
    expect(list.hidden).toBe(false);
    expect(list.getAttribute('aria-label')).toBe('Search in');
    expect(scopeOptions(root).map((option) => option.textContent)).toEqual(['Docs', 'Widgets']);
    await press(list, 'ArrowDown');
    await press(list, 'Enter');
    expect(root.activeElement).toBe(trigger(root));
    expect(trigger(root).textContent).toBe('Widgets');
    expect(events).toEqual([['search', { query: 's', scope: 'Widgets', count: 1 }]]);
    expect(line(root)).toBe('1 in Widgets');
  });

  it('takes its scopes from `scopes` and starts at `scope`, following both', async () => {
    const { element, root, events } = await mounted({
      items,
      scopes: '["Widgets", "Docs"]',
      scope: 'Docs',
    });
    expect(trigger(root).textContent).toBe('Docs');
    element.setAttribute('scope', 'Widgets');
    await vi.advanceTimersByTimeAsync(0);
    expect(trigger(root).textContent).toBe('Widgets');
    element.setAttribute('scope', 'nowhere');
    await vi.advanceTimersByTimeAsync(0);
    expect(trigger(root).textContent).toBe('Widgets');
    element.setAttribute('scopes', '[]');
    await vi.advanceTimersByTimeAsync(0);
    expect(trigger(root).textContent).toBe('Widgets');
    element.setAttribute('scope-name', 'Where');
    await vi.advanceTimersByTimeAsync(0);
    expect(trigger(root).getAttribute('aria-label')).toBe('Where: Widgets');
    expect(events).toEqual([]);
  });

  it('drops the listener of an open picker when it leaves', async () => {
    const remove = vi.spyOn(document, 'removeEventListener');
    const { element, root } = await mounted({ items });
    trigger(root).click();
    element.remove();
    await vi.advanceTimersByTimeAsync(0);
    expect(remove).toHaveBeenCalledWith('pointerdown', expect.any(Function));
  });

  it('promises nothing without `ask`: says nothing was found and Enter does nothing (AC-04)', async () => {
    const fetch = vi.fn();
    vi.stubGlobal('fetch', fetch);
    const { root, events } = await mounted({ items });
    await type(root, 'zzz');
    expect(line(root)).toBe('Nothing found');
    events.length = 0;
    const enter = await press(field(root), 'Enter');
    expect(enter.defaultPrevented).toBe(false);
    expect(events).toEqual([]);
    expect(fetch).not.toHaveBeenCalled();
  });

  it('offers to ask with `ask` and sends the query on Enter only (AC-04)', async () => {
    const fetch = vi.fn();
    vi.stubGlobal('fetch', fetch);
    const { element, root, events } = await mounted({ items, ask: '' });
    expect(field(root).placeholder).toBe('Search the docs or ask anything');
    await press(field(root), 'Enter');
    await type(root, 'zzz');
    expect(line(root)).toBe('Nothing yet, press Enter to ask');
    events.length = 0;
    await press(field(root), 'Enter');
    expect(events).toEqual([['ask', { query: 'zzz', scope: 'Docs' }]]);
    expect(fetch).not.toHaveBeenCalled();
    element.setAttribute('items', '');
    events.length = 0;
    await press(field(root), 'Enter');
    expect(events).toEqual([['ask', { query: 'zzz', scope: '' }]]);
    element.removeAttribute('ask');
    await vi.advanceTimersByTimeAsync(0);
    expect(field(root).placeholder).toBe('Search the docs');
    events.length = 0;
    await press(field(root), 'Enter');
    expect(events).toEqual([]);
  });

  it('keeps the field usable and says there is nothing to search (AC-06, E15)', async () => {
    for (const value of ['', '[]', '<b>x</b>', '7', '{}', '[1,2]']) {
      const { root } = await mounted({ items: value });
      await type(root, 'signal');
      expect(line(root), value).toBe('Nothing to search');
      expect(options(root), value).toHaveLength(0);
      expect($(root, '.c-pick').hidden, value).toBe(true);
      expect($(root, '.status').querySelector('button'), value).toBeNull();
      document.body.replaceChildren();
    }
    const many = JSON.stringify(
      Array.from({ length: 2000 }, (_, at) => ({ title: `t${at}`, href: '/a' })),
    );
    const { root } = await mounted({ items: many });
    await type(root, 't1');
    expect(line(root)).toBe('3 found');
    await type(root, ' ');
    expect(line(root)).toBe('');
    await type(root, 'q'.repeat(2000));
    expect(line(root)).toBe('Nothing found');
  });

  it('asks src when near, and on a failure says so with a retry (B08)', async () => {
    const mock = stubFetch(() => 500);
    NearObserver.near = false;
    const { root } = await mounted({ src: '/index.json' });
    expect(mock).not.toHaveBeenCalled();
    expect(line(root)).toBe('');
    await type(root, 's');
    expect(line(root)).toBe('');
    NearObserver.say(true);
    await settle();
    expect(line(root)).toBe('Live data is unavailable');
    expect(said(root)).toContain('Live data is unavailable');
    stubFetch(() => index);
    const retry = $<HTMLButtonElement>(root, '.status button');
    expect(retry.textContent).toBeTruthy();
    retry.click();
    expect(root.activeElement).toBe(field(root));
    await settle();
    expect(line(root)).toBe('3 in Docs');
    expect($(root, '.status').querySelector('button')).toBeNull();
  });

  it('moves the focus into the field by the shortcut, Command on Apple and Control elsewhere (AC-05)', async () => {
    vi.stubGlobal('navigator', { userAgent: apple });
    const { root, element } = await mounted({ items, hotkey: 'k' });
    expect($(root, '.key').textContent).toBe('⌘K');
    expect((await shortcut(document)).defaultPrevented).toBe(false);
    expect((await shortcut(document, { ctrlKey: false, metaKey: true })).defaultPrevented).toBe(
      true,
    );
    expect(root.activeElement).toBe(field(root));
    element.remove();
    await vi.advanceTimersByTimeAsync(0);
    expect((await shortcut(document, { ctrlKey: false, metaKey: true })).defaultPrevented).toBe(
      false,
    );
  });

  it('listens to no key of the page without `hotkey`, or with one that is no letter', async () => {
    const add = vi.spyOn(document, 'addEventListener');
    const one = await mounted({ items });
    const two = await mounted({ items, hotkey: 'F1' });
    expect(one.root.querySelector('.key')).toBeNull();
    expect(two.root.querySelector('.key')).toBeNull();
    expect((await shortcut(document)).defaultPrevented).toBe(false);
    expect(add.mock.calls.filter(([type]) => type === 'keydown')).toEqual([]);
  });

  it('answers one shortcut by the first dock in the document, and not while typing elsewhere (E15)', async () => {
    const outside = document.createElement('div');
    outside.innerHTML =
      '<input><textarea></textarea><select></select><div contenteditable="true"></div><input type="checkbox">';
    const two = await mounted({ items, hotkey: 'k' });
    const one = await mounted({ items, hotkey: 'k' });
    two.element.before(one.element);
    await vi.advanceTimersByTimeAsync(0);
    const three = await mounted({ items, hotkey: 'k' });
    await shortcut(document.body);
    expect(document.activeElement).not.toBe(three.element);
    await shortcut(document.body);
    expect(one.root.activeElement).toBe(field(one.root));
    expect(document.activeElement).toBe(one.element);
    document.body.append(outside);
    const [input, area, select, editable, box] = [...outside.children] as HTMLElement[];
    Object.defineProperty(editable, 'isContentEditable', { value: true });
    for (const typing of [input!, area!, select!, editable!]) {
      expect((await shortcut(typing)).defaultPrevented, typing.localName).toBe(false);
    }
    expect((await shortcut(box!)).defaultPrevented).toBe(true);
    expect((await shortcut(field(two.root))).defaultPrevented).toBe(false);
    expect((await shortcut(field(one.root))).defaultPrevented).toBe(true);
  });

  it('keeps the words of the page and follows a change of each', async () => {
    const { element, root } = await mounted({ items, suggestions });
    const set = async (name: string, value: string) => {
      element.setAttribute(name, value);
      await vi.advanceTimersByTimeAsync(0);
    };
    await set('placeholder', 'Find');
    expect(field(root).placeholder).toBe('Find');
    await set('ask', '');
    await set('ask-placeholder', 'Ask');
    expect(field(root).placeholder).toBe('Ask');
    await set('field-name', 'Field');
    expect(field(root).getAttribute('aria-label')).toBe('Field');
    await set('results-name', 'Found');
    expect(results(root).getAttribute('aria-label')).toBe('Found');
    await set('clear-name', 'Wipe');
    expect(chips(root)[0]!.getAttribute('aria-label')).toBe('Wipe');
    await set('hint', 'Look');
    expect(line(root)).toBe('Look');
    await set('count-text', '{n} hit|{n} hits');
    await type(root, 's');
    expect(line(root)).toBe('3 hits');
    await set('ask-text', 'Enter asks');
    await type(root, 'zzz');
    expect(line(root)).toBe('Enter asks');
    element.removeAttribute('ask');
    await set('none-text', 'No');
    expect(line(root)).toBe('No');
    await set('empty-text', 'Void');
    await set('items', '[]');
    expect(line(root)).toBe('Void');
    await set('unavailable-text', 'Gone');
    await set('retry-label', 'Again');
    stubFetch(() => 500);
    await set('items', '');
    await set('src', '/index.json');
    await settle();
    expect(line(root)).toBe('Gone');
    expect($(root, '.status button').textContent).toBe('Again');
  });

  it('keeps markup of the index as text', async () => {
    const { root } = await mounted({
      items: JSON.stringify([{ title: '<img src=x>', hint: '<b>y</b>', href: '/a' }]),
    });
    await type(root, '<');
    expect(root.querySelector('img')).toBeNull();
    expect(options(root)[0]!.textContent).toBe('<img src=x><b>y</b>');
  });

  it('answers each letter by its own first drawn dock (E15)', async () => {
    const first = await mounted({ items, hotkey: 'k' });
    const other = await mounted({ items, hotkey: 'J' });
    await shortcut(document, { key: 'j', code: 'KeyJ' });
    expect(other.root.activeElement).toBe(field(other.root));
    await shortcut(document);
    expect(first.root.activeElement).toBe(field(first.root));

    const second = await mounted({ items, hotkey: 'K' });
    first.element.style.display = 'none';
    await shortcut(document);
    expect(second.root.activeElement).toBe(field(second.root));
    second.element.parentElement!.style.display = 'none';
    expect((await shortcut(document)).defaultPrevented).toBe(false);
    second.element.parentElement!.style.display = '';
  });

  it('drops the listener of an open picker over an index from src when it leaves', async () => {
    stubFetch(() => index);
    const add = vi.spyOn(document, 'addEventListener');
    const remove = vi.spyOn(document, 'removeEventListener');
    const { element, root } = await mounted({ src: '/index.json' });
    await settle();
    trigger(root).click();
    const listener = add.mock.calls.find(([name]) => name === 'pointerdown')![1];
    element.remove();
    await vi.advanceTimersByTimeAsync(0);
    expect(remove).toHaveBeenCalledWith('pointerdown', listener);
  });

  it('opens the results again by a press in the field and says the count of a new scope (C11)', async () => {
    const { root } = await mounted({ items });
    await type(root, 's');
    field(root).blur();
    await vi.advanceTimersByTimeAsync(0);
    expect((results(root) as HTMLElement).hidden).toBe(true);
    trigger(root).click();
    scopeOptions(root)[1]!.click();
    await vi.advanceTimersByTimeAsync(200);
    expect(said(root)).toContain('1 in Widgets');
    field(root).click();
    await vi.advanceTimersByTimeAsync(0);
    expect((results(root) as HTMLElement).hidden).toBe(false);
    await type(root, 'zzz');
    field(root).blur();
    await vi.advanceTimersByTimeAsync(0);
    field(root).click();
    await vi.advanceTimersByTimeAsync(0);
    expect(field(root).getAttribute('aria-expanded')).toBe('false');
    expect(said(root).join('')).not.toContain('Nothing found');
  });

  it('asks nothing and counts nothing while the index is on its way, and reports when it arrives', async () => {
    let answer!: (response: Response) => void;
    vi.stubGlobal(
      'fetch',
      vi.fn(() => new Promise<Response>((resolve) => (answer = resolve))),
    );
    const { root, events } = await mounted({ src: '/index.json', ask: '' });
    await type(root, 'signal');
    await press(field(root), 'Enter');
    expect(events).toEqual([]);
    answer(Response.json(index));
    await settle();
    expect(events).toEqual([['search', { query: 'signal', scope: 'Docs', count: 1 }]]);
  });

  it('keeps the chosen scope over new items and takes it back when `scope` changes', async () => {
    const { element, root } = await mounted({ items });
    trigger(root).click();
    scopeOptions(root)[1]!.click();
    element.setAttribute('items', JSON.stringify([...index, index[0]!]));
    await vi.advanceTimersByTimeAsync(0);
    expect(trigger(root).textContent).toBe('Widgets');
    element.setAttribute('scope', 'Docs');
    await vi.advanceTimersByTimeAsync(0);
    expect(trigger(root).textContent).toBe('Docs');
  });

  it('keeps at most twenty scopes and twenty results', async () => {
    const many = Array.from({ length: 50 }, (_, at) => ({
      title: `Entry ${at}`,
      href: '/a',
      scope: `Part ${at}`,
    }));
    const byEntries = await mounted({ items: JSON.stringify(many) });
    expect(scopeOptions(byEntries.root)).toHaveLength(20);
    expect(readScopes(JSON.stringify(many.map(({ scope }) => scope)))).toHaveLength(20);
    const flat = JSON.stringify(many.map(({ title, href }) => ({ title, href })));
    const { root } = await mounted({ items: flat, max: '1000' });
    await type(root, 'entry');
    expect(options(root)).toHaveLength(20);
  });

  it('says the count without a scope when the index names none, and hides the picker', async () => {
    const { element, root } = await mounted({
      items: JSON.stringify([{ title: 'Signals', href: '/a' }]),
    });
    await type(root, 'sig');
    expect(line(root)).toBe('1 found');
    expect($(root, '.c-pick').hidden).toBe(true);
    element.setAttribute('count-all-text', '{n} hits');
    await vi.advanceTimersByTimeAsync(0);
    expect(line(root)).toBe('1 hits');
  });

  it('says a failed address once', async () => {
    stubFetch(() => new Response('', { status: 500 }));
    const { root } = await mounted({ src: '/index.json' });
    await settle();
    await type(root, 's');
    expect(said(root).filter((text) => text !== '')).toHaveLength(1);
  });

  it('asks nothing when it leaves before it was near', async () => {
    NearObserver.near = false;
    const fetch = vi.fn();
    vi.stubGlobal('fetch', fetch);
    const { element } = await mounted({ src: '/index.json' });
    element.remove();
    await vi.advanceTimersByTimeAsync(0);
    NearObserver.say(true);
    await settle();
    expect(fetch).not.toHaveBeenCalled();
  });

  it('aborts a request that runs when it leaves and keeps no timer', async () => {
    const mock = answerOnce(hang);
    const { element } = await mounted({ src: '/index.json' });
    await settle();
    const { signal } = mock.mock.calls[0]![1]!;
    expect(signal!.aborted).toBe(false);
    element.remove();
    await vi.advanceTimersByTimeAsync(0);
    expect(signal!.aborted).toBe(true);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('keeps a keyboard-active result clear of the chips and a plain arrow for old engines', async () => {
    const { root } = await mounted({ items });
    const sheet = root.adoptedStyleSheets
      .flatMap((one) => [...one.cssRules].map((rule) => rule.cssText))
      .concat([...root.querySelectorAll('style')].map((style) => style.textContent!))
      .join('\n');
    expect(getComputedStyle(results(root)).getPropertyValue('scroll-padding-block-end')).toBe(
      '24px',
    );
    expect(sheet).toContain('prefers-reduced-transparency');
    expect(sheet).toMatch(
      /\.chips \.gbtn, \.results \.c-opt, \.c-pick \.c-opt \{[^}]*backdrop-filter: none/,
    );
    // happy-dom drops a `content` with alternative text, so the plain one is read from the source.
    expect(source).toMatch(/content: '▼'; content: '▼' \/ ''/);
    expect(source).toMatch(/content: '▲'; content: '▲' \/ ''/);
  });

  it('keeps the active place of an open picker on an option when the options shrink', async () => {
    const scopes = (names: string[]) => JSON.stringify(names);
    const { element, root } = await mounted({
      items,
      scopes: scopes(['Docs', 'Widgets', 'Extra']),
    });
    trigger(root).click();
    await vi.advanceTimersByTimeAsync(0);
    const list = $(root, '.c-pick [role=listbox]');
    await press(list, 'End');
    element.setAttribute('scopes', scopes(['Docs', 'Widgets']));
    await vi.advanceTimersByTimeAsync(0);
    expect(list.getAttribute('aria-activedescendant')).toBe(scopeOptions(root)[1]!.id);
    await press(list, 'Enter');
    expect(trigger(root).textContent).toBe('Widgets');
  });

  it('closes an open picker whose options are gone, for good', async () => {
    const { element, root } = await mounted({ items });
    trigger(root).click();
    await vi.advanceTimersByTimeAsync(0);
    element.setAttribute('items', '[]');
    await vi.advanceTimersByTimeAsync(0);
    element.setAttribute('items', items);
    await vi.advanceTimersByTimeAsync(0);
    expect($(root, '.c-pick [role=listbox]').hidden).toBe(true);
  });

  it('drops the count said after a choice of scope on the next focus', async () => {
    const { root } = await mounted({ items });
    await type(root, 's');
    // the second region is the widget's own; the first is the one of the field.
    const spoken = () => [...root.querySelectorAll('.c-vh[role=status]')].at(-1)!.textContent;
    const choose = async (at: number) => {
      field(root).blur();
      trigger(root).click();
      scopeOptions(root)[at]!.click();
      await vi.advanceTimersByTimeAsync(1000);
    };
    await choose(1);
    expect(spoken()).not.toBe('');
    field(root).focus();
    await vi.advanceTimersByTimeAsync(1000);
    expect(spoken()).toBe('');
    await choose(0);
    expect(spoken()).not.toBe('');
    await type(root, 'zzz');
    await vi.advanceTimersByTimeAsync(1000);
    expect(spoken()).toBe('');
  });

  it('draws in the dark tone by default', async () => {
    const { element } = await mounted({ items });
    const ink = () => getComputedStyle(element).getPropertyValue('--glass-ink');
    expect(ink()).toBe(glassTones.dark.ink);
    element.setAttribute('tone', 'light');
    expect(ink()).toBe(glassTones.light.ink);
  });
});
