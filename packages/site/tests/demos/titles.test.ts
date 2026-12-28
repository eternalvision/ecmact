import { describe, expect, it } from 'vitest';
import { demoTitles, groupTitles } from '@site/demos/titles';

describe('titles', () => {
  it('give estimate and its group a title in both languages', () => {
    for (const titles of [...Object.values(demoTitles), ...Object.values(groupTitles)]) {
      expect(titles.en.length).toBeGreaterThan(0);
      expect(titles.ru).toMatch(/[а-яё]/i);
    }
    expect(Object.keys(groupTitles)).toEqual(['start']);
    expect(Object.keys(demoTitles)).toEqual(['estimate']);
  });
});
