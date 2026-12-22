import '@play/shell.css';
import { createEditor } from '@play/editor';
import { setupRun } from '@play/run';
import { mountShell } from '@play/shell';

/**
 * Reads a fact the build wrote into the page as a `<meta>` element (PG3).
 *
 * @param doc - The document.
 * @param name - The name of the element.
 * @returns Its content, or `undefined` when the page has none.
 */
export const meta = (doc: Document, name: string): string | undefined =>
  doc.querySelector<HTMLMetaElement>(`meta[name="play-${name}"]`)?.content;

/**
 * Starts the playground: the layout, the editor with the types of the build, then the run.
 *
 * @param doc - The document of the shell.
 * @returns Resolves when the editor is open.
 */
export const start = async (doc: Document): Promise<void> => {
  const shell = mountShell({
    doc,
    version: meta(doc, 'version') ?? 'dev',
    commit: meta(doc, 'commit') ?? 'dev',
    docsUrl: meta(doc, 'docs') ?? 'https://eternalvision.github.io/ecmact/',
  });
  const editor = await createEditor({
    container: shell.editorHost,
    typesUrl: meta(doc, 'types'),
    onErrors: shell.setErrors,
    onFailure: shell.showBar,
  });
  setupRun({ doc, shell, editor });
};

void start(document);
