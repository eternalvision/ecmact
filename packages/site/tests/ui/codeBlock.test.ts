import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { docsFor } from '@site/content/docs/index';
import { apiTargets } from '@site/content/api';
import { playLinks } from '@site/content/play';
import { CodeBlock, highlighted } from '@site/ui/codeBlock';
import { resetLocale, useLocale } from '@tests/helpers';

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  document.body.replaceChildren();
});

describe('highlighted', () => {
  it('wraps tokens in spans by kind and keeps plain text bare', () => {
    const pre = highlighted("const a = 'x';", 'ts');
    expect(pre.localName).toBe('pre');
    expect(pre.getAttribute('tabindex')).toBe('0');
    expect(pre.querySelector('code')?.className).toBe('language-ts');
    expect(pre.querySelector('.tok-keyword')?.textContent).toBe('const');
    expect(pre.querySelector('.tok-string')?.textContent).toBe("'x'");
    expect(pre.textContent).toBe("const a = 'x';");
  });
});

describe('CodeBlock', () => {
  it('shows the title and the code with a copy button', () => {
    const block = CodeBlock({ code: 'npm i ecmact', language: 'bash', title: 'install' });
    document.body.append(block);
    expect(block.localName).toBe('figure');
    expect(block.className).toBe('code');
    expect(block.querySelector('figcaption .code-title')?.textContent).toBe('install');
    expect(block.querySelector('pre')?.textContent).toBe('npm i ecmact');
    expect(block.querySelector('.code-copy')).not.toBeNull();
  });

  it('shows a note beside the title only when there is one', () => {
    const note = CodeBlock({
      code: 'a',
      language: 'ts',
      title: 'main.ts',
      note: 'runs in the page',
    });
    expect(note.querySelector('.code-title + .code-note')?.textContent).toBe('runs in the page');
    expect(CodeBlock({ code: 'a', language: 'ts' }).querySelector('.code-note')).toBeNull();
  });

  it('uses the language as the title when there is none', () => {
    const block = CodeBlock({ code: 'a', language: 'ts' });
    expect(block.querySelector('.code-title')?.textContent).toBe('ts');
  });
});

describe('CodeBlock content', () => {
  it('shows markup as text, not as elements', () => {
    const html = '<div id="app"></div>\n<script type="module" src="/src/main.ts"></script>';
    const block = CodeBlock({ code: html, language: 'html', title: 'index.html' });
    document.body.append(block);
    expect(block.querySelector('pre')?.textContent).toBe(html);
    expect(block.querySelector('pre #app')).toBeNull();
    expect(block.querySelector('pre script')).toBeNull();
    expect(block.querySelector('.tok-tag')?.textContent).toBe('<div');
  });

  it('keeps a long TypeScript line whole, in a panel that can be focused and scrolled', () => {
    const line = `const label = \`${'word '.repeat(60)}$\${count}\`;`;
    const block = CodeBlock({ code: line, language: 'ts', title: 'long.ts' });
    document.body.append(block);
    const pre = block.querySelector('pre')!;
    expect(pre.textContent).toBe(line);
    expect(pre.textContent).not.toContain('\n');
    pre.focus();
    expect(document.activeElement).toBe(pre);
  });

  it('copies the code exactly, with no line labels or prompt', async () => {
    const writeText = vi.fn(async () => {});
    vi.stubGlobal('navigator', { clipboard: { writeText } });
    const code = "const a = 1;\nconst b = '<b>';";
    const block = CodeBlock({ code, language: 'ts' });
    document.body.append(block);
    block.querySelector<HTMLButtonElement>('.code-copy')!.click();
    await vi.waitFor(() => expect(writeText).toHaveBeenCalledWith(code));
  });
});

describe('CodeBlock copy button', () => {
  it('is named after the block', () => {
    const block = CodeBlock({ code: 'a', language: 'ts', title: 'main.ts' });
    expect(block.querySelector('.code-copy')?.getAttribute('aria-label')).toBe(
      'Copy to the clipboard: main.ts',
    );
    const plain = CodeBlock({ code: 'a', language: 'ts' });
    expect(plain.querySelector('.code-copy')?.getAttribute('aria-label')).toBe(
      'Copy to the clipboard: ts',
    );
  });
});

