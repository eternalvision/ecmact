import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Fan, Slot } from '@site/ui/fan';

afterEach(() => {
  document.body.replaceChildren();
});

const six = ['uptime-bar', 'team-clock', 'repo-pulse', 'read-meter', 'local-price', 'price-toggle'];

describe('Slot', () => {
  it('is a card and, under it, the name of its tag as a link to its entry (D156)', () => {
    const slot = Slot('repo-pulse', 2);
    expect([...slot.children].map((child) => child.className)).toEqual(['deck-card', 'deck-name']);
    const link = slot.querySelector('a')!;
    expect(link.textContent).toBe('repo-pulse');
    expect(link.getAttribute('href')).toBe('#repo-pulse');
    expect(slot.querySelector('.deck-card')?.firstElementChild?.localName).toBe('repo-pulse');
  });

  it('writes the tag on the element, for the box of a widget that is not defined (PL17)', () => {
    expect(Slot('repo-pulse', 0).querySelector('repo-pulse')?.getAttribute('data-tag')).toBe(
      'repo-pulse',
    );
  });

  it('keeps its place in the fan, which the stylesheet reads to tilt the card', () => {
    expect(Slot('a-b', 3).style.getPropertyValue('--i')).toBe('3');
  });

  it('takes the element it is given', () => {
    const element = document.createElement('div');
    const slot = Slot('a-b', 0, element);
    expect(slot.querySelector('.deck-card')?.firstElementChild).toBe(element);
    expect(element.getAttribute('data-tag')).toBe('a-b');
  });

  it('makes no Tab stop of its own for the card: the only focusable thing is the link', () => {
    const slot = Slot('a-b', 0);
    expect(slot.querySelectorAll('[tabindex]')).toHaveLength(0);
    expect(slot.querySelectorAll('a[href]')).toHaveLength(1);
  });
});

describe('Fan', () => {
  it('is a named list with one slot and one link for each tag, in order', () => {
    const fan = Fan(six, 'Widgets');
    document.body.append(fan);
    expect(fan.getAttribute('role')).toBe('list');
    expect(fan.getAttribute('aria-label')).toBe('Widgets');
    expect(fan.style.getPropertyValue('--count')).toBe('6');
    expect([...fan.querySelectorAll('li > a')].map((link) => link.getAttribute('href'))).toEqual(
      six.map((tag) => `#${tag}`),
    );
    expect(
      [...fan.children].map((slot) => (slot as HTMLElement).style.getPropertyValue('--i')),
    ).toEqual(['0', '1', '2', '3', '4', '5']);
  });

  it('holds a fan of five', () => {
    expect(Fan(six.slice(0, 5), 'Widgets').style.getPropertyValue('--count')).toBe('5');
  });

  it('makes the element of a card with the function it is given', () => {
    const fan = Fan(['a-b'], 'Widgets', (tag) => {
      const element = document.createElement('section');
      element.id = tag;
      return element;
    });
    expect(fan.querySelector('section#a-b')).not.toBeNull();
  });
});

describe('the lift by touch', () => {
  /** A press of a given kind of pointer on an element. */
  const press = (target: Element, pointerType: string) =>
    target.dispatchEvent(
      Object.assign(new Event('pointerdown', { bubbles: true }), { pointerType }),
    );

  it('lifts the slot that a finger presses, and puts it down at the next press elsewhere', () => {
    const fan = Fan(six, 'Widgets');
    document.body.append(fan);
    const slots = [...fan.querySelectorAll('.deck-slot')];
    press(slots[1]!.querySelector('.deck-card')!, 'touch');
    expect(slots.map((slot) => slot.hasAttribute('data-lifted'))).toEqual([
      false,
      true,
      false,
      false,
      false,
      false,
    ]);
    press(document.body, 'touch');
    expect(slots.some((slot) => slot.hasAttribute('data-lifted'))).toBe(false);
  });

  it('moves the lift from one slot to the next that is pressed, also by a pen', () => {
    const fan = Fan(six, 'Widgets');
    document.body.append(fan);
    const slots = [...fan.querySelectorAll('.deck-slot')];
    press(slots[1]!.querySelector('.deck-name')!, 'pen');
    press(slots[3]!.querySelector('.deck-card')!, 'pen');
    expect(slots.map((slot) => slot.hasAttribute('data-lifted'))).toEqual([
      false,
      false,
      false,
      true,
      false,
      false,
    ]);
  });

  it('leaves a mouse to the hover of the stylesheet', () => {
    const fan = Fan(six, 'Widgets');
    document.body.append(fan);
    press(fan.querySelector('.deck-card')!, 'mouse');
    expect(fan.querySelector('[data-lifted]')).toBeNull();
  });

  it('ignores a press on the list that is outside every slot', () => {
    const fan = Fan(six, 'Widgets');
    document.body.append(fan);
    press(fan, 'touch');
    expect(fan.querySelector('[data-lifted]')).toBeNull();
  });
});

