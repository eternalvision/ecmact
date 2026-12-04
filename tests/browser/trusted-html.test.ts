import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { em, signal, tags } from '@em';

/** The part of `trustedTypes` these tests use. The repository has no Trusted Types typings (PL5). */
interface TrustedTypesApi {
  createPolicy(
    name: string,
    rules: { createHTML(markup: string): string },
  ): {
    createHTML(markup: string): unknown;
  };
  isHTML(value: unknown): boolean;
  emptyHTML: unknown;
}

const trusted = (globalThis as { trustedTypes?: TrustedTypesApi }).trustedTypes;

/** A policy of the test page, which does not enforce Trusted Types. */
let policy: ReturnType<TrustedTypesApi['createPolicy']>;

/**
 * Makes a `TrustedHTML` with the policy of the test page, typed as the string `html` takes: the repository
 * has no Trusted Types typings, so a test casts at the call (PL5).
 *
 * @param markup - The markup.
 * @returns The `TrustedHTML` object, typed as a string.
 */
const markup = (text: string) => policy.createHTML(text) as string;

beforeAll(() => {
  expect(trusted, 'this engine has no Trusted Types').toBeDefined();
  policy = trusted!.createPolicy('ecmact-test', { createHTML: (text) => text });
});

afterEach(() => {
  document.body.replaceChildren();
});

/**
 * Runs a call and names what it threw. The `TypeError` of an enforcing iframe is of the realm of the iframe,
 * so `instanceof TypeError` of the test page does not hold for it.
 *
 * @param call - The call.
 * @returns The `name` of the error, or `'none'`.
 */
const thrownName = (call: () => unknown) => {
  try {
    call();
  } catch (error) {
    return (error as Error).name;
  }
  return 'none';
};

/**
 * Makes an iframe whose document enforces Trusted Types, through a `<meta>` policy in its `srcdoc`.
 * The test page itself does not change.
 *
 * @returns The iframe, loaded, with its document.
 */
const enforcingFrame = async () => {
  const frame = document.createElement('iframe');
  frame.srcdoc =
    '<!doctype html><meta http-equiv="Content-Security-Policy" content="require-trusted-types-for \'script\'"><body></body>';
  const loaded = new Promise((resolve) => frame.addEventListener('load', resolve, { once: true }));
  document.body.append(frame);
  await loaded;
  const doc = frame.contentDocument!;
  const probe = doc.createElement('div');
  // a guard: the frame enforces here, or the tests below would prove nothing
  expect(thrownName(() => (probe.innerHTML = '<b>x</b>'))).toBe('TypeError');
  return { frame, doc };
};

/**
 * Runs a factory call with `document.createElement` redirected to the document of the iframe, so that the
 * first write of `html` happens on an enforcing page (the factory writes during the call).
 *
 * @param doc - The document of the enforcing iframe.
 * @param call - The factory call.
 * @returns What the call returns.
 */
const onEnforcingPage = <T>(doc: Document, call: () => T): T => {
  const spy = vi
    .spyOn(document, 'createElement')
    .mockImplementation(((tag: string, options?: ElementCreationOptions) =>
      doc.createElement(tag, options)) as typeof document.createElement);
  try {
    return call();
  } finally {
    spy.mockRestore();
  }
};

