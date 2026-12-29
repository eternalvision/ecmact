import type { Signal } from 'ecmact';
import { openContext } from '@site/lib/gl';

/** The key under which the pause control of the home page keeps its choice. */
export const motionKey = 'ecmact-site-motion';

const reducedQuery = '(prefers-reduced-motion: reduce)';

const finePointerQuery = '(pointer: fine)';

/** The light colour scheme of the system, which the page follows where the theme is not set by hand. */
const lightSchemeQuery = '(prefers-color-scheme: light)';

/** The share of the fan under which its cards still lie on each other, so that a covered card is not a target. */
const stackedBelow = 0.7;

/**
 * The progress of an element that moves up the window: 0 while its top is at the bottom edge, 1 when it has risen
 * 90% of the window height (section 7.5).
 *
 * @param top - The distance of the top of the element from the top of the window.
 * @param height - The height of the window.
 * @returns A number from 0 to 1.
 */
export const progress = (top: number, height: number) =>
  Math.min(1, Math.max(0, (height - top) / (0.9 * height)));

/**
 * Tells whether a word of the reveal is lit: word `index` of `total` (counted from 0) lights when
 * `index / total < 1.25 progress - 0.15`, so the words light one after another in reading order.
 *
 * @param index - The place of the word.
 * @param total - The number of words.
 * @param value - The progress of the paragraph.
 * @returns `true` when the word is lit.
 */
export const isLit = (index: number, total: number, value: number) =>
  index / total < 1.25 * value - 0.15;

/**
 * The share of the fan that is open at a progress: 0 is a stack, 1 is the fan laid open.
 *
 * @param value - The progress of the fan.
 * @returns A number from 0 to 1.
 */
export const fanOpen = (value: number) => Math.min(1, Math.max(0, 1.4 * value - 0.2));

/**
 * How far the code card of the hero still lies back at a scroll position: 1 at the top of the page, 0 after the page
 * has gone up 40% of the window height, linear between.
 *
 * @param scrolled - The distance the page has gone up.
 * @param height - The height of the window.
 * @returns A number from 0 to 1.
 */
export const tiltOf = (scrolled: number, height: number) =>
  Math.min(1, Math.max(0, 1 - scrolled / (0.4 * height)));

/** The event of the window that says the pause choice was changed in this tab; another tab is told by `storage`. */
export const motionEvent = 'ecmact-site-motion-change';

/**
 * Reads the choice of the pause control. A storage that cannot be reached reads as "not paused".
 *
 * @returns `true` when the motion was paused.
 */
export const readPaused = () => {
  try {
    return localStorage.getItem(motionKey) === 'paused';
  } catch {
    return false;
  }
};

/**
 * Keeps the choice of the pause control. A storage that cannot be reached keeps nothing, so the choice lasts for the
 * visit only.
 *
 * @param paused - `true` when the motion is paused.
 */
export const writePaused = (paused: boolean) => {
  try {
    if (paused) localStorage.setItem(motionKey, 'paused');
    else localStorage.removeItem(motionKey);
  } catch {
    // The choice lasts for this visit only.
  }
  window.dispatchEvent(new CustomEvent(motionEvent, { detail: paused }));
};

/**
 * Keeps a pause control in step with the others: a choice made on one of them reaches the signal of this one. It stops
 * listening once the element has left the page.
 *
 * @param element - The element the control stands in.
 * @param paused - What the control shows.
 */
export const followPause = (element: Element, paused: Signal<boolean>) => {
  /**
   * Takes the choice over.
   *
   * @param event - The event, whose detail is the choice.
   */
  const onPause = (event: Event) => {
    if (!element.isConnected) window.removeEventListener(motionEvent, onPause);
    else paused.value = (event as CustomEvent<boolean>).detail;
  };
  window.addEventListener(motionEvent, onPause);
};

/**
 * Finds a part of the page that the motion needs.
 *
 * @param root - The page.
 * @param selector - The selector of the part.
 * @returns The element.
 * @throws {Error} If the page has no such part.
 */
const part = (root: HTMLElement, selector: string) => {
  const element = root.querySelector<HTMLElement>(selector);
  if (!element) throw new Error(`The motion needs ${selector} on the page`);
  return element;
};

