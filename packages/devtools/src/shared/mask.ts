/** A query parameter whose name holds one of these words has a secret for a value. */
const secret = /token|key|secret|password|auth|session|sig/i;

/** The user and password of an address. */
const userinfo = /\/\/[^/\s?#"<>]*@/g;

/** A parameter of a query or of a fragment. */
const parameter = /([?&#])([^=&#?\s"'<>]*)=([^&#\s"<>]*)/g;

/** What may follow a value in a sentence or in a stack and is no part of it. */
const closing = ")']}.,;:";

/**
 * Says whether the name of a parameter is one of a secret, also when it is encoded.
 *
 * @param name - The name as it stands in the address.
 * @returns Whether its value is to be hidden.
 */
const isSecret = (name: string): boolean => {
  try {
    return secret.test(decodeURIComponent(name));
  } catch {
    return secret.test(name);
  }
};

/**
 * Takes the secrets out of a text before it is shown or copied: the user and password of every address, and the value of
 * a query parameter with a telling name (P12). The line and column after an address stay.
 *
 * @param text - Any text.
 * @returns The text with `…` for each secret value.
 */
export const mask = (text: string): string =>
  text
    .replace(userinfo, '//')
    .replace(parameter, (all, mark: string, name: string, value: string) => {
      if (!isSecret(name)) return all;
      let end = value.length;
      while (end > 0 && closing.includes(value[end - 1])) end -= 1;
      const position = /(?::\d+){2}$/.exec(value.slice(0, end));
      if (position) end = position.index;
      return end === 0 ? all : `${mark}${name}=…${value.slice(end)}`;
    });
