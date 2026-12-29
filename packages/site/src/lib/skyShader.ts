/*
 * The smoke ring of the panel at the top of the home page, which `grainCast.ts` draws behind the headline (D279). The
 * source is our own; it takes the look of a ring of smoke and no code of a library. It reads the uniforms of the grain
 * that it needs: `uTime`, `uRes`, `uCap`, `uSeed` and the colours of `grainTokens`, whose base is the ground of the
 * panel, so that the picture ends in it without an edge.
 */
import { grainNoise } from '@site/lib/grainShader';

/**
 * The fragment shader: a wide ring of smoke around the middle of the panel, bent and torn by noise that moves slowly,
 * which fades into the ground at the sides and at the foot. The luminance of every pixel is held under `uCap` by
 * easing what is near the cap, so that the ground stays as it is and text over the picture keeps its contrast.
 */
export const skyFragment = `#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
#error the sky needs highp, the flat ground stays
#endif
uniform float uTime; uniform vec2 uRes; uniform float uCap; uniform vec4 uSeed;
uniform vec3 uBase; uniform vec3 uDeep; uniform vec3 uMid; uniform vec3 uVein;

${grainNoise}

float fbm(vec2 p) {
  float sum = 0.0;
  float part = 0.5;
  for (int i = 0; i < 3; i++) {
    sum += part * snoise(p);
    p = p * 2.03 + vec2(17.0, 9.0);
    part *= 0.5;
  }
  return sum;
}

void main() {
  vec2 uv = gl_FragCoord.xy / uRes;
  vec2 p = (uv - vec2(0.5, 0.52)) * vec2(2.1, 2.3);
  float t = uTime * 0.12;
  vec2 away = uSeed.xy * 30.0;
  vec2 flow = vec2(fbm(p * 0.7 + away + vec2(t, 0.0)), fbm(p * 0.7 - away - vec2(0.0, t)));
  vec2 q = p + 0.16 * flow;
  float ring = exp(-pow((length(q) - 0.84) / 0.2, 2.0));
  float smoke = 0.7 + 0.8 * fbm(q * 1.5 + flow * 0.9 + away - vec2(t * 1.6, t));
  float v = ring * clamp(smoke, 0.0, 1.4);
  v *= smoothstep(0.0, 0.28, uv.y) * smoothstep(0.0, 0.12, uv.x) * smoothstep(0.0, 0.12, 1.0 - uv.x);

  vec3 col = mix(uBase, uDeep, smoothstep(0.02, 0.4, v));
  col = mix(col, uMid, smoothstep(0.35, 0.8, v));
  col = mix(col, uVein, smoothstep(0.75, 1.2, v));

  vec3 lin = toLin(col);
  float lum = dot(lin, vec3(0.2126, 0.7152, 0.0722));
  float knee = uCap * 0.6;
  if (lum > knee) lin *= (knee + (uCap - knee) * (1.0 - exp(-(lum - knee) / (uCap - knee)))) / lum;
  // a step of one level of noise, so the soft slopes show no bands.
  float dither = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5;
  gl_FragColor = vec4(toSrgb(lin) + dither / 255.0, 1.0);
}`;
