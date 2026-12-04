// types: trusted-types
// needs: @types/trusted-types
// The global of `@types/trusted-types` is loaded: `html` takes the value of a policy, the class of
// `trusted-types/lib` (what DOMPurify returns) and a string, and still rejects what is not markup.
import { em, signal, tags, type Props } from 'ecmact';
import type { TrustedHTML as SanitizedHTML } from 'trusted-types/lib';

declare const policy: TrustedTypePolicy;
declare const sanitized: SanitizedHTML;
/** The signature of `DOMPurify.sanitize(markup, { RETURN_TRUSTED_TYPE: true })`. */
declare const sanitize: (markup: string, config: { RETURN_TRUSTED_TYPE: true }) => SanitizedHTML;

const { div } = tags;
const markup = signal(policy.createHTML('<b>x</b>'));

export const plain = div({ html: policy.createHTML('<b>x</b>') });
export const fromClass = div({ html: sanitized });
export const fromSanitizer = div({ html: sanitize('<b>x</b>', { RETURN_TRUSTED_TYPE: true }) });
export const reactive = div({ html: () => policy.createHTML('<b>x</b>') });
export const fromSignal = div({ html: markup });
export const switching = div({ html: () => (markup.value ? sanitized : null) });
export const text = div({ html: '<b>x</b>' });
export const off = div({ html: null });

export const Card = em.Card({ html: sanitized });
export const wrapper: Props['html'] = policy.createHTML('<b>x</b>');

// @ts-expect-error a number is not markup
div({ html: 1 });
// @ts-expect-error a plain object is not markup
div({ html: { toString: () => '<b>x</b>' } });
// @ts-expect-error an array is not markup
div({ html: ['<b>x</b>'] });
