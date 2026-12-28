import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { definePhotoStack, readIndex, titleOfPicture } from '@site/widgets/photoStack';
import { mountWidget } from '@tests/widgets/helpers';

definePhotoStack();

/** Replaces `fetch` with a function that fails the test (B01): the widget contacts nothing. */
const noFetch = vi.fn(() => {
  throw new Error('photo-stack must not use the network');
});

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal('fetch', noFetch);
  vi.stubGlobal('FontFace', undefined);
});

afterEach(() => {
  expect(noFetch).not.toHaveBeenCalled();
  document.body.replaceChildren();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

/** Makes a picture of the host page. */
const picture = (title?: string, alt?: string) => {
  const image = document.createElement('img');
  image.slot = 'photo';
  if (title !== undefined) image.dataset.title = title;
  if (alt !== undefined) image.alt = alt;
  return image;
};

/** Mounts the stack around these pictures. */
const mountWith = async (
  pictures: Element[],
  attributes: Record<string, string> = {},
  change?: (event: CustomEvent) => void,
) => {
  const element = document.createElement('photo-stack');
  Object.entries(attributes).forEach(([key, value]) => element.setAttribute(key, value));
  if (change) element.addEventListener('change', change as EventListener);
  element.append(...pictures);
  document.body.append(element);
  await vi.advanceTimersByTimeAsync(0);
  const root = element.shadowRoot as ShadowRoot;
  return { element, root };
};

/** Reads the parts of a mounted stack. */
const parts = (root: ShadowRoot) => {
  const buttons = () => [...root.querySelectorAll('button')];
  return {
    title: () => root.querySelector('.title')?.textContent,
    note: () => root.querySelector('.ed-note')?.textContent?.replaceAll('\u200E', ''),
    status: () => root.querySelector('[role=status]')?.textContent,
    fields: () => [...root.querySelectorAll<HTMLElement>('.field')],
    back: () => buttons()[0] as HTMLButtonElement,
    on: () => buttons()[1] as HTMLButtonElement,
  };
};

/** Presses and waits. */
const press = async (button: HTMLButtonElement) => {
  button.click();
  await vi.advanceTimersByTimeAsync(0);
};

/** The places of the pictures. */
const places = (pictures: Element[]) =>
  pictures.map((item) => item.getAttribute('data-photo-place'));

describe('without pictures (AC-03)', () => {
  it('shows three colour fields and says that they are placeholders', async () => {
    const { root } = await mountWidget('photo-stack');
    const { title, note, fields } = parts(root);
    expect(fields()).toHaveLength(3);
    expect(fields().every((field) => field.getAttribute('aria-hidden') === 'true')).toBe(true);
    expect(places(fields())).toEqual(['0', '1', '2']);
    expect(title()).toBe('Cottage');
    expect(note()).toBe('1 / 3 · photos are colour placeholders');
  });

  it('keeps the count and the arrows in order on a right-to-left page', async () => {
    const { root } = await mountWidget('photo-stack');
    expect(root.querySelector('.ed-note')?.textContent).toMatch(/^\u200E1 \/ 3\u200E · /);
    const rows = [...(root.adoptedStyleSheets[0]?.cssRules ?? [])].map((rule) => rule.cssText);
    expect(rows.filter((rule) => rule.startsWith('.c-prev')).join()).toContain('direction: ltr');
  });

  it('steps the fields around', async () => {
    const { root } = await mountWidget('photo-stack');
    const { title, on, back, status, fields } = parts(root);
    await press(on());
    expect(title()).toBe('Coast');
    expect(places(fields())).toEqual(['2', '0', '1']);
    expect(status()).toBe('Coast, 2 / 3');
    await press(back());
    await press(back());
    expect(title()).toBe('Cliffs');
  });

  it('follows its words', async () => {
    const { root } = await mountWidget('photo-stack', {
      label: 'Views',
      'count-text': '{n} of {total}',
      'placeholder-text': 'no pictures',
      'prev-name': 'Back',
      'next-name': 'On',
    });
    const { back, on, note } = parts(root);
    expect(root.querySelector('[role=group]')?.getAttribute('aria-label')).toBe('Views');
    expect(back().getAttribute('aria-label')).toBe('Back');
    expect(on().getAttribute('aria-label')).toBe('On');
    expect(note()).toBe('1 of 3 · no pictures');
  });
});

describe('with pictures (AC-02)', () => {
  it('leaves them in the host page and marks their places (B05)', async () => {
    const pictures = [picture('A'), picture('B'), picture('C'), picture('D'), picture('E')];
    const { element, root } = await mountWith(pictures);
    expect(root.querySelectorAll('img')).toHaveLength(0);
    expect(pictures.every((item) => item.parentElement === element)).toBe(true);
    expect(places(pictures)).toEqual(['0', '1', '2', 'rest', 'rest']);
    expect(parts(root).fields()).toHaveLength(0);
    expect(parts(root).title()).toBe('A');
    expect(parts(root).note()).toBe('1 / 5');
  });

  it('steps with the buttons, wraps around and sends change with the index', async () => {
    const change = vi.fn();
    const pictures = [picture('A'), picture('B'), picture('C')];
    const { root } = await mountWith(pictures, {}, change);
    const { on, back, title, status } = parts(root);
    await press(back());
    expect(title()).toBe('C');
    expect(places(pictures)).toEqual(['1', '2', '0']);
    expect(status()).toBe('C, 3 / 3');
    await press(on());
    expect(title()).toBe('A');
    expect(change.mock.calls.map((call) => (call[0] as CustomEvent).detail)).toEqual([
      { index: 2 },
      { index: 0 },
    ]);
  });

  it('takes its marks off the pictures when it is removed', async () => {
    const pictures = [picture('A'), picture('B')];
    const { element } = await mountWith(pictures);
    element.remove();
    await vi.advanceTimersByTimeAsync(0);
    expect(places(pictures)).toEqual([null, null]);
  });

  it('gives the focus of a picture that goes out of sight to the one on top', async () => {
    const pictures = ['A', 'B', 'C', 'D'].map((title) => picture(title));
    pictures.forEach((item) => (item.tabIndex = 0));
    const { root } = await mountWith(pictures);
    pictures[0]?.focus();
    await press(parts(root).on());
    expect(document.activeElement).toBe(pictures[1]);
  });

  it('sees the focus of a control inside a picture', async () => {
    const pictures = ['A', 'B', 'C', 'D'].map((title) => {
      const figure = document.createElement('figure');
      figure.dataset.title = title;
      figure.slot = 'photo';
      figure.append(document.createElement('button'));
      return figure;
    });
    pictures.forEach((item) => ((item.firstChild as HTMLElement).tabIndex = 0));
    vi.spyOn(pictures[1] as HTMLElement, 'focus').mockImplementation(() => {});
    const { root } = await mountWith(pictures);
    (pictures[0]?.firstChild as HTMLElement).focus();
    expect(document.activeElement).toBe(pictures[0]?.firstChild);
    await press(parts(root).on());
    expect(root.activeElement).toBe(parts(root).on());
  });

  it('gives it to the next button where the one on top takes none', async () => {
    const pictures = ['A', 'B', 'C', 'D'].map((title) => picture(title));
    (pictures[0] as HTMLElement).tabIndex = 0;
    // happy-dom focuses any element; in a browser a picture with no tabindex takes no focus.
    vi.spyOn(pictures[1] as HTMLElement, 'focus').mockImplementation(() => {});
    const { root } = await mountWith(pictures);
    pictures[0]?.focus();
    await press(parts(root).on());
    expect(root.activeElement).toBe(parts(root).on());
  });

  it.each(['altKey', 'ctrlKey', 'metaKey'])(
    'leaves an arrow with %s to the browser',
    async (held) => {
      const { root } = await mountWith([picture('A'), picture('B')]);
      const event = new KeyboardEvent('keydown', {
        key: 'ArrowRight',
        bubbles: true,
        cancelable: true,
        [held]: true,
      });
      root.querySelector('.stage')?.dispatchEvent(event);
      await vi.advanceTimersByTimeAsync(0);
      expect(event.defaultPrevented).toBe(false);
      expect(parts(root).title()).toBe('A');
    },
  );

  it('keeps the same three fields, so that they can move', async () => {
    const { root } = await mountWidget('photo-stack');
    const before = parts(root).fields();
    await press(parts(root).on());
    parts(root)
      .fields()
      .forEach((field, at) => expect(field).toBe(before[at]));
  });

  it('steps with the arrows from the buttons and from a picture that takes the focus', async () => {
    const pictures = [picture('A'), picture('B'), picture('C')];
    const { root } = await mountWith(pictures);
    const { on, title } = parts(root);
    /** Presses a key on a node. */
    const key = async (node: Element, name: string) => {
      const event = new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true });
      node.dispatchEvent(event);
      await vi.advanceTimersByTimeAsync(0);
      return event;
    };
    expect((await key(on(), 'ArrowRight')).defaultPrevented).toBe(true);
    expect(title()).toBe('B');
    const stage = root.querySelector('.stage') as HTMLElement;
    await key(stage, 'ArrowLeft');
    expect(title()).toBe('A');
    await key(stage, 'ArrowRight');
    expect(title()).toBe('B');
    expect((await key(stage, 'ArrowDown')).defaultPrevented).toBe(false);
    expect(title()).toBe('B');
  });

  it('follows the attribute index, held to the stack, and sends nothing for it (AC-05)', async () => {
    const change = vi.fn();
    const pictures = [picture('A'), picture('B'), picture('C')];
    const { element, root } = await mountWith(pictures, { index: '40' }, change);
    expect(parts(root).title()).toBe('C');
    element.setAttribute('index', '1');
    await vi.advanceTimersByTimeAsync(0);
    expect(parts(root).title()).toBe('B');
    element.setAttribute('index', '-2');
    await vi.advanceTimersByTimeAsync(0);
    expect(parts(root).title()).toBe('A');
    expect(change).not.toHaveBeenCalled();
  });

  it('takes pictures that arrive later and keeps the asked index', async () => {
    const { element, root } = await mountWith([], { index: '4' });
    expect(parts(root).title()).toBe('Cliffs');
    const pictures = Array.from({ length: 6 }, (_, at) => picture(`P${at}`));
    element.append(...pictures);
    root.querySelector('slot')?.dispatchEvent(new Event('slotchange'));
    await vi.advanceTimersByTimeAsync(0);
    expect(parts(root).title()).toBe('P4');
    expect(parts(root).fields()).toHaveLength(0);
    pictures.forEach((item) => item.remove());
    root.querySelector('slot')?.dispatchEvent(new Event('slotchange'));
    await vi.advanceTimersByTimeAsync(0);
    expect(places(pictures)).toEqual(pictures.map(() => null));
    expect(parts(root).fields()).toHaveLength(3);
  });

  it('holds one picture still and forty apart (AC-05)', async () => {
    const one = await mountWith([picture('A')]);
    await press(parts(one.root).on());
    expect(parts(one.root).note()).toBe('1 / 1');
    expect(parts(one.root).status()).toBe('');
    document.body.replaceChildren();
    const forty = Array.from({ length: 40 }, (_, at) => picture(`P${at}`));
    const { root } = await mountWith(forty);
    await press(parts(root).back());
    expect(parts(root).note()).toBe('40 / 40');
    expect(places(forty).filter((place) => place !== 'rest')).toHaveLength(3);
  });

  it('announces a picture without alternative text by its place only (AC-04)', async () => {
    const { root } = await mountWith([picture(), picture()]);
    await press(parts(root).on());
    expect(parts(root).title()).toBe('');
    expect(parts(root).status()).toBe('2 / 2');
  });
});

