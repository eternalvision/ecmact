// the library comes first, so it is evaluated before the module of the app asks for ECMact (AC-10)
import { Badge, libraryEm } from 'fixture-library';
import { em, mount, tags } from 'ecmact';

mount('#app', em.LibraryPage({}, Badge(), tags.p(libraryEm === em ? 'one copy' : 'two copies')));
