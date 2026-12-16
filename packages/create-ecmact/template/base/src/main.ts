import './styles.css';
import './reset.css';
import './app.css';
import { mount } from 'ecmact';
import { router } from './router';
import { setup } from './setup';

setup();
mount('#app', router.outlet());
