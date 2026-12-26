const stages = {
  idle: { label: 'Ready', detail: 'Waiting for a résumé or an application.', signal: 0.24, region: 0 },
  read: { label: 'Reading résumé', detail: 'Extracting text from the selected résumé.', signal: 0.61, region: -0.98 },
  skills: { label: 'Identifying skills', detail: 'Finding skills and experience mentioned in the résumé.', signal: 0.78, region: -0.53 },
  search: { label: 'Checking job boards', detail: 'Looking for current opportunities.', signal: 0.94, region: 0.20 },
  match: { label: 'Ranking matches', detail: 'Comparing suitable roles with your profile.', signal: 0.85, region: 0.87 },
  draft: { label: 'Preparing application', detail: 'Gathering résumé details and draft answers.', signal: 0.89, region: -0.38 },
  saved: { label: 'Workspace updated', detail: 'Saved your latest changes.', signal: 0.61, region: 0.69 },
  applied: { label: 'Application recorded', detail: 'Updated the application tracker.', signal: 0.80, region: 1.05 },
  error: { label: 'Needs attention', detail: 'Check the latest operation for more information.', signal: 0.48, region: 0 },
};

function seededRandom(seed) {
  return () => {
    seed = Math.imul(1664525, seed) + 1013904223 | 0;
    return (seed >>> 0) / 2 ** 32;
  };
}

function anatomy() {
  const random = seededRandom(47021);
  const points = [];
  const add = (x, y, z) => {
    const seed = random();
    points.push([x, y, z, seed, (random() ** 2) * 0.77 + 0.23]);
  };

  // Each hemisphere has a curved outer surface and a nearly flat medial face.
  for (const side of [-1, 1]) {
    for (let i = 0; i < 820; i++) {
      const height = random() * 2 - 1;
      const angle = random() * Math.PI * 2;
      const radius = Math.sqrt(1 - height * height);
      const longitudinal = radius * Math.cos(angle);
      const lateral = Math.abs(radius * Math.sin(angle));
      const fold = 1 + 0.042 * Math.sin(16 * longitudinal - 9 * height + 5 * lateral)
        + 0.029 * Math.sin(24 * height + 17 * lateral);
      const depth = 1 - random() ** 7 * 0.39;
      const lowerCurve = Math.max(0, -height) ** 2;
      const front = Math.max(0, -longitudinal);
      add(
        1.44 * longitudinal * depth * fold + 0.085 * lowerCurve,
        (0.87 * height + 0.16 * lowerCurve) * depth * fold + 0.11 + 0.08 * front,
        side * (0.038 + 0.60 * lateral * depth * fold),
      );
    }
  }

  // Dense lobules behind the stem form the cerebellum under the posterior lobes.
  for (let i = 0; i < 290; i++) {
    const height = random() * 2 - 1;
    const angle = random() * Math.PI * 2;
    const radius = Math.sqrt(1 - height * height) * (0.79 + random() * 0.21);
    const x = radius * Math.cos(angle);
    const y = height * (1 + 0.075 * Math.sin(16 * x + 31 * height));
    add(0.72 + x * 0.46, -0.60 + y * 0.26, 0.38 * radius * Math.sin(angle));
  }

  for (let i = 0; i < 125; i++) {
    const length = random();
    const angle = random() * Math.PI * 2;
    const width = (0.156 - 0.082 * length) * (0.72 + 0.28 * random());
    add(0.09 + 0.36 * length ** 1.55 + width * Math.cos(angle),
      -0.49 - 0.56 * length, width * Math.sin(angle));
  }

  const strands = [];
  const pulses = [];
  for (let index = 0; index < points.length; index++) {
    const point = points[index];
    // Find short paths along the surface and occasionally cross to another fold.
    let first = Infinity;
    let second = Infinity;
    let near = -1;
    let next = -1;
    let across = -1;
    for (let other = index + 1; other < points.length; other++) {
      const target = points[other];
      const x = target[0] - point[0];
      const y = target[1] - point[1];
      const z = target[2] - point[2];
      const distance = x * x + y * y + z * z;
      if (distance < first) {
        second = first;
        first = distance;
        next = near;
        near = other;
      } else if (distance < second) {
        second = distance;
        next = other;
      }
      if (index % 4 === 0 && distance > 0.072 && distance < 0.15) across = other;
    }
    if (near !== -1 && first < 0.047) {
      strands.push([index, near]);
      if (index % 6 === 0) pulses.push([index, near]);
    }
    if (next !== -1 && second < 0.03 && index % 3 === 0) strands.push([index, next]);
    if (across !== -1) {
      strands.push([index, across]);
      if (index % 7 === 0) pulses.push([across, index]);
    }
  }
  return { points, strands, pulses };
}

