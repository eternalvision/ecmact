/**
 * The `dev` of the production flag. It is a module of its own that imports nothing, so that it is evaluated before the hook
 * reads it, whichever module of the import circle a graph is entered through.
 */
export const dev = false;
