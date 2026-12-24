import { em, tags } from 'ecmact';

export { em as libraryEm };
export const Badge = () => em.LibraryBadge({}, tags.span('from the library'));
