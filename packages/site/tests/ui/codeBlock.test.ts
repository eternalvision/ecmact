import { afterEach, describe, expect, it, vi } from 'vitest';
import { apiNames } from '@site/content/api';
import { findDoc } from '@site/content/docs/index';
import type { HeadingBlock } from '@site/content/types';
import { anchorIds } from '@site/lib/anchors';
import { CodeBlock, highlighted } from '@site/ui/codeBlock';

afterEach(() => {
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

describe('code references', () => {
  it('links API names without linking comments, strings, property names or lookalikes', () => {
    vi.stubEnv('BASE_URL', '/ecmact/');
    const source =
      "import { signal, keyframes } from 'ecmact'; // effect\nconst value: Signal<number> = signal(0); object.signal; signalCount; 'computed';";
    const pre = highlighted(source, 'ts');
    const links = [...pre.querySelectorAll('a')];
    expect(links.map((link) => link.textContent)).toEqual([
      'signal',
      'keyframes',
      'Signal',
      'signal',
    ]);
    expect(links[1]?.getAttribute('href')).toBe('/ecmact/docs/styled#animations');
    expect(links[1]?.title).toBe('Documentation: keyframes');
    expect(pre.textContent).toBe(source);
  });

  it.each([
    [
      'html',
      '<price-widget></price-widget><em-example></em-example><div></div>',
      'price-widget',
      '/docs/widgets#the-contract',
    ],
    [
      'css',
      '@keyframes turn {} .x { --theme: red; color: var(--theme); }',
      '@keyframes',
      '/docs/styled#animations',
    ],
    [
      'bash',
      'npx create-ecmact app\nnpm create ecmact@latest app\nnpm install ecmact',
      'create-ecmact',
      '/docs/tooling#create-ecmact',
    ],
  ] as const)(
    'links documented concepts in %s without modifying the source',
    (language, source, name, path) => {
      const pre = highlighted(source, language);
      expect(pre.textContent).toBe(source);
      expect(pre.querySelector('a')?.textContent).toBe(name);
      expect(pre.querySelector('a')?.dataset.internal).toBe(path);
    },
  );

  it('links known member calls but leaves similarly named methods alone', () => {
    const source = 'router.link({ to: "/" }); api.resource("/items"); other.resource();';
    const pre = highlighted(source, 'ts');
    const links = [...pre.querySelectorAll('a')];
    expect(links.map((link) => link.dataset.internal)).toEqual([
      '/docs/routing#the-outlet-links-and-navigation',
      '/docs/data#from-the-http-client',
    ]);
    expect(pre.textContent).toBe(source);
  });

  it('keeps plain text and JSON free of links', () => {
    expect(highlighted('signal keyframes', 'text').querySelector('a')).toBeNull();
    expect(highlighted('{"signal": "keyframes"}', 'json').querySelector('a')).toBeNull();
  });

  it('links every documented runtime export and resolves its target in both languages', () => {
    const names = apiNames();
    const links = [...highlighted(names.join(' '), 'ts').querySelectorAll('a')];
    expect(links.map((link) => link.textContent)).toEqual(names);
    for (const link of links) {
      const [slug, hash] = link.dataset.internal!.slice('/docs/'.length).split('#');
      for (const language of ['en', 'ru'] as const) {
        const page = findDoc(slug!, language);
        expect(page, link.href).toBeDefined();
        if (!hash) continue;
        const headings = page!.blocks.filter(
          (block): block is HeadingBlock => block.type === 'h2' || block.type === 'h3',
        );
        const ids = anchorIds(headings.map((heading) => heading.text));
        expect(
          [...ids, ...headings.flatMap((heading) => heading.aliases ?? [])],
          link.href,
        ).toContain(hash);
      }
    }
  });
});
