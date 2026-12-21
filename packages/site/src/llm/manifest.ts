import { compareText } from '@site/llm/types';

/** A file of the reference, as the manifest describes it. */
export interface FileFacts {
  /** The name of the file in `llm/`. */
  path: string;
  /** Its size in bytes. */
  bytes: number;
  /** The hash of its bytes, in hex. */
  sha256: string;
}

const kilobyte = 1024;

/** The largest size of each file that is not a guide, in kilobytes. */
const budgets: Record<string, number> = {
  'types.md': 200,
  'examples.md': 150,
  'llms-full.txt': 600,
  'llms.txt': 12,
  'manifest.json': 8,
};

/** The largest size of a guide, in kilobytes. */
const guideBudget = 40;

/**
 * Finds the files that are larger than their budget.
 *
 * @param files - The path and the size of each file.
 * @returns One message per file over its budget.
 */
export const overBudget = (files: Pick<FileFacts, 'path' | 'bytes'>[]): string[] =>
  files.flatMap(({ path, bytes }) => {
    const budget = (budgets[path] ?? guideBudget) * kilobyte;
    return bytes > budget ? [`llm/${path} is ${bytes} bytes, over its budget of ${budget}`] : [];
  });

/**
 * Writes `manifest.json`.
 *
 * @param version - The version of the package.
 * @param files - Every other file of the reference.
 * @returns The text of the file.
 */
export const renderManifest = (version: string, files: FileFacts[]): string => {
  const sorted = [...files].sort((a, b) => compareText(a.path, b.path));
  return `${JSON.stringify({ package: 'ecmact', version, files: sorted }, null, 2)}\n`;
};