describe('html with a real policy on a page that does not enforce', () => {
  it('renders a TrustedHTML in an element, in a shadow root and as a function that changes', () => {
    expect(tags.div({ html: markup('<b>x</b>') }).innerHTML).toBe('<b>x</b>');
    expect(em.Card({ html: markup('<i>y</i>') }).shadowRoot!.innerHTML).toBe('<i>y</i>');
    const html = signal<string | null>(markup('<u>a</u>'));
    const element = tags.div({ html: () => html.value });
    expect(element.innerHTML).toBe('<u>a</u>');
    html.value = markup('<s>b</s>');
    expect(element.innerHTML).toBe('<s>b</s>');
    html.value = null;
    expect(element.innerHTML).toBe('');
  });

  it('gives a lookalike and a number an empty element', () => {
    expect(tags.div({ html: { toString: () => '<b>x</b>' } as unknown as string }).innerHTML).toBe(
      '',
    );
    expect(tags.div({ html: 7 as unknown as string }).innerHTML).toBe('');
  });

  it('empties an element, a shadow root and a template for "", null and a non-string value (AC-08)', () => {
    for (const value of ['', null, 7 as unknown as string]) {
      expect(tags.div({ html: value }).childNodes).toHaveLength(0);
      const card = em.Card({ html: value });
      expect(card.shadowRoot!.childNodes).toHaveLength(0);
      const template = tags.template({ html: value });
      expect(template.content.childNodes).toHaveLength(0);
    }
    const html = signal<string | null>('<b>x</b>');
    const template = tags.template({ html: () => html.value });
    expect(template.content.childNodes).toHaveLength(1);
    html.value = null;
    expect(template.content.childNodes).toHaveLength(0);
  });
});

describe('html where trustedTypes has no isHTML, on a page that does not enforce', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('behaves as 3.0: null, "" and a number give an empty element, a shadow root and a template', () => {
    vi.stubGlobal('trustedTypes', { createPolicy: () => ({}) });
    for (const value of [null, '', 7 as unknown as string]) {
      expect(tags.div({ html: value }).childNodes).toHaveLength(0);
      expect(em.Card({ html: value }).shadowRoot!.childNodes).toHaveLength(0);
      expect(tags.template({ html: value }).content.childNodes).toHaveLength(0);
    }
    expect(tags.div({ html: '<b>x</b>' }).innerHTML).toBe('<b>x</b>');
  });
});

describe('html on a page that enforces Trusted Types', () => {
  it('renders a TrustedHTML in an element (AC-03)', async () => {
    const { doc } = await enforcingFrame();
    const element = onEnforcingPage(doc, () => tags.div({ html: markup('<b>x</b>') }));
    expect(element.ownerDocument).toBe(doc);
    expect(element.innerHTML).toBe('<b>x</b>');
  });

  it('throws TypeError from the factory call for a non-empty string (AC-04)', async () => {
    const { doc } = await enforcingFrame();
    expect(thrownName(() => onEnforcingPage(doc, () => tags.div({ html: '<b>x</b>' })))).toBe(
      'TypeError',
    );
  });

  it('leaves the element empty for null and "" without throwing (AC-05)', async () => {
    const { doc } = await enforcingFrame();
    for (const value of [null, '']) {
      const element = onEnforcingPage(doc, () => tags.div({ html: value }));
      expect(element.ownerDocument).toBe(doc);
      expect(element.childNodes).toHaveLength(0);
    }
  });

  it('gives a lookalike and a number an empty element without throwing (AC-07)', async () => {
    const { doc } = await enforcingFrame();
    for (const value of [{ toString: () => '<b>x</b>' }, 7]) {
      const element = onEnforcingPage(doc, () => tags.div({ html: value as unknown as string }));
      expect(element.ownerDocument).toBe(doc);
      expect(element.childNodes).toHaveLength(0);
    }
  });

  it('follows a function that changes between TrustedHTML values and null, in an element moved into the page (AC-03, AC-05)', async () => {
    const { doc } = await enforcingFrame();
    const html = signal<string | null>(markup('<i>a</i>'));
    const element = tags.div({ html: () => html.value });
    doc.body.append(element);
    expect(element.innerHTML).toBe('<i>a</i>');
    html.value = markup('<b>b</b>');
    expect(element.innerHTML).toBe('<b>b</b>');
    html.value = null;
    expect(element.innerHTML).toBe('');
    html.value = '';
    expect(element.innerHTML).toBe('');
  });

  it('renders a TrustedHTML in the shadow root of a component moved into the page (AC-03)', async () => {
    const { doc } = await enforcingFrame();
    const html = signal<string | null>(markup('<i>a</i>'));
    const card = em.Card({ html: () => html.value });
    doc.body.append(card);
    expect(card.shadowRoot!.innerHTML).toBe('<i>a</i>');
    html.value = markup('<b>b</b>');
    expect(card.shadowRoot!.innerHTML).toBe('<b>b</b>');
    html.value = null;
    expect(card.shadowRoot!.innerHTML).toBe('');
  });
});