const vertexSource = `
attribute vec3 a_start;
attribute vec3 a_end;
attribute vec2 a_traits;
uniform vec2 u_size;
uniform vec2 u_angle;
uniform float u_dpr;
uniform float u_time;
uniform float u_signal;
uniform float u_region;
uniform mediump float u_kind;
varying mediump vec3 v_color;
varying mediump float v_alpha;
void main() {
  float phase = fract(a_traits.x + u_time * (0.105 + 0.055 * a_traits.y));
  vec3 point = a_start;
  if (u_kind > 1.5) point = mix(a_start, a_end, phase);
  float yaw = u_angle.x, pitch = u_angle.y;
  vec3 turn = vec3(point.x * cos(yaw) - point.z * sin(yaw), point.y,
    point.x * sin(yaw) + point.z * cos(yaw));
  turn.yz = vec2(turn.y * cos(pitch) - turn.z * sin(pitch),
    turn.y * sin(pitch) + turn.z * cos(pitch));
  float perspective = 3.9 / (3.9 - turn.z);
  float scale = min(u_size.x / 3.5, u_size.y / 2.32);
  gl_Position = vec4(vec2(turn.x, turn.y + 0.028) * scale * perspective / u_size * 2.0, 0.0, 1.0);
  float depth = clamp(0.50 + turn.z * 0.39, 0.27, 0.99);
  float region = max(0.0, 1.0 - abs(point.x - u_region) * 0.69);
  float flicker = 0.79 + 0.21 * sin(u_time * 1.05 + a_traits.x * 68.0);
  float charge = region * u_signal;
  v_color = mix(vec3(0.45, 0.31, 0.88), vec3(0.88, 0.74, 1.0), depth * 0.42 + charge * 0.52);
  v_alpha = (0.095 + depth * 0.13 + charge * 0.13) * a_traits.y;
  gl_PointSize = ((2.5 + a_traits.y * (7.2 + charge * 5.3)) * depth + 1.0) * u_dpr;
  if (u_kind > 0.5) {
    v_alpha = (0.23 + depth * 0.49 + charge * 0.23) * (0.64 + a_traits.y * 0.36) * flicker;
  }
  if (u_kind > 1.5) {
    v_alpha = smoothstep(0.0, 0.15, phase) * (1.0 - smoothstep(0.8, 1.0, phase))
      * (0.24 + 0.69 * u_signal) * depth;
    v_color = mix(v_color, vec3(1.0, 0.92, 1.0), 0.48);
    gl_PointSize = (6.0 + a_traits.y * 8.2 + charge * 4.0) * u_dpr;
  }
}
`;

const fragmentSource = `
precision mediump float;
uniform mediump float u_kind;
varying mediump vec3 v_color;
varying mediump float v_alpha;
void main() {
  if (u_kind < 0.5) {
    gl_FragColor = vec4(v_color, v_alpha);
    return;
  }
  float radius = length(gl_PointCoord - 0.5) * 2.0;
  float halo = exp(-radius * radius * 7.4) * (1.0 - smoothstep(0.72, 1.0, radius));
  float core = 1.0 - smoothstep(0.04, 0.26, radius);
  gl_FragColor = vec4(v_color + core * 0.18, (halo * 0.34 + core * 0.65) * v_alpha);
}
`;