/**
 * Drives the scroll motion of the home page: lights the words of the reveal and opens the fan by the scroll
 * position, forward and back, and lets the closing call rise once when it first enters the window. A scroll or a
 * resize asks for one frame, and the frame reads the layout once and writes only classes and two custom properties (the open share of the fan and the tilt of the code card, which stands
 * upright as the page goes up).
 *
 * Where the browser has no `IntersectionObserver`, and while `prefers-reduced-motion: reduce` holds, nothing
 * changes: the page keeps the markup it was built with, every word lit, the fan open, the code card upright and the
 * closing call in place.
 *
 * @param root - The page, holding `.reveal`, `.cards`, `.closing` and the `.float` card of the hero.
 * @returns The function that stops the motion and puts the page back in its final state.
 */
export const startMotion = (root: HTMLElement) => {
  const media = window.matchMedia(reducedQuery);
  const paragraph = part(root, '.reveal p');
  const words = [...paragraph.querySelectorAll<HTMLElement>('span')];
  const cards = part(root, '.cards');
  const closing = part(root, '.closing');
  const float = part(root, '.float');
  let tilt = 0;
  let live = false;
  let pending = 0;
  let lit = words.length;
  let open = 1;
  let focused = false;
  let byPointer = false;
  let observer: IntersectionObserver | undefined;

  /**
   * Draws the words, the fan and the tilt of the code card for the current scroll position. The layout is read once,
   * before anything is written.
   */
  const draw = () => {
    pending = 0;
    const height = window.innerHeight;
    const wordsTop = paragraph.getBoundingClientRect().top;
    const fanTop = cards.getBoundingClientRect().top;
    const scrolled = window.scrollY;
    const end = scrolled + height >= document.documentElement.scrollHeight - 2;
    const count = words.filter((_, index) =>
      isLit(index, words.length, end ? 1 : progress(wordsTop, height)),
    ).length;
    if (count !== lit) {
      lit = count;
      words.forEach((word, index) => word.classList.toggle('on', index < count));
    }
    const lean = Math.round(1000 * tiltOf(scrolled, height)) / 1000;
    if (lean !== tilt) {
      tilt = lean;
      float.style.setProperty('--tilt', String(lean));
    }
    const share = focused ? 1 : fanOpen(end ? 1 : progress(fanTop, height));
    if (share !== open) {
      open = share;
      cards.style.setProperty('--open', String(share));
      cards.toggleAttribute('data-stacked', share < stackedBelow);
    }
  };

  /**
   * Asks for one frame, unless one is already asked for.
   */
  const schedule = () => {
    if (!pending) pending = requestAnimationFrame(draw);
  };

  /**
   * Opens the fan at once when focus enters it.
   */
  const onFocusIn = () => {
    if (byPointer) {
      byPointer = false;
      return;
    }
    focused = true;
    if (pending) cancelAnimationFrame(pending);
    draw();
  };

  /**
   * Notes that focus is about to come from a press, so that the fan does not move from under the pointer before the
   * press ends and the click reaches the card.
   */
  const onPointerDown = () => {
    byPointer = true;
  };

  /**
   * Notes that the press is over, so that focus that comes later comes from the keyboard.
   */
  const onPointerEnd = () => {
    byPointer = false;
  };

  /**
   * Lets the fan follow the scroll again when focus leaves it.
   *
   * @param event - The event.
   */
  const onFocusOut = (event: FocusEvent) => {
    if (cards.contains(event.relatedTarget as Node | null)) return;
    focused = false;
    schedule();
  };

  /**
   * Lets the closing call rise the first time it is in the window.
   *
   * @param entries - What the observer saw.
   */
  const onSeen = (entries: IntersectionObserverEntry[]) => {
    if (!entries.some((entry) => entry.isIntersecting)) return;
    closing.dataset.rise = 'in';
    observer?.disconnect();
  };

  /**
   * Starts following the scroll.
   */
  const engage = () => {
    if (live) return;
    live = true;
    root.dataset.motion = 'live';
    if (closing.dataset.rise !== 'in') {
      closing.dataset.rise = 'wait';
      observer = new IntersectionObserver(onSeen);
      observer.observe(closing);
    }
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule, { passive: true });
    cards.addEventListener('pointerdown', onPointerDown);
    cards.addEventListener('pointerup', onPointerEnd);
    cards.addEventListener('pointercancel', onPointerEnd);
    cards.addEventListener('focusin', onFocusIn);
    cards.addEventListener('focusout', onFocusOut);
    draw();
  };

  /**
   * Stops following the scroll and puts the page in its final state.
   */
  const release = () => {
    if (!live) return;
    live = false;
    window.removeEventListener('scroll', schedule);
    window.removeEventListener('resize', schedule);
    cards.removeEventListener('pointerdown', onPointerDown);
    cards.removeEventListener('pointerup', onPointerEnd);
    cards.removeEventListener('pointercancel', onPointerEnd);
    cards.removeEventListener('focusin', onFocusIn);
    cards.removeEventListener('focusout', onFocusOut);
    if (pending) cancelAnimationFrame(pending);
    pending = 0;
    observer?.disconnect();
    delete root.dataset.motion;
    delete closing.dataset.rise;
    words.forEach((word) => word.classList.add('on'));
    float.style.removeProperty('--tilt');
    tilt = 0;
    cards.style.removeProperty('--open');
    cards.removeAttribute('data-stacked');
    lit = words.length;
    open = 1;
    focused = false;
    byPointer = false;
  };

  /**
   * Follows the preference: the motion runs only where the visitor allows it and the browser can do it.
   */
  const follow = () => {
    if (!media.matches && typeof IntersectionObserver === 'function') engage();
    else release();
  };

  media.addEventListener('change', follow);
  follow();
  return () => {
    media.removeEventListener('change', follow);
    release();
  };
};

