import { openContext } from '@site/lib/gl';
import { castNoise, castVertex, parseColour, readPaused, motionKey } from '@site/lib/motion';

/** The red, green and blue of a colour, each from 0 to 1. */
type Rgb = [number, number, number];

/**
 * The contrast the text of the docs keeps over the band, with a margin over the 4.5:1 that is asked for. The grain of
 * the back lies over the band after this floor; at its strongest pixel it lowers the contrast of the dimmest link by
 * just under 0.6, so 5.1 leaves 4.52 there. Do not lower it without weakening the grain (D221, D224).
 */
export const docsContrast = 5.1;

/** The seconds the band takes to rise from the bottom of the window to the very top and out of it (D221). */
export const docsRise = 190;

/** The size of the canvas as a share of the window, on each side: the band is soft, so a quarter of the pixels is enough (D221). */
export const docsScale = 0.5;

/** The moment of the one still frame, in seconds of the rise: the front stands near the top of the window. */
export const docsStill = 0.42 * docsRise;

/** The time of the band, in seconds. It outlives a page, so that a click in the sidebar does not send the band back. */
let clock = 0;

const reducedQuery = '(prefers-reduced-motion: reduce)';

/** The light colour scheme of the system, which the page follows where the theme is not set by hand. */
const lightSchemeQuery = '(prefers-color-scheme: light)';

/**
 * The relative luminance of a colour, as WCAG defines it.
 *
 * @param colour - The colour, each channel from 0 to 1.
 * @returns A number from 0 (black) to 1 (white).
 */
export const luminance = (colour: Rgb) => {
  const [red, green, blue] = colour.map((channel) =>
    channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4,
  ) as Rgb;
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
};

/**
 * The luminance the picture may have so that every text colour of the page keeps the contrast over it: the least a
 * light picture may have under dark text, and the most a dark picture may have under light text.
 *
 * @param texts - The text colours that stand on the page.
 * @param page - The colour of the page.
 * @returns `[floor, cap]` in linear luminance; one of them is where the page itself is, the other is open.
 */
export const docsBounds = (texts: readonly Rgb[], page: Rgb): [number, number] => {
  const dark = luminance(page) < 0.18;
  const lights = texts.map(luminance);
  if (dark) {
    return [0, Math.min(...lights.map((light) => (light + 0.05) / docsContrast - 0.05))];
  }
  return [Math.max(...lights.map((light) => docsContrast * (light + 0.05) - 0.05)), 1];
};

/**
 * The fragment shader of the docs pages: the molten band and its vein of the home panel (`castFragment`), with the
 * same noise, but with no pointer, a time that runs at a fifth of its speed and a band that rises on its own from the
 * bottom of the window to the very top. The front of the band climbs, its body trails below it and fades, and at both
 * ends of the climb nothing of it is in the window (the soft edge, its small wobble and the vein are inside the margins), so the loop has no seam. The picture is composed over the page
 * colour in linear light and held between `uBound.x` and `uBound.y`, the luminance that keeps the text `docsContrast` before the grain of the back, by
 * scaling down a picture that is too bright and by mixing a too dark one towards the page.
 */
export const docsFragment = `#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
#error the docs band needs highp, the CSS lights stay
#endif
uniform float uTime; uniform vec2 uRes; uniform vec2 uBound;
uniform vec3 uDeep; uniform vec3 uMid; uniform vec3 uHot; uniform vec3 uPage;

${castNoise}

void main() {
  vec2 uv = gl_FragCoord.xy / uRes;
  float t = uTime;

  vec3 ramp = uv.x < 0.5 ? mix(uDeep, uMid, uv.x * 2.0) : mix(uMid, uDeep, (uv.x - 0.5) * 2.0);
  float front = mix(-0.1, 2.2, fract(t / ${docsRise.toFixed(1)}));
  float warp = snoise(vec2(uv.x * 0.9 + t * 0.01, t * 0.025)) * 0.035
             + snoise(vec2(uv.x * 2.0 - t * 0.014, uv.y * 1.0 + t * 0.02)) * 0.01;
  float s = front + warp - uv.y;
  float body = smoothstep(0.0, 0.4, s) * (1.0 - smoothstep(0.1, 1.1, s)) * 0.82;
  float vein = pow(max(0.0, 1.0 - abs(s - 0.12) * 6.0), 3.0)
             * (0.6 + 0.4 * snoise(vec2(uv.x * 3.0 - t * 0.03, uv.y * 2.0 + t * 0.04)));
  vec3 col = ramp * body + uHot * vein * 0.3;
  float alpha = max(body, vein * 0.45);

  vec3 comp = min(col, vec3(alpha)) + (1.0 - alpha) * uPage;

  vec3 page = toLin(uPage);
  vec3 lin = toLin(clamp(comp, 0.0, 1.0));
  float lum = dot(lin, vec3(0.2126, 0.7152, 0.0722));
  lin *= min(1.0, uBound.y / max(lum, 0.00001));
  lum = dot(lin, vec3(0.2126, 0.7152, 0.0722));
  float pageLum = dot(page, vec3(0.2126, 0.7152, 0.0722));
  lin = mix(lin, page, step(lum, uBound.x) * clamp((uBound.x - lum) / max(pageLum - lum, 0.00001), 0.0, 1.0));
  gl_FragColor = vec4(toSrgb(lin), 1.0);
}`;

