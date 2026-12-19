/**
 * Renders the cast shader of `packages/site/src/lib/motion.ts` at 300x800 with a fade strip of 160 rows (uFade 0.2) in
 * a headless engine, for both page colours, and prints the largest channel difference from the page colour on chosen
 * rows (row 0 is the bottom). Evidence of D127: the bottom row is the page colour and the strip has no seam.
 *
 *   node docs/sessions/17122026-SiteRedesign/build/dissolve.mjs [chromium|firefox|webkit]
 */
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(`${process.cwd()}/package.json`);
const pw = require('playwright');
const src = readFileSync('packages/site/src/lib/motion.ts', 'utf8');
const grab = (name) => src.match(new RegExp('export const ' + name + ' = `([\\s\\S]*?)`;'))[1];
const vs = grab('castVertex'),
  fs = grab('castFragment');
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
const engine = process.argv[2] || 'chromium';
const browser = await pw[engine].launch();
const page = await browser.newPage();
const out = await page.evaluate(
  ({ vs, fs, cols }) => {
    const W = 300,
      H = 800;
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const gl = c.getContext('webgl', { alpha: false, preserveDrawingBuffer: true });
    if (!gl) return 'no gl';
    const sh = (t, s) => {
      const x = gl.createShader(t);
      gl.shaderSource(x, s);
      gl.compileShader(x);
      if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x));
      return x;
    };
    const p = gl.createProgram();
    gl.attachShader(p, sh(gl.VERTEX_SHADER, vs));
    gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) return 'link: ' + gl.getProgramInfoLog(p);
    gl.useProgram(p);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const a = gl.getAttribLocation(p, 'p');
    gl.enableVertexAttribArray(a);
    gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    const u = (n) => gl.getUniformLocation(p, n);
    const res = {};
    for (const [label, page] of Object.entries(cols.pages)) {
      gl.viewport(0, 0, W, H);
      gl.uniform2f(u('uRes'), W, H);
      gl.uniform2f(u('uLine'), 0.6, 0.06);
      gl.uniform1f(u('uFade'), 0.2);
      gl.uniform1f(u('uTime'), 12.3);
      gl.uniform2f(u('uMouse'), 0.5, 0.5);
      gl.uniform1f(u('uHover'), 0);
      gl.uniform2f(u('uVel'), 0, 0);
      for (const [n, v] of Object.entries(cols.base)) gl.uniform3f(u(n), ...v);
      gl.uniform3f(u('uPage'), ...page);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      const px = new Uint8Array(W * H * 4);
      gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, px);
      const row = (y) => {
        let mx = 0;
        for (let x = 0; x < W; x++) {
          for (let k = 0; k < 3; k++) {
            mx = Math.max(mx, Math.abs(px[(y * W + x) * 4 + k] - Math.round(page[k] * 255)));
          }
        }
        return mx;
      };
      // row 0 = bottom; strip = 160 rows
      res[label] = {
        bottomRowMaxDiff: row(0),
        row2: row(2),
        row8: row(8),
        row80: row(80),
        row159: row(159),
        row160: row(160),
        row200: row(200),
      };
    }
    return res;
  },
  {
    vs,
    fs,
    cols: {
      base: {
        uDeep: hex('#6b2d12'),
        uMid: hex('#b0651f'),
        uHot: hex('#f2b66b'),
        uGlow: hex('#c97a2c'),
        uBase: hex('#0b0806'),
      },
      pages: { dark: hex('#0d0b09'), light: hex('#f3f1ee') },
    },
  },
);
console.log(engine, JSON.stringify(out));
await browser.close();