/** The three channels of a colour, each from 0 to 1. */
type Rgb = [number, number, number];

/** A point, or a velocity, in the unit square of the cast panel: x from the left, y up. */
type Pair = readonly [number, number];

/**
 * What the pointer does to the cast panel: the place and the strength of the light, and the velocity that leans the
 * band. The target of each is what the easing runs towards.
 */
export interface CastPointer {
  /** Where the light is now. */
  readonly pos: Pair;
  /** Where the light is going. */
  readonly target: Pair;
  /** How strongly the pointer is felt now, from 0 to 1. */
  readonly hover: number;
  /** How strongly it will be felt: 1 while a fine pointer moves over the panel, 0 otherwise. */
  readonly hoverTarget: number;
  /** The eased velocity of the pointer, in panel units a second. */
  readonly vel: Pair;
  /** The velocity the easing runs towards; it fades by itself after the last move. */
  readonly velTarget: Pair;
}

/** The rest point of the light: the middle of the width, 22% of the height from the top (section 7.5). */
const restPoint: Pair = [0.5, 0.78];

/** The pointer at rest: the light at its rest point, no strength, no velocity. */
export const castRest: CastPointer = {
  pos: restPoint,
  target: restPoint,
  hover: 0,
  hoverTarget: 0,
  vel: [0, 0],
  velTarget: [0, 0],
};

/** The fastest the band is leaned by, in panel units a second, so the lean is 4% of the panel at most (M02). */
const castSpeed = 2;

/** The margin under the lowest text without a background of its own where the luminance is still capped, in px. */
const castMargin = 24;

/** The distance over which the cap lets go below that margin, in px. No text stands there. */
const castRamp = 48;

/**
 * The pixel ratio the canvas of the cast panel is drawn at: the ratio of the device, at most 1.5 (P03).
 *
 * @param ratio - The device pixel ratio.
 * @returns The ratio to draw at.
 */
export const pixelRatio = (ratio: number) => Math.min(ratio || 1, 1.5);

/**
 * Reads a colour of a cast token, as the six digits of a hex colour.
 *
 * @param value - The value of the custom property.
 * @returns The three channels from 0 to 1, or `undefined` where the value is not such a colour.
 */
export const parseColour = (value: string): Rgb | undefined => {
  const match = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(value.trim());
  return match ? (match.slice(1).map((channel) => parseInt(channel, 16) / 255) as Rgb) : undefined;
};