function gpuRenderer(canvas, { points, strands, pulses }) {
  const gl = canvas.getContext('webgl', {
    alpha: true, antialias: true, depth: false, stencil: false, powerPreference: 'low-power',
  });
  if (!gl) return null;

  const shaders = [];
  const buffers = [];
  const program = gl.createProgram();
  function dispose() {
    for (const buffer of buffers) gl.deleteBuffer(buffer);
    for (const shader of shaders) gl.deleteShader(shader);
    gl.deleteProgram(program);
  }
  function compile(type, source) {
    const shader = gl.createShader(type);
    if (!shader) throw new Error('Shader allocation failed');
    shaders.push(shader);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error('Shader compilation failed');
    gl.attachShader(program, shader);
  }
  function prepare(vertices) {
    const buffer = gl.createBuffer();
    if (!buffer) throw new Error('Buffer allocation failed');
    buffers.push(buffer);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW);
    return { buffer, count: vertices.length / 8 };
  }

  try {
    if (!program) return null;
    compile(gl.VERTEX_SHADER, vertexSource);
    compile(gl.FRAGMENT_SHADER, fragmentSource);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error('Shader linking failed');
    gl.useProgram(program);
    const start = gl.getAttribLocation(program, 'a_start');
    const end = gl.getAttribLocation(program, 'a_end');
    const traits = gl.getAttribLocation(program, 'a_traits');
    for (const attribute of [start, end, traits]) gl.enableVertexAttribArray(attribute);
    const uniforms = Object.fromEntries(['size', 'angle', 'dpr', 'time', 'signal', 'region', 'kind']
      .map(key => [key, gl.getUniformLocation(program, `u_${key}`)]));

    const data = ([x, y, z, seed, weight], [tx, ty, tz]) => [x, y, z, tx, ty, tz, seed, weight];
    const lines = prepare(new Float32Array(strands.flatMap(([a, b]) => [...data(points[a], points[b]), ...data(points[b], points[a])])));
    const nodes = prepare(new Float32Array(points.flatMap(point => data(point, point))));
    const activity = prepare(new Float32Array(pulses.flatMap(([a, b]) => data(points[a], points[b]))));

    gl.disable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.clearColor(0, 0, 0, 0);
    function draw({ buffer, count }, mode, kind) {
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.vertexAttribPointer(start, 3, gl.FLOAT, false, 32, 0);
      gl.vertexAttribPointer(end, 3, gl.FLOAT, false, 32, 12);
      gl.vertexAttribPointer(traits, 2, gl.FLOAT, false, 32, 24);
      gl.uniform1f(uniforms.kind, kind);
      gl.drawArrays(mode, 0, count);
    }
    return {
      dispose,
      paint(time, signal, region, width, height, ratio) {
        gl.viewport(0, 0, canvas.width, canvas.height);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.uniform2f(uniforms.size, width, height);
        gl.uniform1f(uniforms.dpr, ratio);
        gl.uniform1f(uniforms.time, time);
        gl.uniform1f(uniforms.signal, signal);
        gl.uniform1f(uniforms.region, region);
        gl.uniform2f(uniforms.angle, -0.25 + Math.sin(time * 0.19) * 0.24,
          -0.42 + Math.cos(time * 0.23) * 0.066);
        draw(lines, gl.LINES, 0);
        draw(nodes, gl.POINTS, 1);
        draw(activity, gl.POINTS, 2);
      },
    };
  } catch {
    dispose();
    return null;
  }
}

