/* global Buffer, console, process */
// Draft of the fixture generator for the PDF widgets plan (docs/plans/2026-12-09-pdf-widgets-plan.md, PL4).
// It writes a two-page PDF by hand - text in Helvetica, one outline entry - and the same document encrypted
// with the standard security handler (RC4, 40 bit, revision 2), without any tool or dependency, and the same
// bytes on every run. With the path of an unpacked pdfjs-dist as the second argument it also opens both files
// with pdf.js in Node and prints what the password flow does.
//
// Usage: node docs/sessions/09122026-PdfWidgets/fixtures.mjs <output folder> [<pdfjs-dist folder>]
// Everything it writes is sample data.
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const [, , outDir, pdfjsRoot] = process.argv;
if (!outDir) throw new Error('pass the output folder');

const padding = Buffer.from(
  '28bf4e5e4e758a4164004e56fffa01082e2e00b6d0683e802f0ca9fe6453697a',
  'hex',
);
const md5 = (...parts) => createHash('md5').update(Buffer.concat(parts)).digest();
const rc4 = (key, data) => {
  const s = Uint8Array.from({ length: 256 }, (_, i) => i);
  for (let i = 0, j = 0; i < 256; i++) {
    j = (j + s[i] + key[i % key.length]) & 255;
    [s[i], s[j]] = [s[j], s[i]];
  }
  const out = Buffer.alloc(data.length);
  for (let n = 0, i = 0, j = 0; n < data.length; n++) {
    i = (i + 1) & 255;
    j = (j + s[i]) & 255;
    [s[i], s[j]] = [s[j], s[i]];
    out[n] = data[n] ^ s[(s[i] + s[j]) & 255];
  }
  return out;
};
// MD5 and RC4 are what revision 2 of the standard security handler prescribes; the text that opens the fixture is the sample word `sample`.
const pad = (text) => Buffer.concat([Buffer.from(text, 'latin1'), padding]).subarray(0, 32);

const pages = [
  ['Sample document', 'The first page of the sample.', 'A page break follows this line.'],
  ['Second chapter', 'Text of the second page.'],
];
const content = (lines) =>
  Buffer.from(
    `BT /F1 24 Tf 72 720 Td (${lines[0]}) Tj ET\n` +
      lines
        .slice(1)
        .map((line, index) => `BT /F1 12 Tf 72 ${680 - index * 20} Td (${line}) Tj ET\n`)
        .join(''),
    'latin1',
  );

/**
 * Builds the document.
 *
 * @param {string | undefined} openWith - The sample text that opens the file, or nothing for a plain file.
 * @returns {Buffer} The bytes of the PDF.
 */
const build = (openWith) => {
  const id = md5(Buffer.from('ecmact pdf fixture'));
  const permissions = Buffer.from([0xfc, 0xff, 0xff, 0xff]); // -4, little endian
  let key;
  let encryptDictionary = '';
  if (openWith !== undefined) {
    const ownerEntry = rc4(md5(pad('owner')).subarray(0, 5), pad(openWith));
    key = md5(pad(openWith), ownerEntry, permissions, id).subarray(0, 5);
    const userEntry = rc4(key, padding);
    encryptDictionary = `<< /Filter /Standard /V 1 /R 2 /O <${ownerEntry.toString('hex')}> /U <${userEntry.toString('hex')}> /P -4 >>`;
  }
  const seal = (number, data) =>
    key
      ? rc4(
          md5(key, Buffer.from([number & 255, (number >> 8) & 255, 0, 0, 0])).subarray(0, 10),
          data,
        )
      : data;
  const text = (number, value) => `<${seal(number, Buffer.from(value, 'latin1')).toString('hex')}>`;
  const stream = (number, data) => {
    const body = seal(number, data);
    return Buffer.concat([
      Buffer.from(`<< /Length ${body.length} >>\nstream\n`),
      body,
      Buffer.from('\nendstream'),
    ]);
  };
  const objects = [
    undefined,
    '<< /Type /Catalog /Pages 2 0 R /Outlines 8 0 R /PageMode /UseOutlines >>',
    '<< /Type /Pages /Kids [3 0 R 5 0 R] /Count 2 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 7 0 R >> >> /Contents 4 0 R >>',
    stream(4, content(pages[0])),
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 7 0 R >> >> /Contents 6 0 R >>',
    stream(6, content(pages[1])),
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>',
    '<< /Type /Outlines /First 9 0 R /Last 9 0 R /Count 1 >>',
    `<< /Title ${text(9, 'Sample document')} /Parent 8 0 R /Dest [3 0 R /Fit] >>`,
  ];
  if (key) objects.push(encryptDictionary);
  const chunks = [Buffer.from('%PDF-1.4\n%\xe2\xe3\xcf\xd3\n', 'latin1')];
  const offsets = [];
  let length = chunks[0].length;
  for (let number = 1; number < objects.length; number++) {
    offsets[number] = length;
    const chunk = Buffer.concat([
      Buffer.from(`${number} 0 obj\n`),
      Buffer.from(objects[number]),
      Buffer.from('\nendobj\n'),
    ]);
    chunks.push(chunk);
    length += chunk.length;
  }
  const hexId = id.toString('hex');
  chunks.push(
    Buffer.from(
      `xref\n0 ${objects.length}\n0000000000 65535 f \n` +
        offsets
          .slice(1)
          .map((offset) => `${String(offset).padStart(10, '0')} 00000 n \n`)
          .join('') +
        `trailer\n<< /Size ${objects.length} /Root 1 0 R /ID [<${hexId}> <${hexId}>]${key ? ` /Encrypt ${objects.length - 1} 0 R` : ''} >>\nstartxref\n${length}\n%%EOF\n`,
    ),
  );
  return Buffer.concat(chunks);
};

