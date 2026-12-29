import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { openContext } from '@site/lib/gl';
import {
  grainAhead,
  grainCap,
  grainContrast,
  grainLimit,
  luminance,
  parseColour,
  skyScale,
  startGrain,
} from '@site/lib/grainCast';
import { grainTokens } from '@site/lib/grainShader';
import { motionKey, writePaused } from '@site/lib/motion';

vi.mock('@site/lib/gl', () => ({ openContext: vi.fn() }));

/** The options of a fake drawing context. */
interface FakeOptions {
  compiled?: boolean;
  linked?: boolean;
  noShader?: boolean;
  noProgram?: boolean;
  noExtension?: boolean;
}

/** A drawing context that records its calls. */
const fakeGl = (options: FakeOptions = {}) => {
  const lose = vi.fn();
  const gl = {
    createShader: vi.fn(() => (options.noShader ? null : {})),
    shaderSource: vi.fn(),
    compileShader: vi.fn(),
    getShaderParameter: vi.fn(() => options.compiled ?? true),
    deleteShader: vi.fn(),
    createProgram: vi.fn(() => (options.noProgram ? null : {})),
    attachShader: vi.fn(),
    linkProgram: vi.fn(),
    getProgramParameter: vi.fn(() => options.linked ?? true),
    deleteProgram: vi.fn(),
    useProgram: vi.fn(),
    createBuffer: vi.fn(() => ({})),
    bindBuffer: vi.fn(),
    bufferData: vi.fn(),
    getAttribLocation: vi.fn(() => 0),
    enableVertexAttribArray: vi.fn(),
    vertexAttribPointer: vi.fn(),
    getUniformLocation: vi.fn((_: unknown, name: string) => name),
    uniform1f: vi.fn(),
    uniform2f: vi.fn(),
    uniform3f: vi.fn(),
    uniform4f: vi.fn(),
    viewport: vi.fn(),
    drawArrays: vi.fn(),
    getExtension: vi.fn(() => (options.noExtension ? null : { loseContext: lose })),
  };
  return { gl, lose };
};

/** An observer whose entries the test sends. */
class FakeObserver {
  static all: FakeObserver[] = [];
  watched = new Set<Element>();
  callback: (entries: object[]) => void;
  constructor(callback: (entries: object[]) => void) {
    this.callback = callback;
    FakeObserver.all.push(this);
  }
  observe(element: Element) {
    this.watched.add(element);
  }
  unobserve(element: Element) {
    this.watched.delete(element);
  }
  disconnect() {
    this.watched.clear();
  }
}

describe('the colour cap of a surface', () => {
  it('holds the gradient low enough that the dimmest text keeps the contrast', () => {
    const text: [number, number, number] = [0.75, 0.7, 0.62];
    expect((luminance(text) + 0.05) / (grainCap(text) + 0.05)).toBeCloseTo(grainContrast);
    expect(grainContrast).toBeGreaterThan(4.5);
  });
});