function canvasRenderer(canvas, { points, strands, pulses }) {
  const ctx = canvas.getContext('2d', { alpha: true });
  if (!ctx) return null;
  const coords = new Float32Array(points.length * 3);
  return {
    dispose() {},
    paint(time, signal, region, width, height, ratio) {
      const scale = Math.min(width / 3.5, height / 2.32);
      const yaw = -0.25 + Math.sin(time * 0.19) * 0.24;
      const pitch = -0.42 + Math.cos(time * 0.23) * 0.066;
      const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
      for (let n = 0; n < points.length; n++) {
        const [x, y, z] = points[n];
        const turnedZ = x * sy + z * cy;
        const depth = y * sp + turnedZ * cp;
        const perspective = 3.9 / (3.9 - depth);
        coords[n * 3] = width / 2 + (x * cy - z * sy) * perspective * scale;
        coords[n * 3 + 1] = height / 2 - (y * cp - turnedZ * sp + 0.028) * perspective * scale;
        coords[n * 3 + 2] = depth;
      }
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      ctx.clearRect(0, 0, width, height);
      ctx.strokeStyle = 'rgba(137, 105, 226, .32)';
      ctx.lineWidth = 0.55;
      ctx.beginPath();
      for (let i = 0; i < strands.length; i += 2) {
        const [a, b] = strands[i];
        ctx.moveTo(coords[a * 3], coords[a * 3 + 1]);
        ctx.lineTo(coords[b * 3], coords[b * 3 + 1]);
      }
      ctx.stroke();

      // Batch by brightness to avoid rasterizing a separate draw for every node.
      const faint = new Path2D(), bright = new Path2D(), halo = new Path2D();
      for (let i = 0; i < points.length; i++) {
        const [x, , , seed, weight] = points[i];
        const strength = Math.max(0, 1 - Math.abs(x - region) * 0.66) * signal;
        const radius = (0.36 + weight * 0.72 + strength * 0.32) * (1 + coords[i * 3 + 2] * 0.29);
        const px = coords[i * 3], py = coords[i * 3 + 1];
        const path = seed * 0.2 + weight * 0.8 > 0.46 ? bright : faint;
        path.rect(px - radius, py - radius, radius * 2, radius * 2);
        if (weight > 0.69) halo.rect(px - radius * 2.1, py - radius * 2.1, radius * 4.2, radius * 4.2);
      }
      ctx.fillStyle = 'rgba(164, 124, 250, .13)';
      ctx.fill(halo);
      ctx.fillStyle = 'rgba(175, 137, 250, .52)';
      ctx.fill(faint);
      ctx.fillStyle = 'rgba(215, 190, 255, .68)';
      ctx.fill(bright);

      const charging = new Path2D(), fading = new Path2D();
      for (let i = 0; i < pulses.length; i += 2) {
        const [a, b] = pulses[i];
        const phase = (time * 0.19 + points[a][3]) % 1;
        const x = coords[a * 3] + (coords[b * 3] - coords[a * 3]) * phase;
        const y = coords[a * 3 + 1] + (coords[b * 3 + 1] - coords[a * 3 + 1]) * phase;
        const path = phase > 0.2 && phase < 0.8 ? charging : fading;
        path.rect(x - 1.15, y - 1.15, 2.3, 2.3);
      }
      ctx.fillStyle = 'rgba(218, 203, 250, .42)';
      ctx.fill(fading);
      ctx.globalAlpha = signal * 0.66 + 0.28;
      ctx.fillStyle = '#f0ddff';
      ctx.fill(charging);
      ctx.globalAlpha = 1;
    },
  };
}

