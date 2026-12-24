/** A query parameter whose name holds one of these words has a secret for a value. */
const secret = /token|key|secret|password|auth|session|sig/i;

/** The user and password of an address. */
const userinfo = /\/\/[^/\s?#"<>]*@/g;

/** The start of a parameter of a query or of a fragment. */
const parameter = /[?&#]([^=&#?\s"'<>]*)=/g;

/** The value of a secret, with all that may belong to it. */
const whole = /[^&#\s"<>]*/y;

/** The value of another parameter, up to the next one, which may be an address inside the address. */
const plain = /[^&#?\s"<>]*/y;

/** What may follow a value in a sentence or in a stack and is no part of it. */
const closing = ")']}.,;:";

/**
 * Takes one level of percent encoding off a text. Unlike `decodeURIComponent` it takes any text.
 *
 * @param text - The text.
 * @returns The text with each `%xx` as its character.
 */
const decode = (text: string): string =>
  text.replace(/%([0-9a-f]{2})/gi, (_, hex: string) => String.fromCharCode(parseInt(hex, 16)));

/**
 * Puts `…` for a secret value and leaves what follows it: punctuation, and the line and column of a stack.
 *
 * @param value - The value as it stands.
 * @returns The hidden value.
 */
const hide = (value: string): string => {
  let end = value.length;
  while (end > 0 && closing.includes(value[end - 1])) end -= 1;
  const position = /(?::\d+){2}$/.exec(value.slice(0, end));
  if (position) end = position.index;
  return end === 0 ? value : `…${value.slice(end)}`;
};

/**
 * Hides the values of the parameters. The scan goes on inside the value of a harmless one, so an address that stands in
 * another address is masked too.
 *
 * @param text - The text.
 * @param hides - Says whether the value of a harmless name holds a secret all the same.
 * @returns The masked text.
 */
const scan = (text: string, hides: (value: string) => boolean): string => {
  const names = new RegExp(parameter);
  let masked = '';
  let done = 0;
  for (let found = names.exec(text); found; found = names.exec(text)) {
    const start = names.lastIndex;
    const named = secret.test(decode(found[1]));
    const pattern = named ? whole : plain;
    pattern.lastIndex = start;
    const value = (pattern.exec(text) as RegExpExecArray)[0];
    if (!named && !hides(value)) continue;
    masked += text.slice(done, start) + hide(value);
    done = start + value.length;
    names.lastIndex = done;
  }
  return masked + text.slice(done);
};

/**
 * Says whether a value holds a secret once it is decoded, such as an address passed on as a parameter. Three levels are
 * looked at.
 *
 * @param value - The value of a parameter.
 * @returns Whether to hide it as a whole.
 */
const encodedSecret = (value: string): boolean => {
  let text = value;
  for (let level = 0; level < 3 && text.includes('%'); level += 1) {
    text = decode(text);
    if (scan(text.replace(userinfo, '//'), () => false) !== text) return true;
  }
  return false;
};

/**
 * Takes the secrets out of a text before it is shown or copied: the user and password of every address, and the value of
 * a query parameter with a telling name (P12). The line and column after an address stay.
 *
 * @param text - Any text.
 * @returns The text with `…` for each secret value.
 */
export const mask = (text: string): string => scan(text.replace(userinfo, '//'), encodedSecret);
