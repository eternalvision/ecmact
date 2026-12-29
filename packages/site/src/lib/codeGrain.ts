import { luminance } from '@site/lib/docsCast';
import { openContext } from '@site/lib/gl';
import { grainFragment, grainStill, grainTokens } from '@site/lib/grainShader';
import { castVertex, parseColour } from '@site/lib/motion';

/** The red, green and blue of a colour, each from 0 to 1. */
type Rgb = [number, number, number];

/** The contrast every colour of the code keeps over the picture, with a margin over the 4.5:1 that is asked for. */
export const codeContrast = 4.7;

/** The size of the picture, in pixels. A block shows the part of it that it covers. */
export const codeGrainSize = { width: 1024, height: 640 };

/** How much of the light of the gradient a code block has: pools of it, on a ground that stays dark. */
export const codeGrainGain = 0.6;

/** The custom property of the root that holds the picture. */
export const codeGrainProperty = '--code-grain';

/** The colours that stand on a code block. */
export const codeTextTokens = [
  '--code-text',
  '--muted',
  '--tok-keyword',
  '--tok-string',
  '--tok-function',
  '--tok-number',
  '--tok-comment',
  '--tok-punctuation',
];

/**
 * The luminance the picture may have so that the dimmest colour of the code keeps `codeContrast` over it.
 *
 * @param texts - The colours that stand on the block.
 * @returns The most the linear luminance of a pixel may be.
 */
export const codeCap = (texts: readonly Rgb[]) =>
  (Math.min(...texts.map(luminance)) + 0.05) / codeContrast - 0.05;

/**
 * Reads the tokens in the scope of a code block, which holds the dark set in both themes.
 *
 * @returns The colours of the picture and its cap, or `undefined` where a token is not a six digit hex colour.
 */
const readLook = () => {
  const probe = document.createElement('div');
  probe.className = 'code';
  probe.hidden = true;
  document.body.append(probe);
  const style = getComputedStyle(probe);
  /**
   * Reads one token as a colour.
   *
   * @param token - The custom property.
   * @returns The colour, or `undefined`.
   */
  const read = (token: string) => parseColour(style.getPropertyValue(token));
  const colours = grainTokens.map(([uniform, token]) => [uniform, read(token)] as const);
  const texts = codeTextTokens.map(read);
  probe.remove();
  if (colours.some(([, colour]) => !colour) || texts.some((colour) => !colour)) return undefined;
  return { colours: colours as [string, Rgb][], cap: codeCap(texts as Rgb[]) };
};

/**
 * Draws the still grain gradient on a canvas of its own and lets the context go.
 *
 * @param done - Receives the picture.
 */
const render = (done: (picture: Blob) => void) => {
  const look = readLook();
  const canvas = document.createElement('canvas');
  Object.assign(canvas, codeGrainSize);
  const gl = look && openContext(canvas);
  if (!look || !gl) return;
  const program = gl.createProgram();
  const vertex = gl.createShader(gl.VERTEX_SHADER);
  const fragment = gl.createShader(gl.FRAGMENT_SHADER);
  if (program && vertex && fragment) {
    gl.shaderSource(vertex, castVertex);
    gl.shaderSource(fragment, grainFragment);
    gl.compileShader(vertex);
    gl.compileShader(fragment);
    gl.attachShader(program, vertex);
    gl.attachShader(program, fragment);
    gl.linkProgram(program);
    if (gl.getProgramParameter(program, gl.LINK_STATUS)) {
      gl.useProgram(program);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      const place = gl.getAttribLocation(program, 'p');
      gl.enableVertexAttribArray(place);
      gl.vertexAttribPointer(place, 2, gl.FLOAT, false, 0, 0);
      /**
       * Finds a uniform of the program.
       *
       * @param name - Its name.
       * @returns The place.
       */
      const at = (name: string) => gl.getUniformLocation(program, name);
      for (const [uniform, [red, green, blue]] of look.colours)
        gl.uniform3f(at(uniform), red, green, blue);
      gl.uniform1f(at('uCap'), look.cap);
      gl.uniform1f(at('uTime'), grainStill);
      gl.uniform1f(at('uPull'), 0);
      gl.uniform1f(at('uGain'), codeGrainGain);
      gl.uniform2f(at('uPointer'), 0.5, 0.5);
      gl.uniform2f(at('uRes'), canvas.width, canvas.height);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      // the buffer of the context lasts only for this task, so the picture is asked for in it.
      canvas.toBlob((picture) => {
        if (picture) done(picture);
      });
    }
  }
  gl.getExtension('WEBGL_lose_context')?.loseContext();
};

/**
 * Renders the grain gradient of the code blocks once, after the first paint, and hands it to the stylesheet as
 * `--code-grain`. One picture serves every block, those made later included, so no block needs a context of its own.
 * Where WebGL or a token is missing the blocks keep their flat ground.
 *
 * @returns A function that takes the picture back.
 */
export const startCodeGrain = () => {
  const { style } = document.documentElement;
  let address = '';
  let stopped = false;
  const timer = setTimeout(() => {
    render((picture) => {
      if (stopped) return;
      address = URL.createObjectURL(picture);
      style.setProperty(codeGrainProperty, `url("${address}")`);
    });
  }, 200);
  return () => {
    stopped = true;
    clearTimeout(timer);
    if (!address) return;
    style.removeProperty(codeGrainProperty);
    URL.revokeObjectURL(address);
  };
};
