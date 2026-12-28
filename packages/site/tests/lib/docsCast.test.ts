import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  docsBounds,
  docsContrast,
  docsFragment,
  docsRise,
  docsScale,
  docsStill,
  luminance,
  startDocsCast,
} from '@site/lib/docsCast';
import { openContext } from '@site/lib/gl';
import { castFragment, castNoise, castVertex, motionKey } from '@site/lib/motion';

vi.mock('@site/lib/gl', () => ({ openContext: vi.fn() }));

/** A media query list that tests can flip. */
class FakeMedia {
  matches = false;
  listeners = new Set<() => void>();
  addEventListener(_: string, listener: () => void) {
    this.listeners.add(listener);
  }
  removeEventListener(_: string, listener: () => void) {
    this.listeners.delete(listener);
  }
  set(matches: boolean) {
    this.matches = matches;
    [...this.listeners].forEach((listener) => listener());
  }
}

/** An observer of the window that tests can feed. */
class FakeSeen {
  static all: FakeSeen[] = [];
  disconnected = false;
  callback: (entries: Partial<IntersectionObserverEntry>[]) => void;
  constructor(callback: (entries: Partial<IntersectionObserverEntry>[]) => void) {
    this.callback = callback;
    FakeSeen.all.push(this);
  }
  observe() {}
  disconnect() {
    this.disconnected = true;
  }
}

/** An observer of size or attributes that tests can feed. */
class FakeWatch {
  static all: FakeWatch[] = [];
  observed: unknown[] = [];
  disconnected = false;
  callback: () => void;
  constructor(callback: () => void) {
    this.callback = callback;
    FakeWatch.all.push(this);
  }
  observe(target: unknown, options?: unknown) {
    this.observed.push([target, options]);
  }
  disconnect() {
    this.disconnected = true;
  }
}

/** A fake size observer and a fake attribute observer, told apart for the test. */
class FakeResize extends FakeWatch {
  static override all: FakeResize[] = [];
  constructor(callback: () => void) {
    super(callback);
    FakeResize.all.push(this);
  }
}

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
    VERTEX_SHADER: 1,
    FRAGMENT_SHADER: 2,
    COMPILE_STATUS: 3,
    LINK_STATUS: 4,
    ARRAY_BUFFER: 5,
    STATIC_DRAW: 6,
    FLOAT: 7,
    TRIANGLES: 8,
    createShader: vi.fn(() => (options.noShader ? null : { shader: true })),
    shaderSource: vi.fn(),
    compileShader: vi.fn(),
    getShaderParameter: vi.fn(() => options.compiled ?? true),
    deleteShader: vi.fn(),
    createProgram: vi.fn(() => (options.noProgram ? null : { program: true })),
    attachShader: vi.fn(),
    linkProgram: vi.fn(),
    getProgramParameter: vi.fn(() => options.linked ?? true),
    deleteProgram: vi.fn(),
    useProgram: vi.fn(),
    createBuffer: vi.fn(() => ({ buffer: true })),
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
const uniformCalls = (
  gl: ReturnType<typeof fakeGl>['gl'],
  method: 'uniform1f' | 'uniform2f' | 'uniform3f',
  name: string,
) =>
  gl[method].mock.calls
    .filter((call) => (call[0] as unknown as { name: string }).name === name)
    .map((call) => (call as unknown as unknown[]).slice(1));

