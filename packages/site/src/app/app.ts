import { effect, mount } from 'ecmact';
import { createSiteRouter } from '@site/app/router';
import { watchTheme } from '@site/app/theme';
import { announcer } from '@site/lib/announce';
import { startCodeGrain } from '@site/lib/codeGrain';
import {
  applyLocale,
  localeStore,
  readLocaleParam,
  readSessionLocale,
  type Locale,
} from '@site/lib/i18n';
import { applyMeta, metaFor } from '@site/lib/title';
import { watchCodeTips } from '@site/ui/codeTip';
import { Dock } from '@site/ui/dock';

/**
 * Starts the site: mounts the page and the dock under it, keeps the theme, the language and the page title up
 * to date, shows a tooltip over the names in code, and builds the whole interface again when the language changes.
 *
 * @param target - The element to mount into.
 * @returns The router, and a function that stops everything.
 */
export const start = (target: string | Element) => {
  const forced = readLocaleParam(window.location.search) ?? readSessionLocale();
  if (forced) localeStore.force(forced);
  const root = typeof target === 'string' ? (document.querySelector(target) as Element) : target;
  const router = createSiteRouter();
  announcer();

  /**
   * Builds the interface in a language, replacing what was there.
   *
   * @param locale - The language.
   */
  const render = (locale: Locale) => {
    applyLocale(locale);
    root.replaceChildren();
    mount(root, router.outlet({ class: 'outlet' }), Dock(router));
  };

  const stopTheme = watchTheme();
  const stopTips = watchCodeTips();
  const stopGrain = startCodeGrain();
  const stopLocale = localeStore.watch((state) => state.locale, render, { fireImmediately: true });
  const stopMeta = effect(() => applyMeta(metaFor(router.location.value.path, localeStore.locale)));
  return {
    router,
    /**
     * Stops the theme, the tooltips, the language, the title and the router.
     */
    stop: () => {
      stopTheme();
      stopTips();
      stopGrain();
      stopLocale();
      stopMeta();
      router.dispose();
    },
  };
};
