/** A query parameter whose name holds one of these words has a secret for a value. */
const secret = /token|key|secret|password|auth|session|sig/i;

/** The start of a parameter of a query or of a fragment. */
const parameter = /[?&#;]([^=&#?;\s"<>]*)=/g;

/** The value of a secret, with all that may belong to it. */
const whole = /[^&#\s"<>]*/y;

/** The value of another parameter, up to the next one, which may be an address inside the address. */
const plain = /[^&#?;\s"<>]*/y;

/** A stretch of a text that an address can stand in. */
const word = /[^\s"<>]+/g;

/** Where the host of an address starts: after `scheme:` and its slashes, or after the two of one without a scheme. */
const authority = /:[\\/]+|(?<![\\/:])[\\/]{2,}/g;

/** What stands there, up to the path, the query or the fragment. */
const segment = /[^\\/?#]*/y;

/** A host with or without a port, which holds no user and no password. */
const hostAndPort = /^(\[[^\]]*\]|[^:[\]]*)(:\d*)?$/;

/** What may follow a value in a sentence and is no part of it. */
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
 * Takes the user and password out of the addresses of one word. A password written as it is may hold `/`, `?` or `#`:
 * then what follows the colon is no port, and all up to the last `@` goes.
 *
 * @param text - A stretch without spaces and quotes.
 * @returns The stretch without users and passwords.
 */
const hideUsers = (text: string): string => {
  const last = text.lastIndexOf('@');
  if (last < 0) return text;
  const starts = new RegExp(authority);
  let masked = '';
  let done = 0;
  while (starts.exec(text)) {
    const start = starts.lastIndex;
    if (start < done) continue;
    segment.lastIndex = start;
    const host = (segment.exec(text) as RegExpExecArray)[0];
    const at = host.lastIndexOf('@');
    let end = at < 0 ? -1 : start + at;
    if (at < 0 && !hostAndPort.test(host)) end = last;
    if (end < start) continue;
    masked += text.slice(done, start);
    done = end + 1;
  }
  return masked + text.slice(done);
};

/**
 * Puts `…` for a secret value and leaves the punctuation after it, and in a frame of a stack the line and column.
 *
 * @param value - The value as it stands.
 * @param frame - Whether it stands in a frame of a stack.
 * @returns The hidden value.
 */
const hide = (value: string, frame: boolean): string => {
  const position = frame ? /(?::\d+){2}\)?$/.exec(value) : null;
  if (position) {
    return position.index === 0 ? value : `…${value.slice(position.index)}`;
  }
  let end = value.length;
  while (end > 0 && closing.includes(value[end - 1])) end -= 1;
  if (value === '') return value;
  return end === 0 ? '…' : `…${value.slice(end)}`;
};

/**
 * Hides the values of the parameters. The scan goes on inside the value of a harmless one, so an address that stands in
 * another address is masked too.
 *
 * @param text - The text.
 * @param frame - Whether it holds frames of a stack.
 * @param hides - Says whether the value of a harmless name holds a secret all the same.
 * @returns The masked text.
 */
const scan = (text: string, frame: boolean, hides: (value: string) => boolean): string => {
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
    masked += text.slice(done, start) + hide(value, frame);
    done = start + value.length;
    names.lastIndex = done;
  }
  return masked + text.slice(done);
};

/**
 * Says whether a stretch holds a secret once it is decoded, such as an address passed on as a parameter or in a path.
 * Three levels are looked at, and the start of the decoded text counts as the start of a parameter.
 *
 * @param value - The value of a parameter, or a word.
 * @returns Whether to hide it as a whole.
 */
const encodedSecret = (value: string): boolean => {
  let text = value;
  for (let level = 0; level < 3 && text.includes('%'); level += 1) {
    text = decode(text);
    const query = `?${text}`;
    if (text.replace(word, hideUsers) !== text || scan(query, true, () => false) !== query) {
      return true;
    }
  }
  return false;
};

/**
 * Takes the secrets out of a text before it is shown or copied: the user and password of every address, and the value of
 * a query parameter with a telling name (P12).
 *
 * @param text - Any text.
 * @param frame - Whether it holds frames of a stack, whose line and column after an address stay.
 * @returns The text with `…` for each secret.
 */
export const mask = (text: string, frame = false): string =>
  scan(text.replace(word, hideUsers), frame, encodedSecret).replace(word, (stretch) =>
    encodedSecret(stretch) ? '…' : stretch,
  );
