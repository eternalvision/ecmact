// @vitest-environment happy-dom
import { configure } from 'ecmact';
import { expect, it } from 'vitest';
import { Panel } from '@dev/panel/main';
import { model } from '@dev-tests/panel/model';

it('is an element of its own with the stylesheet of the panel', () => {
  configure({ prefix: 'ecmact-devtools' });
  const element = Panel(model().panel);
  expect(element.localName).toBe('ecmact-devtools-panel');
  expect(element.shadowRoot?.querySelector('section.panel')).not.toBeNull();
  const [sheet] = element.shadowRoot!.adoptedStyleSheets;
  expect(sheet?.cssRules.length).toBeGreaterThan(0);
});
