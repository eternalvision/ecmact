import { describe, expect, it } from 'vitest';
import { mask } from '@dev/shared/mask';

describe('mask (P12)', () => {
  it.each([
    ['http://user:pa@ss@host/x', 'http://host/x'],
    ['ftp://user@host', 'ftp://host'],
    ['/api/x?access_token=abc', '/api/x?access_token=…'],
    ['?a=1&apiKey=k&b=2', '?a=1&apiKey=…&b=2'],
    ['?client_SECRET=s#auth=z', '?client_SECRET=…#auth=…'],
    ['?password=p&sessionid=q&sig=r&Auth=t', '?password=…&sessionid=…&sig=…&Auth=…'],
    ['?access%5Ftoken=abc', '?access%5Ftoken=…'],
    ['?bad%=1&token=%', '?bad%=1&token=…'],
    ['invalid url "/x?key=a\'b)c"', 'invalid url "/x?key=…"'],
    ['(http://h/a.ts?token=abc:12:5)', '(http://h/a.ts?token=…:12:5)'],
    ["see '/x?token=abc'.", "see '/x?token=…'."],
    ['?token=', '?token='],
    ['?page=2&ref=readme', '?page=2&ref=readme'],
    ['a // b @ c, mail@host', 'a // b @ c, mail@host'],
  ])('%s', (text, masked) => {
    expect(mask(text)).toBe(masked);
  });

  it('takes a long hostile text in linear time', () => {
    const started = performance.now();
    mask(`?token=${')'.repeat(200_000)} ${'//'.repeat(100_000)} ${'?'.repeat(100_000)}`);
    expect(performance.now() - started).toBeLessThan(1000);
  });
});
