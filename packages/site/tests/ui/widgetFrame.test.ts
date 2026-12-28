import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { mount } from 'ecmact';
import { afterEach, describe, expect, it } from 'vitest';
import { messages } from '@site/content/messages';
import { cleanSource } from '@site/demos/clean';
import { widgetScriptAddress } from '@site/lib/widgetScript';
import { WidgetFrame } from '@site/ui/widgetFrame';
import { resetLocale, useLocale } from '@tests/helpers';

const show = () => {
  const frame = WidgetFrame('slot-picker')!;
  mount(document.body, frame);
  return frame;
};

const tabs = (frame: Element) => [...frame.querySelectorAll<HTMLButtonElement>('[role="tab"]')];

const hidden = (frame: Element) =>
  [...frame.querySelectorAll<HTMLElement>('[role="tabpanel"]')].map((panel) => panel.hidden);

afterEach(async () => {
  document.body.replaceChildren();
  document.head.querySelectorAll('script').forEach((script) => script.remove());
  await resetLocale();
});

describe('WidgetFrame', () => {
  it('puts the widget on the stage and adds the public script once', () => {
    const frame = show();
    show();

    expect(frame.getAttribute('aria-label')).toBe('<slot-picker>');
    expect(frame.querySelector('h3')?.textContent).toBe('<slot-picker>');
    expect(frame.querySelector('.stage > slot-picker')).not.toBeNull();
    expect(document.head.querySelectorAll(`script[src="${widgetScriptAddress()}"]`)).toHaveLength(
      1,
    );
  });

  it('shows the file of the widget, without its documentation comments', () => {
    const frame = show();
    const file = readFileSync(
      resolve(import.meta.dirname, '../../src/widgets/slotPicker.ts'),
      'utf8',
    );

    expect(frame.querySelector('.demo-source .code-title')?.textContent).toBe('slotPicker.ts');
    expect(frame.querySelector('.demo-source code')?.textContent).toBe(cleanSource(file));
    expect(cleanSource(file)).toContain('batch(() => {');
  });

  it('switches between the stage and the source', () => {
    const frame = show();
    const [run, source] = tabs(frame);

    expect([run!.textContent, source!.textContent]).toEqual(['Run', 'slotPicker.ts']);
    expect(hidden(frame)).toEqual([false, true]);
    source!.click();
    expect(hidden(frame)).toEqual([true, false]);
    expect(source!.getAttribute('aria-selected')).toBe('true');
    expect(run!.getAttribute('aria-selected')).toBe('false');
    run!.click();
    expect(hidden(frame)).toEqual([false, true]);
  });

  it.each(['en', 'ru'] as const)(
    'says what the widget is and links its entry in %s',
    async (locale) => {
      await useLocale(locale);
      const frame = show();
      const link = frame.querySelector<HTMLAnchorElement>('.demo-guide a')!;

      expect(frame.querySelector('.demo-note')?.textContent).toBe(
        messages[locale].deck.descriptions['slot-picker'],
      );
      expect(link.textContent).toBe(messages[locale].code.gallery);
      expect(link.dataset.internal).toBe('/widgets#slot-picker');
      expect(link.getAttribute('href')).toContain('/widgets#slot-picker');
    },
  );

  it('is nothing for a tag with no source to show, and adds no script', () => {
    expect(WidgetFrame('nothing')).toBeUndefined();
    expect(document.head.querySelector('script')).toBeNull();
  });
});
