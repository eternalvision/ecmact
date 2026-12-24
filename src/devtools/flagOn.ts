/** The module that the development build puts in place of `flag`. */
// The version and `warn` come first: the signals module attaches the copy while it is evaluated, when a tool may read the
// version and a failed `attach` is reported.
export { version } from '@em-package';
export { warn as ownWarn } from '@em/utils/warn';
export { silentComputed as ownComputed, silentSignal as ownSignal } from '@em/signals/signals';

/** Whether this copy is a development one. */
export const dev = true;
