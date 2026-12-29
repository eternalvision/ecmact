import { openContext } from '@site/lib/gl';
import { grainFragment, grainTokens, grainVertex } from '@site/lib/grainShader';
import { motionEvent, readPaused } from '@site/lib/motion';
import { skyFragment } from '@site/lib/skyShader';

/** The red, green and blue of a colour, each from 0 to 1. */
type Rgb = [number, number, number];

/** The element that has the smoke ring behind its content and not the grain: the copy of the panel at the top of the home page. */
export const skySurface = '.cast-copy';

/** The elements that have a picture behind their content: the dock, the code blocks, the two cards of the docs, the tables and the top of the home page. */
export const grainSurfaces = `.dock, .code, .fold, .table-wrap, ${skySurface}`;

/** The speed of the smoke ring, which is calm behind the headline. */
export const skySpeed = 0.5;

/** The share of its size the smoke ring is drawn at: it is soft, so a smaller picture stretched is the same to the eye. */
export const skyScale = 0.6;

/** How far outside the window, in pixels, a new surface is already drawn, so that it does not appear a frame late. */
export const grainAhead = 200;

/** The contrast the text of a surface keeps over the gradient, with a margin over the 4.5:1 that is asked for. */
export const grainContrast = 4.7;

/** The largest side of the canvas that draws, in pixels: a larger surface is drawn smaller and stretched. */
export const grainLimit = 1024;

/** The least time between two frames, in milliseconds. */
export const grainStep = 30;

/** How far from a surface, in pixels, the pointer is still felt: its pull falls to a third at this distance. */
export const grainReach = 140;

const reducedQuery = '(prefers-reduced-motion: reduce)';

/**
 * Reads a colour of a token, as a hex colour of six or three digits: the minifier of the build shortens `#333333` to
 * `#333`.
 *
 * @param value - The value of the custom property.
 * @returns The three channels from 0 to 1, or `undefined` where the value is not such a colour.
 */
export const parseColour = (value: string): Rgb | undefined => {
  const match = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(value.trim());
  if (!match) return undefined;
  const hex = match[1] as string;
  const full = hex.length === 3 ? hex.replace(/./g, '$&$&') : hex;
  return [0, 2, 4].map((at) => parseInt(full.slice(at, at + 2), 16) / 255) as Rgb;
};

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
 * The luminance the gradient may have so that the dimmest text of a surface keeps `grainContrast`.
 *
 * @param text - The colour of that text.
 * @returns The most the linear luminance of a pixel may be.
 */
export const grainCap = (text: Rgb) => (luminance(text) + 0.05) / grainContrast - 0.05;

/** The uniforms of the runner; those of the colours are named by `grainTokens`. */
const grainUniforms = [
  'uTime',
  'uRes',
  'uPointer',
  'uPull',
  'uCap',
  'uSeed',
  ...grainTokens.map(([uniform]) => uniform),
];

/** One element with the gradient behind it. */
interface Surface {
  /** The element of the page. */
  element: HTMLElement;
  /** The canvas in it. */
  canvas: HTMLCanvasElement;
  /** The context of that canvas, which the frames are copied into. */
  paint: CanvasRenderingContext2D;
  /** The colours of the gradient, by uniform. */
  colours: [string, Rgb][];
  /** The most linear luminance a pixel may have here. */
  cap: number;
  /** Where its light stands and how it moves: its own for every surface and every visit. */
  seed: [number, number, number, number];
  /** The time of its light, in seconds. */
  time: number;
  /** How fast its time runs. */
  speed: number;
  /** Whether it is drawn by the smoke ring. */
  sky: boolean;
  /** Whether it is in the window. */
  visible: boolean;
  /** Whether it waits for a frame although the motion is still. */
  dirty: boolean;
  /** Where the pointer is, in its unit square, and how strongly it is felt. */
  aim: { x: number; y: number; pull: number };
  /** The eased form of `aim`, which is drawn. */
  lean: { x: number; y: number; pull: number };
}

/**
 * Reads the colours of the gradient and of the dimmest text from a surface.
 *
 * @param element - The surface.
 * @returns The colours and the cap, or `undefined` where a token is missing or is not a hex colour.
 */
