import { type Route, show, signal, tags } from 'ecmact';

const { button, dd, div, dl, dt, form, h1, input, label, p, section, span, textarea } = tags;

/** What the form collected. */
interface Message {
  name: string;
  email: string;
  message: string;
}

/**
 * The contact page: a native form with the browser's own validation, `bind` to tie each control to a signal,
 * and `show` to replace the form with the entered values after a valid submit. Nothing is sent anywhere.
 *
 * @returns The page.
 */
export const Contact = () => {
  const name = signal('');
  const email = signal('');
  const message = signal('');
  const sent = signal<Message | undefined>(undefined);

  /**
   * Builds the form. The browser validates it before it fires `submit`, so a handler only sees valid values.
   *
   * @returns The form.
   */
  const Form = () =>
    form(
      {
        class: 'form',
        onsubmit: (event) => {
          event.preventDefault();
          sent.value = { name: name.value, email: email.value, message: message.value };
        },
      },
      label(
        span('Name'),
        input({ name: 'name', autocomplete: 'name', required: true, bind: name }),
      ),
      label(
        span('Email'),
        input({ name: 'email', type: 'email', autocomplete: 'email', required: true, bind: email }),
      ),
      label(span('Message'), textarea({ name: 'message', rows: 5, required: true, bind: message })),
      p(button({ type: 'submit', class: 'button' }, 'Send')),
    );

  /**
   * Shows the entered values and a way back to an empty form.
   *
   * @param value - A getter of the values that were sent.
   * @returns The result.
   */
  const Result = (value: () => Message) =>
    div(
      { class: 'result', role: 'status' },
      p('Thank you. Nothing was sent: this form has no server. Here is what you entered:'),
      dl(
        dt('Name'),
        dd(value().name),
        dt('Email'),
        dd(value().email),
        dt('Message'),
        dd(value().message),
      ),
      p(
        button(
          {
            type: 'button',
            class: 'button',
            onclick: () => {
              name.value = '';
              email.value = '';
              message.value = '';
              sent.value = undefined;
            },
          },
          'Write another message',
        ),
      ),
    );

  return section({ class: 'page' }, h1('Contact'), show(sent, Result, Form));
};

/** The contact route. */
export const contactRoute: Route = { path: 'contact', view: Contact };
