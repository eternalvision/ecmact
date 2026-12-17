// Cast panel light for the redesign sheets (sketch, not site code).
// A molten band rises from the bottom of the panel on simplex noise. The pointer
// moves the field itself: it leaves a wake of up to sixteen points, and each point
// drags the noise along the pointer's motion and twists it around itself while it
// fades, so the molten edge bends, swirls and settles behind the cursor; hot
// threads are drawn out where the wake is strong. A soft light sits under the
// pointer. Above the bottom quarter (where the copy sits) the composited colour
// is held under a luminance ceiling, so the lead #d8c9b4 keeps 4.5:1 (A01).
// Plain WebGL 1, no dependency. Without WebGL or with a lost context the CSS
// blobs show; reduced motion and the pause control (M09) give one still frame
// with no wake and the light at rest; nothing is drawn off screen (M05); on a
// device without a fine pointer the light stays at rest (M02).

const TRAIL = 16;

const vert = `attribute vec2 p; void main(){ gl_Position = vec4(p, 0.0, 1.0); }`;

const frag = `precision highp float;
#define TRAIL ${TRAIL}
uniform float uTime; uniform vec2 uRes; uniform vec2 uMouse; uniform float uHover;
uniform vec4 uTrail[TRAIL]; // xy position in uv, zw velocity in uv per second
uniform float uLife[TRAIL]; // 1 when made, 0 when gone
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

  // the wake of the pointer bends the field
  vec2 warp = vec2(0.0);
  float stir = 0.0;
  for (int i = 0; i < TRAIL; i++) {
    float life = uLife[i];
    if (life <= 0.0) continue;
    vec2 d = (uv - uTrail[i].xy) * vec2(aspect, 1.0);
    float r = 0.07 + 0.18 * (1.0 - life);            // a point spreads as it fades
    float g = exp(-dot(d, d) / (r * r)) * life;
    vec2 vel = uTrail[i].zw;
    warp -= vel * g * 0.1;                             // drag the field with the motion
    warp += vec2(-d.y, d.x) * g * length(vel) * 1.1;   // and twist it around the point
    stir += g * min(length(vel), 3.0);
  }
  vec2 q = uv + warp;

  // molten band
  vec3 ramp = q.x < 0.5 ? mix(uDeep, uMid, q.x * 2.0) : mix(uMid, uDeep, (q.x - 0.5) * 2.0);
  float edge = exp(snoise(vec2(q.x * 1.8 + t * 0.07, t * 0.18)) * 0.45);
  float h = (1.0 - q.y) * 3.2 - edge + 0.1;
  float band = smoothstep(0.05, 0.9, h * 0.62) * 0.82;
  float vein = pow(max(0.0, 1.0 - abs(h * 0.62 - 0.42) * 5.0), 3.0)
             * (0.6 + 0.4 * snoise(vec2(q.x * 6.0 - t * 0.2, q.y * 4.0 + t * 0.3)));
  vec3 col = ramp * band + uHot * vein * (0.3 + 0.6 * min(stir, 1.0));
  float alpha = max(band, vein * 0.45);

  // hot threads drawn out where the wake is strong
  float thread = smoothstep(0.5, 1.0, snoise(q * vec2(9.0, 5.0) + t * 0.4)) * min(stir, 1.2);
  col += uHot * thread * 0.6;
  alpha = max(alpha, thread * 0.55);

  // soft light under the pointer
  vec2 m = (uv - uMouse / uRes) * vec2(aspect, 1.0);
  float glow = smoothstep(0.5, 0.0, length(m)) * (0.25 + 0.55 * uHover);
  col = mix(col, uGlow, glow * 0.45);
  alpha = max(alpha, glow * 0.42);

  // luminance ceiling behind the copy: composite over the panel base, then scale down
  vec3 comp = col + (1.0 - alpha) * uBase;
  float ceiling = mix(1.0, 0.085, smoothstep(0.2, 0.3, uv.y)); // free below the bottom fifth
  float L = lum(comp);
  if (L > ceiling) {
    float k = pow(ceiling / L, 1.0 / 2.2);
    col *= k;
  }

  gl_FragColor = vec4(col, alpha);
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
  const trail = Array.from({ length: TRAIL }, () => ({ x: 0, y: 0, vx: 0, vy: 0, life: 0 }));
  let head = 0;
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
      if (Math.hypot(p[0] - lastPt.x, p[1] - lastPt.y) < 0.012) return; // keep points about 1% apart
      const clamp = (v) => Math.max(-4, Math.min(4, v));
      trail[head] = {
        x: p[0],
        y: p[1],
        vx: clamp((p[0] - lastPt.x) / dt),
        vy: clamp((p[1] - lastPt.y) / dt),
        life: 1,
      };
      head = (head + 1) % TRAIL;
    }
    lastPt = { x: p[0], y: p[1], t: now };
    kick();
  });
  panel.addEventListener('pointerleave', () => {
    target = restUv.slice();
    hoverTarget = 0;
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
    }
    kick();
  });
  reduced.addEventListener('change', () => kick());

  const trailBuf = new Float32Array(TRAIL * 4);
  const lifeBuf = new Float32Array(TRAIL);
  let clock = 0;
  let last = 0;
  let raf = 0;
  const draw = () => {
    trail.forEach((pt, i) => {
      trailBuf.set([pt.x, pt.y, pt.vx, pt.vy], i * 4);
      lifeBuf[i] = pt.life;
    });
    gl.uniform1f(u('uTime'), clock);
    gl.uniform2f(u('uMouse'), pos[0] * canvas.width, pos[1] * canvas.height);
    gl.uniform1f(u('uHover'), hover);
    gl.uniform4fv(u('uTrail'), trailBuf);
    gl.uniform1fv(u('uLife'), lifeBuf);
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
      // one still frame: no wake, light at rest
      trail.forEach((pt) => (pt.life = 0));
      draw();
      last = 0;
      return;
    }
    clock += dt;
    const k = 1 - Math.pow(0.004, dt);
    pos = [pos[0] + (target[0] - pos[0]) * k, pos[1] + (target[1] - pos[1]) * k];
    hover += (hoverTarget - hover) * k;
    trail.forEach((pt) => (pt.life = Math.max(0, pt.life - dt / 1.4))); // a point lives 1.4 s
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
