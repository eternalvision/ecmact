// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest';
import { Shell } from '@dev/panel/shell';
import { model } from '@dev-tests/panel/model';

const setUp = () => {
  const parts = model();
  const section = Shell(parts.panel);
  document.body.replaceChildren(section);
  const tab = (name: string) => section.querySelector<HTMLButtonElement>(`#tab-${name}`)!;
  const key = (target: EventTarget, name: string) => {
    const event = new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true });
    target.dispatchEvent(event);
    return event;
  };
  return { ...parts, section, tab, key };
};

describe('the panel', () => {
  it('is a section with its title, the three tabs, the panel of one and the footer', () => {
    const { section } = setUp();
    expect(section.localName).toBe('section');
    expect(section.getAttribute('aria-label')).toBe('ECMact dev tools');
    expect(section.querySelector('header')?.textContent).toBe('ecmact / dev tools');
    // a click on an empty part keeps focus inside, so Esc still closes
    expect(section.getAttribute('tabindex')).toBe('-1');
    expect([...section.querySelectorAll('[role="tab"]')].map((tab) => tab.textContent)).toEqual([
      'Components',
      'Signals',
      'Errors',
    ]);
    const view = section.querySelector('[role="tabpanel"]')!;
    expect(view.getAttribute('aria-labelledby')).toBe('tab-components');
    const links = [...section.querySelectorAll('footer a')].map((link) => [
      link.textContent,
      link.getAttribute('href'),
      link.getAttribute('target'),
    ]);
    expect(links).toEqual([
      ['Docs', 'https://ecmact.dev/docs', '_blank'],
      ['Playground ↗', 'https://play.ecmact.dev', '_blank'],
    ]);
    expect(section.querySelector('.theme')?.textContent).toBe('AutoDarkLight');
  });

  it('keeps one tab in the Tab order and moves by the arrows, Home and End', () => {
    const { section, tab, key } = setUp();
    const places = () =>
      [...section.querySelectorAll('[role="tab"]')].map((button) =>
        button.getAttribute('tabindex'),
      );
    expect(places()).toEqual(['0', '-1', '-1']);
    for (const [from, name, to] of [
      ['components', 'ArrowRight', 'signals'],
      ['signals', 'End', 'errors'],
      ['errors', 'ArrowRight', 'components'],
      ['components', 'ArrowLeft', 'errors'],
      ['errors', 'Home', 'components'],
    ] as const) {
      expect(key(tab(from), name).defaultPrevented).toBe(true);
      expect(document.activeElement).toBe(tab(to));
      expect(tab(to).getAttribute('aria-selected')).toBe('true');
    }
    expect(places()).toEqual(['0', '-1', '-1']);
    expect(key(tab('components'), 'a').defaultPrevented).toBe(false);
    // an arrow with a modifier stays the browser's, such as Alt+Left for Back
    for (const modifier of ['altKey', 'ctrlKey', 'metaKey']) {
      const event = new KeyboardEvent('keydown', {
        key: 'ArrowLeft',
        bubbles: true,
        cancelable: true,
        [modifier]: true,
      });
      tab('components').dispatchEvent(event);
      expect(event.defaultPrevented).toBe(false);
    }
  });

  it('keeps its keys from the page and closes on Esc and by the cross', () => {
    const { section, tab, key, close } = setUp();
    const heard = vi.fn();
    document.addEventListener('keydown', heard);
    key(tab('components'), 'a');
    expect(close).not.toHaveBeenCalled();
    expect(key(tab('components'), 'Escape').defaultPrevented).toBe(true);
    section.querySelector<HTMLButtonElement>('header button')!.click();
    expect(close).toHaveBeenCalledTimes(2);
    expect(heard).not.toHaveBeenCalled();
    document.removeEventListener('keydown', heard);
  });

  it('counts the errors on their tab, up to 99+', () => {
    const { tab, errors } = setUp();
    expect(tab('errors').querySelector('.count')).toBeNull();
    errors.value = 120;
    expect(tab('errors').querySelector('.count')?.textContent).toBe('99+');
    expect(tab('errors').querySelector('.count svg path')?.getAttribute('fill')).toBe(
      'currentColor',
    );
  });

  it('names the copy, a second one as +1, and nothing without one', () => {
    const { section, versions } = setUp();
    const version = () => section.querySelector('.version')?.textContent;
    expect(version()).toBeUndefined();
    versions.value = ['3.3.0'];
    expect(version()).toBe('ecmact 3.3.0');
    versions.value = ['3.3.0', '3.3.1'];
    expect(version()).toBe('ecmact 3.3.0 +1');
  });

  it('chooses a theme by its switch', () => {
    const { section, theme } = setUp();
    const buttons = [...section.querySelectorAll<HTMLButtonElement>('.theme button')];
    const pressed = () => buttons.map((button) => button.getAttribute('aria-pressed'));
    expect(pressed()).toEqual(['true', 'false', 'false']);
    buttons[2]!.click();
    expect(theme.value).toBe('light');
    expect(pressed()).toEqual(['false', 'false', 'true']);
  });

  it('gives the selected tab focus as it appears, only when asked to', async () => {
    setUp();
    await Promise.resolve();
    expect(document.activeElement).toBe(document.body);
    const second = model();
    second.takesFocus.mockReturnValue(true);
    second.tab.value = 'errors';
    const section = Shell(second.panel);
    document.body.replaceChildren(section);
    await Promise.resolve();
    expect(document.activeElement?.id).toBe('tab-errors');
  });

  it('stands by the corner of the indicator and follows it', () => {
    const { section, corner } = setUp();
    expect(section.getAttribute('data-corner')).toBe('bottom-left');
    corner.value = 'top-right';
    expect(section.getAttribute('data-corner')).toBe('top-right');
  });

  it('begins with the grip of the sheet, which closes it', () => {
    const { section, close } = setUp();
    const grip = section.firstElementChild as HTMLButtonElement;
    expect(grip.getAttribute('aria-label')).toBe('Close dev tools');
    grip.click();
    expect(close).toHaveBeenCalledTimes(1);
  });
});
