import { describe, expect, it } from 'vitest';
import { linkAddress, linkText, referenceUrl } from '@site/llm/links';

describe('linkAddress', () => {
  it('turns a guide into its file, with the section', () => {
    expect(linkAddress('/docs/signals')).toBe('signals.md');
    expect(linkAddress('/docs/getting-started#create-a-project')).toBe(
      'getting-started.md#create-a-project',
    );
    expect(linkAddress('/docs/signals', referenceUrl)).toBe('https://ecmact.dev/llm/signals.md');
  });

  it('makes any other page of the site absolute, and keeps other addresses', () => {
    expect(linkAddress('/widgets#cart-chip')).toBe('https://ecmact.dev/widgets#cart-chip');
    expect(linkAddress('/widgets')).toBe('https://ecmact.dev/widgets');
    expect(linkAddress('https://github.com/x')).toBe('https://github.com/x');
  });
});

describe('linkText', () => {
  it('rewrites the links of a text, also with code or bold around', () => {
    expect(linkText('See [`signal()`](/docs/signals) and **[widgets](/docs/widgets)**.')).toBe(
      'See [`signal()`](signals.md) and **[widgets](widgets.md)**.',
    );
  });

  it('leaves code spans alone', () => {
    expect(linkText('Write `[docs](/docs/signals)`.')).toBe('Write `[docs](/docs/signals)`.');
  });
});
