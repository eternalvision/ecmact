// No Trusted Types typings in the project: `html` takes only strings.
import { signal, tags } from 'ecmact';

const { div } = tags;
const markup = signal('<b>x</b>');

export const text = div({ html: '<b>x</b>' });
export const reactive = div({ html: () => '<b>x</b>' });
export const fromSignal = div({ html: markup });
export const off = div({ html: null });

// @ts-expect-error a number is not markup
div({ html: 1 });
// @ts-expect-error a plain object is not markup
div({ html: { toString: () => '<b>x</b>' } });
// @ts-expect-error an array is not markup
div({ html: ['<b>x</b>'] });

export const frame = tags.iframe({ srcdoc: '<b>x</b>' });
export const frameReactive = tags.iframe({ srcdoc: () => '<b>x</b>' });
export const frameOff = tags.iframe({ srcdoc: null });
// @ts-expect-error a number is not markup
tags.iframe({ srcdoc: 1 });