const readLook = (element: Element) => {
  const style = getComputedStyle(element);
  const ringed = element.matches(skySurface);
  const colours = grainTokens.map(
    // the smoke ring ends in the ground of its panel, the ink, and not a shade above it.
    ([uniform, token]) =>
      [
        uniform,
        parseColour(style.getPropertyValue(ringed && uniform === 'uBase' ? '--ink' : token)),
      ] as const,
  );
  const text = parseColour(style.getPropertyValue('--grain-text'));
  if (!text || colours.some(([, colour]) => !colour)) return undefined;
  return { colours: colours as [string, Rgb][], cap: grainCap(text) };
};

/**
 * The size of what a surface shows, its content that scrolls sideways included.
 *
 * @param surface - The surface.
 * @returns The width and the height, in pixels.
 */
const sizeOf = ({ element, canvas }: Surface) => {
  const wide = Math.max(
    element.clientWidth,
    ...[...element.children].map((child) =>
      child === canvas ? 0 : (child as HTMLElement).offsetWidth,
    ),
  );
  return { width: wide, height: element.clientHeight };
};

/** One program of the context, with the places of its uniforms. */
interface Program {
  /** The linked program. */
  program: WebGLProgram;
  /** The places of the uniforms, by name. */
  uniforms: Record<string, WebGLUniformLocation | null>;
}

/**
 * Tells whether an element is in the window or close enough to it to be drawn at once.
 *
 * @param element - The element.
 * @returns `true` when it is.
 */
const near = (element: Element) => {
  const box = element.getBoundingClientRect();
  return box.width > 0 && box.bottom > -grainAhead && box.top < window.innerHeight + grainAhead;
};

/**
 * Draws the grain gradient behind every surface of the page, and the smoke ring behind the top of the home page, with
 * one WebGL context: each frame is drawn there and copied to the canvas of a surface. Every surface has its own light,
 * and every grain its own speed, chosen by chance; the grain leans towards the pointer. It follows the surfaces that
 * pages add and remove: a new surface in the window has its first frame before the browser paints it, so that a change
 * of page does not blink. It draws those in the window while the tab is shown. Under reduced motion and while the motion is paused each surface is one still frame. Where WebGL, an
 * observer or a token is missing, or the program does not build, the surfaces keep their flat ground.
 *
 * @returns A function that stops the drawing and takes the canvases away.
 */
