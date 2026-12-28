import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { luminance } from '@site/lib/docsCast';
import { dockCap, dockContrast, dockFragment, dockStill, startDockCast } from '@site/lib/dockCast';
import { openContext } from '@site/lib/gl';
import { castNoise, motionKey, writePaused } from '@site/lib/motion';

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
    getUniformLocation: vi.fn((_: unknown, name: string) => ({ name })),
    uniform1f: vi.fn(),
    uniform2f: vi.fn(),
    uniform3f: vi.fn(),
    viewport: vi.fn(),
    drawArrays: vi.fn(),
    getExtension: vi.fn(() => (options.noExtension ? null : { loseContext: lose })),
  };
  return { gl, lose };
};

/** The values a uniform was given, in order. */
const given = (mock: ReturnType<typeof vi.fn>, name: string) =>
  mock.mock.calls
    .filter((call) => (call[0] as { name: string }).name === name)
    .map((call) => call.slice(1));

const tokens: Record<string, string> = {
  '--cast-ink': '#0b0806',
  '--cast-deep': '#6b2d12',
  '--cast-mid': '#b0651f',
  '--cast-vein': '#f2b66b',
  '--cast-text': '#f4ebde',
};

describe('the colour cap and the shader of the dock', () => {
  it('holds the liquid low enough that the text keeps the contrast', () => {
    const text: [number, number, number] = [0.85, 0.79, 0.71];
    const cap = dockCap(text);
    expect((luminance(text) + 0.05) / (cap + 0.05)).toBeCloseTo(dockContrast);
    expect(dockContrast).toBeGreaterThan(4.5);
  });

  it('has the shared noise, a grain under the cap, a pointer and no colour of its own', () => {
    expect(dockFragment).toContain(castNoise);
    expect(dockFragment).toContain('fract(sin(');
    expect(dockFragment).toContain('lin *= min(1.0, uCap / max(lum, 0.00001))');
    expect(dockFragment).toContain('uniform vec2 uPointer');
    expect(dockFragment).toContain('#error');
    expect(dockFragment).not.toMatch(/#[0-9a-f]{6}/i);
  });
});

describe('startDockCast', () => {
  let frames: Map<number, FrameRequestCallback>;
  let nextFrame: number;
  let resize: (() => void)[];
  let dock: HTMLElement;
  let canvas: HTMLCanvasElement;
  let fake: ReturnType<typeof fakeGl>;
  let paused: boolean;
  let reduced: { matches: boolean; listeners: Set<() => void> };
  const stops: (() => void)[] = [];

  const mount = (values = tokens, width = 400, height = 64) => {
    dock = document.createElement('header');
    dock.className = 'dock';
    dock.innerHTML = '<canvas class="dock-gl"></canvas>';
    Object.entries(values).forEach(([name, value]) => dock.style.setProperty(name, value));
    Object.defineProperty(dock, 'clientWidth', { configurable: true, get: () => width });
    Object.defineProperty(dock, 'clientHeight', { configurable: true, get: () => height });
    dock.getBoundingClientRect = () => new DOMRect(100, 500, width, height);
    document.body.append(dock);
    canvas = dock.querySelector('canvas')!;
  };

  const start = (options?: FakeOptions) => {
    fake = fakeGl(options);
    vi.mocked(openContext).mockReturnValue(fake.gl as unknown as WebGLRenderingContext);
    const cast = startDockCast(dock, () => paused);
    stops.push(cast.stop);
    return cast;
  };

  const run = (now: number) => {
    const pending = [...frames.values()];
    frames.clear();
    pending.forEach((frame) => frame(now));
  };

  const move = (x: number, y: number) =>
    window.dispatchEvent(new MouseEvent('pointermove', { clientX: x, clientY: y }));

  beforeEach(() => {
    paused = false;
    frames = new Map();
    nextFrame = 0;
    resize = [];
    reduced = { matches: false, listeners: new Set() };
    vi.stubGlobal('requestAnimationFrame', (frame: FrameRequestCallback) => {
      nextFrame += 1;
      frames.set(nextFrame, frame);
      return nextFrame;
    });
    vi.stubGlobal('cancelAnimationFrame', (id: number) => frames.delete(id));
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(callback: () => void) {
          resize.push(callback);
        }
        observe() {}
        disconnect() {}
      },
    );
    vi.stubGlobal('matchMedia', () => ({
      get matches() {
        return reduced.matches;
      },
      addEventListener: (_: string, listener: () => void) => reduced.listeners.add(listener),
      removeEventListener: (_: string, listener: () => void) => reduced.listeners.delete(listener),
    }));
    mount();
  });

  afterEach(() => {
    stops.splice(0).forEach((stop) => stop());
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    vi.mocked(openContext).mockReset();
    document.body.replaceChildren();
    localStorage.clear();
  });

  it('sizes the canvas to the dock, draws at once and keeps drawing while the liquid moves', () => {
    start();
    expect([canvas.width, canvas.height]).toEqual([400, 64]);
    expect(dock.classList.contains('has-gl')).toBe(true);
    expect(fake.gl.drawArrays).toHaveBeenCalledTimes(1);
    run(1000);
    run(1040);
    const times = given(fake.gl.uniform1f, 'uTime').map(([time]) => time as number);
    expect(times.at(-1)! - times.at(-2)!).toBeCloseTo(0.04);
    expect(frames.size).toBe(1);
    expect(given(fake.gl.uniform1f, 'uCap')).toHaveLength(1);
  });

  it('draws again when the size changes, and not when it does not', () => {
    start();
    const draws = fake.gl.drawArrays.mock.calls.length;
    resize[0]!();
    expect(fake.gl.drawArrays).toHaveBeenCalledTimes(draws);
    Object.defineProperty(dock, 'clientWidth', { configurable: true, get: () => 300 });
    resize[0]!();
    expect(canvas.width).toBe(300);
    expect(fake.gl.drawArrays).toHaveBeenCalledTimes(draws + 1);
  });

  it('leans the drops towards the pointer, less when it is far', () => {
    start();
    move(500, 500);
    run(1000);
    run(1050);
    const near = given(fake.gl.uniform1f, 'uPull').at(-1)![0] as number;
    expect(near).toBeGreaterThan(0);
    expect((given(fake.gl.uniform2f, 'uPointer').at(-1) as number[])[0]).toBeGreaterThan(0.5);
    move(5000, -5000);
    for (let now = 1100; now < 4000; now += 50) run(now);
    expect(given(fake.gl.uniform1f, 'uPull').at(-1)![0]).toBeLessThan(near);
  });

  it('ignores the pointer while the dock has no box', () => {
    start();
    dock.getBoundingClientRect = () => new DOMRect(0, 0, 0, 0);
    move(10, 10);
    run(1000);
    run(1050);
    expect(given(fake.gl.uniform1f, 'uPull').at(-1)![0]).toBe(0);
  });

  it.each([
    ['reduced motion', () => (reduced.matches = true)],
    ['the pause', () => (paused = true)],
  ])('is one still frame with no lean under %s', (_name, set) => {
    set();
    start();
    run(1000);
    expect(frames.size).toBe(0);
    expect(given(fake.gl.uniform1f, 'uTime').at(-1)).toEqual([dockStill]);
    expect(given(fake.gl.uniform1f, 'uPull').at(-1)).toEqual([0]);
  });

  it('stands still when the pause is pressed, and moves again when it is released', () => {
    start();
    paused = true;
    run(1000);
    expect(frames.size).toBe(0);
    paused = false;
    writePaused(false);
    expect(frames.size).toBe(1);
  });

  it('follows the pause of another tab and the change of the preference', () => {
    paused = true;
    start();
    run(1000);
    paused = false;
    window.dispatchEvent(new StorageEvent('storage', { key: 'something-else' }));
    expect(frames.size).toBe(0);
    window.dispatchEvent(new StorageEvent('storage', { key: motionKey }));
    expect(frames.size).toBe(1);
    paused = true;
    run(1100);
    paused = false;
    reduced.listeners.forEach((listener) => listener());
    expect(frames.size).toBe(1);
  });

  it('gives up its frame while the tab is hidden and asks again when it is shown', () => {
    start();
    const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(true);
    document.dispatchEvent(new Event('visibilitychange'));
    expect(frames.size).toBe(0);
    document.dispatchEvent(new Event('visibilitychange'));
    hidden.mockReturnValue(false);
    document.dispatchEvent(new Event('visibilitychange'));
    expect(frames.size).toBe(1);
  });

  it('shows the gradient when the context is lost and builds the program again when it returns', () => {
    start();
    const lost = new Event('webglcontextlost', { cancelable: true });
    canvas.dispatchEvent(lost);
    expect(lost.defaultPrevented).toBe(true);
    expect(dock.classList.contains('has-gl')).toBe(false);
    expect(frames.size).toBe(0);
    canvas.dispatchEvent(new Event('webglcontextrestored'));
    expect(dock.classList.contains('has-gl')).toBe(true);
    expect(frames.size).toBe(1);
  });

  it('keeps the gradient when the returned context cannot build', () => {
    start();
    canvas.dispatchEvent(new Event('webglcontextlost', { cancelable: true }));
    fake.gl.getProgramParameter.mockReturnValue(false);
    canvas.dispatchEvent(new Event('webglcontextrestored'));
    expect(dock.classList.contains('has-gl')).toBe(false);
  });

  it.each([
    ['a shader that cannot be made', { noShader: true }],
    ['a shader that does not compile', { compiled: false }],
    ['a program that cannot be made', { noProgram: true }],
    ['a program that does not link', { linked: false }],
    ['a context without the loss extension', { linked: false, noExtension: true }],
  ])('keeps the gradient with %s', (_name, options) => {
    expect(() => start(options).stop()).not.toThrow();
    expect(dock.classList.contains('has-gl')).toBe(false);
    expect(frames.size).toBe(0);
  });

  it('starts nothing without WebGL, without a canvas, without a token or without ResizeObserver', () => {
    vi.mocked(openContext).mockReturnValue(null);
    startDockCast(dock).stop();
    document.body.replaceChildren();
    mount({ ...tokens, '--cast-text': 'red' });
    start();
    mount({ ...tokens, '--cast-mid': '' });
    start();
    mount();
    canvas.remove();
    start();
    mount();
    vi.stubGlobal('ResizeObserver', undefined);
    start();
    expect(fake.gl.drawArrays).not.toHaveBeenCalled();
  });

  it('lets go of everything when it stops', () => {
    const cast = start();
    cast.stop();
    expect(frames.size).toBe(0);
    expect(dock.classList.contains('has-gl')).toBe(false);
    expect(fake.lose).toHaveBeenCalled();
    move(500, 500);
    document.dispatchEvent(new Event('visibilitychange'));
    expect(frames.size).toBe(0);
  });

  it('stops without the loss extension and without a pending frame', () => {
    paused = true;
    const cast = start({ noExtension: true });
    run(1000);
    expect(() => cast.stop()).not.toThrow();
  });
});
