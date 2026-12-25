import './styles.css';
import { em, mount, signal, tags } from 'ecmact';

// the app of AC-65: a signal, a component and a listener that throws, which reaches `report` of the library
const pressed = signal(false);

mount(
  '#app',
  em.Broken(
    {},
    tags.button(
      {
        type: 'button',
        onclick: () => {
          pressed.value = true;
          throw new Error('the listener broke');
        },
      },
      () => (pressed.value ? 'pressed' : 'press me'),
    ),
  ),
);
