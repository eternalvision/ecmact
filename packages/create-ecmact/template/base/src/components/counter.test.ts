import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { Counter } from './counter';
import { setup } from '../setup';

beforeEach(setup);

afterEach(() => {
  document.body.replaceChildren();
});

describe('Counter', () => {
  it('starts at zero and counts clicks', () => {
    const counter = Counter();
    document.body.append(counter);
    const button = counter.querySelector('button');

    expect(button?.textContent).toBe('Count: 0');
    button?.click();
    button?.click();
    expect(button?.textContent).toBe('Count: 2');
  });
});