describe('CodeBlock linked names (G07, G08)', () => {
  const source =
    "import { signal } from 'ecmact';\nconst count = signal(0); // signal\nconst t = 'tags';";

  it('links a documented name in a TypeScript block, with its token colour and a router marker', () => {
    const block = CodeBlock({ code: source, language: 'ts', title: 'main.ts' });
    const links = [...block.querySelectorAll<HTMLAnchorElement>('pre a')];
    expect(links.map((link) => link.textContent)).toEqual(['signal', 'signal']);
    expect(links[0]?.getAttribute('href')).toBe('/docs/signals');
    expect(links[0]?.dataset.internal).toBe('/docs/signals');
    expect(links[0]?.classList.contains('code-link')).toBe(true);
    expect(links[1]?.classList.contains('tok-function')).toBe(true);
    expect(block.querySelector('pre')?.textContent).toBe(source);
  });

  it('does not link a name in a string or a comment, or in a block of another language', () => {
    const block = CodeBlock({ code: source, language: 'ts' });
    expect(block.querySelectorAll('pre a')).toHaveLength(2);
    expect(CodeBlock({ code: 'signal(0)', language: 'bash' }).querySelector('a')).toBeNull();
    expect(CodeBlock({ code: 'signal(0)', language: 'text' }).querySelector('a')).toBeNull();
  });

  it('copies the source, with no link text added', async () => {
    const writeText = vi.fn(async () => {});
    vi.stubGlobal('navigator', { clipboard: { writeText } });
    const block = CodeBlock({ code: source, language: 'ts' });
    document.body.append(block);
    block.querySelector<HTMLButtonElement>('.code-copy')!.click();
    await vi.waitFor(() => expect(writeText).toHaveBeenCalledWith(source));
  });

  it('keeps the base path in the address of a link', () => {
    vi.stubEnv('BASE_URL', '/ecmact/');
    const block = CodeBlock({ code: 'signal(0)', language: 'ts' });
    expect(block.querySelector('a')?.getAttribute('href')).toBe('/ecmact/docs/signals');
    expect(block.querySelector<HTMLAnchorElement>('a')?.dataset.internal).toBe('/docs/signals');
  });

  it('leaves the names of the guide that shows the block as text', () => {
    const block = CodeBlock({ code: 'signal(tags.div())', language: 'ts', here: '/docs/signals' });
    expect([...block.querySelectorAll('pre a')].map((link) => link.textContent)).toEqual(['tags']);
  });
});

describe('the links of the code blocks of every guide (AC-05)', () => {
  afterEach(resetLocale);

  it.each(['en', 'ru'] as const)('lead to a guide that exists, in %s', async (locale) => {
    await useLocale(locale);
    const pages = docsFor(locale);
    expect(pages).toHaveLength(19);
    const slugs = new Set(pages.map((page) => page.slug));
    let walked = 0;
    pages.forEach((page) =>
      page.blocks.forEach((block) => {
        if (block.type !== 'code') return;
        CodeBlock({ code: block.code, language: block.language, here: `/docs/${page.slug}` })
          .querySelectorAll<HTMLAnchorElement>('pre a')
          .forEach((link) => {
            walked++;
            const path = link.dataset.internal as string;
            expect(path, `${page.slug}: a guide links to itself`).not.toBe(`/docs/${page.slug}`);
            expect(slugs.has(path.slice('/docs/'.length)), `${page.slug}: ${path}`).toBe(true);
            expect(
              apiTargets().get(link.textContent as string),
              `${page.slug}: ${link.textContent}`,
            ).toBe(path);
          });
      }),
    );
    expect(walked).toBeGreaterThan(50);
  });
});

describe('CodeBlock play link', () => {
  beforeEach(() => {
    playLinks.enabled = true;
  });

  afterEach(() => {
    playLinks.enabled = false;
  });

  const source = "import { signal } from 'ecmact';\nsignal(1);";

  it('shows no link while the links are off (D219)', () => {
    playLinks.enabled = false;
    expect(
      CodeBlock({ code: source, language: 'ts', play: true }).querySelector('.code-play'),
    ).toBeNull();
  });

  it('names the link by its block', async () => {
    const block = CodeBlock({ code: source, language: 'ts', title: 'main.ts', play: true });
    expect(block.querySelector('.code-play')?.getAttribute('aria-label')).toBe(
      'Open in playground: main.ts',
    );
  });

  it('shows no link without the mark', () => {
    expect(CodeBlock({ code: source, language: 'ts' }).querySelector('.code-play')).toBeNull();
  });

  it('shows the link beside Copy, hidden until its address is ready, and opens a new tab', async () => {
    const block = CodeBlock({ code: source, language: 'ts', title: 'main.ts', play: true });
    document.body.append(block);
    const link = block.querySelector<HTMLAnchorElement>('.code-bar .code-play')!;
    expect(link.hidden).toBe(true);
    expect(link.nextElementSibling).toBe(block.querySelector('.code-copy'));
    await vi.waitFor(() => expect(link.hidden).toBe(false));
    expect(link.textContent).toBe('Open in playground');
    expect(link.target).toBe('_blank');
    expect(link.rel).toBe('noopener');
    const url = new URL(link.href);
    expect(url.origin).toBe('https://play.ecmact.dev');
    expect(url.searchParams.get('lang')).toBe('en');
    expect(url.hash.startsWith('#code=v1.')).toBe(true);
  });

  it('says the language of the page in the label and the address', async () => {
    await useLocale('ru');
    const block = CodeBlock({ code: source, language: 'ts', play: true });
    document.body.append(block);
    const link = block.querySelector<HTMLAnchorElement>('.code-play')!;
    await vi.waitFor(() => expect(link.hidden).toBe(false));
    expect(link.textContent).toBe('Открыть в песочнице');
    expect(new URL(link.href).searchParams.get('lang')).toBe('ru');
    await resetLocale();
  });

  it('removes the link when the code is too long for one', async () => {
    const long = Array.from({ length: 4000 }, (_, i) => `a${i * 7919}`).join(' ');
    const block = CodeBlock({ code: long, language: 'ts', play: true });
    document.body.append(block);
    await vi.waitFor(() => expect(block.querySelector('.code-play')).toBeNull());
  });
});
