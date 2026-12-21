/**
 * Marks a document as started by the shell. The layout of the shell replaces the mark in US1.2.
 *
 * @param doc - The document of the shell.
 */
export const markReady = (doc: Document): void => {
  doc.body.dataset.ready = 'true';
};

markReady(document);