/** The tokens the program reads, with the uniform that each fills. */
const docsTokens = [
  ['uDeep', '--docs-deep'],
  ['uMid', '--docs-mid'],
  ['uHot', '--docs-vein'],
  ['uPage', '--page'],
] as const;

/** The text colours of the page that the picture may not spoil. */
const textTokens = ['--text', '--muted', '--bronze'] as const;

/** The uniforms of the program, looked up once after it links. */
const docsUniforms = ['uTime', 'uRes', 'uBound', 'uDeep', 'uMid', 'uHot', 'uPage'] as const;

/** The name of a uniform of the program. */
type DocsUniform = (typeof docsUniforms)[number];

/** What the page needs from the tokens: the colours of the program and the bounds of the luminance. */
interface DocsLook {
  /** Each colour uniform with its colour. */
  readonly colours: [DocsUniform, Rgb][];
  /** The floor and the cap of the luminance of the picture. */
  readonly bound: [number, number];
}

/**
 * Reads the tokens of the band and of the text from the page.
 *
 * @param element - An element of the page, whose style holds the tokens.
 * @returns The colours and the bounds, or `undefined` where a token is missing or is not a six digit hex colour.
 */
const readLook = (element: HTMLElement): DocsLook | undefined => {
  const style = getComputedStyle(element);
  const colours = docsTokens.map(
    ([uniform, token]) => [uniform, parseColour(style.getPropertyValue(token))] as const,
  );
  const texts = textTokens.map((token) => parseColour(style.getPropertyValue(token)));
  const page = colours.find(([uniform]) => uniform === 'uPage')?.[1];
  if (!page || colours.some(([, colour]) => !colour) || texts.some((colour) => !colour)) {
    return undefined;
  }
  return { colours: colours as [DocsUniform, Rgb][], bound: docsBounds(texts as Rgb[], page) };
};

/**
 * Draws the band behind the docs pages with a WebGL program on one canvas that covers the window (D221).
 *
 * The program is built once; the colours and the bounds are read again when the theme changes. The band moves while
 * the page is in the window and the tab is shown, one frame at a time. Under reduced motion and when the choice of
 * the pause control of the home page is kept as paused, the band is one still frame, drawn again only when the window
 * changes its size. The pointer is not read. Where WebGL, an observer or a token is missing, the context is refused,
 * the program does not compile or link, or the context is lost, the CSS lights of the back stay and nothing is thrown
 * or logged.
 *
 * @param root - The page, holding `.docs-back` with its `.docs-gl` canvas.
 * @param isPaused - Tells whether the motion is paused.
 * @returns `refresh`, to call when the pause choice changes, and `stop`, which puts the CSS lights back and lets the
 *   context go.
 */