describe('the luminance and the bounds of the band (AC-02)', () => {
  it('measures the relative luminance of WCAG', () => {
    expect(luminance([0, 0, 0])).toBe(0);
    expect(luminance([1, 1, 1])).toBeCloseTo(1);
    expect(luminance([0.02, 0.02, 0.02])).toBeCloseTo(0.02 / 12.92);
    expect(luminance([0.5, 0.5, 0.5])).toBeCloseTo(0.214, 3);
  });

  it('caps a dark page under the dimmest text, so that the contrast stays above 4.5:1', () => {
    const text: [number, number, number][] = [
      [0.94, 0.9, 0.85],
      [0.66, 0.61, 0.55],
    ];
    const [floor, cap] = docsBounds(text, [0.05, 0.04, 0.03]);
    expect(floor).toBe(0);
    const dimmest = Math.min(...text.map(luminance));
    expect((dimmest + 0.05) / (cap + 0.05)).toBeCloseTo(docsContrast);
    expect(docsContrast).toBeGreaterThan(4.5);
  });

  it('floors a light page under the darkest text, with the same margin', () => {
    const text: [number, number, number][] = [
      [0.11, 0.09, 0.07],
      [0.38, 0.35, 0.3],
    ];
    const [floor, cap] = docsBounds(text, [0.95, 0.94, 0.93]);
    expect(cap).toBe(1);
    const lightest = Math.max(...text.map(luminance));
    expect((floor + 0.05) / (lightest + 0.05)).toBeCloseTo(docsContrast);
  });
});

describe('the docs shader (AC-01)', () => {
  it('includes the noise of the home shader, once, and holds no colour of a token', () => {
    expect(docsFragment).toContain(castNoise);
    expect(castFragment).toContain(castNoise);
    expect(castNoise).toContain('float snoise(vec2 v)');
    expect(docsFragment.split('float snoise(vec2 v)')).toHaveLength(2);
    for (const hex of ['5a2610', '8f5120', 'd99a52', 'c08456', 'd9ac7c', 'a55f2c']) {
      expect(docsFragment.toLowerCase()).not.toContain(hex);
    }
  });

  it('has no grain of its own: the grain is a layer of the page at the resolution of the screen (D224)', () => {
    expect(docsFragment).not.toContain('fract(sin(');
    expect(docsFragment).not.toContain('gl_FragCoord.xy, vec2(12.9898');
  });

  it('has no pointer: no mouse, no hover, no velocity', () => {
    for (const word of ['uMouse', 'uHover', 'uVel']) expect(docsFragment).not.toContain(word);
  });

  it('rises by its own time over the stated seconds, out of the window at both ends, and bounds the luminance', () => {
    expect(docsFragment).toContain(`fract(t / ${docsRise.toFixed(1)})`);
    expect(docsFragment).toContain('mix(-0.1, 2.2,');
    expect(docsFragment).toContain('lin *= min(1.0, uBound.y / max(lum, 0.00001))');
    expect(docsFragment).toContain('uniform vec2 uBound');
    expect(docsFragment).toContain('gl_FragColor = vec4(toSrgb(lin), 1.0)');
  });

  it('needs highp and says so for the compiler, so that mediump gets the CSS lights', () => {
    expect(docsFragment).toContain('precision highp float');
    expect(docsFragment).not.toContain('mediump');
    expect(docsFragment).toContain('#error');
  });

  it('rises and leaves within about a minute, and still draws between the first and the last frame of the rise', () => {
    expect(docsRise).toBeLessThanOrEqual(60);
    expect(docsStill).toBeGreaterThan(0);
    expect(docsStill).toBeLessThan(docsRise);
    expect(docsScale).toBeLessThanOrEqual(1);
  });
});