/**
 * Lets the light and the band follow the pointer: sets where the light goes, that it is felt, and the velocity that
 * leans the band, held to its limit.
 *
 * @param pointer - The pointer so far.
 * @param place - Where the pointer is, in the unit square of the panel.
 * @param velocity - How fast it moved, in panel units a second.
 * @returns The pointer after the move.
 */
export const castFollow = (pointer: CastPointer, place: Pair, velocity: Pair): CastPointer => {
  /**
   * Holds one component of the velocity to the limit.
   *
   * @param value - The component.
   * @returns The component, at most the limit either way.
   */
  const hold = (value: number) => Math.max(-castSpeed, Math.min(castSpeed, value));
  return {
    ...pointer,
    target: place,
    hoverTarget: 1,
    velTarget: [hold(velocity[0]), hold(velocity[1])],
  };
};

/**
 * Lets go of the pointer when it leaves the panel: the light goes back to its rest point and nothing is felt.
 *
 * @param pointer - The pointer so far.
 * @returns The pointer after it left.
 */
export const castRelease = (pointer: CastPointer): CastPointer => ({
  ...pointer,
  target: restPoint,
  hoverTarget: 0,
  velTarget: [0, 0],
});

/**
 * Moves the pointer on by one frame. The place and the strength run towards their targets by `1 - 0.004^dt`, the
 * velocity target fades by `0.02^dt` (under 2% a second after the last move), and the velocity runs towards it by
 * `1 - 0.05^dt` (section 7.5).
 *
 * @param pointer - The pointer so far.
 * @param dt - The time since the last frame, in seconds.
 * @returns The pointer after the frame.
 */
export const castStep = (pointer: CastPointer, dt: number): CastPointer => {
  const k = 1 - 0.004 ** dt;
  const kv = 1 - 0.05 ** dt;
  const fade = 0.02 ** dt;
  const velTarget: Pair = [pointer.velTarget[0] * fade, pointer.velTarget[1] * fade];
  return {
    ...pointer,
    pos: [
      pointer.pos[0] + (pointer.target[0] - pointer.pos[0]) * k,
      pointer.pos[1] + (pointer.target[1] - pointer.pos[1]) * k,
    ],
    hover: pointer.hover + (pointer.hoverTarget - pointer.hover) * k,
    vel: [
      pointer.vel[0] + (velTarget[0] - pointer.vel[0]) * kv,
      pointer.vel[1] + (velTarget[1] - pointer.vel[1]) * kv,
    ],
    velTarget,
  };
};

/** The vertex shader of the cast panel: one triangle that covers it. */
export const castVertex = `attribute vec2 p;
void main() { gl_Position = vec4(p, 0.0, 1.0); }`;

/**
 * The noise and the colour conversions of the cast shaders: simplex noise, and the two conversions between sRGB and
 * linear light. The shader of the home panel and the shader of the docs pages (`docsCast.ts`) both include it, so
 * there is one copy of it (D221).
 */
export const castNoise = `vec3 perm(vec3 x) { return mod(((x * 34.0) + 1.0) * x, 289.0); }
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
 * The fragment shader of the cast panel: the molten band, its vein, the soft light under the pointer and a grain,
 * composed over the base colour, with the luminance capped above the line of `uLine` so that the text there keeps
 * 4.5:1 (A01, PL5). The constants are those of `cast.js` at `827b5a9`; the reaction of the band to the pointer is the
 * upper bound of M02. The colours are uniforms, read from the cast tokens when the panel starts and again when the theme changes (D127). The picture is opaque: the shader
 * draws the base colour itself, so no engine composites a colour above its alpha. Last, across the bottom strip of
 * `uFade` (a fraction of the height), the picture dissolves into the page colour `uPage` along a living, molten edge:
 * a slow noise and a little dither move the edge, and both vanish at the two ends of the strip, so that the bottom row
 * is exactly the page and the picture above the strip is untouched (D127).
 */
export const castFragment = `#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
#error the cast needs highp, the CSS lights stay
#endif
uniform float uTime; uniform vec2 uRes; uniform vec2 uMouse; uniform float uHover; uniform vec2 uVel;
uniform vec2 uLine; uniform float uFade;
uniform vec3 uDeep; uniform vec3 uMid; uniform vec3 uHot; uniform vec3 uGlow; uniform vec3 uBase; uniform vec3 uPage;

