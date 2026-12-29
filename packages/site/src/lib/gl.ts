/**
 * Opens the drawing context of the grain gradient. This is the one place where the site asks a canvas for WebGL, so that
 * the tests replace it with a fake context: happy-dom has no WebGL of its own (M07, PL4).
 *
 * The context is opaque (the shader draws the base colour itself, so every engine shows the same picture), is not
 * antialiased (one triangle covers the canvas), and asks for the low-power GPU where the machine has two.
 *
 * @param canvas - The canvas the gradient is drawn on.
 * @returns The context, or `null` where the browser has no WebGL, refuses the context or throws.
 */
export const openContext = (canvas: HTMLCanvasElement): WebGLRenderingContext | null => {
  try {
    return canvas.getContext('webgl', {
      alpha: false,
      antialias: false,
      depth: false,
      stencil: false,
      powerPreference: 'low-power',
    });
  } catch {
    return null;
  }
};