describe('startGrain', () => {
  let frames: Map<number, FrameRequestCallback>;
  let nextFrame: number;
  let now: number;
  let fake: ReturnType<typeof fakeGl>;
  let paint: { drawImage: ReturnType<typeof vi.fn> };
  let reduced: { matches: boolean; listeners: Set<() => void> };
  let stops: (() => void)[];

  /** Runs the frames that are asked for. */
  const tick = (ms = 40) => {
    now += ms;
    const run = [...frames.values()];
    frames.clear();
    run.forEach((frame) => frame(now));
  };

  /** Puts a surface of a size into the page. */
  const surface = (className = 'code', width = 400, height = 200) => {
    const element = document.createElement('div');
    element.className = className;
    element.append(document.createElement('p'));
    Object.defineProperty(element, 'clientWidth', { configurable: true, get: () => width });
    Object.defineProperty(element, 'clientHeight', { configurable: true, get: () => height });
    element.getBoundingClientRect = () => new DOMRect(0, 0, width, height);
    document.body.append(element);
    return element;
  };

  /** Tells the observer of the window that surfaces are in it or not. */
  const see = (element: Element, isIntersecting = true) =>
    FakeObserver.all[0]!.callback([{ target: element, isIntersecting }, { target: document.body }]);

  /** The values a uniform was given. */
  const given = (mock: ReturnType<typeof vi.fn>, name: string) =>
    mock.mock.calls.filter((call) => call[0] === name).map((call) => call.slice(1));

  const start = (options?: FakeOptions) => {
    fake = fakeGl(options);
    vi.mocked(openContext).mockReturnValue(fake.gl as unknown as WebGLRenderingContext);
    const stop = startGrain();
    stops.push(stop);
    return stop;
  };

  beforeEach(() => {
    frames = new Map();
    nextFrame = 0;
    now = 1000;
    stops = [];
    FakeObserver.all = [];
    reduced = { matches: false, listeners: new Set() };
    localStorage.clear();
    const tokens = [...grainTokens.map(([, token]) => token), '--grain-text'];
    const style = document.createElement('style');
    style.textContent = `.code, .fold, .dock, .table-wrap, .cast-copy { ${tokens.map((token) => `${token}: #c0b29d;`).join(' ')} --ink: #101010; }`;
    document.head.append(style);
    vi.stubGlobal('IntersectionObserver', FakeObserver);
    vi.stubGlobal('ResizeObserver', FakeObserver);
    vi.stubGlobal('requestAnimationFrame', (frame: FrameRequestCallback) => {
      frames.set((nextFrame += 1), frame);
      return nextFrame;
    });
    vi.stubGlobal('cancelAnimationFrame', (id: number) => frames.delete(id));
    vi.spyOn(window, 'matchMedia').mockReturnValue({
      get matches() {
        return reduced.matches;
      },
      addEventListener: (_: string, listener: () => void) => reduced.listeners.add(listener),
      removeEventListener: (_: string, listener: () => void) => reduced.listeners.delete(listener),
    } as unknown as MediaQueryList);
    paint = { drawImage: vi.fn() };
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(paint as never);
  });

  afterEach(() => {
    stops.forEach((stop) => stop());
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    vi.mocked(openContext).mockReset();
    document.body.replaceChildren();
    document.head.querySelector('style')?.remove();
    localStorage.clear();
  });

  it('puts a canvas of its own light into every surface and draws those in the window', () => {
    const one = surface('code');
    const two = surface('fold', 3000, 600);
    start();
    expect(one.firstElementChild?.matches('canvas.grain[aria-hidden="true"]')).toBe(true);
    expect(one.classList.contains('has-grain')).toBe(true);
    // a surface in the window has its first frame at once, with no wait for the observer.
    expect(paint.drawImage).toHaveBeenCalledTimes(2);
    paint.drawImage.mockClear();
    fake.gl.uniform4f.mockClear();
    see(one);
    see(two);
    tick();
    expect(paint.drawImage).toHaveBeenCalledTimes(2);
    const seeds = given(fake.gl.uniform4f, 'uSeed');
    expect(seeds[0]).not.toEqual(seeds[1]);
    const canvas = two.querySelector('canvas')!;
    expect(canvas.width).toBe(grainLimit);
    expect(canvas.style.width).toBe('3000px');
    see(two, false);
    paint.drawImage.mockClear();
    tick();
    tick(1);
    expect(paint.drawImage).toHaveBeenCalledTimes(1);
  });

  it('leans towards the pointer, and hurries near it', () => {
    const one = surface();
    const flat = surface('code', 0, 0);
    const unseen = surface('fold');
    start();
    see(one);
    see(flat);
    expect(unseen.querySelector('canvas')).not.toBeNull();
    tick();
    window.dispatchEvent(new PointerEvent('pointermove', { clientX: 100, clientY: 50 }));
    tick();
    tick();
    const pulls = given(fake.gl.uniform1f, 'uPull').map(([value]) => value as number);
    expect(pulls.at(-1)).toBeGreaterThan(0);
    const [x, y] = given(fake.gl.uniform2f, 'uPointer').at(-1) as [number, number];
    expect(x).toBeLessThan(0.5);
    expect(y).toBeGreaterThan(0.5);
  });

  it('is one still frame while the motion is paused or reduced, and moves again after', () => {
    const one = surface();
    writePaused(true);
    start();
    see(one);
    tick();
    expect(paint.drawImage).toHaveBeenCalledTimes(1);
    expect(frames.size).toBe(0);
    writePaused(false);
    tick();
    expect(frames.size).toBe(1);
    reduced.matches = true;
    reduced.listeners.forEach((listener) => listener());
    tick();
    expect(frames.size).toBe(0);
    reduced.matches = false;
    localStorage.setItem(motionKey, 'paused');
    window.dispatchEvent(new StorageEvent('storage', { key: 'other' }));
    window.dispatchEvent(new StorageEvent('storage', { key: motionKey }));
    tick();
    expect(frames.size).toBe(0);
    localStorage.clear();
    window.dispatchEvent(new StorageEvent('storage', { key: null }));
    expect(frames.size).toBe(1);
  });

  it('follows the surfaces that come and go, and takes its canvases away when stopped', async () => {
    const one = surface();
    const stop = start();
    see(one);
    one.remove();
    const two = surface('table-wrap');
    await new Promise((done) => setTimeout(done));
    tick();
    expect(one.querySelector('canvas')).toBeNull();
    expect(two.querySelector('canvas')).not.toBeNull();
    FakeObserver.all[1]!.callback([{ target: two }, { target: document.body }]);
    see(two);
    expect(frames.size).toBe(1);
    surface('fold');
    await new Promise((done) => setTimeout(done));
    tick();
    surface('dock');
    await new Promise((done) => setTimeout(done));
    stop();
    expect(frames.size).toBe(0);
    expect(document.querySelector('canvas')).toBeNull();
    expect(fake.lose).toHaveBeenCalledOnce();
  });

  it('stops while the context is lost and builds again when it is back', () => {
    const one = surface();
    let source!: HTMLCanvasElement;
    fake = fakeGl();
    vi.mocked(openContext).mockImplementation((canvas) => {
      source = canvas;
      return fake.gl as unknown as WebGLRenderingContext;
    });
    stops.push(startGrain());
    see(one);
    source.dispatchEvent(new Event('webglcontextlost', { cancelable: true }));
    tick();
    see(one);
    expect(frames.size).toBe(0);
    fake.gl.getProgramParameter.mockReturnValueOnce(false);
    source.dispatchEvent(new Event('webglcontextrestored'));
    expect(frames.size).toBe(0);
    source.dispatchEvent(new Event('webglcontextrestored'));
    expect(frames.size).toBe(1);
  });

  it('leaves the flat ground without an observer, a context, a program, a token or a 2d context', () => {
    const one = surface();
    for (const options of [
      { noShader: true },
      { noProgram: true, noExtension: true },
      { compiled: false },
      { linked: false },
    ])
      start(options)();
    vi.mocked(openContext).mockReturnValue(null);
    startGrain()();
    document.head.querySelector('style')!.textContent = '';
    start();
    expect(one.querySelector('canvas')).toBeNull();
    vi.stubGlobal('IntersectionObserver', undefined);
    startGrain()();
    expect(one.querySelector('canvas')).toBeNull();
  });
});