${castNoise}
void main() {
  vec2 uv = gl_FragCoord.xy / uRes;
  float aspect = uRes.x / uRes.y;
  float t = uTime;

  vec2 m = (uv - uMouse) * vec2(aspect, 1.0);
  float near = exp(-dot(m, m) / 0.045) * uHover;
  vec2 q = uv - uVel * near * 0.02;

  vec3 ramp = q.x < 0.5 ? mix(uDeep, uMid, q.x * 2.0) : mix(uMid, uDeep, (q.x - 0.5) * 2.0);
  float edge = exp(snoise(vec2(q.x * 1.8 + t * 0.07, t * 0.18)) * 0.45);
  float h = (1.0 - q.y) * 3.2 - edge + 0.1 + near * 0.35;
  float band = smoothstep(0.05, 0.9, h * 0.62) * 0.82;
  float vein = pow(max(0.0, 1.0 - abs(h * 0.62 - 0.42) * 5.0), 3.0)
             * (0.6 + 0.4 * snoise(vec2(q.x * 6.0 - t * 0.2, q.y * 4.0 + t * 0.3)));
  vec3 col = ramp * band + uHot * vein * (0.3 + 0.15 * near);
  float alpha = max(band, vein * 0.45);

  float glow = smoothstep(0.5, 0.0, length(m)) * (0.2 + 0.4 * uHover);
  col = mix(col, uGlow, glow * 0.3);
  alpha = max(alpha, glow * 0.35);

  vec3 comp = min(col, vec3(alpha)) + (1.0 - alpha) * uBase;
  comp += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) * 0.03;

  vec3 lin = toLin(clamp(comp, 0.0, 1.0));
  float lum = dot(lin, vec3(0.2126, 0.7152, 0.0722));
  float cap = mix(1.0, 0.0793, smoothstep(uLine.x - uLine.y, uLine.x, uv.y));
  lin *= min(1.0, cap / max(lum, 0.00001));

  float y = clamp(uv.y / max(uFade, 0.0001), 0.0, 1.0);
  vec2 s = gl_FragCoord.xy / max(uFade * uRes.y, 1.0);
  float wave = snoise(vec2(s.x * 0.22 + t * 0.04, t * 0.06)) * 0.2
             + snoise(vec2(s.x * 0.7 - t * 0.06, s.y * 0.6 - t * 0.12)) * 0.06;
  float bell = 4.0 * y * (1.0 - y);
  float hash = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
  float d = smoothstep(0.0, 1.0, clamp(y + wave * bell + (hash - 0.5) * 0.05 * bell, 0.0, 1.0));
  lin = mix(toLin(uPage), lin, d);
  gl_FragColor = vec4(toSrgb(lin), 1.0);
}`;

/** The tokens the program reads, with the uniform that each fills. */
const castTokens = [
  ['uDeep', '--cast-deep'],
  ['uMid', '--cast-mid'],
  ['uHot', '--cast-vein'],
  ['uGlow', '--cast-light'],
  ['uBase', '--cast-ink'],
  ['uPage', '--page'],
] as const;

/** The uniforms of the program, looked up once after it links. */
const castUniforms = [
  'uTime',
  'uRes',
  'uMouse',
  'uHover',
  'uVel',
  'uLine',
  'uFade',
  'uDeep',
  'uMid',
  'uHot',
  'uGlow',
  'uBase',
  'uPage',
] as const;

/** The name of a uniform of the program. */
type CastUniform = (typeof castUniforms)[number];

/**
 * Reads the colours of the cast tokens: when the panel starts, and again when the theme changes (D127).
 *
 * @param panel - The cast panel, whose stylesheet holds the tokens.
 * @returns Each uniform with its colour, or `undefined` where a token is missing or is not a six digit hex colour.
 */
const readColours = (panel: HTMLElement) => {
  const style = getComputedStyle(panel);
  const found = castTokens.map(
    ([uniform, token]) => [uniform, parseColour(style.getPropertyValue(token))] as const,
  );
  return found.every(([, colour]) => colour) ? (found as [CastUniform, Rgb][]) : undefined;
};

/**
 * Draws the light of the cast panel with a WebGL program on the canvas behind its content (M01 to M05, M07 to M09).
 *
 * The program is built once, with the colours read from the cast tokens; the colours are read again when the theme changes, since the page colour follows it (D127). While the panel is in the window and the tab
 * is shown, a frame is asked for, the pointer is followed a little and the band moves on its noise. Under reduced
 * motion and when paused the band is one still frame with the light at rest; it is drawn again only when the panel
 * changes its size. Where WebGL, an observer or a token is missing, the context is refused, the program does not
 * compile or link, or the context is lost, the panel shows the CSS lights and nothing is thrown or logged.
 *
 * @param root - The page, holding `.cast` with its `.cast-gl` canvas.
 * @param isPaused - Tells whether the pause control is pressed.
 * @returns `refresh`, to call when the pause control changes, and `stop`, which puts the CSS lights back and lets the
 *   context go.
 */
export const startCast = (root: HTMLElement, isPaused: () => boolean) => {
  const panel = part(root, '.cast');
  const canvas = part(panel, '.cast-gl') as HTMLCanvasElement;
  const idle = {
    /**
     * Does nothing: the panel shows the CSS lights.
     */
    refresh: () => {
      // The panel shows the CSS lights, which the pause control stops by CSS.
    },
    /**
     * Does nothing: there is nothing to stop.
     */
    stop: () => {
      // Nothing was started.
    },
  };
  if (
    typeof IntersectionObserver !== 'function' ||
    typeof ResizeObserver !== 'function' ||
    typeof MutationObserver !== 'function'
  )
    return idle;
  const first = readColours(panel);
  const gl = first && openContext(canvas);
  if (!first || !gl) return idle;
  let colours = first;
  const reduced = window.matchMedia(reducedQuery);
  const fine = window.matchMedia(finePointerQuery);
  const scheme = window.matchMedia(lightSchemeQuery);
  let uniforms = {} as Record<CastUniform, WebGLUniformLocation | null>;
  let pointer = castRest;
  let sample: { x: number; y: number; time: number } | undefined;
  let previous: { place: Pair; time: number } | undefined;
  let clock = 0;
  let last = 0;
  let raf = 0;
  let visible = false;
  let lost = false;
  let dirty = true;
  let stopped = false;
  let ceiling: Pair = [Number.NaN, Number.NaN];
  let fade = Number.NaN;

  /**
   * Compiles one shader.
   *
   * @param type - The kind of shader.
   * @param source - Its source.
   * @returns The shader, or `null` where it did not compile.
   */
  const compile = (type: number, source: string) => {
    const shader = gl.createShader(type);
    if (!shader) return null;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (gl.getShaderParameter(shader, gl.COMPILE_STATUS)) return shader;
    gl.deleteShader(shader);
    return null;
  };

  /**
   * Gives the colours read from the tokens to the program.
   */
  const setColours = () => {
    colours.forEach(([uniform, [red, green, blue]]) =>
      gl.uniform3f(uniforms[uniform], red, green, blue),
    );
  };

  /**
   * Builds the program, the triangle and the colours. Nothing is logged where it fails; the panel shows the CSS lights.
   *
   * @returns `true` when the program is ready to draw.
   */
  const build = () => {
    const program = gl.createProgram();
    const vertex = compile(gl.VERTEX_SHADER, castVertex);
    const fragment = compile(gl.FRAGMENT_SHADER, castFragment);
    if (!program || !vertex || !fragment) {
      gl.deleteProgram(program);
      gl.deleteShader(vertex);
      gl.deleteShader(fragment);
      return false;
    }
    gl.attachShader(program, vertex);
    gl.attachShader(program, fragment);
    gl.linkProgram(program);
    gl.deleteShader(vertex);
    gl.deleteShader(fragment);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      gl.deleteProgram(program);
      return false;
    }
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const place = gl.getAttribLocation(program, 'p');
    gl.enableVertexAttribArray(place);
    gl.vertexAttribPointer(place, 2, gl.FLOAT, false, 0, 0);
    uniforms = Object.fromEntries(
      castUniforms.map((name) => [name, gl.getUniformLocation(program, name)]),
    ) as typeof uniforms;
    setColours();
    return true;
  };

  /**
   * Tells whether the band is in its still state: reduced motion, or the pause control pressed.
   *
   * @returns `true` when the band is one still frame.
   */
  const still = () => reduced.matches || isPaused();

  /**
   * Asks for a frame where one is wanted: the panel is in the window, the tab is shown, the context is there, and
   * either the band moves or the still frame is not drawn yet.
   */
  const kick = () => {
    if (!raf && visible && !document.hidden && !lost && (!still() || dirty)) {
      raf = requestAnimationFrame(frame);
    }
  };

  /**
   * Follows the window and the tab: gives up a frame that is asked for while nothing may be drawn, and asks for one
   * where it may.
   */
  const sync = () => {
    last = 0;
    if (visible && !document.hidden && !lost) kick();
    else if (raf) {
      cancelAnimationFrame(raf);
      raf = 0;
    }
  };

  /**
   * Measures the line under the lowest text of the panel that has no background of its own, with the margin: above
   * it the shader caps the luminance. It runs on a change of size and once after the fonts, never per frame (PL5).
   *
   * @returns `true` when the line moved.
   */
  const measure = () => {
    const copy = panel.querySelector('.cast-copy');
    const height = Math.max(panel.clientHeight, 1);
    const line = copy
      ? 1 -
        (copy.getBoundingClientRect().bottom - panel.getBoundingClientRect().top + castMargin) /
          height
      : -1;
    const strip = parseFloat(getComputedStyle(panel).getPropertyValue('--fade'));
    const share = Number.isFinite(strip) ? strip / height : 0;
    const moved = line !== ceiling[0] || castRamp / height !== ceiling[1] || share !== fade;
    ceiling = [line, castRamp / height];
    fade = share;
    return moved;
  };

  /**
   * Gives the program the size of the canvas and the line of the cap, and asks for a frame that draws them.
   */
  const place = () => {
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(uniforms.uRes, canvas.width, canvas.height);
    gl.uniform2f(uniforms.uLine, ceiling[0], ceiling[1]);
    gl.uniform1f(uniforms.uFade, fade);
    dirty = true;
    kick();
  };

  /**
   * Sizes the canvas by the pixel ratio, and measures the line again. The observer reports a size when it starts
   * watching; nothing is drawn again unless the size or the line did change.
   */
  const size = () => {
    const ratio = pixelRatio(window.devicePixelRatio);
    const width = Math.max(1, Math.round(panel.clientWidth * ratio));
    const height = Math.max(1, Math.round(panel.clientHeight * ratio));
    const resized = width !== canvas.width || height !== canvas.height;
    if (resized) {
      canvas.width = width;
      canvas.height = height;
    }
    if (measure() || resized) place();
  };

  /**
   * Gives the values of the frame to the program, once, and draws.
   */
  const draw = () => {
    gl.uniform1f(uniforms.uTime, clock);
    gl.uniform2f(uniforms.uMouse, pointer.pos[0], pointer.pos[1]);
    gl.uniform1f(uniforms.uHover, pointer.hover);
    gl.uniform2f(uniforms.uVel, pointer.vel[0], pointer.vel[1]);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };

  /**
   * Turns the last place the pointer was seen at into the move of the pointer: the place in the unit square of the
   * panel, and the velocity from the one before it. The layout is read here, once for the frame.
   *
   * @param seen - The last place the pointer was seen at, and when.
   */
  const follow = (seen: { x: number; y: number; time: number }) => {
    const box = panel.getBoundingClientRect();
    const place: Pair = [
      (seen.x - box.left) / Math.max(box.width, 1),
      1 - (seen.y - box.top) / Math.max(box.height, 1),
    ];
    const gap = previous ? Math.max((seen.time - previous.time) / 1000, 1 / 240) : 1;
    const velocity: Pair = previous
      ? [(place[0] - previous.place[0]) / gap, (place[1] - previous.place[1]) / gap]
      : pointer.velTarget;
    pointer = castFollow(pointer, place, velocity);
    previous = { place, time: seen.time };
  };

  /**
   * Draws one frame; it is asked for only while the panel is in the window and the tab is shown. In the still state
   * it is the one still frame, the light at rest; otherwise the pointer is followed, the time moves on and the next
   * frame is asked for.
   *
   * @param now - The time of the frame, in milliseconds.
   */
  function frame(now: number) {
    raf = 0;
    if (still()) {
      pointer = castRest;
      dirty = false;
      last = 0;
      draw();
      return;
    }
    dirty = false;
    const dt = last ? Math.min(now - last, 50) / 1000 : 0;
    last = now;
    if (sample) {
      follow(sample);
      sample = undefined;
    }
    clock += dt;
    pointer = castStep(pointer, dt);
    draw();
    raf = requestAnimationFrame(frame);
  }

  /**
   * Records where the pointer is and when, and asks for a frame. Nothing is read from the layout here (PL7). A
   * pointer that is not fine is not followed, and neither is any in the still state.
   *
   * @param event - The event.
   */
  const onMove = (event: PointerEvent) => {
    if (!fine.matches || still()) return;
    sample = { x: event.clientX, y: event.clientY, time: event.timeStamp };
    kick();
  };

  /**
   * Lets go of the pointer when it leaves the panel.
   */
  const onLeave = () => {
    pointer = castRelease(pointer);
    previous = undefined;
    sample = undefined;
    kick();
  };

  /**
   * Shows the CSS lights and stops drawing when the context is lost.
   *
   * @param event - The event.
   */
  const onLost = (event: Event) => {
    event.preventDefault();
    lost = true;
    panel.classList.remove('has-gl');
    sync();
  };

  /**
   * Builds the program again when the context comes back, and shows the canvas where that works.
   */
  const onRestored = () => {
    if (!build()) return;
    lost = false;
    panel.classList.add('has-gl');
    place();
  };

  /**
   * Puts the band in its still state, or lets it move again, when the pause control or the preference changes.
   */
  const refresh = () => {
    if (still()) {
      pointer = castRest;
      previous = undefined;
      sample = undefined;
    }
    dirty = true;
    last = 0;
    kick();
  };

  /**
   * Reads the colours again when the theme changes, since the page colour follows it, and draws the frame again. A
   * colour that cannot be read leaves the old ones.
   */
  const onTheme = () => {
    const next = readColours(panel);
    if (!next) return;
    colours = next;
    setColours();
    dirty = true;
    kick();
  };

  /**
   * Follows what the window and the tab show.
   *
   * @param entries - What the observer saw.
   */
  const onSeen = (entries: IntersectionObserverEntry[]) => {
    visible = entries.reduce((_, entry) => entry.isIntersecting, visible);
    sync();
  };

  if (!build()) {
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return idle;
  }
  const seen = new IntersectionObserver(onSeen);
  const resized = new ResizeObserver(size);
  panel.classList.add('has-gl');
  canvas.addEventListener('webglcontextlost', onLost);
  canvas.addEventListener('webglcontextrestored', onRestored);
  panel.addEventListener('pointermove', onMove);
  panel.addEventListener('pointerleave', onLeave);
  document.addEventListener('visibilitychange', sync);
  reduced.addEventListener('change', refresh);
  scheme.addEventListener('change', onTheme);
  const themed = new MutationObserver(onTheme);
  themed.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  seen.observe(panel);
  resized.observe(panel);
  const copy = panel.querySelector('.cast-copy');
  if (copy) resized.observe(copy);
  size();
  void document.fonts?.ready.then(() => {
    if (!stopped) size();
  });

  return {
    refresh,
    /**
     * Stops drawing, puts the CSS lights back and lets the context go.
     */
    stop: () => {
      stopped = true;
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      seen.disconnect();
      resized.disconnect();
      themed.disconnect();
      canvas.removeEventListener('webglcontextlost', onLost);
      canvas.removeEventListener('webglcontextrestored', onRestored);
      panel.removeEventListener('pointermove', onMove);
      panel.removeEventListener('pointerleave', onLeave);
      document.removeEventListener('visibilitychange', sync);
      reduced.removeEventListener('change', refresh);
      scheme.removeEventListener('change', onTheme);
      panel.classList.remove('has-gl');
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    },
  };
};
