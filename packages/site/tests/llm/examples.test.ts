import { describe, expect, it } from 'vitest';
import { renderExamples } from '@site/llm/examples';
import { builtFiles, textFiles } from '@site/llm/reference';
import { referenceInput } from '@tests/llm/disk';

describe('examples.md', () => {
  it('is a file of the reference that sends the reader to the widgets', () => {
    expect(textFiles(referenceInput()).get('examples.md')).toBe(renderExamples());
    expect(renderExamples()).toContain('https://ecmact.dev/widgets');
  });

  it('links only files of the reference that the generator makes', () => {
    const made = [...textFiles(referenceInput()).keys(), ...builtFiles];
    const linked = [...renderExamples().matchAll(/\]\(https:\/\/ecmact\.dev\/llm\/([^)]+)\)/g)];
    expect(linked.length).toBeGreaterThan(0);
    expect(linked.map((link) => link[1]!).filter((name) => !made.includes(name))).toEqual([]);
  });
});
