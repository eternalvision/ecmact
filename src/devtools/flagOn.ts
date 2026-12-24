/** The module that the development build puts in place of `flag`. */
// `dev` comes first, the hook reads it while the circle is evaluated.
export { dev } from '@em/devtools/devOn';
// The version and `warn` come before the signals too: the signals module attaches the copy while it is evaluated, when a tool may read the
// version and a failed `attach` is reported.
export { version } from '@em-package';
export { warn as ownWarn } from '@em/utils/warn';
export { silentComputed as ownComputed, silentSignal as ownSignal } from '@em/signals/signals';
