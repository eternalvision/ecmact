import * as library from 'ecmact';
import { describe, expect, it } from 'vitest';
import { api, apiNames, apiRu, apiTargets, areasRu } from '@site/content/api';
import { docs, findDoc } from '@site/content/docs/index';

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