describe('the reading of attributes', () => {
  it.each([
    ['', 0],
    ['abc', 0],
    ['1.5', 0],
    ['-1', 0],
    ['7', 7],
  ])('reads the index %j as %i', (value, index) => {
    expect(readIndex(value)).toBe(index);
  });

  it('takes the title from data-title, the alternative text or the label', () => {
    expect(titleOfPicture(picture('  T ', 'alt'))).toBe('T');
    expect(titleOfPicture(picture(undefined, 'alt'))).toBe('alt');
    const labelled = document.createElement('div');
    labelled.setAttribute('aria-label', 'label');
    expect(titleOfPicture(labelled)).toBe('label');
  });

  it('draws markup in a title as text', async () => {
    const { root } = await mountWith([picture('<b>x</b>')]);
    expect(root.querySelector('b')).toBeNull();
    expect(parts(root).title()).toBe('<b>x</b>');
  });
});

describe('the look (W-2, AC-04)', () => {
  it('reads the custom properties', async () => {
    const { root } = await mountWidget('photo-stack');
    const css = [...(root.adoptedStyleSheets[0]?.cssRules ?? [])]
      .map((rule) => rule.cssText)
      .join('\n');
    ['--w-bg', '--w-fg', '--w-font', '--w-display', '--w-radius'].forEach((name) =>
      expect(css).toContain(`var(${name}`),
    );
  });
});