describe('startDocsCast (AC-01, AC-03, AC-04)', () => {
  let reduced: FakeMedia;
  let scheme: FakeMedia;
  let frames: Map<number, FrameRequestCallback>;
  let nextFrame: number;
  let page: HTMLElement;
  let back: HTMLElement;
  let canvas: HTMLCanvasElement;
  let fake: ReturnType<typeof fakeGl>;
  let paused: boolean;
  const stops: (() => void)[] = [];
  const logged = ['log', 'info', 'warn', 'error', 'debug'].map((name) =>
    vi.spyOn(console, name as 'log'),
  );

  const tokens: Record<string, string> = {
    '--docs-deep': '#5a2610',
    '--docs-mid': '#8f5120',
    '--docs-vein': '#d99a52',
    '--page': '#0d0b09',
    '--text': '#efe6d8',
    '--muted': '#a89c8c',
    '--bronze': '#a98f6c',
  };

  const mount = (withTokens = true) => {
    page = document.createElement('main');
    page.innerHTML = '<div class="docs-back"><canvas class="docs-gl"></canvas></div>';
    document.body.append(page);
    back = page.querySelector<HTMLElement>('.docs-back')!;
    canvas = page.querySelector<HTMLCanvasElement>('.docs-gl')!;
    if (withTokens)
      for (const [name, value] of Object.entries(tokens)) back.style.setProperty(name, value);
    Object.defineProperty(back, 'clientWidth', { configurable: true, value: 1000 });
    Object.defineProperty(back, 'clientHeight', { configurable: true, value: 800 });
  };

  const start = (isPaused?: () => boolean) => {
    const handle = startDocsCast(page, isPaused ?? (() => paused));
    stops.push(handle.stop);
    return handle;
  };
  const flush = (now = 1000) => {
    const run = [...frames.values()];
    frames.clear();
    run.forEach((frame) => frame(now));
    return run.length;
  };
  const see = (isIntersecting: boolean) => FakeSeen.all[0]!.callback([{ isIntersecting }]);
  const draws = () => fake.gl.drawArrays.mock.calls.length;
  const hide = (hidden: boolean) => {
    Object.defineProperty(document, 'hidden', { configurable: true, value: hidden });
    document.dispatchEvent(new Event('visibilitychange'));
  };

  beforeEach(() => {
    reduced = new FakeMedia();
    scheme = new FakeMedia();
    frames = new Map();
    nextFrame = 0;
    paused = false;
    FakeSeen.all = [];
    FakeWatch.all = [];
    FakeResize.all = [];
    fake = fakeGl();
    vi.mocked(openContext).mockReturnValue(fake.gl as unknown as WebGLRenderingContext);
    vi.stubGlobal('matchMedia', (query: string) => (query.includes('reduced') ? reduced : scheme));
    vi.stubGlobal('IntersectionObserver', FakeSeen);
    vi.stubGlobal('ResizeObserver', FakeResize);
    vi.stubGlobal('MutationObserver', FakeWatch);
    vi.stubGlobal('requestAnimationFrame', (frame: FrameRequestCallback) => {
      nextFrame += 1;
      frames.set(nextFrame, frame);
      return nextFrame;
    });
    vi.stubGlobal('cancelAnimationFrame', (id: number) => frames.delete(id));
    logged.forEach((spy) => spy.mockClear());
    mount();
  });

  afterEach(() => {
    stops.splice(0).forEach((stop) => stop());
    vi.unstubAllGlobals();
    vi.mocked(openContext).mockReset();
    localStorage.clear();
    Object.defineProperty(document, 'hidden', { configurable: true, value: false });
    document.body.replaceChildren();
  });

  it('compiles the shared vertex shader and the docs fragment, links once, and hands the tokens and the bounds over', () => {
    start();
    const { gl } = fake;
    expect(gl.shaderSource).toHaveBeenCalledWith(expect.anything(), castVertex);
    expect(gl.shaderSource).toHaveBeenCalledWith(expect.anything(), docsFragment);
    expect(gl.linkProgram).toHaveBeenCalledTimes(1);
    expect(uniformCalls(gl, 'uniform3f', 'uPage')[0]).toEqual([0x0d / 255, 0x0b / 255, 0x09 / 255]);
    expect(uniformCalls(gl, 'uniform3f', 'uHot')[0]).toEqual([0xd9 / 255, 0x9a / 255, 0x52 / 255]);
    const [[floor, cap]] = uniformCalls(gl, 'uniform2f', 'uBound') as [[number, number]];
    expect(floor).toBe(0);
    expect(cap).toBeGreaterThan(luminance([0x0d / 255, 0x0b / 255, 0x09 / 255]));
    expect(page.classList.contains('has-gl')).toBe(true);
    expect(logged.every((spy) => spy.mock.calls.length === 0)).toBe(true);
  });

  it('draws the first frame before it shows the canvas, so that a page change shows no empty canvas (D224)', () => {
    const order: string[] = [];
    fake.gl.drawArrays.mockImplementation(() => order.push('draw'));
    const add = page.classList.add.bind(page.classList);
    vi.spyOn(page.classList, 'add').mockImplementation((...names: string[]) => {
      order.push(`add ${names.join()}`);
      add(...names);
    });
    start();
    expect(order).toEqual(['draw', 'add has-gl']);
    expect(uniformCalls(fake.gl, 'uniform1f', 'uTime')).toHaveLength(1);
    expect(uniformCalls(fake.gl, 'uniform2f', 'uRes')[0]).toEqual([500, 400]);
  });

  it('draws the still frame first where the motion is paused, and draws nothing twice for it', () => {
    paused = true;
    start();
    expect(uniformCalls(fake.gl, 'uniform1f', 'uTime')).toEqual([[docsStill]]);
    see(true);
    expect(frames.size).toBe(0);
    expect(draws()).toBe(1);
  });

  it('draws at once when the window changes size, since a resize clears the canvas and the observer runs after the frame step (D224)', () => {
    start();
    see(true);
    flush(1000);
    const before = draws();
    FakeResize.all[0]!.callback();
    expect(draws()).toBe(before);
    Object.defineProperty(back, 'clientWidth', { configurable: true, value: 360 });
    FakeResize.all[0]!.callback();
    expect(draws()).toBe(before + 1);
  });

  it('draws a frame again before it shows the canvas after the context is restored', () => {
    start();
    canvas.dispatchEvent(new Event('webglcontextlost', { cancelable: true }));
    const order: string[] = [];
    fake.gl.drawArrays.mockImplementation(() => order.push('draw'));
    vi.spyOn(page.classList, 'add').mockImplementation((...names: string[]) => {
      order.push(`add ${names.join()}`);
    });
    canvas.dispatchEvent(new Event('webglcontextrestored'));
    expect(order).toEqual(['draw', 'add has-gl']);
  });

  it('asks the one context of the page, and no pointer event is listened to', () => {
    const add = vi.spyOn(page, 'addEventListener');
    start();
    expect(openContext).toHaveBeenCalledTimes(1);
    expect(openContext).toHaveBeenCalledWith(canvas);
    expect(add.mock.calls.map(([type]) => type)).toEqual([]);
    expect(FakeWatch.all.length).toBeGreaterThan(0);
  });

  it('sizes the canvas to the scale of the window and again only when the window changes', () => {
    start();
    expect([canvas.width, canvas.height]).toEqual([500, 400]);
    expect(uniformCalls(fake.gl, 'uniform2f', 'uRes')).toEqual([[500, 400]]);
    FakeResize.all[0]!.callback();
    expect(uniformCalls(fake.gl, 'uniform2f', 'uRes')).toHaveLength(1);
    Object.defineProperty(back, 'clientWidth', { configurable: true, value: 360 });
    FakeResize.all[0]!.callback();
    expect([canvas.width, canvas.height]).toEqual([180, 400]);
    expect(fake.gl.viewport).toHaveBeenLastCalledWith(0, 0, 180, 400);
  });

  it('asks for no frame until the page is in the window, then runs on its own and keeps the time moving', () => {
    start();
    expect(frames.size).toBe(0);
    see(true);
    expect(frames.size).toBe(1);
    flush(1000);
    flush(1016);
    expect(draws()).toBe(3);
    const times = uniformCalls(fake.gl, 'uniform1f', 'uTime').map(([time]) => time as number);
    expect(times[2]! - times[1]!).toBeCloseTo(0.016);
    expect(frames.size).toBe(1);
  });

  it('keeps its time across pages, so that a click in the sidebar does not send the band back', () => {
    const first = start();
    see(true);
    flush(1000);
    flush(1040);
    const before = uniformCalls(fake.gl, 'uniform1f', 'uTime').at(-1)![0] as number;
    first.stop();
    FakeSeen.all = [];
    fake = fakeGl();
    vi.mocked(openContext).mockReturnValue(fake.gl as unknown as WebGLRenderingContext);
    frames.clear();
    start();
    see(true);
    flush(5000);
    const after = uniformCalls(fake.gl, 'uniform1f', 'uTime')[0]![0] as number;
    expect(after).toBeCloseTo(before);
  });

  it('caps the step of a long frame, so that a stalled tab does not jump', () => {
    start();
    see(true);
    flush(1000);
    flush(9000);
    const times = uniformCalls(fake.gl, 'uniform1f', 'uTime').map(([time]) => time as number);
    expect(times[2]! - times[1]!).toBeCloseTo(0.05);
  });

  it('asks for no frame while the tab is hidden or the page is out of the window, and goes on when it is back (AC-03)', () => {
    start();
    see(true);
    expect(frames.size).toBe(1);
    hide(true);
    expect(frames.size).toBe(0);
    hide(false);
    expect(frames.size).toBe(1);
    see(false);
    expect(frames.size).toBe(0);
    flush();
    expect(draws()).toBe(1);
    see(false);
    expect(frames.size).toBe(0);
  });

  it('is one still frame under reduced motion, drawn again only when the window changes (AC-03)', () => {
    reduced.matches = true;
    start();
    see(true);
    expect(flush()).toBe(0);
    expect(draws()).toBe(1);
    expect(uniformCalls(fake.gl, 'uniform1f', 'uTime')).toEqual([[docsStill]]);
    expect(frames.size).toBe(0);
    Object.defineProperty(back, 'clientHeight', { configurable: true, value: 500 });
    FakeResize.all[0]!.callback();
    expect(draws()).toBe(2);
    expect(flush()).toBe(1);
    reduced.set(false);
    expect(flush()).toBe(1);
    expect(frames.size).toBe(1);
    reduced.set(true);
    flush();
    expect(uniformCalls(fake.gl, 'uniform1f', 'uTime').at(-1)).toEqual([docsStill]);
    expect(frames.size).toBe(0);
  });

  it('is one still frame when the pause choice of the home page is kept, and moves again when another tab clears it', () => {
    localStorage.setItem(motionKey, 'paused');
    const handle = startDocsCast(page);
    stops.push(handle.stop);
    see(true);
    flush();
    expect(frames.size).toBe(0);
    localStorage.removeItem(motionKey);
    window.dispatchEvent(new StorageEvent('storage', { key: motionKey }));
    expect(frames.size).toBe(1);
    flush();
    expect(frames.size).toBe(1);
    window.dispatchEvent(new StorageEvent('storage', { key: 'other' }));
    expect(frames.size).toBe(1);
    window.dispatchEvent(new StorageEvent('storage', { key: null }));
    handle.refresh();
    expect(frames.size).toBe(1);
  });

  it('reads the tokens again when the theme changes, and keeps the old ones when a token cannot be read (D127)', () => {
    start();
    const watch = FakeWatch.all.find(
      (one) => one.observed.length > 0 && !(one instanceof FakeResize),
    )!;
    expect(watch.observed[0]).toEqual([
      document.documentElement,
      { attributes: true, attributeFilter: ['data-theme'] },
    ]);
    see(true);
    flush();
    back.style.setProperty('--page', '#f3f1ee');
    back.style.setProperty('--text', '#1c1712');
    back.style.setProperty('--muted', '#62584c');
    back.style.setProperty('--bronze', '#745f44');
    watch.callback();
    expect(uniformCalls(fake.gl, 'uniform3f', 'uPage').at(-1)).toEqual([
      0xf3 / 255,
      0xf1 / 255,
      0xee / 255,
    ]);
    const [floor, cap] = uniformCalls(fake.gl, 'uniform2f', 'uBound').at(-1) as [number, number];
    expect(cap).toBe(1);
    expect(floor).toBeGreaterThan(0.5);
    expect(floor).toBeLessThan(luminance([0xf3 / 255, 0xf1 / 255, 0xee / 255]));
    const calls = fake.gl.uniform3f.mock.calls.length;
    back.style.setProperty('--page', 'red');
    watch.callback();
    expect(fake.gl.uniform3f.mock.calls.length).toBe(calls);
    scheme.set(true);
    expect(fake.gl.uniform3f.mock.calls.length).toBe(calls);
  });

  it('shows the CSS lights when the context is lost, and the canvas again when the program builds on restore', () => {
    start();
    see(true);
    const lost = new Event('webglcontextlost', { cancelable: true });
    canvas.dispatchEvent(lost);
    expect(lost.defaultPrevented).toBe(true);
    expect(page.classList.contains('has-gl')).toBe(false);
    expect(frames.size).toBe(0);
    fake.gl.uniform2f.mockClear();
    canvas.dispatchEvent(new Event('webglcontextrestored'));
    expect(page.classList.contains('has-gl')).toBe(true);
    expect(uniformCalls(fake.gl, 'uniform2f', 'uRes')).toEqual([[500, 400]]);
    expect(frames.size).toBe(1);
    canvas.dispatchEvent(new Event('webglcontextlost', { cancelable: true }));
    fake.gl.getProgramParameter.mockReturnValue(false);
    canvas.dispatchEvent(new Event('webglcontextrestored'));
    expect(page.classList.contains('has-gl')).toBe(false);
    expect(frames.size).toBe(0);
    expect(logged.every((spy) => spy.mock.calls.length === 0)).toBe(true);
  });

  it('stops the frames, the observers and the listeners, puts the CSS lights back and lets the context go', () => {
    const handle = start();
    see(true);
    handle.stop();
    expect(frames.size).toBe(0);
    expect(FakeSeen.all[0]!.disconnected).toBe(true);
    expect(FakeWatch.all.every((one) => one.disconnected)).toBe(true);
    expect(page.classList.contains('has-gl')).toBe(false);
    expect(fake.lose).toHaveBeenCalledTimes(1);
    hide(true);
    hide(false);
    expect(frames.size).toBe(0);
    const again = start();
    again.stop();
  });

  it('stops without a frame asked for, and where the extension is missing', () => {
    fake = fakeGl({ noExtension: true });
    vi.mocked(openContext).mockReturnValue(fake.gl as unknown as WebGLRenderingContext);
    const handle = start();
    expect(() => handle.stop()).not.toThrow();
  });

  it('shows the CSS lights and throws and logs nothing where it cannot draw (AC-04)', () => {
    const idle = (run: () => unknown) => {
      const handle = run() as ReturnType<typeof startDocsCast>;
      stops.push(handle.stop);
      expect(page.classList.contains('has-gl')).toBe(false);
      expect(() => {
        handle.refresh();
        handle.stop();
      }).not.toThrow();
      expect(frames.size).toBe(0);
    };
    idle(() => startDocsCast(document.createElement('main'), () => false));
    page.querySelector('.docs-gl')!.remove();
    idle(() => startDocsCast(page, () => false));
    mount();
    for (const name of ['IntersectionObserver', 'ResizeObserver', 'MutationObserver']) {
      vi.stubGlobal(name, undefined);
      idle(() => startDocsCast(page, () => false));
      vi.stubGlobal(
        name,
        name === 'IntersectionObserver'
          ? FakeSeen
          : name === 'ResizeObserver'
            ? FakeResize
            : FakeWatch,
      );
    }
    for (const missing of ['--page', '--text', '--docs-mid']) {
      back.style.removeProperty(missing);
      idle(() => startDocsCast(page, () => false));
      back.style.setProperty(missing, tokens[missing]!);
    }
    vi.mocked(openContext).mockReturnValue(null);
    idle(() => startDocsCast(page, () => false));
    expect(logged.every((spy) => spy.mock.calls.length === 0)).toBe(true);
  });

  it.each([
    ['a refused shader', { noShader: true }],
    ['a refused program', { noProgram: true }],
    ['a failed compile', { compiled: false }],
    ['a failed link', { linked: false }],
  ])('shows the CSS lights and logs nothing after %s, and lets the context go', (_, options) => {
    fake = fakeGl(options);
    vi.mocked(openContext).mockReturnValue(fake.gl as unknown as WebGLRenderingContext);
    const handle = start();
    expect(page.classList.contains('has-gl')).toBe(false);
    expect(fake.lose).toHaveBeenCalledTimes(1);
    expect(() => handle.stop()).not.toThrow();
    expect(logged.every((spy) => spy.mock.calls.length === 0)).toBe(true);
  });
});
