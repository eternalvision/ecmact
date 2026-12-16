import { effect, mount } from 'ecmact';
import { createSiteRouter } from '@site/app/router';
import { announcer } from '@site/lib/announce';
import {
  applyLocale,
  localeStore,
  readLocaleParam,
  readSessionLocale,
  type Locale,
} from '@site/lib/i18n';
import { followInternalLinks, scrollToHash } from '@site/lib/links';
import { applyMeta, metaFor } from '@site/lib/title';
import { Footer } from '@site/ui/footer';
import { Header } from '@site/ui/header';

/**
 * Starts the site: mounts the header, the page and the footer, keeps the page title up to date,
 * and rebuilds the interface when the language changes.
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
    mount(root, Header(router), router.outlet({ class: 'outlet' }), Footer(router));
  };

  const stopLinks = followInternalLinks(root as HTMLElement, router, () => {
    scrollToHash('#docs-article');
  });
  const stopLocale = localeStore.watch((state) => state.locale, render, { fireImmediately: true });
  const stopMeta = effect(() => applyMeta(metaFor(router.location.value.path, localeStore.locale)));
  return {
    router,
    /**
     * Stops the language and title effects, and disposes the router.
     */
    stop: () => {
      stopLinks();
      stopLocale();
      stopMeta();
      router.dispose();
    },
  };
};
