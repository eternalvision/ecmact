import { defineWidget } from 'ecmact';
import { afterEach, describe, expect, it } from 'vitest';
import { card, cardCss, cardProperties, cardSize } from '@site/widgets/card';
import { widgetCss } from '@site/widgets/kit';

afterEach(() => {
  document.body.replaceChildren();
});

describe('cardSize', () => {
  it('is 260 by 360 by default and holds from 240 to 360 by 360 to 470 (D135)', () => {
    expect([cardSize.width, cardSize.height]).toEqual([260, 360]);
    expect([cardSize.minWidth, cardSize.maxWidth]).toEqual([240, 360]);
    expect([cardSize.minHeight, cardSize.maxHeight]).toEqual([360, 470]);
  });
});

describe('cardCss', () => {
  it('sizes the host by the default and lets the page size it', () => {
    expect(cardCss).toContain('width: 260px;');
    expect(cardCss).toContain('height: 360px;');
    expect(cardCss).toContain('min-width: 240px;');
    expect(cardCss).toContain('max-width: 100%;');
  });

  it('reads every common custom property, each with a fallback of its own (L05)', () => {
    const read = cardProperties.filter((name) => cardCss.includes(`var(${name},`));
    expect(read).toEqual(['--w-bg', '--w-fg', '--w-font', '--w-radius', '--w-shadow']);
  });

  it('names all eight common properties', () => {
    expect(cardProperties).toEqual([
      '--w-bg',
      '--w-fg',
      '--w-accent',
      '--w-on-accent',
      '--w-font',
      '--w-display',
      '--w-radius',
      '--w-shadow',
    ]);
  });
});

describe('card', () => {
  it('puts the label on top, the body in the middle and the caption at the bottom', () => {
    const body = document.createElement('b');
    const shell = card('status', body, 'All systems go');
    expect([...shell.children].map((child) => child.className)).toEqual([
      'label clamp',
      'body',
      'caption clamp',
    ]);
    expect(shell.querySelector('.label')?.textContent).toBe('status');
    expect(shell.querySelector('.body')?.firstChild).toBe(body);
    expect(shell.querySelector('.caption')?.textContent).toBe('All systems go');
  });

  it('keeps the full label and caption in title for the two-line shortening', () => {
    const shell = card('a long label', document.createElement('b'), 'a long caption');
    expect(shell.querySelector('.label')?.getAttribute('title')).toBe('a long label');
    expect(shell.querySelector('.caption')?.getAttribute('title')).toBe('a long caption');
  });

  it('takes a list of nodes for the body', () => {
    const shell = card('two', [document.createElement('i'), document.createElement('u')]);
    expect(shell.querySelectorAll('.body > *')).toHaveLength(2);
  });

  it.each([undefined, ''])('has no caption when it is %j', (caption) => {
    expect(card('x', document.createElement('b'), caption).querySelector('.caption')).toBeNull();
  });

  it('sets a label as text, never as markup', () => {
    const shell = card('<img src=x onerror=alert(1)>', document.createElement('b'));
    expect(shell.querySelector('img')).toBeNull();
    expect(shell.querySelector('.label')?.textContent).toBe('<img src=x onerror=alert(1)>');
  });

  it('draws inside the shadow root of a widget, with the styles of the shell', () => {
    defineWidget('card-probe', () => card('probe', document.createElement('b'), 'caption'), {
      css: widgetCss(cardCss),
    });
    const element = document.createElement('card-probe');
    document.body.append(element);
    expect(element.shadowRoot?.querySelector('.card .label')?.textContent).toBe('probe');
    expect(element.shadowRoot?.querySelectorAll('.card')).toHaveLength(1);
  });
});
