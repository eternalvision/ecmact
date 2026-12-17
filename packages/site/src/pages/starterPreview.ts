import { tags } from 'ecmact';
import { text } from '@site/content/messages';
import { copyButton } from '@site/ui/copyButton';
import { starterFrame, starterOut } from '@site/ui/starterDialog';

const { code, div, h1, main, p, span } = tags;

const install = 'npm create ecmact@latest';

/**
 * The page of the route `/starter-preview`: the live starter in a frame, the command that makes it, and the link
 * that opens it in a new tab.
 *
 * @returns The page.
 */
export const starterPreview = () => {
  const m = text().starter;
  const page = main({ class: 'wrap preview-page' });
  const { body, load } = starterFrame(page, 'starter-body frame-box');
  page.append(
    h1(m.heading),
    p({ class: 'lead' }, m.leadBefore, code(install), m.leadAfter),
    div(
      { class: 'install' },
      code(span({ class: 'prompt' }, '$'), ` ${install}`),
      copyButton(install, 'code-copy', text().home.installName),
    ),
    p(starterOut()),
    body,
  );
  load();
  return page;
};
