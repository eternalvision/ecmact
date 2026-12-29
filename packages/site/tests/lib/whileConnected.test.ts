import { afterEach, describe, expect, it, vi } from 'vitest';
import { whileConnected } from '@site/lib/whileConnected';

afterEach(() => {
  document.body.replaceChildren();
});

describe('whileConnected', () => {
  it('starts in the document, stops when it leaves and starts again when it is put back, without being seen', () => {
    const stop = vi.fn();
    const start = vi.fn(() => stop);
    const element = whileConnected(start);
    expect(start).not.toHaveBeenCalled();
    expect(element.hidden).toBe(true);
    document.body.append(element);
    expect(start).toHaveBeenCalledTimes(1);
    element.remove();
    expect(stop).toHaveBeenCalledTimes(1);
    document.body.append(element);
    expect(start).toHaveBeenCalledTimes(2);
  });
});
