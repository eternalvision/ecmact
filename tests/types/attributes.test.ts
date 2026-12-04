import { describe, expect, expectTypeOf, it } from 'vitest';
import { signal, styled, tags, type Props } from '@em';
import type { AttributeMap, GlobalAttributes } from '@em/types';

describe('AttributeMap', () => {
  it('only describes standard tags', () => {
    expectTypeOf<keyof AttributeMap>().toExtend<keyof HTMLElementTagNameMap>();
  });

  it('accepts the attributes of a tag', () => {
    tags.a({ href: '/', target: '_blank', rel: 'noopener', download: true });
    tags.img({ src: 'a.png', alt: '', loading: 'lazy', width: 10 });
    tags.area({ shape: 'rect', coords: '0,0,1,1', href: '/' });
    tags.embed({ src: 'a.pdf', type: 'application/pdf' });
    tags.button({ popovertarget: 'menu', popovertargetaction: 'toggle' });
    expect(true).toBe(true);
  });

  it('rejects the attributes of other tags', () => {
    // @ts-expect-error src is not an anchor attribute
    tags.a({ src: 'a.png' });
    // @ts-expect-error href is not an input attribute
    tags.input({ href: '/' });
    // @ts-expect-error href is not a div attribute
    tags.div({ href: '/' });
    // @ts-expect-error alt is not a base attribute
    tags.base({ alt: 'x' });
    expect(true).toBe(true);
  });

  it('rejects invalid values', () => {
    // @ts-expect-error unknown input type
    tags.input({ type: 'bogus' });
    // @ts-expect-error maxlength is a number
    tags.input({ maxlength: '5' });
    expect(true).toBe(true);
  });

  it('types the srcdoc of an iframe as a string here: the repository has no Trusted Types typings', () => {
    expectTypeOf<AttributeMap['iframe']['srcdoc']>().toEqualTypeOf<string | undefined>();
    tags.iframe({ srcdoc: '<b>x</b>' });
    tags.iframe({ srcdoc: null });
    // @ts-expect-error a number is not markup
    tags.iframe({ srcdoc: 1 });
    expect(true).toBe(true);
  });

  it('allows any attribute for custom tags only', () => {
    tags['x-widget']({ foo: 'bar', onfoo: () => {} });
    // @ts-expect-error unknown attribute on a standard tag
    tags.section({ foo: 1 });
    expect(true).toBe(true);
  });
});

describe('GlobalAttributes', () => {
  it('applies to every tag', () => {
    tags.div({ id: 'x', class: 'y', hidden: true, popover: 'auto', autofocus: true });
    tags.div({ 'data-id': 1, 'aria-label': 'z', enterkeyhint: 'go' });
    expectTypeOf<GlobalAttributes['dir']>().toEqualTypeOf<'ltr' | 'rtl' | 'auto' | undefined>();
    expect(true).toBe(true);
  });
});

describe('command, commandfor and closedby', () => {
  const keywords = [
    'show-modal',
    'close',
    'request-close',
    'show-popover',
    'hide-popover',
    'toggle-popover',
  ] as const;

  it('accepts the six keywords and custom commands on a button, as a value, a signal and a function', () => {
    for (const command of keywords) tags.button({ command, commandfor: 'dialog' });
    tags.button({ command: '--anything', commandfor: 'x' });
    tags.button({ command: signal('show-modal' as const), commandfor: signal('a') });
    tags.button({ command: () => '--custom' as const, commandfor: () => 'b' });
    tags.button({ command: null, commandfor: false });
    expect(true).toBe(true);
  });

  it('accepts the three keywords of closedby on a dialog', () => {
    tags.dialog({ closedby: 'any' });
    tags.dialog({ closedby: 'closerequest' });
    tags.dialog({ closedby: signal('none' as const) });
    tags.dialog({ closedby: null });
    expect(true).toBe(true);
  });

  it('is accepted by styled.button and Props<button>', () => {
    const Opener = styled.button`
      color: red;
    `;
    Opener({ command: 'show-modal', commandfor: 'd' });
    const props: Props<'button'> = { command: '--x', commandfor: 'd' };
    const dialog: Props<'dialog'> = { closedby: 'any' };
    expect([props, dialog]).toHaveLength(2);
  });

  it('rejects wrong values and other tags', () => {
    // @ts-expect-error a typo in the keyword
    tags.button({ command: 'show-modl' });
    const text = 'show-modal' as string;
    // @ts-expect-error a plain string is not a command
    tags.button({ command: text });
    // @ts-expect-error commandfor is an id, not a number
    tags.button({ commandfor: 5 });
    // @ts-expect-error commandfor is an id, not an element
    tags.button({ commandfor: document.body });
    // @ts-expect-error command is a button attribute
    tags.input({ command: 'close' });
    // @ts-expect-error commandfor is a button attribute
    tags.div({ commandfor: 'x' });
    // @ts-expect-error unknown keyword
    tags.dialog({ closedby: 'outside' });
    // @ts-expect-error a boolean is not a keyword
    tags.dialog({ closedby: true });
    // @ts-expect-error closedby is a dialog attribute
    tags.div({ closedby: 'any' });
    expect(true).toBe(true);
  });
});
