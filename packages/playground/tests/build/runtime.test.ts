import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { readDeclarations, runtimeHash, typesJson } from '@play/build/runtime';

describe('runtimeHash', () => {
  it('is the first 12 hex digits of SHA-256 of index.js followed by types.json', () => {
    // sha256 of "ab"
    expect(runtimeHash('a', 'b')).toBe('fb8e20fc2e4c');
  });

  it('changes when either file changes', () => {
    const hash = runtimeHash('index', 'types');

    expect(runtimeHash('index2', 'types')).not.toBe(hash);
    expect(runtimeHash('index', 'types2')).not.toBe(hash);
  });
});

describe('readDeclarations', () => {
  let dir: string;

  beforeAll(() => {
    dir = mkdtempSync(join(tmpdir(), 'ecmact-play-'));
    mkdirSync(join(dir, 'core', 'deep'), { recursive: true });
    writeFileSync(join(dir, 'index.d.ts'), 'index');
    writeFileSync(join(dir, 'index.js'), 'code');
    writeFileSync(join(dir, 'core', 'deep', 'dom.d.ts'), 'dom');
    writeFileSync(join(dir, 'core', 'deep', 'dom.d.ts.map'), 'map');
  });

  afterAll(() => rmSync(dir, { recursive: true, force: true }));

  it('holds every .d.ts under its path, and nothing else', () => {
    expect(readDeclarations(dir)).toEqual({ 'core/deep/dom.d.ts': 'dom', 'index.d.ts': 'index' });
  });
});

describe('typesJson', () => {
  it('writes the files in the order of their paths, whatever order they were read in', () => {
    expect(typesJson({ 'b.d.ts': '2', 'a.d.ts': '1' })).toBe('{"a.d.ts":"1","b.d.ts":"2"}');
    expect(typesJson({ 'a.d.ts': '1', 'b.d.ts': '2' })).toBe('{"a.d.ts":"1","b.d.ts":"2"}');
  });
});
