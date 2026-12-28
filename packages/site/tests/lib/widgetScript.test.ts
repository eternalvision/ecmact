import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { loadWidgetScript, widgetScriptAddress } from '@site/lib/widgetScript';

/** The script elements of the document with the address of the widgets. */
const added = () =>
  [...document.querySelectorAll('script')].filter(
    (element) => element.getAttribute('src') === widgetScriptAddress(),
  );

beforeEach(() => {
  // happy-dom would report every script it does not fetch.
  (window as unknown as { happyDOM: { settings: Record<string, boolean> } }).happyDOM.settings[
    'handleDisabledFileLoadingAsSuccess'
  ] = true;
});

afterEach(() => {
  added().forEach((element) => element.remove());
  vi.unstubAllEnvs();
});

describe('loadWidgetScript (PL16, AC-08)', () => {
  it('takes the address of the build, or the path under the base of the site', () => {
    vi.stubEnv('BASE_URL', '/ecmact/');
    vi.stubEnv('VITE_EMBED_URL', '');
    expect(widgetScriptAddress()).toBe('/ecmact/embed/ecmact-widgets.js');
    vi.stubEnv('VITE_EMBED_URL', 'https://embed.example/');
    expect(widgetScriptAddress()).toBe('https://embed.example/ecmact-widgets.js');
  });

  it('adds one classic script however often it is called', () => {
    loadWidgetScript();
    loadWidgetScript();
    expect(added()).toHaveLength(1);
    expect(added()[0]?.getAttribute('type')).toBeNull();
    expect(added()[0]?.parentElement).toBe(document.head);
  });

  it('adds the script again after it was removed', () => {
    loadWidgetScript();
    added()[0]?.remove();
    loadWidgetScript();
    expect(added()).toHaveLength(1);
  });
});