mkdirSync(outDir, { recursive: true });
writeFileSync(join(outDir, 'sample.pdf'), build(undefined));
writeFileSync(join(outDir, 'encrypted.pdf'), build('sample'));
writeFileSync(join(outDir, 'broken.pdf'), Buffer.from('%PDF-1.4\nthis is not a pdf at all\n'));
for (const name of ['sample.pdf', 'encrypted.pdf', 'broken.pdf']) {
  console.log(name, readFileSync(join(outDir, name)).length, 'bytes');
}

if (pdfjsRoot) {
  const pdfjs = await import(pathToFileURL(join(pdfjsRoot, 'legacy/build/pdf.mjs')).href);
  const read = (name) => new Uint8Array(readFileSync(join(outDir, name)));
  const describe = async (document) => ({
    pages: document.numPages,
    outline: (await document.getOutline())?.map((item) => item.title),
    text: await Promise.all(
      [1, 2].map(async (number) =>
        (await (await document.getPage(number)).getTextContent()).items
          .map((item) => item.str)
          .join('|'),
      ),
    ),
    destinationPage: 1 + (await document.getPageIndex((await document.getOutline())[0].dest[0])),
  });
  const plain = await pdfjs.getDocument({ data: read('sample.pdf') }).promise;
  console.log('sample.pdf', JSON.stringify(await describe(plain)));

  const reasons = [];
  const task = pdfjs.getDocument({ data: read('encrypted.pdf') });
  const answers = ['wrong', 'sample'];
  task.onPassword = (update, reason) => {
    reasons.push(reason);
    update(answers.shift());
  };
  const opened = await task.promise;
  const responses = pdfjs.PasswordResponses;
  console.log(
    'encrypted.pdf, onPassword reasons',
    JSON.stringify(reasons),
    'are NEED_PASSWORD then INCORRECT_PASSWORD',
    reasons[0] === responses.NEED_PASSWORD && reasons[1] === responses.INCORRECT_PASSWORD,
    JSON.stringify(await describe(opened)),
  );
  const without = await pdfjs.getDocument({ data: read('encrypted.pdf') }).promise.then(
    () => 'opened',
    (error) => `${error.name} code=${error.code}`,
  );
  console.log('encrypted.pdf without onPassword:', without);
  const given = await pdfjs.getDocument({ data: read('encrypted.pdf'), password: 'sample' })
    .promise;
  console.log('encrypted.pdf with the password option: pages', given.numPages);
  const source = read('sample.pdf');
  await pdfjs.getDocument({ data: source }).promise;
  console.log('the caller buffer after getDocument({ data }): length', source.length);
  const broken = await pdfjs.getDocument({ data: read('broken.pdf') }).promise.then(
    () => 'opened',
    (error) => error.name,
  );
  console.log('broken.pdf:', broken);
}
