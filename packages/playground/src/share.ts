/** The start of every value of format 1 (D174). */
export const versionPrefix = 'v1.';

/** The most UTF-8 bytes a link may carry once inflated: 1 MiB (H09, PG8). */
export const maxCodeBytes = 1_048_576;

/**
 * The longest address Share makes, in characters (S03, PG13). A fragment never reaches a server, so no server limit
 * applies; this number sits below the smallest limit expected of chat tools and issue trackers, and it is measured
 * only where the story says (`measure/us2.2-record.md`).
 */
export const maxLinkLength = 8000;

/**
 * The longest encoded value `decode` reads, in characters: twice `maxLinkLength`, so a link that another tool made a
 * little longer than Share still opens, and a value of megabytes is refused before it is decoded (PG8).
 */
export const maxEncodedLength = 16_000;

/** Why a value could not be read (S05). */
export type DecodeFailure = 'version' | 'base64' | 'inflate' | 'size' | 'utf8';

/** What `decode` gives back. */
export type DecodeResult = { ok: true; code: string } | { ok: false; reason: DecodeFailure };

/** The characters of base64url and nothing else (no padding). */
const base64url = /^[A-Za-z0-9_-]*$/;

/**
 * Makes a stream that gives the bytes at once and ends.
 *
 * @param bytes - The bytes.
 * @returns The stream.
 */
const once = (bytes: Uint8Array<ArrayBuffer>): ReadableStream<BufferSource> =>
  new ReadableStream<BufferSource>({
    /**
     * Gives the whole input and ends.
     *
     * @param controller - The controller of the stream.
     */
    start: (controller) => {
      controller.enqueue(bytes);
      controller.close();
    },
  });

/**
 * Runs bytes through a stream transform and reads all of its output.
 *
 * @param bytes - The input.
 * @param transform - The transform: compression or decompression.
 * @returns The output.
 */
const through = async (
  bytes: Uint8Array<ArrayBuffer>,
  transform: CompressionStream | DecompressionStream,
): Promise<Uint8Array> => {
  return new Uint8Array(await new Response(once(bytes).pipeThrough(transform)).arrayBuffer());
};

/**
 * Writes bytes as base64url with no padding.
 *
 * @param bytes - The bytes.
 * @returns The text.
 */
const toBase64url = (bytes: Uint8Array): string => {
  let binary = '';
  // a slice at a time keeps `String.fromCharCode` below the limit of arguments of an engine
  for (let at = 0; at < bytes.length; at += 8192)
    binary += String.fromCharCode(...bytes.subarray(at, at + 8192));
  return btoa(binary).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
};

/**
 * Reads base64url with no padding.
 *
 * @param text - The text, already checked against the alphabet.
 * @returns The bytes, or `undefined` when no bytes have that length in base64.
 */
const fromBase64url = (text: string): Uint8Array<ArrayBuffer> | undefined => {
  // one character left over in the last group holds fewer than eight bits, so no input makes it
  if (text.length % 4 === 1) return undefined;
  const binary = atob(text.replaceAll('-', '+').replaceAll('_', '/'));
  const bytes = new Uint8Array(binary.length);
  for (let at = 0; at < binary.length; at += 1) bytes[at] = binary.charCodeAt(at);
  return bytes;
};

/**
 * Makes the value of a share link: `v1.` and the base64url of the `deflate-raw` of the UTF-8 code (D174).
 *
 * @param code - The code.
 * @returns The value.
 * @throws {RangeError} When the code is longer than `maxCodeBytes`, because `decode` would refuse its link (H09).
 */
export const encode = async (code: string): Promise<string> => {
  const bytes = new TextEncoder().encode(code);
  if (bytes.length > maxCodeBytes) throw new RangeError(`the code is over ${maxCodeBytes} bytes`);
  return `${versionPrefix}${toBase64url(await through(bytes, new CompressionStream('deflate-raw')))}`;
};

/**
 * Inflates bytes and stops at the cap: a link carries no server limit, and a deflate of zeros grows about a thousand
 * times, so the output is read chunk by chunk and the stream is cancelled once it passes `maxCodeBytes` (PG8).
 *
 * @param bytes - The deflated bytes.
 * @returns The inflated bytes, or why there are none.
 */
const inflate = async (
  bytes: Uint8Array<ArrayBuffer>,
): Promise<{ bytes: Uint8Array } | { failure: 'inflate' | 'size' }> => {
  const reader = once(bytes).pipeThrough(new DecompressionStream('deflate-raw')).getReader();
  const parts: Uint8Array[] = [];
  let total = 0;
  try {
    for (;;) {
      const chunk = await reader.read();
      if (chunk.done) break;
      total += chunk.value.length;
      if (total > maxCodeBytes) {
        try {
          await reader.cancel();
        } catch {
          // the verdict is the size, whatever the stream says about being cancelled
        }
        return { failure: 'size' };
      }
      parts.push(chunk.value);
    }
  } catch {
    return { failure: 'inflate' };
  }
  const whole = new Uint8Array(total);
  let at = 0;
  for (const part of parts) {
    whole.set(part, at);
    at += part.length;
  }
  return { bytes: whole };
};

/**
 * Reads the value of a share link (S05). Nothing is thrown: every failure is a reason.
 *
 * @param value - The value after `#code=`.
 * @returns The code, or why the value cannot be read.
 */
export const decode = async (value: string): Promise<DecodeResult> => {
  if (!value.startsWith(versionPrefix)) return { ok: false, reason: 'version' };
  const encoded = value.slice(versionPrefix.length);
  // bounded before any decoding: the address came from anywhere
  if (encoded.length > maxEncodedLength) return { ok: false, reason: 'size' };
  if (!base64url.test(encoded)) return { ok: false, reason: 'base64' };
  const packed = fromBase64url(encoded);
  if (!packed) return { ok: false, reason: 'base64' };
  const inflated = await inflate(packed);
  if ('failure' in inflated) return { ok: false, reason: inflated.failure };
  try {
    return {
      ok: true,
      code: new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(inflated.bytes),
    };
  } catch {
    return { ok: false, reason: 'utf8' };
  }
};
