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
    ["see '/x?token=abc'.", "see '/x?token=…'."],
    ['?token=', '?token='],
    ['?page=2&ref=readme', '?page=2&ref=readme'],
    ['a // b @ c, mail@host', 'a // b @ c, mail@host'],
    ['?next=/cb?access_token=abc', '?next=/cb?access_token=…'],
    ['/login?back=?a=1?sig=abc&x=2', '/login?back=?a=1?sig=…&x=2'],
    ['?next=%2Fcb%3Faccess_token%3Dabc&x=1', '?next=…&x=1'],
    ['?next=%252Fcb%253Ftoken%253Dabc', '?next=…'],
    ['?to=https%3A%2F%2Fu%3Apw%40host', '?to=…'],
    ['?q=a%20b%3Fpage%3D2&t=100%', '?q=a%20b%3Fpage%3D2&t=100%'],
    ['https:/user:hunter2@api.example.com/x', 'https:/api.example.com/x'],
    ['http://user:pa#ss@host/x', 'http://host/x'],
    ['Failed to parse URL from http://user:pa/s?s@host', 'Failed to parse URL from http://host'],
    ['https:\\\\u:pw@h', 'https:\\\\h'],
    ['a=http://x,http://u:p@h', 'a=http://x,http://h'],
    ['//localhost:5173/node_modules/@scope/a', '//localhost:5173/node_modules/@scope/a'],
    ['http://[::1]:5173/@vite/client', 'http://[::1]:5173/@vite/client'],
    ['file:///C:/a/@s/b', 'file:///C:/a/@s/b'],
    ['?token=:1234:5678', '?token=…'],
    ['?auth=bob:1234:5678', '?auth=…'],
    ['?sig=v0:1531420618:12', '?sig=…'],
    ['?token=).;', '?token=…'],
    ['/proxy/https%3A%2F%2Fapi.x%2Fv%3Faccess_token%3Dabc', '…'],
    ['GET /proxy/https%3A%2F%2Fu%3Apw%40host failed', 'GET … failed'],
    ['?state=access_token%3Dabc%26x%3D1', '?state=…'],
    ['?a=1;token=abc', '?a=1;token=…'],
    ["?user's_token=abc", "?user's_token=…"],
  ])('%s', (text, masked) => {
    expect(mask(text)).toBe(masked);
  });

  it.each([
    ['(http://h/a.ts?token=abc:12:5)', '(http://h/a.ts?token=…:12:5)'],
    ['    at f (http://h/a.ts?token=:12:5)', '    at f (http://h/a.ts?token=:12:5)'],
    ['f@http://h/a.ts?sig=v0:1531420618:12:5', 'f@http://h/a.ts?sig=…:12:5'],
    ['    at f (http://h/a.ts?x=%20&token=abc:1:2)', '    at f (http://h/a.ts?x=%20&token=…:1:2)'],
    ['?password=abc', '?password=…'],
  ])('keeps the position of a frame: %s', (text, masked) => {
    expect(mask(text, true)).toBe(masked);
  });

  it('takes a long hostile text in linear time', () => {
    const started = performance.now();
    mask(`?token=${')'.repeat(200_000)} ${'//'.repeat(100_000)} ${'?'.repeat(100_000)}`);
    mask(`${'?a='.repeat(100_000)} ?a=${'%25'.repeat(100_000)} ${'?a=%'.repeat(100_000)}`);
    mask(
      `${'//a:x'.repeat(100_000)}@ ${'a'.repeat(1_000_000)} ${'/'.repeat(200_000)}@ ${':/@'.repeat(100_000)}`,
    );
    expect(performance.now() - started).toBeLessThan(5000);
  });
});
