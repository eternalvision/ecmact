/*
 * The grain gradient of the site, which `grainCast.ts` draws behind the dock, the code, the cards of the docs and the
 * tables. The runner gives it `uTime` (seconds), `uRes` (canvas pixels), `uPointer` (unit square of the picture),
 * `uPull` (0 to 1), `uCap` (the most linear luminance a pixel may have), `uSeed` (four numbers from 0 to 1 that set
 * where the light of a surface stands and how it moves) and one `vec3` for each entry of `grainTokens`. The source is our own; it takes the look of a grain gradient and no code of a library.
 */

/** The vertex shader of the grain: one triangle that covers the canvas. */
export const grainVertex = `attribute vec2 p;
void main() { gl_Position = vec4(p, 0.0, 1.0); }`;

/** The noise and the colour conversions of the grain shader: simplex noise, and the two conversions between sRGB and linear light. */
export const grainNoise = `vec3 perm(vec3 x) { return mod(((x * 34.0) + 1.0) * x, 289.0); }
float snoise(vec2 v) {
  const vec4 C = vec4(0.211324865405187, 0.366025403784439, -0.577350269189626, 0.024390243902439);
  vec2 i = floor(v + dot(v, C.yy)); vec2 x0 = v - i + dot(i, C.xx);
  vec2 i1 = (x0.x > x0.y) ? vec2(1.0, 0.0) : vec2(0.0, 1.0);
  vec4 x12 = x0.xyxy + C.xxzz; x12.xy -= i1; i = mod(i, 289.0);
  vec3 p = perm(perm(i.y + vec3(0.0, i1.y, 1.0)) + i.x + vec3(0.0, i1.x, 1.0));
  vec3 m = max(0.5 - vec3(dot(x0, x0), dot(x12.xy, x12.xy), dot(x12.zw, x12.zw)), 0.0);
  m = m * m; m = m * m;
  vec3 x = 2.0 * fract(p * C.www) - 1.0; vec3 h = abs(x) - 0.5;
  vec3 ox = floor(x + 0.5); vec3 a0 = x - ox;
  m *= 1.79284291400159 - 0.85373472095314 * (a0 * a0 + h * h);
  vec3 g; g.x = a0.x * x0.x + h.x * x0.y; g.yz = a0.yz * x12.xz + h.yz * x12.yw;
  return 130.0 * dot(m, g);
}
vec3 toLin(vec3 c) { return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(vec3(0.04045), c)); }
vec3 toSrgb(vec3 c) { return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(vec3(0.0031308), c)); }`;

/**
 * The fragment shader: soft bands of light bent by noise, whose transitions break up into grain. The grain moves
 * the value before the colour is chosen, so the edges are stippled and not blurred. The luminance of every pixel,
 * grain included, is held under `uCap` by easing it towards the cap, so text over the picture keeps its contrast.
 */
export const grainFragment = `#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
#error the grain needs highp, the CSS gradient stays
#endif
uniform float uTime; uniform vec2 uRes; uniform vec2 uPointer; uniform float uPull; uniform float uCap; uniform vec4 uSeed;
uniform vec3 uBase; uniform vec3 uDeep; uniform vec3 uMid; uniform vec3 uVein;

${grainNoise}

float spot(vec2 p, vec2 c, float r) {
  vec2 d = (p - c) / r;
  return exp(-dot(d, d));
}

void main() {
  // one unit is the shorter side, so a low dock and a tall card have light of the same shape.
  vec2 size = uRes / min(uRes.x, uRes.y);
  vec2 p = gl_FragCoord.xy / min(uRes.x, uRes.y);
  float t = uTime * 0.6;
  vec2 away = uSeed.xy * 40.0;
  vec2 q = p + 0.32 * vec2(snoise(p * 0.9 + away + vec2(t * 0.11, 3.0)), snoise(p * 0.9 - away - vec2(5.0, t * 0.09)));
  vec4 turn = uSeed * 6.2832;

  vec2 a = size * vec2(uSeed.x + 0.22 * sin(t * 0.31 + turn.y), 0.35 + 0.35 * sin(t * 0.43 + turn.x));
  vec2 b = size * vec2(uSeed.z + 0.26 * sin(t * 0.23 + turn.z), 0.75 + 0.3 * cos(t * 0.37 + turn.w));
  vec2 c = size * vec2(uSeed.w + 0.2 * cos(t * 0.33 + turn.x), 0.2 + 0.35 * sin(t * 0.29 + turn.z));
  float field = spot(q, a, 0.6) + spot(q, b, 0.5) * 0.85 + spot(q, c, 0.55) * 0.75;
  field += spot(q, uPointer * size, 0.42) * uPull;
  field += 0.22 * snoise(vec2(q.x * 0.8 - t * 0.07, q.y * 2.2) + away);

  float grain = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5;
  float v = clamp(field * 0.8 + grain * 0.42, 0.0, 1.3);

  vec3 col = mix(uBase, uDeep, smoothstep(0.12, 0.55, v));
  col = mix(col, uMid, smoothstep(0.5, 0.9, v));
  col = mix(col, uVein, smoothstep(0.92, 1.25, v));
  col = clamp(col + grain * 0.07, 0.0, 1.0);

  vec3 lin = toLin(col);
  float lum = dot(lin, vec3(0.2126, 0.7152, 0.0722));
  // eased towards the cap and not cut at it, so the bright parts keep their grain.
  lin *= uCap * (1.0 - exp(-lum / (uCap * 1.6))) / max(lum, 0.00001);
  gl_FragColor = vec4(toSrgb(lin), 1.0);
}`;

/** The tokens the program reads, with the uniform that each fills. The base is a shade above the page, so a surface has a shape without a border (D278). */
export const grainTokens = [
  ['uBase', '--cast-deep'],
  ['uDeep', '--cast-mid'],
  ['uMid', '--cast-vein'],
  ['uVein', '--cast-glow'],
] as const;
