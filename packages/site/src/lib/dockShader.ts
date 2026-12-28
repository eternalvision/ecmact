import { castNoise } from '@site/lib/motion';

/*
 * The picture of the dock, apart from the runner in `dockCast.ts` that draws it, so that it can be swapped. A shader
 * here is given `uTime` (seconds), `uRes` (canvas pixels), `uPointer` (unit square of the dock), `uPull` (0 to 1),
 * `uCap` (the most linear luminance a pixel may have) and one `vec3` for each entry of `dockTokens`.
 */

/** The moment of the one still frame, in seconds. */
export const dockStill = 7;

/**
 * The fragment shader of the dock: three drops of warm liquid that drift, merge where they meet and lean towards the
 * pointer, with a bright meniscus at their edge, a light on the side that faces the top left and a light grain. The luminance of every pixel, grain included, is
 * held under `uCap` by scaling, so the text on the dock keeps its contrast wherever the liquid goes.
 */
export const dockFragment = `#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
#error the dock needs highp, the CSS gradient stays
#endif
uniform float uTime; uniform vec2 uRes; uniform vec2 uPointer; uniform float uPull; uniform float uCap;
uniform vec3 uBase; uniform vec3 uDeep; uniform vec3 uMid; uniform vec3 uVein;

${castNoise}

float drop(vec2 p, vec2 c, float r) {
  vec2 d = p - c;
  return r * r / (dot(d, d) + 0.0001);
}

float liquid(vec2 p, vec2 a, vec2 b, vec2 c) {
  return drop(p, a, 0.5) + drop(p, b, 0.38) + drop(p, c, 0.46);
}

void main() {
  float aspect = uRes.x / uRes.y;
  vec2 p = gl_FragCoord.xy / uRes.y;
  float t = uTime;
  p += 0.1 * vec2(snoise(p * 1.4 + vec2(t * 0.09, 0.0)), snoise(p * 1.4 - vec2(0.0, t * 0.07)));

  vec2 lean = vec2(uPointer.x * aspect, uPointer.y);
  vec2 a = vec2(aspect * (0.24 + 0.16 * sin(t * 0.23)), 0.45 + 0.4 * sin(t * 0.41));
  vec2 b = vec2(aspect * (0.52 + 0.26 * sin(t * 0.17 + 2.0)), 0.55 + 0.4 * cos(t * 0.31));
  vec2 c = vec2(aspect * (0.78 + 0.16 * cos(t * 0.29 + 1.0)), 0.4 + 0.35 * sin(t * 0.37 + 4.0));
  a = mix(a, lean, uPull * 0.2);
  b = mix(b, lean, uPull * 0.6);
  c = mix(c, lean, uPull * 0.35);
  float field = liquid(p, a, b, c);
  float lit = clamp((liquid(p + vec2(0.05, -0.08), a, b, c) - field) * -1.6, 0.0, 1.0);

  float body = smoothstep(0.98, 1.06, field);
  vec3 col = mix(uBase, uDeep, smoothstep(0.35, 1.0, field) * 0.8);
  col = mix(col, mix(uDeep, uMid, 0.55), body);
  col = mix(col, uDeep, smoothstep(1.4, 3.0, field) * 0.75);
  vec3 rim = mix(uMid, uVein, 0.3);
  col = mix(col, rim, 1.0 - smoothstep(0.0, 0.11, abs(field - 1.07)));
  col = mix(col, uVein, lit * body * (1.0 - smoothstep(1.3, 2.6, field)) * 0.7);
  float grain = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5;
  col = clamp(col + grain * 0.035, 0.0, 1.0);

  vec3 lin = toLin(col);
  float lum = dot(lin, vec3(0.2126, 0.7152, 0.0722));
  lin *= min(1.0, uCap / max(lum, 0.00001));
  gl_FragColor = vec4(toSrgb(lin), 1.0);
}`;

/** The tokens the program reads, with the uniform that each fills. */
export const dockTokens = [
  ['uBase', '--cast-ink'],
  ['uDeep', '--cast-deep'],
  ['uMid', '--cast-mid'],
  ['uVein', '--cast-vein'],
] as const;
