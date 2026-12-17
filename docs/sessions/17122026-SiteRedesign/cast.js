// Cast panel light for the redesign sheets (sketch, not site code).
// A molten band rises from the bottom of the panel on simplex noise. The pointer
// touches the field lightly: near it the band's edge lifts a little towards the
// cursor and leans a little with the motion, then settles; a soft light sits
// under the pointer. No wake, no swirl. Above the bottom fifth (where the copy
// sits) the composited colour is held under a luminance ceiling, so the lead
// #d8c9b4 keeps 4.5:1 (A01, not measured). Plain WebGL 1, no dependency. Without
// WebGL or with a lost context the CSS blobs show; reduced motion and the pause
// control (M09) give one still frame with the light at rest; nothing is drawn off
// screen (M05); on a device without a fine pointer the light stays at rest (M02).

const vert = `attribute vec2 p; void main(){ gl_Position = vec4(p, 0.0, 1.0); }`;

const frag = `precision highp float;
uniform float uTime; uniform vec2 uRes; uniform vec2 uMouse; uniform float uHover;
uniform vec2 uVel; // eased pointer velocity in uv per second
uniform vec3 uDeep; uniform vec3 uMid; uniform vec3 uHot; uniform vec3 uGlow; uniform vec3 uBase;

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
float lum(vec3 c){ vec3 l = pow(c, vec3(2.2)); return dot(l, vec3(0.2126, 0.7152, 0.0722)); }

void main(){
  vec2 uv = gl_FragCoord.xy / uRes;
  float aspect = uRes.x / uRes.y;
  float t = uTime;

  // the pointer touches the field: a small lift of the edge and a lean with the motion
  vec2 m = (uv - uMouse / uRes) * vec2(aspect, 1.0);
  float near = exp(-dot(m, m) / 0.045) * uHover;
  vec2 q = uv - uVel * near * 0.02;

  // molten band
  vec3 ramp = q.x < 0.5 ? mix(uDeep, uMid, q.x * 2.0) : mix(uMid, uDeep, (q.x - 0.5) * 2.0);
  float edge = exp(snoise(vec2(q.x * 1.8 + t * 0.07, t * 0.18)) * 0.45);
  float h = (1.0 - q.y) * 3.2 - edge + 0.1 + near * 0.35;
  float band = smoothstep(0.05, 0.9, h * 0.62) * 0.82;
  float vein = pow(max(0.0, 1.0 - abs(h * 0.62 - 0.42) * 5.0), 3.0)
             * (0.6 + 0.4 * snoise(vec2(q.x * 6.0 - t * 0.2, q.y * 4.0 + t * 0.3)));
  vec3 col = ramp * band + uHot * vein * (0.3 + 0.15 * near);
  float alpha = max(band, vein * 0.45);

  // soft light under the pointer
  float glow = smoothstep(0.5, 0.0, length(m)) * (0.2 + 0.4 * uHover);
  col = mix(col, uGlow, glow * 0.3);
  alpha = max(alpha, glow * 0.35);

  // luminance ceiling behind the copy: composite over the panel base, then scale down
  vec3 comp = col + (1.0 - alpha) * uBase;
  float ceiling = mix(1.0, 0.085, smoothstep(0.2, 0.3, uv.y)); // free below the bottom fifth
  float L = lum(comp);
  if (L > ceiling) {
    float k = pow(ceiling / L, 1.0 / 2.2);
    col *= k;
  }

  gl_FragColor = vec4(min(col, vec3(alpha)), alpha); // valid premultiplied colour
}`;

const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const finePointer = matchMedia('(pointer: fine)');