export const startGrain = () => {
  /**
   * Does nothing: there is nothing to stop.
   */
  const idle = () => {
    // Nothing was started.
  };
  if (
    typeof IntersectionObserver !== 'function' ||
    typeof ResizeObserver !== 'function' ||
    typeof MutationObserver !== 'function'
  )
    return idle;
  const source = document.createElement('canvas');
  source.width = grainLimit;
  source.height = grainLimit;
  const gl = openContext(source);
  if (!gl) return idle;
  let grain: Program | undefined;
  let sky: Program | undefined;
  let lost = false;

  /**
   * Compiles one shader.
   *
   * @param type - The kind of shader.
   * @param code - Its source.
   * @returns The shader, or `null` where it did not compile.
   */
  const compile = (type: number, code: string) => {
    const shader = gl.createShader(type);
    if (!shader) return null;
    gl.shaderSource(shader, code);
    gl.compileShader(shader);
    if (gl.getShaderParameter(shader, gl.COMPILE_STATUS)) return shader;
    gl.deleteShader(shader);
    return null;
  };

  /**
   * Builds one program on the shared triangle. Nothing is logged where it fails.
   *
   * @param code - The source of its fragment shader.
   * @returns The program, or `undefined` where it did not build.
   */
  const link = (code: string): Program | undefined => {
    const program = gl.createProgram();
    const vertex = compile(gl.VERTEX_SHADER, grainVertex);
    const fragment = compile(gl.FRAGMENT_SHADER, code);
    if (!program || !vertex || !fragment) {
      gl.deleteProgram(program);
      gl.deleteShader(vertex);
      gl.deleteShader(fragment);
      return undefined;
    }
    gl.attachShader(program, vertex);
    gl.attachShader(program, fragment);
    gl.linkProgram(program);
    gl.deleteShader(vertex);
    gl.deleteShader(fragment);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      gl.deleteProgram(program);
      return undefined;
    }
    // both programs have the one attribute, which therefore has the same place in each.
    const place = gl.getAttribLocation(program, 'p');
    gl.enableVertexAttribArray(place);
    gl.vertexAttribPointer(place, 2, gl.FLOAT, false, 0, 0);
    return {
      program,
      uniforms: Object.fromEntries(
        grainUniforms.map((name) => [name, gl.getUniformLocation(program, name)]),
      ),
    };
  };

  /**
   * Builds the triangle and the programs. Without the grain nothing is drawn; without the smoke ring its surface keeps
   * the flat ground.
   *
   * @returns `true` when the grain is ready to draw.
   */
  const build = () => {
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    grain = link(grainFragment);
    sky = grain && link(skyFragment);
    return grain !== undefined;
  };

  if (!build()) {
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return idle;
  }

  const surfaces = new Map<Element, Surface>();
  const reduced = window.matchMedia(reducedQuery);
  let paused = readPaused();
  let raf = 0;
  let last = 0;

  /**
   * Tells whether every surface is in its still state: reduced motion, or the motion paused.
   *
   * @returns `true` when nothing moves.
   */
  const still = () => reduced.matches || paused;

  /**
   * Draws one surface at the time it has.
   *
   * @param surface - The surface.
   */
  const draw = (surface: Surface) => {
    const size = sizeOf(surface);
    const used = surface.sky ? sky : grain;
    if (!used || !size.width || !size.height) return;
    const scale =
      Math.min(1, grainLimit / Math.max(size.width, size.height)) * (surface.sky ? skyScale : 1);
    /**
     * The place of a uniform of the program in use.
     *
     * @param name - Its name.
     * @returns The place, or `null`.
     */
    const at = (name: string) => used.uniforms[name] as WebGLUniformLocation | null;
    gl.useProgram(used.program);
    const width = Math.max(1, Math.round(size.width * scale));
    const height = Math.max(1, Math.round(size.height * scale));
    const { canvas, paint, lean } = surface;
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
      canvas.style.width = `${size.width}px`;
      canvas.style.height = `${size.height}px`;
    }
    gl.viewport(0, 0, width, height);
    gl.uniform2f(at('uRes'), width, height);
    for (const [uniform, [red, green, blue]] of surface.colours)
      gl.uniform3f(at(uniform), red, green, blue);
    gl.uniform1f(at('uCap'), surface.cap);
    gl.uniform4f(at('uSeed'), ...surface.seed);
    gl.uniform1f(at('uTime'), surface.time);
    gl.uniform2f(at('uPointer'), lean.x, lean.y);
    gl.uniform1f(at('uPull'), still() ? 0 : lean.pull);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    // the viewport starts at the foot of the context, and a picture is read from its head.
    paint.drawImage(source, 0, grainLimit - height, width, height, 0, 0, width, height);
    surface.dirty = false;
  };

  /**
   * Tells whether a surface wants a frame.
   *
   * @param surface - The surface.
   * @returns `true` when it is in the window and either moves or is not drawn yet.
   */
  const wants = (surface: Surface) => surface.visible && (surface.dirty || !still());

  /**
   * Asks for a frame where one is wanted and the tab is shown.
   */
  const kick = () => {
    if (!raf && !document.hidden && !lost && [...surfaces.values()].some(wants))
      raf = requestAnimationFrame(frame);
  };

  /**
   * Moves the time and the lean on and draws the surfaces that want it.
   *
   * @param now - The time of the frame, in milliseconds.
   */
  function frame(now: number) {
    raf = 0;
    if (!last || now - last >= grainStep) {
      const step = last ? Math.min(now - last, 100) / 1000 : 0;
      last = now;
      const ease = 1 - Math.exp(-step * 4);
      for (const surface of surfaces.values()) {
        if (!wants(surface)) continue;
        if (!still()) {
          const { aim, lean } = surface;
          lean.x += (aim.x - lean.x) * ease;
          lean.y += (aim.y - lean.y) * ease;
          lean.pull += (aim.pull - lean.pull) * ease;
          // the pointer hurries the light along as well as drawing it.
          surface.time += step * surface.speed * (1 + lean.pull);
        }
        draw(surface);
      }
    }
    kick();
  }

  /**
   * Draws every surface again when the pause choice or the preference changes, still or moving.
   */
  const refresh = () => {
    for (const surface of surfaces.values()) surface.dirty = true;
    last = 0;
    kick();
  };

  /**
   * Follows the pause choice, made on the dock, by "Hold still" of the stage or in another tab.
   *
   * @param event - The event, whose detail is the choice.
   */
  const onPause = (event: Event) => {
    paused = (event as CustomEvent<boolean>).detail;
    refresh();
  };

  const seen = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        const surface = surfaces.get(entry.target);
        if (surface) surface.visible = entry.isIntersecting;
      }
      kick();
    },
    { rootMargin: `${grainAhead}px` },
  );
  const resized = new ResizeObserver((entries) => {
    for (const entry of entries) {
      const surface = surfaces.get(entry.target);
      if (surface) surface.dirty = true;
    }
    kick();
  });

  /**
   * Puts a canvas into a surface.
   *
   * @param element - The surface.
   */
  const add = (element: HTMLElement) => {
    const isSky = element.matches(skySurface);
    if (isSky && !sky) return;
    const look = readLook(element);
    const canvas = document.createElement('canvas');
    const paint = look && canvas.getContext('2d');
    if (!look || !paint) return;
    canvas.className = 'grain';
    canvas.setAttribute('aria-hidden', 'true');
    element.prepend(canvas);
    element.classList.add('has-grain');
    surfaces.set(element, {
      element,
      canvas,
      paint,
      ...look,
      seed: [Math.random(), Math.random(), Math.random(), Math.random()],
      time: Math.random() * 600,
      speed: isSky ? skySpeed : 0.6 + Math.random() * 0.9,
      sky: isSky,
      visible: false,
      dirty: true,
      aim: { x: 0.5, y: 0.5, pull: 0 },
      lean: { x: 0.5, y: 0.5, pull: 0 },
    });
    seen.observe(element);
    resized.observe(element);
    // the first frame now, before the browser paints the surface; the observer confirms what is in the window.
    const surface = surfaces.get(element) as Surface;
    if (lost || !near(element)) return;
    surface.visible = true;
    draw(surface);
  };

  /**
   * Takes the canvas out of a surface.
   *
   * @param surface - The surface.
   */
  const remove = ({ element, canvas }: Surface) => {
    seen.unobserve(element);
    resized.unobserve(element);
    canvas.remove();
    element.classList.remove('has-grain');
    surfaces.delete(element);
  };

  /**
   * Takes in the surfaces that are new on the page and lets go of those that left it.
   */
  const scan = () => {
    for (const surface of surfaces.values()) if (!surface.element.isConnected) remove(surface);
    for (const element of document.querySelectorAll<HTMLElement>(grainSurfaces))
      if (!surfaces.has(element)) add(element);
    kick();
  };

  // a mutation is told before the next paint; one that moves only text, as a clock does, asks for no look.
  const changed = new MutationObserver((records) => {
    const moved = records.some(({ addedNodes, removedNodes }) =>
      [...addedNodes, ...removedNodes].some((node) => node instanceof Element),
    );
    if (moved) scan();
  });

  /**
   * Notes where the pointer is, for the light of each surface to lean towards; the farther, the weaker.
   *
   * @param event - The move.
   */
  const onPointer = (event: PointerEvent) => {
    for (const surface of surfaces.values()) {
      if (!surface.visible) continue;
      const box = surface.element.getBoundingClientRect();
      if (!box.width || !box.height) continue;
      const far = Math.hypot(
        Math.max(box.left - event.clientX, 0, event.clientX - box.right),
        Math.max(box.top - event.clientY, 0, event.clientY - box.bottom),
      );
      surface.aim.x = Math.min(1, Math.max(0, (event.clientX - box.left) / box.width));
      surface.aim.y = Math.min(1, Math.max(0, 1 - (event.clientY - box.top) / box.height));
      surface.aim.pull = Math.exp(-far / grainReach);
    }
  };

  /**
   * Stops drawing when the context is lost.
   *
   * @param event - The event.
   */
  const onLost = (event: Event) => {
    event.preventDefault();
    lost = true;
  };

  /**
   * Builds the program again when the context comes back.
   */
  const onRestored = () => {
    if (!build()) return;
    lost = false;
    refresh();
  };

  source.addEventListener('webglcontextlost', onLost);
  source.addEventListener('webglcontextrestored', onRestored);
  document.addEventListener('visibilitychange', refresh);
  window.addEventListener('pointermove', onPointer, { passive: true });
  window.addEventListener(motionEvent, onPause);
  reduced.addEventListener('change', refresh);
  changed.observe(document.body, { childList: true, subtree: true });
  scan();

  return () => {
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    changed.disconnect();
    for (const surface of surfaces.values()) remove(surface);
    seen.disconnect();
    resized.disconnect();
    source.removeEventListener('webglcontextlost', onLost);
    source.removeEventListener('webglcontextrestored', onRestored);
    document.removeEventListener('visibilitychange', refresh);
    window.removeEventListener('pointermove', onPointer);
    window.removeEventListener(motionEvent, onPause);
    reduced.removeEventListener('change', refresh);
    gl.getExtension('WEBGL_lose_context')?.loseContext();
  };
};
