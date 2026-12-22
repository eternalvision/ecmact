import { describe, expect, it } from 'vitest';
import { demoTitles, groupTitles } from '@site/demos/titles';

describe('titles', () => {
  it('give every demo and every group a title in both languages', () => {
    for (const titles of [...Object.values(demoTitles), ...Object.values(groupTitles)]) {
      expect(titles.en.length).toBeGreaterThan(0);
      expect(titles.ru).toMatch(/[а-яё]/i);
    }
    expect(Object.keys(groupTitles)).toEqual([
      'start',
      'state',
      'interface',
      'requests',
      'lifecycle',
    ]);
    expect(Object.keys(demoTitles)).toHaveLength(13);
  });
});