describe('the focus in the row', () => {
  it('brings the slot into view when the list scrolls sideways', () => {
    const fan = Fan(six, 'Widgets');
    document.body.append(fan);
    Object.defineProperty(fan, 'scrollWidth', { value: 1600 });
    Object.defineProperty(fan, 'clientWidth', { value: 360 });
    const slot = fan.querySelectorAll('.deck-slot')[2] as HTMLElement;
    slot.scrollIntoView = vi.fn();
    slot.querySelector('a')!.dispatchEvent(new FocusEvent('focusin', { bubbles: true }));
    expect(slot.scrollIntoView).toHaveBeenCalledWith({ inline: 'nearest', block: 'nearest' });
  });

  it('leaves the page alone when the list does not scroll, as in the fan', () => {
    const fan = Fan(six, 'Widgets');
    document.body.append(fan);
    const slot = fan.querySelectorAll('.deck-slot')[2] as HTMLElement;
    slot.scrollIntoView = vi.fn();
    slot.querySelector('a')!.dispatchEvent(new FocusEvent('focusin', { bubbles: true }));
    expect(slot.scrollIntoView).not.toHaveBeenCalled();
  });
});

describe('deck.css', () => {
  const raw = readFileSync(resolve(import.meta.dirname, '../../src/styles/deck.css')).toString();
  const sheet = raw.replace(/\/\*[\s\S]*?\*\//g, '');

  it('holds no colour literal: it draws with the tokens of the stage (G08)', () => {
    expect(sheet.match(/#[0-9a-f]{3,8}\b/gi) ?? []).toEqual([]);
    expect(sheet.match(/\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color)\(/gi) ?? []).toEqual([]);
    expect(
      sheet.match(
        /[:\s](?:white|black|red|green|blue|gray|grey|yellow|orange|purple|pink|brown|silver|gold|navy|teal)\b\s*[;,)]/gi,
      ) ?? [],
    ).toEqual([]);
  });

  it('gives every colour property a token, currentColor, transparent or none', () => {
    const declarations = [
      ...sheet.matchAll(
        /(?<![\w-])(color|background(?:-color)?|border(?:-[a-z]+)*|outline(?:-color)?|text-decoration(?:-color)?|box-shadow|fill|stroke)\s*:\s*([^;}]+)/g,
      ),
    ];
    expect(declarations.length).toBeGreaterThan(5);
    declarations.forEach(([, property, value]) => {
      const colours = value
        .replace(/var\(--paper[\w-]*\)/g, '')
        .replace(
          /currentColor|transparent|none|inherit|solid|dashed|underline|\d+(?:\.\d+)?px|-?\d+/g,
          '',
        )
        .trim();
      expect(colours, `${property}: ${value}`).toBe('');
    });
  });

  it('reads colours from the tokens of the stage and no other', () => {
    const tokens = new Set(sheet.match(/var\(--paper[\w-]*/g));
    expect([...tokens].sort()).toEqual([
      'var(--paper',
      'var(--paper-focus',
      'var(--paper-ink',
      'var(--paper-line',
      'var(--paper-muted',
    ]);
  });

  it('moves a slot by a transition of its transform, and only where motion is allowed (M01, M03)', () => {
    expect(sheet).toMatch(
      /@media \(prefers-reduced-motion: no-preference\) \{\s*\.deck-card > \* \{\s*transition: transform/,
    );
    expect(sheet.match(/transition\s*:/g)).toHaveLength(1);
    expect(sheet).not.toMatch(/animation|@keyframes/);
  });

  it('turns the fan into a row under 1000 pixels (G03)', () => {
    expect(sheet).toContain('@container (max-width: 999px)');
    expect(sheet).toContain('overflow-x: auto;');
  });

  it('keeps the overlap between 48 pixels and half a card', () => {
    expect(sheet).toMatch(/--overlap: clamp\(48px, [^;]*, 130px\);/);
  });

  it('draws a box of the final size for an element that is not defined (PL17)', () => {
    expect(sheet).toContain('.deck-card > :not(:defined)');
    expect(sheet).toContain('content: attr(data-tag);');
  });
});
