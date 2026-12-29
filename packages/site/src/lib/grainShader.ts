import { castNoise } from '@site/lib/motion';

/*
 * The grain gradient of the site: the picture of the dock, which `dockCast.ts` draws live, and of the code blocks,
 * which `codeGrain.ts` renders once. A runner gives it `uTime` (seconds), `uRes` (canvas pixels), `uPointer` (unit
 * square of the picture), `uPull` (0 to 1), `uCap` (the most linear luminance a pixel may have), `uGain` (how
 * much of the light there is, 1 for all of it) and one `vec3` for
 * each entry of `grainTokens`. The source is our own; it takes the look of a grain gradient and no code of a library.
 */

/** The moment of the one still frame, in seconds. */
export const grainStill = 7;

/**
 * The fragment shader: soft bands of warm light bent by noise, whose transitions break up into grain. The grain moves
 * the value before the colour is chosen, so the edges are stippled and not blurred. The luminance of every pixel,
 * grain included, is held under `uCap` by easing it towards the cap, so text over the picture keeps its contrast.
 */
export const grainFragment = `#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
#error the grain needs highp, the CSS gradient stays
#endif
uniform float uTime; uniform vec2 uRes; uniform vec2 uPointer; uniform float uPull; uniform float uCap; uniform float uGain;
uniform vec3 uBase; uniform vec3 uDeep; uniform vec3 uMid; uniform vec3 uVein;

${castNoise}

float spot(vec2 p, vec2 c, float r) {
  vec2 d = (p - c) / r;
  return exp(-dot(d, d));
}

void main() {
  float aspect = uRes.x / uRes.y;
  vec2 p = gl_FragCoord.xy / uRes.y;
  float t = uTime * 0.6;
  vec2 q = p + 0.3 * vec2(snoise(p * 0.9 + vec2(t * 0.11, 3.0)), snoise(p * 0.9 - vec2(5.0, t * 0.09)));

  vec2 lean = vec2(uPointer.x * aspect, uPointer.y);
  vec2 a = vec2(aspect * (0.18 + 0.14 * sin(t * 0.31)), 0.2 + 0.3 * sin(t * 0.43));
  vec2 b = vec2(aspect * (0.56 + 0.24 * sin(t * 0.23 + 2.0)), 0.9 + 0.25 * cos(t * 0.37));
  vec2 c = vec2(aspect * (0.86 + 0.12 * cos(t * 0.33 + 1.0)), 0.15 + 0.3 * sin(t * 0.29 + 4.0));
  b = mix(b, lean, uPull * 0.55);
  c = mix(c, lean, uPull * 0.25);
  float field = spot(q, a, 0.85) + spot(q, b, 0.7) * 0.9 + spot(q, c, 0.75) * 0.8;
  field += 0.22 * snoise(vec2(q.x * 0.8 - t * 0.07, q.y * 2.2));

  float grain = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5;
  float v = clamp(field * uGain + grain * 0.42, 0.0, 1.3);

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

/** The tokens the program reads, with the uniform that each fills. */
export const grainTokens = [
  ['uBase', '--cast-ink'],
  ['uDeep', '--cast-deep'],
  ['uMid', '--cast-mid'],
  ['uVein', '--cast-vein'],
] as const;
