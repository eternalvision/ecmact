import { em, tags } from 'ecmact';
import { describe, expect, it } from 'vitest';
import { setup } from './setup';

describe('setup', () => {
  it('makes components render into the light DOM', () => {
    setup();
    const probe = em.Probe(tags.p('Visible to the page stylesheet'));
    document.body.append(probe);

    expect(probe.shadowRoot).toBeNull();
    expect(probe.querySelector('p')?.textContent).toBe('Visible to the page stylesheet');
    probe.remove();
  });
});