export const startDocsCast = (root: HTMLElement, isPaused: () => boolean = readPaused) => {
  const idle = {
    /**
     * Does nothing: the page shows the CSS lights.
     */
    refresh: () => {
      // The page shows the CSS lights.
    },
    /**
     * Does nothing: there is nothing to stop.
     */
    stop: () => {
      // Nothing was started.
    },
  };
  const back = root.querySelector<HTMLElement>('.docs-back');
  const canvas = back?.querySelector<HTMLCanvasElement>('.docs-gl');
  if (
    !back ||
    !canvas ||
    typeof IntersectionObserver !== 'function' ||
    typeof ResizeObserver !== 'function' ||
    typeof MutationObserver !== 'function'
  )
    return idle;
  const first = readLook(back);
  const gl = first && openContext(canvas);
  if (!first || !gl) return idle;
  let look = first;
  const reduced = window.matchMedia(reducedQuery);
  const scheme = window.matchMedia(lightSchemeQuery);
  let uniforms = {} as Record<DocsUniform, WebGLUniformLocation | null>;
  let last = 0;
  let raf = 0;
  let visible = false;
  let lost = false;
  let dirty = true;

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
   * Gives the colours and the bounds read from the tokens to the program.
   */
  const setLook = () => {
    look.colours.forEach(([uniform, [red, green, blue]]) =>
      gl.uniform3f(uniforms[uniform], red, green, blue),
    );
    gl.uniform2f(uniforms.uBound, look.bound[0], look.bound[1]);
  };

  /**
   * Builds the program, the triangle and the colours. Nothing is logged where it fails; the page shows the CSS lights.
   *
   * @returns `true` when the program is ready to draw.
   */
  const build = () => {
    const program = gl.createProgram();
    const vertex = compile(gl.VERTEX_SHADER, castVertex);
    const fragment = compile(gl.FRAGMENT_SHADER, docsFragment);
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
      docsUniforms.map((name) => [name, gl.getUniformLocation(program, name)]),
    ) as typeof uniforms;
    setLook();
    return true;
  };

  /**
   * Tells whether the band is in its still state: reduced motion, or the motion paused.
   *
   * @returns `true` when the band is one still frame.
   */
  const still = () => reduced.matches || isPaused();

  /**
   * Asks for a frame where one is wanted: the page is in the window, the tab is shown, the context is there, and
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
   * Gives the program the size of the canvas, and asks for a frame that draws it.
   */
  const place = () => {
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(uniforms.uRes, canvas.width, canvas.height);
    dirty = true;
    kick();
  };

  /**
   * Sizes the canvas by the window and the scale of the band, and places it where the size changed.
   *
   * @returns Whether the size changed (which clears the canvas).
   */
  const size = () => {
    const width = Math.max(1, Math.round(back.clientWidth * docsScale));
    const height = Math.max(1, Math.round(back.clientHeight * docsScale));
    if (width === canvas.width && height === canvas.height) return false;
    canvas.width = width;
    canvas.height = height;
    place();
    return true;
  };

  /**
   * Gives the time of the frame to the program, once, and draws.
   *
   * @param time - The time of the band, in seconds.
   */
  const draw = (time: number) => {
    gl.uniform1f(uniforms.uTime, time);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };

  /**
   * Draws a frame now, at the time the band has, so that a canvas that was just made or resized (which clears it to
   * black, as its context has no alpha) is never painted empty.
   */
  const paint = () => {
    draw(still() ? docsStill : clock);
    dirty = false;
  };

  /**
   * Draws the first frame of a canvas and only then shows it: a canvas shown before its first frame is empty, which is
   * the flash at a page change (D224).
   */
  const reveal = () => {
    paint();
    root.classList.add('has-gl');
  };

  /**
   * Sizes the canvas to the window and, where the size changed, draws at once: the observer of the size runs after the
   * frame step of the page, so the cleared canvas would be painted empty once.
   */
  const resize = () => {
    if (size()) paint();
  };

  /**
   * Draws one frame; it is asked for only while the page is in the window and the tab is shown. In the still state it
   * is the one still frame; otherwise the time moves on and the next frame is asked for.
   *
   * @param now - The time of the frame, in milliseconds.
   */
  function frame(now: number) {
    raf = 0;
    dirty = false;
    if (still()) {
      last = 0;
      draw(docsStill);
      return;
    }
    clock += last ? Math.min(now - last, 50) / 1000 : 0;
    last = now;
    draw(clock);
    raf = requestAnimationFrame(frame);
  }

  /**
   * Shows the CSS lights and stops drawing when the context is lost.
   *
   * @param event - The event.
   */
  const onLost = (event: Event) => {
    event.preventDefault();
    lost = true;
    root.classList.remove('has-gl');
    sync();
  };

  /**
   * Builds the program again when the context comes back, and shows the canvas where that works.
   */
  const onRestored = () => {
    if (!build()) return;
    lost = false;
    place();
    reveal();
    sync();
  };

  /**
   * Puts the band in its still state, or lets it move again, when the pause choice or the preference changes.
   */
  const refresh = () => {
    dirty = true;
    last = 0;
    kick();
  };

  /**
   * Follows the pause choice that another tab of the site changed.
   *
   * @param event - The event.
   */
  const onStorage = (event: StorageEvent) => {
    if (event.key === motionKey || event.key === null) refresh();
  };

  /**
   * Reads the colours again when the theme changes, since the page colour and the bounds follow it, and draws the
   * frame again. A colour that cannot be read leaves the old ones.
   */
  const onTheme = () => {
    const next = readLook(back);
    if (!next) return;
    look = next;
    setLook();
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
  const resized = new ResizeObserver(resize);
  const themed = new MutationObserver(onTheme);
  canvas.addEventListener('webglcontextlost', onLost);
  canvas.addEventListener('webglcontextrestored', onRestored);
  document.addEventListener('visibilitychange', sync);
  window.addEventListener('storage', onStorage);
  reduced.addEventListener('change', refresh);
  scheme.addEventListener('change', onTheme);
  themed.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  seen.observe(root);
  resized.observe(back);
  size();
  reveal();

  return {
    refresh,
    /**
     * Stops drawing, puts the CSS lights back and lets the context go.
     */
    stop: () => {
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      seen.disconnect();
      resized.disconnect();
      themed.disconnect();
      canvas.removeEventListener('webglcontextlost', onLost);
      canvas.removeEventListener('webglcontextrestored', onRestored);
      document.removeEventListener('visibilitychange', sync);
      window.removeEventListener('storage', onStorage);
      reduced.removeEventListener('change', refresh);
      scheme.removeEventListener('change', onTheme);
      root.classList.remove('has-gl');
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    },
  };
};
