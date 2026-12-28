import { luminance } from '@site/lib/docsCast';
import { openContext } from '@site/lib/gl';
import {
  castNoise,
  castVertex,
  motionEvent,
  motionKey,
  parseColour,
  readPaused,
} from '@site/lib/motion';

/** The red, green and blue of a colour, each from 0 to 1. */
type Rgb = [number, number, number];

/** The contrast the text of the dock keeps over the liquid, with a margin over the 4.5:1 that is asked for. */
export const dockContrast = 4.8;

/** The moment of the one still frame, in seconds. */
export const dockStill = 7;

/** How far from the dock, in pixels, the pointer is still felt: its pull falls to a third at this distance. */
export const dockReach = 180;

/** The time of the liquid, in seconds. It outlives a rebuild of the dock, so a language change does not send it back. */
let clock = 0;

const reducedQuery = '(prefers-reduced-motion: reduce)';

/**
 * The luminance the liquid may have so that the text on it keeps `dockContrast`.
 *
 * @param text - The colour of the text.
 * @returns The most the linear luminance of a pixel may be.
 */
export const dockCap = (text: Rgb) => (luminance(text) + 0.05) / dockContrast - 0.05;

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
const dockTokens = [
  ['uBase', '--cast-ink'],
  ['uDeep', '--cast-deep'],
  ['uMid', '--cast-mid'],
  ['uVein', '--cast-vein'],
] as const;

/** The uniforms of the program, looked up once after it links. */
const dockUniforms = [
  'uTime',
  'uRes',
  'uPointer',
  'uPull',
  'uCap',
  'uBase',
  'uDeep',
  'uMid',
  'uVein',
] as const;

/** The name of a uniform of the program. */
type DockUniform = (typeof dockUniforms)[number];

/**
 * Reads the tokens of the liquid and of the text from the dock, whose scope holds the dark set in both themes.
 *
 * @param element - The dock.
 * @returns The colours and the cap, or `undefined` where a token is missing or is not a six digit hex colour.
 */
const readLook = (element: HTMLElement) => {
  const style = getComputedStyle(element);
  const colours = dockTokens.map(
    ([uniform, token]) => [uniform, parseColour(style.getPropertyValue(token))] as const,
  );
  const text = parseColour(style.getPropertyValue('--cast-text'));
  if (!text || colours.some(([, colour]) => !colour)) return undefined;
  return { colours: colours as [DockUniform, Rgb][], cap: dockCap(text) };
};

/**
 * Draws the liquid of the dock with a WebGL program on the canvas behind its items. One frame at a time is asked for
 * while the tab is shown. Under reduced motion and while the motion is paused it is one still frame with no lean.
 * Where WebGL, `ResizeObserver` or a token is missing, the context is refused, the program does not compile or link,
 * or the context is lost, the CSS gradient of the back stays and nothing is thrown or logged.
 *
 * @param root - The dock, holding the `.dock-gl` canvas.
 * @param isPaused - Tells whether the motion is paused.
 * @returns `stop`, which puts the CSS gradient back and lets the context go.
 */
