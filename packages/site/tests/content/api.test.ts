import * as library from 'ecmact';
import { describe, expect, it } from 'vitest';
import { api, apiNames, apiRu, apiTargets, areasRu } from '@site/content/api';
import { docs, findDoc } from '@site/content/docs/index';
import { exportTags, type DocTag } from '@tests/content/exports';
import { exports30 } from '@tests/content/exports30';
import { malformedVersions, unmarkedExports, unmarkedSentences } from '@tests/content/since';

describe('api', () => {
  it('documents every runtime export of the package, and nothing else', () => {
    expect([...apiNames()].sort()).toEqual(Object.keys(library).sort());
  });

  it('lists each export once', () => {
    expect(new Set(apiNames()).size).toBe(apiNames().length);
  });

  it('points every entry at a page that exists and describes it', () => {
    Object.values(api)
      .flat()
      .forEach((entry) => {
        expect(findDoc(entry.page), entry.name).toBeDefined();
        expect(entry.summary.endsWith('.'), entry.name).toBe(true);
      });
  });
});

describe('api in Russian', () => {
  it('describes every export and every area', () => {
    expect(Object.keys(apiRu).sort()).toEqual([...apiNames()].sort());
    expect(Object.keys(areasRu)).toEqual(Object.keys(api));
    Object.values(apiRu).forEach((summary) => expect(summary.endsWith('.')).toBe(true));
  });
});

describe('apiTargets', () => {
  it('maps every exported name to the path of its guide', () => {
    expect([...apiTargets().keys()].sort()).toEqual([...apiNames()].sort());
    expect(apiTargets().get('signal')).toBe('/docs/signals');
    expect(apiTargets().get('createRouter')).toBe('/docs/routing');
  });

  it('leaves out the guide of the page that shows the code', () => {
    expect(apiTargets('/docs/signals').has('signal')).toBe(false);
    expect(apiTargets('/docs/signals').get('tags')).toBe('/docs/components');
  });

  it('points at a guide that exists', () => {
    const slugs = docs.map((doc) => doc.slug);
    apiTargets().forEach((path, name) => {
      expect(slugs, name).toContain(path.slice('/docs/'.length));
    });
  });
});

describe('since', () => {
  const exports = exportTags();
  const entries = Object.values(api).flat();
  const tagged = (version?: string): DocTag[] =>
    version === undefined ? [] : [{ name: 'since', text: version }];
  const entry = { name: 'show', summary: 'Shows. Available in 3.2, which is not released yet.' };

  it('marks every entry that says in which version it is available', () => {
    expect(unmarkedSentences(entries, exports)).toEqual([]);
  });

  it('marks every export added after 3.0', () => {
    expect(exports30).toHaveLength(111);
    expect(unmarkedExports(exports30, exports)).toEqual([]);
  });

  it('writes every version in full', () => {
    expect(malformedVersions(exports)).toEqual([]);
  });

  it('names an export whose tag is missing or differs from its sentence', () => {
    const sentence = [{ ...entry, page: 'components' }];
    expect(unmarkedSentences(sentence, new Map([['show', tagged()]]))).toEqual(['show']);
    expect(unmarkedSentences(sentence, new Map([['show', tagged('3.1.0')]]))).toEqual(['show']);
    expect(unmarkedSentences(sentence, new Map([['show', tagged('3.2.0')]]))).toEqual([]);
  });

  it('names a new export without a tag, and a tag that is not a full version', () => {
    const made = new Map([
      ['signal', tagged()],
      ['show', tagged()],
      ['match', tagged('3.2')],
    ]);
    expect(unmarkedExports(['signal'], made)).toEqual(['show']);
    expect(malformedVersions(made)).toEqual(['match']);
  });

  it('stops at an export whose names it cannot read', () => {
    ["export * from '@em/core/show';", 'export interface Made {}'].forEach((statement) => {
      expect(() => exportTags(statement)).toThrow('Not a named re-export');
    });
  });
});
