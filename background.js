// Slowly moves the background picture: its diagonal streaks slide past each
// other like ribbons of light. The waves never line up the same way twice,
// so there is no visible loop or jump.
(() => {
  const SPEED = 1.5;      // higher = faster, lower = slower
  const FPS = 30;         // plenty for slow motion, and easier on the battery
  const IMAGE = 'background.jpg';

  const canvas = document.getElementById('bg');
  const gl = canvas.getContext('webgl', { alpha: true, antialias: false });
  if (!gl) return;

  const VERT = `
    attribute vec2 p;
    varying vec2 uv;
    void main() { uv = vec2(p.x, -p.y) * 0.5 + 0.5; gl_Position = vec4(p, 0.0, 1.0); }`;

  const FRAG = `
    precision highp float;
    varying vec2 uv;
    uniform sampler2D img;
    uniform float t;
    uniform float viewAspect;   // canvas width / height
    uniform float imgAspect;    // image width / height
    uniform vec3 pal[6];        // theme colors, in the order listed in themes.js
    uniform float tint;         // 0 = original picture, 1 = fully repainted

    vec3 ramp(vec3 lo, vec3 mid, vec3 hi, float n) {
      return n < 0.5 ? mix(lo, mid, n * 2.0) : mix(mid, hi, n * 2.0 - 1.0);
    }

    // Swap the picture's colors for the theme's, keeping its light and shadow.
    // h is a softened copy of c, used to judge hue without picking up film grain.
    vec3 repaint(vec3 c, vec3 h) {
      float n = clamp((dot(c, vec3(0.299, 0.587, 0.114)) - 0.17) / 0.53, 0.0, 1.0);
      float warm = smoothstep(-0.10, 0.10, h.r - h.b);
      float pink = smoothstep(0.0, 0.22, min(h.r, h.b) - h.g);
      vec3 o = mix(ramp(pal[0], pal[1], pal[2], n), ramp(pal[0], pal[4], pal[5], n), warm);
      return mix(o, pal[3], pink * 0.9);
    }

    // Ease to a stop near the picture's edges, so it never runs out,
    // repeats or mirrors itself.
    float ease(float x) { x = min(x, 4.0); float e = exp(2.0 * x); return (e - 1.0) / (e + 1.0); }
    float hold(float v) {
      float d = v - 0.5, m = abs(d);
      if (m > 0.25) m = 0.25 + 0.245 * ease((m - 0.25) / 0.245);
      return 0.5 + sign(d) * m;
    }

    void main() {
      // Work in units of canvas height so the angle stays true on every phone.
      vec2 q = (uv - 0.5) * vec2(viewAspect, 1.0);

      // Large, slow swells reshape the color areas: they stretch, pinch and bend.
      q.x += 0.070 * sin(q.y * 4.2 + t * 0.21)
           + 0.030 * sin(q.y * 8.5 - t * 0.29 + 2.1);
      q.y += 0.085 * sin(q.x * 5.0 - t * 0.18 + 1.1)
           + 0.035 * sin(q.x * 10.0 + t * 0.26 + 4.0);

      // Axes that follow the picture's streaks.
      vec2 along  = normalize(vec2(0.80, 0.60));
      vec2 across = vec2(-along.y, along.x);
      float a = dot(q, along);
      float b = dot(q, across);

      // Each streak slides along its length at its own pace...
      a += 0.095 * sin(b * 5.0 + t * 0.31)
         + 0.045 * sin(b * 10.0 - t * 0.23 + 1.7)
         + 0.030 * sin(t * 0.17);
      // ...while widening and narrowing sideways.
      b += 0.060 * sin(a * 4.5 - t * 0.27 + 0.6)
         + 0.028 * sin(a * 8.0 + t * 0.19 + 2.9);

      q = along * a + across * b;

      // Fill the canvas like CSS "cover", zoomed in a little to leave room to move.
      float fit = min(1.0, imgAspect / viewAspect);
      vec2 s = q * 0.88 * fit / vec2(imgAspect, 1.0) + 0.5;
      s = vec2(hold(s.x), hold(s.y));
      vec3 c = texture2D(img, s).rgb;
      vec2 d = vec2(0.012 / imgAspect, 0.012);
      vec3 h = 0.125 * (texture2D(img, s + d * vec2( 1.0,  0.4)).rgb + texture2D(img, s + d * vec2(-0.4,  1.0)).rgb
                      + texture2D(img, s + d * vec2(-1.0, -0.4)).rgb + texture2D(img, s + d * vec2( 0.4, -1.0)).rgb
                      + texture2D(img, s + d * vec2( 0.3,  0.4)).rgb + texture2D(img, s + d * vec2(-0.4,  0.3)).rgb
                      + texture2D(img, s + d * vec2(-0.3, -0.4)).rgb + texture2D(img, s + d * vec2( 0.4, -0.3)).rgb);
      gl_FragColor = vec4(mix(c, repaint(c, h), tint), 1.0);
    }`;

  // --- Color themes: changing one fades smoothly from the colors on screen now ---
  const FADE = 0.9;       // seconds
  const toRGB = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255);
  const look = theme => theme.colors
    ? { tint: 1, pal: theme.colors.flatMap(toRGB) }
    : { tint: 0, pal: null };                       // no colors of its own: just fade the tint out
  let shown = { tint: 0, pal: new Array(18).fill(0) }, from = shown, to = shown, fade = 1;

  function setTheme(id, instant) {
    const theme = THEMES.find(t => t.id === id) || THEMES[0];
    const next = look(theme);
    from = shown;
    to = { tint: next.tint, pal: next.pal || from.pal };
    if (from.tint === 0) from = { tint: 0, pal: to.pal };
    fade = instant || calm.matches ? 1 : 0;
    if (fade === 1) { shown = to; draw(); }
    try { localStorage.setItem('momma-theme', theme.id); } catch {}
    return theme.id;
  }

  function stepFade(dt) {
    if (fade >= 1) return;
    fade = Math.min(1, fade + dt / FADE);
    const k = fade * fade * (3 - 2 * fade), mix = (a, b) => a + (b - a) * k;
    shown = { tint: mix(from.tint, to.tint), pal: from.pal.map((v, i) => mix(v, to.pal[i])) };
  }

  let uniforms, imgAspect = 1, ready = false;

  function compile(type, src) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) {
      throw new Error(gl.getShaderInfoLog(s));
    }
    return s;
  }

  const picture = new Image();

  function setup() {
    const prog = gl.createProgram();
    gl.attachShader(prog, compile(gl.VERTEX_SHADER, VERT));
    gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(prog);
    gl.useProgram(prog);

    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const p = gl.getAttribLocation(prog, 'p');
    gl.enableVertexAttribArray(p);
    gl.vertexAttribPointer(p, 2, gl.FLOAT, false, 0, 0);

    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, picture);

    imgAspect = picture.naturalWidth / picture.naturalHeight;
    uniforms = {};
    for (const n of ['t', 'viewAspect', 'imgAspect', 'pal', 'tint']) uniforms[n] = gl.getUniformLocation(prog, n);
    ready = true;
  }

  let time = 0, last = 0, raf = 0;
  const calm = matchMedia('(prefers-reduced-motion: reduce)');

  function draw() {
    if (!ready) return;
    // The picture is soft, so 1.5x is sharp enough and saves work.
    const dpr = Math.min(devicePixelRatio || 1, 1.5);
    const w = Math.max(1, Math.round(canvas.clientWidth * dpr));
    const h = Math.max(1, Math.round(canvas.clientHeight * dpr));
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    gl.viewport(0, 0, w, h);
    gl.uniform1f(uniforms.t, time);
    gl.uniform1f(uniforms.viewAspect, w / h);
    gl.uniform1f(uniforms.imgAspect, imgAspect);
    gl.uniform3fv(uniforms.pal, shown.pal);
    gl.uniform1f(uniforms.tint, shown.tint);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  function frame(now) {
    raf = requestAnimationFrame(frame);
    const dt = (now - last) / 1000;
    if (dt < 1 / FPS - 0.004) return;
    last = now;
    // Cap the step so returning to the app never makes the picture jump.
    time += Math.min(dt, 0.1) * SPEED;
    stepFade(Math.min(dt, 0.1));
    draw();
  }

  function update() {
    cancelAnimationFrame(raf);
    if (!ready) return;
    if (calm.matches) draw();                       // respects iPhone's Reduce Motion
    else if (!document.hidden) { last = performance.now(); raf = requestAnimationFrame(frame); }
  }

  document.addEventListener('visibilitychange', update);
  calm.addEventListener('change', update);
  addEventListener('resize', draw);
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); ready = false; update(); });
  canvas.addEventListener('webglcontextrestored', () => { setup(); update(); });

  let saved = null;
  try { saved = localStorage.getItem('momma-theme'); } catch {}
  window.MommaBackground = { setTheme, current: setTheme(saved, true) };

  picture.onload = () => { setup(); update(); };
  picture.src = IMAGE;
})();
