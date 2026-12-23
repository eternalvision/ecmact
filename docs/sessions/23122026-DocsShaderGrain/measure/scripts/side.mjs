/* eslint-disable */
import { PNG } from 'pngjs';
import { readFileSync, writeFileSync } from 'node:fs';
const [, , dir, out, ...pairs] = process.argv;
// pairs: left.png right.png scale
const [l, r, scale] = pairs;
const L = PNG.sync.read(readFileSync(l)),
  R = PNG.sync.read(readFileSync(r)),
  k = +scale,
  gap = 12;
const w = (L.width + R.width) * k + gap,
  h = Math.max(L.height, R.height) * k;
const o = new PNG({ width: w, height: h });
o.data.fill(255);
const put = (img, x0) => {
  for (let y = 0; y < img.height * k; y++)
    for (let x = 0; x < img.width * k; x++) {
      const s = (Math.floor(y / k) * img.width + Math.floor(x / k)) * 4,
        d = (y * w + x0 + x) * 4;
      for (let c = 0; c < 4; c++) o.data[d + c] = img.data[s + c];
    }
};
put(L, 0);
put(R, L.width * k + gap);
writeFileSync(out, PNG.sync.write(o));
