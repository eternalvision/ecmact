import { describe, expect, it } from 'vitest';
import * as leaf from '@site/demos/estimateSource';
import * as estimate from '@site/demos/estimate';

describe('estimateSource', () => {
  it('holds the text of the homepage example and the names of its files', () => {
    expect(leaf.entryName).toBe('main.ts');
    expect(leaf.entryPath).toBe('src/main.ts');
    expect(leaf.markupName).toBe('index.html');
    expect(leaf.source).toContain("import { mount, signal, tags } from 'ecmact';");
    expect(leaf.markup).toContain('<div id="app"></div>');
  });

  it('is what the example re-exports', () => {
    expect(estimate.source).toBe(leaf.source);
    expect(estimate.markup).toBe(leaf.markup);
    expect(estimate.entryName).toBe(leaf.entryName);
  });
});