describe('srcdoc on a page that does not enforce', () => {
  it('renders a TrustedHTML, a signal, a function and an empty value in an iframe', () => {
    expect(tags.iframe({ srcdoc: markup('<b>x</b>') }).getAttribute('srcdoc')).toBe('<b>x</b>');
    const srcdoc = signal<string | null>(markup('<u>a</u>'));
    const frame = tags.iframe({ srcdoc });
    expect(frame.getAttribute('srcdoc')).toBe('<u>a</u>');
    srcdoc.value = markup('<s>b</s>');
    expect(frame.getAttribute('srcdoc')).toBe('<s>b</s>');
    srcdoc.value = null;
    expect(frame.hasAttribute('srcdoc')).toBe(false);
    expect(tags.iframe({ srcdoc: () => markup('<i>c</i>') }).getAttribute('srcdoc')).toBe(
      '<i>c</i>',
    );
    expect(tags.iframe({ srcdoc: '' }).getAttribute('srcdoc')).toBe('');
    expect(tags.iframe({ srcdoc: '<b>x</b>' }).getAttribute('srcdoc')).toBe('<b>x</b>');
  });
});

describe('srcdoc on a page that enforces Trusted Types', () => {
  it('renders a TrustedHTML, plain and from a function (AC-srcdoc-1)', async () => {
    const { doc } = await enforcingFrame();
    const plain = onEnforcingPage(doc, () => tags.iframe({ srcdoc: markup('<b>x</b>') }));
    expect(plain.ownerDocument).toBe(doc);
    expect(plain.getAttribute('srcdoc')).toBe('<b>x</b>');
    const fromFunction = onEnforcingPage(doc, () =>
      tags.iframe({ srcdoc: () => markup('<i>y</i>') }),
    );
    expect(fromFunction.getAttribute('srcdoc')).toBe('<i>y</i>');
  });

  it('follows a signal between TrustedHTML values, "" and null, in an element moved into the page (AC-srcdoc-1)', async () => {
    const { doc } = await enforcingFrame();
    const srcdoc = signal<string | null>(markup('<i>a</i>'));
    const frame = tags.iframe({ srcdoc });
    doc.body.append(frame);
    expect(frame.getAttribute('srcdoc')).toBe('<i>a</i>');
    srcdoc.value = markup('<b>b</b>');
    expect(frame.getAttribute('srcdoc')).toBe('<b>b</b>');
    srcdoc.value = '';
    expect(frame.getAttribute('srcdoc')).toBe('');
    srcdoc.value = markup('<u>c</u>');
    srcdoc.value = null;
    expect(frame.hasAttribute('srcdoc')).toBe(false);
  });

  it('throws TypeError for a non-empty string (AC-srcdoc-2)', async () => {
    const { doc } = await enforcingFrame();
    expect(thrownName(() => onEnforcingPage(doc, () => tags.iframe({ srcdoc: '<b>x</b>' })))).toBe(
      'TypeError',
    );
  });

  it('does not throw for "", null, false and undefined (AC-srcdoc-3)', async () => {
    const { doc } = await enforcingFrame();
    const empty = onEnforcingPage(doc, () => tags.iframe({ srcdoc: '' }));
    expect(empty.ownerDocument).toBe(doc);
    expect(empty.getAttribute('srcdoc')).toBe('');
    for (const value of [null, false, undefined]) {
      const frame = onEnforcingPage(doc, () => tags.iframe({ srcdoc: value as unknown as string }));
      expect(frame.hasAttribute('srcdoc')).toBe(false);
    }
  });
});