export const startDockCast = (root: HTMLElement, isPaused: () => boolean = readPaused) => {
  const idle = {
    /**
     * Does nothing: there is nothing to stop.
     */
    stop: () => {
      // Nothing was started.
    },
  };
  const canvas = root.querySelector<HTMLCanvasElement>('.dock-gl');
  if (!canvas || typeof ResizeObserver !== 'function') return idle;
  const look = readLook(root);
  const gl = look && openContext(canvas);
  if (!look || !gl) return idle;
  const reduced = window.matchMedia(reducedQuery);
  let uniforms = {} as Record<DockUniform, WebGLUniformLocation | null>;
  /** Where the pointer is, in the unit square of the dock, and how strongly it is felt: the target and the eased. */
  const aim = { x: 0.5, y: 0.5, pull: 0 };
  const lean = { x: 0.5, y: 0.5, pull: 0 };
  let last = 0;
  let raf = 0;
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
   * Builds the program, the triangle and the colours. Nothing is logged where it fails.
   *
   * @returns `true` when the program is ready to draw.
   */
  const build = () => {
    const program = gl.createProgram();
    const vertex = compile(gl.VERTEX_SHADER, castVertex);
    const fragment = compile(gl.FRAGMENT_SHADER, dockFragment);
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
      dockUniforms.map((name) => [name, gl.getUniformLocation(program, name)]),
    ) as typeof uniforms;
    look.colours.forEach(([uniform, [red, green, blue]]) =>
      gl.uniform3f(uniforms[uniform], red, green, blue),
    );
    gl.uniform1f(uniforms.uCap, look.cap);
    return true;
  };

  /**
   * Tells whether the liquid is in its still state: reduced motion, or the motion paused.
   *
   * @returns `true` when it is one still frame.
   */
  const still = () => reduced.matches || isPaused();

  /**
   * Draws one frame at the time the liquid has, or the still one.
   */
  const paint = () => {
    const rest = still();
    gl.uniform1f(uniforms.uTime, rest ? dockStill : clock);
    gl.uniform2f(uniforms.uPointer, lean.x, lean.y);
    gl.uniform1f(uniforms.uPull, rest ? 0 : lean.pull);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    dirty = false;
  };

  /**
   * Asks for a frame where one is wanted: the tab is shown, the context is there, and either the liquid moves or the
   * still frame is not drawn yet.
   */
  const kick = () => {
    if (!raf && !document.hidden && !lost && (!still() || dirty)) {
      raf = requestAnimationFrame(frame);
    }
  };

  /**
   * Draws one frame, moves the time and the lean on, and asks for the next one while the liquid moves.
   *
   * @param now - The time of the frame, in milliseconds.
   */
  function frame(now: number) {
    raf = 0;
    if (still()) {
      last = 0;
      paint();
      return;
    }
    const step = last ? Math.min(now - last, 50) / 1000 : 0;
    last = now;
    clock += step;
    const ease = 1 - Math.exp(-step * 3);
    lean.x += (aim.x - lean.x) * ease;
    lean.y += (aim.y - lean.y) * ease;
    lean.pull += (aim.pull - lean.pull) * ease;
    paint();
    raf = requestAnimationFrame(frame);
  }

  /**
   * Gives up a frame while the tab is hidden or the context is lost, and asks for one where one may be drawn.
   */
  const sync = () => {
    last = 0;
    if (!document.hidden && !lost) kick();
    else if (raf) {
      cancelAnimationFrame(raf);
      raf = 0;
    }
  };

  /**
   * Sizes the canvas by the dock and, where the size changed (which clears the canvas), draws at once.
   */
  const resize = () => {
    const width = Math.max(1, root.clientWidth);
    const height = Math.max(1, root.clientHeight);
    if (width === canvas.width && height === canvas.height) return;
    canvas.width = width;
    canvas.height = height;
    gl.viewport(0, 0, width, height);
    gl.uniform2f(uniforms.uRes, width, height);
    paint();
    kick();
  };

  /**
   * Notes where the pointer is, for the drops to lean towards; the farther from the dock, the weaker.
   *
   * @param event - The move.
   */
  const onPointer = (event: PointerEvent) => {
    const box = root.getBoundingClientRect();
    if (!box.width || !box.height) return;
    const x = (event.clientX - box.left) / box.width;
    const y = 1 - (event.clientY - box.top) / box.height;
    const far = Math.hypot(
      Math.max(box.left - event.clientX, 0, event.clientX - box.right),
      Math.max(box.top - event.clientY, 0, event.clientY - box.bottom),
    );
    aim.x = Math.min(1, Math.max(0, x));
    aim.y = Math.min(1, Math.max(0, y));
    aim.pull = Math.exp(-far / dockReach);
  };

  /**
   * Draws again when the pause choice or the preference changes, still or moving.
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
   * Shows the CSS gradient and stops drawing when the context is lost.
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
    canvas.width = 0;
    resize();
    root.classList.add('has-gl');
  };

  if (!build()) {
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return idle;
  }
  const resized = new ResizeObserver(resize);
  canvas.addEventListener('webglcontextlost', onLost);
  canvas.addEventListener('webglcontextrestored', onRestored);
  document.addEventListener('visibilitychange', sync);
  window.addEventListener('pointermove', onPointer, { passive: true });
  window.addEventListener('storage', onStorage);
  window.addEventListener(motionEvent, refresh);
  reduced.addEventListener('change', refresh);
  resized.observe(root);
  canvas.width = 0;
  resize();
  root.classList.add('has-gl');

  return {
    /**
     * Stops drawing, puts the CSS gradient back and lets the context go.
     */
    stop: () => {
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      resized.disconnect();
      canvas.removeEventListener('webglcontextlost', onLost);
      canvas.removeEventListener('webglcontextrestored', onRestored);
      document.removeEventListener('visibilitychange', sync);
      window.removeEventListener('pointermove', onPointer);
      window.removeEventListener('storage', onStorage);
      window.removeEventListener(motionEvent, refresh);
      reduced.removeEventListener('change', refresh);
      root.classList.remove('has-gl');
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    },
  };
};
