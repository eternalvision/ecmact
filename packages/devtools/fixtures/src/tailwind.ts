import './styles.css';
import './tailwind.css';
import { configure, mount } from 'ecmact';
import { App } from './app';
import tailwind from './tailwind.css?inline';

// the app of AC-16 and AC-71: light DOM, another prefix and the real Tailwind, which `configure` hands to components
// with a shadow root only, so the page loads it too
configure({ shadow: false, prefix: 'my', styles: [tailwind] });
mount('#app', App());