const attach = (panel) => {
  const canvas = document.createElement('canvas');
  canvas.className = 'cast-gl';
  canvas.setAttribute('aria-hidden', 'true');
  const gl = canvas.getContext('webgl', { premultipliedAlpha: true, antialias: false });
  if (!gl) return; // the CSS blobs stay
  const compile = (type, src) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(s));
    return s;
  };
  let u;
  const build = () => {
    const prog = gl.createProgram();
    gl.attachShader(prog, compile(gl.VERTEX_SHADER, vert));
    gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, frag));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return false;
    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, 'p');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    u = (n) => gl.getUniformLocation(prog, n);
    gl.uniform3fv(u('uDeep'), hex('#6b2d12'));
    gl.uniform3fv(u('uMid'), hex('#b0651f'));
    gl.uniform3fv(u('uHot'), hex('#f2b66b'));
    gl.uniform3fv(u('uGlow'), hex('#c97a2c'));
    gl.uniform3fv(u('uBase'), hex('#0b0806'));
    return true;
  };
  if (!build()) return;

  panel.prepend(canvas);
  panel.classList.add('has-gl');
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    panel.classList.remove('has-gl'); // the CSS lights show
  });
  canvas.addEventListener('webglcontextrestored', () => {
    if (build()) {
      size();
      panel.classList.add('has-gl');
      kick();
    }
  });

  const dpr = Math.min(devicePixelRatio || 1, 1.5);
  const size = () => {
    canvas.width = Math.max(1, panel.clientWidth * dpr);
    canvas.height = Math.max(1, panel.clientHeight * dpr);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(u('uRes'), canvas.width, canvas.height);
    kick();
  };

  // pointer in uv (0..1, y up); the sheets scale frames with `zoom`, so map by the drawn rect
  const toUv = (e) => {
    const r = canvas.getBoundingClientRect();
    return [(e.clientX - r.left) / r.width, 1 - (e.clientY - r.top) / r.height];
  };
  const restUv = [0.5, 0.78];
  let target = restUv.slice();
  let pos = restUv.slice();
  let hover = 0;
  let hoverTarget = 0;
  let vel = [0, 0];
  let velTarget = [0, 0];
  let lastPt = null;
  let paused = false;
  const still = () => reduced.matches || paused;
  panel.addEventListener('pointermove', (e) => {
    if (!finePointer.matches || still()) return; // touch or still state: the light stays at rest
    const p = toUv(e);
    target = p;
    hoverTarget = 1;
    const now = performance.now();
    if (lastPt) {
      const dt = Math.max((now - lastPt.t) / 1000, 1 / 240);
      const clamp = (v) => Math.max(-2, Math.min(2, v));
      velTarget = [clamp((p[0] - lastPt.x) / dt), clamp((p[1] - lastPt.y) / dt)];
    }
    lastPt = { x: p[0], y: p[1], t: now };
    kick();
  });
  panel.addEventListener('pointerleave', () => {
    target = restUv.slice();
    hoverTarget = 0;
    velTarget = [0, 0];
    lastPt = null;
  });

  let visible = false;
  const pause = panel.querySelector('.pause');
  pause?.addEventListener('click', () => {
    paused = !paused;
    pause.setAttribute('aria-pressed', String(paused));
    if (paused) {
      target = restUv.slice();
      pos = restUv.slice();
      hover = hoverTarget = 0;
      vel = velTarget = [0, 0];
    }
    kick();
  });
  reduced.addEventListener('change', () => kick());

  let clock = 0;
  let last = 0;
  let raf = 0;
  const draw = () => {
    gl.uniform1f(u('uTime'), clock);
    gl.uniform2f(u('uMouse'), pos[0] * canvas.width, pos[1] * canvas.height);
    gl.uniform1f(u('uHover'), hover);
    gl.uniform2f(u('uVel'), vel[0], vel[1]);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  const frame = (now) => {
    raf = 0;
    if (!visible || document.hidden) return; // M05: no frame off screen or in a hidden tab
    const dt = last ? Math.min(now - last, 50) / 1000 : 0;
    last = now;
    if (still()) {
      // one still frame, light at rest
      pos = restUv.slice();
      hover = hoverTarget = 0;
      vel = velTarget = [0, 0];
      draw();
      last = 0;
      return;
    }
    clock += dt;
    const k = 1 - Math.pow(0.004, dt);
    pos = [pos[0] + (target[0] - pos[0]) * k, pos[1] + (target[1] - pos[1]) * k];
    hover += (hoverTarget - hover) * k;
    velTarget = velTarget.map((v) => v * Math.pow(0.02, dt)); // the lean fades when the pointer stops
    const kv = 1 - Math.pow(0.05, dt);
    vel = [vel[0] + (velTarget[0] - vel[0]) * kv, vel[1] + (velTarget[1] - vel[1]) * kv];
    draw();
    raf = requestAnimationFrame(frame);
  };
  const kick = () => {
    if (!raf && visible) raf = requestAnimationFrame(frame);
  };
  new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    if (visible) kick();
    else last = 0;
  }).observe(panel);
  document.addEventListener('visibilitychange', () => {
    last = 0;
    kick();
  });
  new ResizeObserver(size).observe(panel);
  size();
};

document.querySelectorAll('[data-cast]').forEach(attach);
