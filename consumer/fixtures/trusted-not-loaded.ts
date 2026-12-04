// needs: @types/trusted-types
// The package is installed and `types` is empty, so its global is not loaded: a value typed with the
// class of `trusted-types/lib` is rejected on `html`. A string still compiles.
import { tags } from 'ecmact';
import type { TrustedHTML as SanitizedHTML } from 'trusted-types/lib';

declare const sanitized: SanitizedHTML;

const { div } = tags;

export const text = div({ html: '<b>x</b>' });

// @ts-expect-error the global TrustedHTML is not loaded, so html takes only strings
div({ html: sanitized });

export const frameText = tags.iframe({ srcdoc: '<b>x</b>' });

// @ts-expect-error the global TrustedHTML is not loaded, so srcdoc takes only strings
tags.iframe({ srcdoc: sanitized });
