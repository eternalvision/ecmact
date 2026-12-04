// needs: @types/trusted-types
// The same file as `trusted-not-loaded.ts` with the one line that loads the global: the value compiles.
/// <reference types="trusted-types" />
import { tags } from 'ecmact';
import type { TrustedHTML as SanitizedHTML } from 'trusted-types/lib';

declare const sanitized: SanitizedHTML;

const { div } = tags;

export const text = div({ html: '<b>x</b>' });
export const fromClass = div({ html: sanitized });
export const frameFromClass = tags.iframe({ srcdoc: sanitized });
