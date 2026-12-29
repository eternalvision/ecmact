import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  codeCap,
  codeContrast,
  codeGrainProperty,
  codeTextTokens,
  startCodeGrain,
} from '@site/lib/codeGrain';
import { luminance } from '@site/lib/docsCast';
import { openContext } from '@site/lib/gl';
import { grainTokens } from '@site/lib/grainShader';

vi.mock('@site/lib/gl', () => ({ openContext: vi.fn() }));

/** A drawing context that records what the test reads. */
const fakeGl = (options: { linked?: boolean; noProgram?: boolean; noExtension?: boolean } = {}) => {
  const lose = vi.fn();
  const gl = {
    createProgram: vi.fn(() => (options.noProgram ? null : {})),
    createShader: vi.fn(() => ({})),
    shaderSource: vi.fn(),
    compileShader: vi.fn(),
    attachShader: vi.fn(),
    linkProgram: vi.fn(),
    getProgramParameter: vi.fn(() => options.linked ?? true),
    useProgram: vi.fn(),
    createBuffer: vi.fn(() => ({})),
    bindBuffer: vi.fn(),
    bufferData: vi.fn(),
    getAttribLocation: vi.fn(() => 0),
    enableVertexAttribArray: vi.fn(),
    vertexAttribPointer: vi.fn(),
    getUniformLocation: vi.fn(() => ({})),
    uniform1f: vi.fn(),
    uniform2f: vi.fn(),
    uniform3f: vi.fn(),
    viewport: vi.fn(),
    drawArrays: vi.fn(),
    getExtension: vi.fn(() => (options.noExtension ? null : { loseContext: lose })),
  };
  return { gl, lose };
};

const tokens = [...codeTextTokens, ...grainTokens.map(([, token]) => token)];
const root = () => document.documentElement.style;

/** Declares the tokens for a code block, without those named. */
const sheet = (...missing: string[]) => {
  document.head.querySelector('style')?.remove();
  const style = document.createElement('style');
  style.textContent = `.code { ${tokens
    .filter((token) => !missing.includes(token))
    .map((token) => `${token}: #b3a695;`)
    .join(' ')} }`;
  document.head.append(style);
};

describe('the colour cap of a code block', () => {
  it('holds the picture low enough for the dimmest colour', () => {
    const dim: [number, number, number] = [0.6, 0.55, 0.5];
    const cap = codeCap([[0.9, 0.9, 0.9], dim]);
    expect((luminance(dim) + 0.05) / (cap + 0.05)).toBeCloseTo(codeContrast);
    expect(codeContrast).toBeGreaterThan(4.5);
  });
});

describe('startCodeGrain', () => {
  let picture: Blob | null;

  beforeEach(() => {
    vi.useFakeTimers();
    picture = new Blob(['x']);
    sheet();
    vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation((done) => done(picture));
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:grain');
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.mocked(openContext).mockReset();
    document.documentElement.removeAttribute('style');
    document.body.replaceChildren();
    document.head.querySelector('style')?.remove();
  });

  const start = (fake = fakeGl()) => {
    vi.mocked(openContext).mockReturnValue(fake.gl as unknown as WebGLRenderingContext);
    const stop = startCodeGrain();
    vi.runAllTimers();
    return stop;
  };

  it('renders one picture after the first paint, lets the context go, and takes it back', () => {
    const fake = fakeGl();
    vi.mocked(openContext).mockReturnValue(fake.gl as unknown as WebGLRenderingContext);
    const stop = startCodeGrain();
    expect(openContext).not.toHaveBeenCalled();
    vi.runAllTimers();
    expect(fake.gl.drawArrays).toHaveBeenCalledOnce();
    expect(fake.lose).toHaveBeenCalledOnce();
    expect(root().getPropertyValue(codeGrainProperty)).toBe('url("blob:grain")');
    expect(document.body.childElementCount).toBe(0);
    stop();
    expect(root().getPropertyValue(codeGrainProperty)).toBe('');
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:grain');
  });

  it('sets nothing when it is stopped before the picture', () => {
    const stop = startCodeGrain();
    stop();
    vi.runAllTimers();
    expect(openContext).not.toHaveBeenCalled();
    let later: (blob: Blob | null) => void = () => {};
    vi.mocked(HTMLCanvasElement.prototype.toBlob).mockImplementation((done) => (later = done));
    const stopLate = start();
    stopLate();
    later(picture);
    expect(root().getPropertyValue(codeGrainProperty)).toBe('');
  });

  it('keeps the flat ground without a token, a context, a program or a picture', () => {
    sheet('--tok-string');
    start();
    expect(openContext).not.toHaveBeenCalled();
    sheet('--cast-mid');
    start();
    expect(openContext).not.toHaveBeenCalled();
    sheet();
    vi.mocked(openContext).mockReturnValue(null);
    startCodeGrain();
    vi.runAllTimers();
    start(fakeGl({ noProgram: true, noExtension: true }));
    start(fakeGl({ linked: false }));
    picture = null;
    start();
    expect(root().getPropertyValue(codeGrainProperty)).toBe('');
  });
});
