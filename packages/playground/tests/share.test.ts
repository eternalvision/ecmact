import { describe, expect, it, vi } from 'vitest';
import { playable } from '@site/demos/playable';
import {
  decode,
  encode,
  maxCodeBytes,
  maxEncodedLength,
  maxLinkLength,
  versionPrefix,
} from '@play/share';

/**
 * Makes a `v1.` value from raw bytes, as a hand-made link of another tool would.
 *
 * @param bytes - The bytes to deflate.
 * @returns The value.
 */
const valueOf = async (bytes: Uint8Array): Promise<string> => {
  const stream = new Blob([bytes as BlobPart])
    .stream()
    .pipeThrough(new CompressionStream('deflate-raw'));
  const packed = new Uint8Array(await new Response(stream).arrayBuffer());
  let text = '';
  for (const byte of packed) text += String.fromCharCode(byte);
  return `${versionPrefix}${btoa(text).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '')}`;
};

describe('the numbers of PG8 and PG13', () => {
  it('caps the code at 1 MiB and the link at 8 000 characters, with a margin on what decode reads', () => {
    expect(maxCodeBytes).toBe(1_048_576);
    expect(maxLinkLength).toBe(8000);
    expect(maxEncodedLength).toBeGreaterThan(maxLinkLength);
  });
});

describe('encode', () => {
  it('writes `v1.` and base64url with no padding and no characters of the other alphabet', async () => {
    const value = await encode('console.log(1);\n// ??>>~~ ünïcode');

    expect(value.startsWith('v1.')).toBe(true);
    expect(value.slice(3)).toMatch(/^[A-Za-z0-9_-]+$/);
  });

  it('refuses code over the cap, because decode would refuse its link', async () => {
    await expect(encode('a'.repeat(maxCodeBytes + 1))).rejects.toThrow(RangeError);
    await expect(encode('é'.repeat(maxCodeBytes / 2 + 1))).rejects.toThrow(RangeError);
    await expect(encode('a'.repeat(maxCodeBytes))).resolves.toMatch(/^v1\./);
  });
});

describe('decode: what comes back (AC-19)', () => {
  it('returns the code of encode byte for byte, for empty, unicode and line-ending cases', async () => {
    for (const code of [
      '',
      'x',
      'const a = "я ✓ 😀";\r\n\tlet b;\n\n',
      '\ufeffwith a byte order mark',
      '\u0000\u0001 controls',
    ]) {
      expect(await decode(await encode(code))).toEqual({ ok: true, code });
    }
  });

  it('round-trips the thirteen sources of the gallery, as they open in the editor', async () => {
    expect(playable).toHaveLength(13);
    for (const example of playable) {
      const code = `${example.source}\n\nmount('#app', create());\n`;
      expect(await decode(await encode(code)), example.id).toEqual({ ok: true, code });
      expect(await decode(await encode(example.source)), example.id).toEqual({
        ok: true,
        code: example.source,
      });
    }
  });

  it('reads a value the Node `zlib` made, the format of another tool (7.3)', async () => {
    const { deflateRawSync } = await import('node:zlib');
    const bytes = deflateRawSync(Buffer.from('export const answer = 42;', 'utf8'));
    const value = `v1.${bytes.toString('base64url')}`;

    expect(await decode(value)).toEqual({ ok: true, code: 'export const answer = 42;' });
  });
});

describe('decode: the refusals of S05 (AC-21)', () => {
  it('refuses an unknown version, a missing prefix and an empty value', async () => {
    expect(await decode('v2.abc')).toEqual({ ok: false, reason: 'version' });
    expect(await decode('abc')).toEqual({ ok: false, reason: 'version' });
    expect(await decode('')).toEqual({ ok: false, reason: 'version' });
    expect(await decode('V1.abc')).toEqual({ ok: false, reason: 'version' });
  });

  it('refuses characters outside base64url, padding, and a length no base64 has', async () => {
    expect(await decode('v1.@@@')).toEqual({ ok: false, reason: 'base64' });
    expect(await decode('v1.ab+/')).toEqual({ ok: false, reason: 'base64' });
    expect(await decode('v1.abcd==')).toEqual({ ok: false, reason: 'base64' });
    expect(await decode('v1.abcde')).toEqual({ ok: false, reason: 'base64' });
  });

  it('refuses what does not inflate: a nothing, a text, and a link cut in half', async () => {
    expect(await decode('v1.')).toEqual({ ok: false, reason: 'inflate' });
    expect(await decode('v1.AAAA')).toEqual({ ok: false, reason: 'inflate' });
    const whole = await encode(`${'const item = { name: "ECMact", n: 1 };\n'.repeat(40)}end`);
    const cut = whole.slice(0, Math.floor(whole.length / 2));
    const result = await decode(cut);

    expect(result.ok).toBe(false);
  });

  it('refuses bytes that are not UTF-8', async () => {
    expect(await decode(await valueOf(new Uint8Array([0xff, 0xfe, 0x41])))).toEqual({
      ok: false,
      reason: 'utf8',
    });
  });
});

describe('decode: the bound on work (H09, AC-06, PG8)', () => {
  it('refuses a short value that inflates past 1 MiB, without inflating it whole', async () => {
    // under the encoded cap, a deflate of zeros reaches about a thousand times its size
    const zeros = new Uint8Array(10 * 1024 * 1024);
    const value = await valueOf(zeros);
    expect(value.length).toBeLessThan(maxEncodedLength);

    expect(await decode(value)).toEqual({ ok: false, reason: 'size' });
  });

  it('stops reading the inflate at the cap: the stream is cancelled, not drained', async () => {
    const sizes: number[] = [];
    const read = ReadableStreamDefaultReader.prototype.read;
    vi.spyOn(ReadableStreamDefaultReader.prototype, 'read').mockImplementation(async function (
      this: ReadableStreamDefaultReader<Uint8Array>,
    ) {
      const chunk = await read.call(this);
      if (chunk.value) sizes.push(chunk.value.length);
      return chunk;
    } as never);

    const result = await decode(await valueOf(new Uint8Array(10 * 1024 * 1024)));
    vi.restoreAllMocks();

    expect(result).toEqual({ ok: false, reason: 'size' });
    const total = sizes.reduce((sum, size) => sum + size, 0);
    expect(total).toBeGreaterThan(maxCodeBytes);
    // a chunk or two over the cap, far from the 10 MiB of the whole
    expect(total).toBeLessThan(maxCodeBytes + 2 * 1024 * 1024);
  });

  it('refuses an encoded value longer than maxEncodedLength before it decodes base64url', async () => {
    const result = await decode(`v1.${'A'.repeat(maxEncodedLength + 1)}`);

    expect(result).toEqual({ ok: false, reason: 'size' });
    // a value of exactly the limit is read, and fails later, by its content
    expect(await decode(`v1.${'A'.repeat(maxEncodedLength)}`)).not.toEqual({
      ok: false,
      reason: 'size',
    });
  });

  it('accepts code of exactly 1 MiB and refuses one byte more (AC-06)', async () => {
    const edge = new Uint8Array(maxCodeBytes).fill(97);
    expect(await decode(await valueOf(edge))).toMatchObject({ ok: true });
    const over = new Uint8Array(maxCodeBytes + 1).fill(97);
    expect(await decode(await valueOf(over))).toEqual({ ok: false, reason: 'size' });
    // 2 MiB of text, as AC-06 says
    expect(await decode(await valueOf(new Uint8Array(2 * 1024 * 1024).fill(98)))).toEqual({
      ok: false,
      reason: 'size',
    });
  });
});
