// Cast panel light for the redesign sheets (sketch, not site code).
// Behaviour taken from the hero of nestjs.com, written anew: a molten band
// rises from the bottom of the panel on simplex noise, and a wide soft light
// follows the pointer. Bronze colours of spec 7.1 (cast lights). Plain WebGL,
// no dependency. Falls back to the CSS blobs when WebGL is missing; one still
// frame under prefers-reduced-motion; the pause control stops the clock.

const vert = `attribute vec2 p; void main(){ gl_Position = vec4(p, 0.0, 1.0); }`;

const frag = `precision highp float;
uniform float uTime; uniform vec2 uRes; uniform vec2 uMouse; uniform float uHover;
uniform vec3 uDeep; uniform vec3 uMid; uniform vec3 uHot; uniform vec3 uGlow;

vec3 perm(vec3 x){ return mod(((x * 34.0) + 1.0) * x, 289.0); }
float snoise(vec2 v){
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

void main(){
  vec2 uv = gl_FragCoord.xy / uRes;
  float t = uTime;

  // molten band: a colour ramp across x, its top edge moved by noise
  vec3 ramp = uv.x < 0.5 ? mix(uDeep, uMid, uv.x * 2.0) : mix(uMid, uDeep, (uv.x - 0.5) * 2.0);
  float edge = exp(snoise(vec2(uv.x * 1.8 + t * 0.07, t * 0.18)) * 0.45);
  float h = (1.0 - uv.y) * 3.4 - edge + 0.05;
  float band = smoothstep(0.05, 0.9, h * 0.62) * 0.78;
  float vein = pow(max(0.0, 1.0 - abs(h * 0.7 - 0.42) * 5.0), 3.0)
             * (0.6 + 0.4 * snoise(vec2(uv.x * 6.0 - t * 0.2, t * 0.3)));
  vec3 col = ramp * band + uHot * vein * 0.28;
  float alpha = max(band, vein * 0.4);

  // pointer light: wide and soft, aspect corrected
  vec2 d = (uv - uMouse / uRes) * vec2(uRes.x / uRes.y, 1.0) * 0.8;
  float glow = smoothstep(0.6, 0.0, length(d)) * (0.35 + 0.65 * uHover);
  col = mix(col, uGlow, glow * 0.6);
  alpha = max(alpha, glow * 0.5);

  gl_FragColor = vec4(col * alpha, alpha);
}`;

const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
const reduced = matchMedia('(prefers-reduced-motion: reduce)');

const attach = (panel) => {
  const canvas = document.createElement('canvas');
  canvas.className = 'cast-gl';
  canvas.setAttribute('aria-hidden', 'true');
  const gl = canvas.getContext('webgl', { premultipliedAlpha: true, antialias: false });
  if (!gl) return; // CSS blobs stay
  const sh = (type, src) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    return s;
  };
  const prog = gl.createProgram();
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, vert));
  gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, frag));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, 'p');
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  const u = (n) => gl.getUniformLocation(prog, n);
  gl.uniform3fv(u('uDeep'), hex('#6b2d12'));
  gl.uniform3fv(u('uMid'), hex('#b0651f'));
  gl.uniform3fv(u('uHot'), hex('#f2b66b'));
  gl.uniform3fv(u('uGlow'), hex('#c97a2c'));

  panel.prepend(canvas);
  panel.classList.add('has-gl');

  const dpr = Math.min(devicePixelRatio || 1, 1.5);
  let w = 0;
  let h = 0;
  const size = () => {
    w = panel.clientWidth;
    h = panel.clientHeight;
    canvas.width = Math.max(1, w * dpr);
    canvas.height = Math.max(1, h * dpr);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(u('uRes'), canvas.width, canvas.height);
  };
  new ResizeObserver(size).observe(panel);
  size();

  // rest point of the light when no pointer is over the panel
  const rest = () => [w * 0.5 * dpr, h * 0.22 * dpr];
  let target = rest();
  let pos = target.slice();
  let hover = 0;
  let hoverTarget = 0;
  panel.addEventListener('pointermove', (e) => {
    const r = canvas.getBoundingClientRect();
    // the sheets scale frames with `zoom`; map client px back to canvas px
    target = [
      ((e.clientX - r.left) / r.width) * canvas.width,
      (1 - (e.clientY - r.top) / r.height) * canvas.height,
    ];
    hoverTarget = 1;
  });
  panel.addEventListener('pointerleave', () => {
    target = rest();
    hoverTarget = 0;
  });

  let visible = true;
  new IntersectionObserver(([e]) => (visible = e.isIntersecting)).observe(panel);
  const pause = panel.querySelector('.pause');
  let paused = false;
  pause?.addEventListener('click', () => {
    paused = !paused;
    pause.setAttribute('aria-pressed', String(paused));
  });

  let clock = 0;
  let last = performance.now();
  const frame = (now) => {
    requestAnimationFrame(frame);
    const dt = Math.min(now - last, 50) / 1000;
    last = now;
    if (!visible) return;
    const still = reduced.matches || paused;
    if (!still) clock += dt;
    const k = still ? 1 : 1 - Math.pow(0.002, dt); // ease the light towards the pointer
    pos = [pos[0] + (target[0] - pos[0]) * k, pos[1] + (target[1] - pos[1]) * k];
    hover += (hoverTarget - hover) * k;
    gl.uniform1f(u('uTime'), clock);
    gl.uniform2f(u('uMouse'), pos[0], pos[1]);
    gl.uniform1f(u('uHover'), hover);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  requestAnimationFrame(frame);
};

document.querySelectorAll('[data-cast]').forEach(attach);
