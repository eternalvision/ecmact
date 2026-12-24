/** The module that the development build puts in place of `flag`. */
export { silentComputed as ownComputed, silentSignal as ownSignal } from '@em/signals/signals';
export { version } from '@em-package';

/** Whether this copy is a development one. */
export const dev = true;
