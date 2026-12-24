// no stylesheet import here: the dev server would add a style element, which the policy of the page refuses
import { mount } from 'ecmact';
import { App } from './app';
import { setup } from './setup';

setup();
mount('#app', App());