export function createBrain(container) {
  if (!container?.ownerDocument) throw new TypeError('Pass an element to createBrain.');
  const doc = container.ownerDocument;
  const win = doc.defaultView;
  const reducedMotion = win.matchMedia('(prefers-reduced-motion: reduce)');
  const timeFormat = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' });
  const root = doc.createElement('div');
  root.className = 'cp-brain';
  root.dataset.stage = 'idle';
  root.innerHTML = `
    <div class="cp-brain-stage">
      <div class="cp-brain-visual">
        <canvas class="cp-brain-canvas" aria-hidden="true"></canvas>
        <div class="cp-brain-key"><span aria-hidden="true"></span> WORKFLOW VISUALIZATION</div>
        <button class="cp-brain-motion" type="button" aria-pressed="false">Pause animation</button>
      </div>
      <div class="cp-brain-status">
        <h2 class="cp-brain-title">Live workflow</h2>
        <div class="cp-brain-current" aria-live="polite" aria-atomic="true">
          <p class="cp-brain-label"></p>
          <p class="cp-brain-description"></p>
        </div>
        <h3 class="cp-brain-history-title">Recent activity</h3>
        <ol class="cp-brain-log" aria-label="Recent activity"></ol>
      </div>
    </div>`;
  container.append(root);

  const visual = root.querySelector('.cp-brain-visual');
  const button = root.querySelector('.cp-brain-motion');
  const label = root.querySelector('.cp-brain-label');
  const description = root.querySelector('.cp-brain-description');
  const log = root.querySelector('.cp-brain-log');
  let canvas = root.querySelector('canvas');
  let renderer = null;
  let form = null;
  let current = stages.idle;
  let lastEntry = '';
  let paused = false;
  let onscreen = !win.IntersectionObserver;
  let active = true;
  let frame = 0;
  let width = 0, height = 0, ratio = 1;
  let clock = 0, lastFrame = 0, signal = current.signal, region = current.region;

  function fallback() {
    renderer?.dispose();
    const replacement = canvas.cloneNode();
    canvas.replaceWith(replacement);
    canvas = replacement;
    renderer = canvasRenderer(canvas, form);
    root.classList.toggle('cp-brain-no-canvas', !renderer);
    size();
  }
  function onContextLost(event) {
    event.preventDefault();
    fallback();
    sync();
  }
  function initialize() {
    form = anatomy();
    renderer = gpuRenderer(canvas, form);
    if (renderer) canvas.addEventListener('webglcontextlost', onContextLost, { once: true });
    else fallback();
    size();
  }
  function size() {
    if (!renderer) return;
    width = visual.clientWidth;
    height = visual.clientHeight;
    if (!width || !height) return;
    ratio = Math.min(win.devicePixelRatio || 1, 1.6, Math.sqrt(1_300_000 / (width * height)));
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    if (onscreen) renderer.paint(clock, signal, region, width, height, ratio);
  }
  function tick(now) {
    if (!active || paused || !onscreen || doc.hidden || reducedMotion.matches || !renderer) {
      frame = 0;
      lastFrame = 0;
      return;
    }
    const elapsed = lastFrame ? Math.min((now - lastFrame) / 1000, 0.045) : 0;
    lastFrame = now;
    clock += elapsed;
    const mix = 1 - Math.exp(-elapsed * 7.6);
    signal += (current.signal - signal) * mix;
    region += (current.region - region) * mix;
    if (width && height) renderer.paint(clock, signal, region, width, height, ratio);
    frame = win.requestAnimationFrame(tick);
  }
  function sync() {
    const runs = active && renderer && onscreen && !doc.hidden && !paused && !reducedMotion.matches;
    if (runs && !frame) frame = win.requestAnimationFrame(tick);
    if (!runs && frame) {
      win.cancelAnimationFrame(frame);
      frame = 0;
      lastFrame = 0;
    }
    button.hidden = reducedMotion.matches || root.classList.contains('cp-brain-no-canvas');
    button.textContent = paused ? 'Resume animation' : 'Pause animation';
    button.setAttribute('aria-pressed', String(paused));
  }
  function onToggle() {
    paused = !paused;
    sync();
  }
  function event(stage, detail) {
    if (!active) return;
    const entry = stages[stage];
    if (!Object.hasOwn(stages, stage)) return;
    current = entry;
    root.dataset.stage = stage;
    label.textContent = entry.label;
    description.textContent = typeof detail === 'string' && detail.trim() ? detail.trim() : entry.detail;
    if (stage === 'idle') {
      log.replaceChildren();
      lastEntry = '';
    } else if (lastEntry !== `${stage}${description.textContent}`) {
      const item = doc.createElement('li');
      const time = doc.createElement('time');
      const name = doc.createElement('span');
      const now = new Date();
      name.textContent = entry.label;
      time.dateTime = now.toISOString();
      time.textContent = timeFormat.format(now);
      item.append(name, time);
      log.prepend(item);
      if (log.childElementCount > 4) log.lastElementChild.remove();
      lastEntry = `${stage}${description.textContent}`;
    }
    if (!frame && renderer && width && height && onscreen) {
      signal = current.signal;
      region = current.region;
      renderer.paint(clock, signal, region, width, height, ratio);
    }
  }

  event('idle');
  const intersection = win.IntersectionObserver && new win.IntersectionObserver(entries => {
    onscreen = entries.some(entry => entry.isIntersecting);
    if (onscreen) {
      if (!form) initialize();
      else size();
    }
    sync();
  });
  const resize = win.ResizeObserver && new win.ResizeObserver(size);
  resize?.observe(visual);
  intersection?.observe(visual);
  if (onscreen) {
    initialize();
    sync();
  }
  reducedMotion.addEventListener('change', sync);
  doc.addEventListener('visibilitychange', sync);
  button.addEventListener('click', onToggle);
  return {
    event,
    destroy() {
      active = false;
      sync();
      canvas.removeEventListener('webglcontextlost', onContextLost);
      renderer?.dispose();
      resize?.disconnect();
      intersection?.disconnect();
      reducedMotion.removeEventListener('change', sync);
      doc.removeEventListener('visibilitychange', sync);
      button.removeEventListener('click', onToggle);
      root.remove();
    },
  };
}