describe('the first frame and the smoke ring', () => {
  let paint: { drawImage: ReturnType<typeof vi.fn> };
  let fake: ReturnType<typeof fakeGl>;
  let stops: (() => void)[];
  let frames: number;

  /** Puts a surface at a height in the page. */
  const surface = (className: string, top = 0) => {
    const element = document.createElement('div');
    element.className = className;
    Object.defineProperty(element, 'clientWidth', { configurable: true, value: 400 });
    Object.defineProperty(element, 'clientHeight', { configurable: true, value: 200 });
    element.getBoundingClientRect = () => new DOMRect(0, top, 400, 200);
    document.body.append(element);
    return element;
  };

  const start = () => {
    vi.mocked(openContext).mockReturnValue(fake.gl as unknown as WebGLRenderingContext);
    stops.push(startGrain());
  };

  beforeEach(() => {
    stops = [];
    frames = 0;
    fake = fakeGl();
    FakeObserver.all = [];
    const style = document.createElement('style');
    const tokens = [...grainTokens.map(([, token]) => token), '--grain-text'];
    style.textContent = `.code, .cast-copy { ${tokens.map((token) => `${token}: #c0b29d;`).join(' ')} --ink: #333333; }`;
    document.head.append(style);
    vi.stubGlobal('IntersectionObserver', FakeObserver);
    vi.stubGlobal('ResizeObserver', FakeObserver);
    vi.stubGlobal('requestAnimationFrame', () => (frames += 1));
    vi.stubGlobal('cancelAnimationFrame', () => undefined);
    paint = { drawImage: vi.fn() };
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(paint as never);
  });

  afterEach(() => {
    stops.forEach((stop) => stop());
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    vi.mocked(openContext).mockReset();
    document.body.replaceChildren();
    document.head.querySelector('style')?.remove();
  });

  it('draws a new surface in the window before any frame, and not one far below it', async () => {
    start();
    surface('code');
    surface('code', window.innerHeight + grainAhead + 1);
    await new Promise((done) => setTimeout(done));
    expect(paint.drawImage).toHaveBeenCalledTimes(1);
  });

  it('looks again only when elements come or go, not when a text changes', async () => {
    const one = surface('code');
    start();
    // the canvas that the start put in is itself a mutation: let it be told first.
    await new Promise((done) => setTimeout(done));
    const query = vi.spyOn(document, 'querySelectorAll');
    one.append('tick');
    await new Promise((done) => setTimeout(done));
    expect(query).not.toHaveBeenCalled();
    one.append(document.createElement('p'));
    await new Promise((done) => setTimeout(done));
    expect(query).toHaveBeenCalled();
  });

  it('draws the top of the home page with a program of its own, ending in the ink', () => {
    const hero = surface('cast-copy');
    start();
    expect(hero.querySelector('canvas.grain')).not.toBeNull();
    expect(fake.gl.createProgram).toHaveBeenCalledTimes(2);
    const base = fake.gl.uniform3f.mock.calls.find((call) => call[0] === 'uBase')!;
    expect(base.slice(1)).toEqual([0.2, 0.2, 0.2]);
    const canvas = hero.querySelector('canvas')!;
    expect(canvas.width).toBe(Math.round(400 * skyScale));
    expect(canvas.style.width).toBe('400px');
    expect(openContext).toHaveBeenCalledTimes(1);
  });

  it('keeps the flat ground of the top where the program of the ring does not build', () => {
    fake.gl.getProgramParameter.mockReturnValueOnce(true).mockReturnValueOnce(false);
    const hero = surface('cast-copy');
    const code = surface('code');
    start();
    expect(hero.querySelector('canvas')).toBeNull();
    expect(code.querySelector('canvas')).not.toBeNull();
  });

  it('leans no surface that has no box, which the observer may still report as seen', () => {
    let next!: FrameRequestCallback;
    vi.stubGlobal('requestAnimationFrame', (frame: FrameRequestCallback) => {
      next = frame;
      return 1;
    });
    const hidden = surface('code');
    // one the pointer is not to move either, being far below the window.
    surface('code', window.innerHeight + grainAhead + 1);
    start();
    // a height with no width, and then a width with no height.
    for (const [width, height] of [
      [0, 400],
      [400, 0],
    ]) {
      hidden.getBoundingClientRect = () => new DOMRect(0, 0, width, height);
      window.dispatchEvent(new PointerEvent('pointermove', { clientX: 1, clientY: 1 }));
    }
    fake.gl.uniform2f.mockClear();
    fake.gl.uniform1f.mockClear();
    next(1000);
    next(1100);
    /** The values the frames gave a uniform. */
    const given = (mock: ReturnType<typeof vi.fn>, name: string) =>
      mock.mock.calls.filter((call) => call[0] === name).map((call) => call.slice(1));
    expect(given(fake.gl.uniform2f, 'uPointer')).toEqual([
      [0.5, 0.5],
      [0.5, 0.5],
    ]);
    expect(given(fake.gl.uniform1f, 'uPull')).toEqual([[0], [0]]);
  });

  it('draws nothing new while the context is lost', async () => {
    let source!: HTMLCanvasElement;
    vi.mocked(openContext).mockImplementation((canvas) => {
      source = canvas;
      return fake.gl as unknown as WebGLRenderingContext;
    });
    stops.push(startGrain());
    source.dispatchEvent(new Event('webglcontextlost', { cancelable: true }));
    surface('code');
    await new Promise((done) => setTimeout(done));
    expect(paint.drawImage).not.toHaveBeenCalled();
  });
});

describe('the colours of the tokens', () => {
  it('reads a hex colour of a token, short or long as the build writes it, and nothing else', () => {
    expect(parseColour(' #6B2d12 ')).toEqual([0x6b / 255, 0x2d / 255, 0x12 / 255]);
    expect(parseColour('#333')).toEqual([0.2, 0.2, 0.2]);
    expect(parseColour('#ffff')).toBeUndefined();
    expect(parseColour('')).toBeUndefined();
    expect(parseColour('rgb(1, 2, 3)')).toBeUndefined();
  });

  it('measures the relative luminance of WCAG', () => {
    expect(luminance([0, 0, 0])).toBe(0);
    expect(luminance([1, 1, 1])).toBeCloseTo(1);
    expect(luminance([0.02, 0.02, 0.02])).toBeCloseTo(0.02 / 12.92);
    expect(luminance([0.5, 0.5, 0.5])).toBeCloseTo(0.214, 3);
  });
});
