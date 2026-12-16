import { type Route, show, signal, tags } from 'ecmact';

const { button, dd, div, dl, dt, form, h1, input, label, p, section, span, textarea } = tags;

const heading = 'text-[clamp(1.8rem,5.5vw,2.6rem)] leading-[1.05] font-bold tracking-[-0.05em]';
const buttonClass =
  'cursor-pointer rounded-[4px] bg-[var(--primary)] px-[1.1rem] py-[0.65rem] font-medium leading-[1.2] text-[var(--on-primary)] hover:bg-[var(--primary-hover)] active:translate-y-px focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-[var(--focus)]';
const ddt = 'text-[var(--muted)]';
const ddd = 'm-0 break-words whitespace-pre-wrap';
const fieldClass =
  'rounded-[var(--radius)] border border-[var(--border)] bg-[var(--bg)] px-[0.7rem] py-[0.55rem] text-[var(--text)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus)]';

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
        class: 'grid gap-4',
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
        { class: 'grid gap-[0.3rem] text-[0.9rem]' },
        span('Email'),
        input({
          class: fieldClass,
          name: 'email',
          type: 'email',
          autocomplete: 'email',
          required: true,
          bind: email,
        }),
      ),
      label(
        { class: 'grid gap-[0.3rem] text-[0.9rem]' },
        span('Message'),
        textarea({ class: fieldClass, name: 'message', rows: 5, required: true, bind: message }),
      ),
      p(button({ type: 'submit', class: buttonClass }, 'Send')),
    );

  /**
   * Shows the entered values and a way back to an empty form.
   *
   * @param value - A getter of the values that were sent.
   * @returns The result.
   */
  const Result = (value: () => Message) =>
    div(
      {
        class:
          'grid gap-4 rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface)] p-4',
        role: 'status',
      },
      p('Thank you. Nothing was sent: this form has no server. Here is what you entered:'),
      dl(
        { class: 'grid grid-cols-[max-content_1fr] gap-x-4 gap-y-[0.4rem]' },
        dt({ class: ddt }, 'Name'),
        dd({ class: ddd }, value().name),
        dt({ class: ddt }, 'Email'),
        dd({ class: ddd }, value().email),
        dt({ class: ddt }, 'Message'),
        dd({ class: ddd }, value().message),
      ),
      p(
        button(
          {
            type: 'button',
            class: buttonClass,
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

  return section(
    { class: 'grid gap-4' },
    h1({ class: heading }, 'Contact'),
    show(sent, Result, Form),
  );
};

/** The contact route. */
export const contactRoute: Route = { path: 'contact', view: Contact };
