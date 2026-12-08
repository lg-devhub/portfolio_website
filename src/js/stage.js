/**
 * Real-time procedural WebGL atmospheric background stage
 * Sculpted dark amber/copper vertical silk-fiber canyon + seamless
 * scroll-driven copper fog blur (`uFog`) + subtle analog film grain.
 * Includes a high-craft Canvas2D fallback if WebGL is unavailable.
 */

const VERT_SRC = `
  attribute vec2 aPos;
  varying vec2 vUv;
  void main() {
    vUv = aPos * 0.5 + 0.5;
    gl_Position = vec4(aPos, 0.0, 1.0);
  }
`;

const FRAG_SRC = `
  precision highp float;

  varying vec2 vUv;
  uniform vec2 uRes;
  uniform float uTime;
  uniform float uFog;
  uniform float uScroll;
  uniform vec2 uMouse;

  float hash11(float p) {
    p = fract(p * 0.1031);
    p *= p + 33.33;
    p *= p + p;
    return fract(p);
  }

  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  float noise1(float x) {
    float i = floor(x);
    float f = fract(x);
    float u = f * f * (3.0 - 2.0 * f);
    return mix(hash11(i), hash11(i + 1.0), u);
  }

  float noise2(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
    for (int i = 0; i < 4; i++) {
      v += a * noise2(p);
      p = rot * p * 2.02 + vec2(17.1, 31.7);
      a *= 0.5;
    }
    return v;
  }

  // Multi-scale vertical hair-like silk fiber texture
  float fibers(float xCoord, float yCoord, float t) {
    float wobble = (noise2(vec2(xCoord * 3.2, yCoord * 2.1 + t * 0.08)) - 0.5) * 0.022;
    float x = xCoord + wobble;
    float f1 = noise1(x * 115.0 + yCoord * 0.3);
    float f2 = noise1(x * 290.0 - yCoord * 0.6 + t * 0.12);
    float f3 = noise1(x * 610.0 + yCoord * 1.1);
    float vFade = 0.84 + 0.16 * noise2(vec2(x * 48.0, yCoord * 7.5 - t * 0.15));
    return (f1 * 0.38 + f2 * 0.37 + f3 * 0.25) * vFade;
  }

  // Warm obsidian -> mahogany -> burnt rust -> copper -> deep velvety amber ramp
  vec3 copperRamp(float v) {
    vec3 c0 = vec3(0.024, 0.005, 0.002); // near-black espresso
    vec3 c1 = vec3(0.135, 0.023, 0.005); // deep mahogany
    vec3 c2 = vec3(0.355, 0.078, 0.014); // dark rust
    vec3 c3 = vec3(0.585, 0.175, 0.032); // rich burnt copper
    vec3 c4 = vec3(0.765, 0.285, 0.058); // moody warm amber
    vec3 c5 = vec3(0.860, 0.375, 0.095); // controlled silk highlight

    v = clamp(v, 0.0, 1.0);
    vec3 col = mix(c0, c1, smoothstep(0.0, 0.24, v));
    col = mix(col, c2, smoothstep(0.20, 0.48, v));
    col = mix(col, c3, smoothstep(0.44, 0.74, v));
    col = mix(col, c4, smoothstep(0.70, 0.92, v));
    col = mix(col, c5, smoothstep(0.88, 1.0, v));
    return col;
  }

  // Sharp hero flowing vertical copper fiber canyon
  vec3 evalHero(vec2 uv, float t) {
    // Flip so y=0 is top, y=1 is bottom (easier composition match)
    vec2 p = vec2(uv.x, 1.0 - uv.y);

    // Subtle parallax from pointer & early scroll
    p.x += (uMouse.x - 0.5) * 0.018;
    p.y += (uMouse.y - 0.5) * 0.012 + uScroll * 0.08;

    float aspect = uRes.x / max(uRes.y, 1.0);
    float xScale = mix(0.68, 1.0, clamp((aspect - 0.5) / 1.1, 0.0, 1.0));

    // ---- 1. Upper-left sweeping Antelope Canyon fiber arch ----
    float flowShift = sin(p.y * 2.8 - t * 0.22) * 0.09 + (1.0 - p.y) * (1.0 - p.y) * 0.34;
    float leftCoord = p.x * xScale - flowShift + fbm(vec2(p.x * 2.2, p.y * 2.4 + t * 0.06)) * 0.11;
    float leftStrand = fibers(leftCoord, p.y * 1.1, t);

    // Concentric canyon wall illumination strongest at upper-left corner, curving down left half
    float archDist = length(vec2((p.x - 0.04) * 1.35, (p.y - 0.05) * 0.92));
    float archGlow = exp(-archDist * 2.55);
    float archRibs = 0.5 + 0.5 * sin(leftCoord * 36.0 + fbm(p * 3.5 + t * 0.04) * 2.6);
    float leftCurtainMask = smoothstep(0.66, 0.02, p.x + p.y * 0.16 - sin(p.y * 3.6) * 0.06);
    float leftValley = smoothstep(0.38, 0.0, p.x) * smoothstep(0.0, 0.58, p.y) * smoothstep(0.95, 0.35, p.y);

    float upperFibers = fibers(p.x * xScale * 1.08, p.y, t * 0.6);
    float val = upperFibers * 0.14; // faint vertical threads in dark top-right void

    // Add sculpted upper-left glowing amber ridges
    val += leftCurtainMask * (0.18 + 0.38 * leftStrand) * (0.35 + 0.65 * archRibs);
    val += archGlow * (0.34 + 0.52 * leftStrand) * (0.62 + 0.38 * archRibs);
    val += leftValley * leftStrand * 0.22;

    // Dark diagonal velvety center canyon trough (carves crisp contrast behind H1 + center cube)
    float troughY = 0.44 + 0.14 * sin(p.x * 4.2 + 0.6) - p.x * 0.16;
    float trough = exp(-pow((p.y - troughY) * 3.3, 2.0)) * smoothstep(0.08, 0.48, p.x) * smoothstep(0.98, 0.48, p.x);
    val *= (1.0 - trough * 0.82);

    // Dark right-top velvet sky
    float topRightVoid = smoothstep(0.35, 0.62, p.x) * smoothstep(0.48, 0.08, p.y);
    val *= (1.0 - topRightVoid * 0.72);
    val += topRightVoid * upperFibers * 0.09;

    // ---- 2. Dramatic lower-right sculpted fiber dune wave ----
    float wavePhase = t * 0.18;
    float crest =
      0.81
      - 0.24 * smoothstep(0.30, 0.56, p.x)
      + 0.055 * sin(p.x * 9.5 + 0.8 + wavePhase)
      - 0.245 * smoothstep(0.60, 0.87, p.x)
      + 0.065 * smoothstep(0.87, 1.06, p.x)
      - 0.045 * fbm(vec2(p.x * 3.8 + wavePhase * 0.15, 1.2));

    // Secondary foreground fold across lower center-right
    float fold2 =
      0.72
      - 0.14 * smoothstep(0.45, 0.72, p.x)
      + 0.06 * sin(p.x * 11.2 - 1.2 - wavePhase * 0.8)
      - 0.09 * smoothstep(0.76, 0.96, p.x)
      + 0.035 * fbm(vec2(p.x * 5.0, 2.7 + wavePhase * 0.1));

    // Distance below crest
    float dCrest = p.y - crest;
    float inDune = smoothstep(-0.014, 0.025, dCrest);

    // Curved diagonal strands wrapping over the velvety dune crest
    float duneSlope = sin((p.x - 0.72) * 5.5) * 0.14 + fbm(vec2(p.x * 4.5, p.y * 3.2 - t * 0.05)) * 0.12;
    float curlX = p.x * xScale + smoothstep(0.28, 0.0, max(dCrest, 0.0)) * duneSlope;
    float duneStrand = fibers(curlX * 1.15, p.y * 1.3, t * 1.1);
    float fallStrand = fibers(p.x * xScale * 1.32, p.y * 0.85, t * 0.9);

    // Velvety rim lighting along the crest ridge
    float crestRim = exp(-pow(max(dCrest, 0.0) * 6.8, 1.25)) * smoothstep(0.32, 0.54, p.x);
    float crestPeak = smoothstep(0.58, 0.86, p.x) * exp(-pow(max(dCrest - 0.03, 0.0) * 4.4, 2.0));
    float midShoulder = exp(-pow((p.y - fold2) * 10.5, 2.0)) * smoothstep(0.40, 0.62, p.x) * smoothstep(0.95, 0.66, p.x);
    float creaseShadow = exp(-pow((p.y - (fold2 - 0.05)) * 14.0, 2.0)) * smoothstep(0.46, 0.72, p.x);

    float duneVal = 0.22 + 0.42 * mix(duneStrand, fallStrand, smoothstep(0.05, 0.28, dCrest));
    duneVal += crestRim * (0.28 + 0.36 * duneStrand);
    duneVal += crestPeak * (0.24 + 0.28 * duneStrand);
    duneVal += midShoulder * (0.26 + 0.26 * duneStrand);
    duneVal *= (1.0 - creaseShadow * 0.52);

    // Subtle secondary lower-left rising curtain shadow
    float leftBottomCrest = 0.76 + 0.04 * sin(p.x * 8.0 + t * 0.16) + 0.06 * p.x;
    float inLeftBot = smoothstep(leftBottomCrest - 0.03, leftBottomCrest + 0.05, p.y) * smoothstep(0.52, 0.06, p.x);
    float leftBotVal = (0.28 + 0.42 * fallStrand) * (0.78 + 0.22 * sin(p.x * 22.0));

    // Lower straight vertical falling silk shadows
    float curtainDrop = smoothstep(0.68, 0.96, p.y);
    float deepSlits = smoothstep(0.28, 0.78, noise1(p.x * 165.0 + sin(p.y * 2.0) * 0.15));
    duneVal = mix(duneVal, duneVal * (0.36 + 0.78 * deepSlits), curtainDrop * 0.72);

    // Blend sculpted foreground dune cleanly over upper canyon
    val = mix(val, max(val * 0.45, leftBotVal), inLeftBot * 0.85);
    val = mix(val, duneVal, inDune);

    // ---- 3. Bottom glowing vertical ember-streak equalizer fringe ----
    float spikeH =
      0.06
      + 0.11 * hash11(floor(p.x * 240.0)) * noise1(p.x * 16.0 + t * 0.25)
      + 0.065 * pow(noise1(p.x * 92.0 - t * 0.35), 2.0);
    float spikeMask = smoothstep(1.0 - spikeH - 0.015, 1.0 - spikeH + 0.015, p.y);
    float botGlow = smoothstep(0.84, 1.0, p.y);
    float emberSlit = 0.32 + 0.68 * noise1(p.x * 320.0);

    vec3 col = copperRamp(val);
    vec3 emberCol = vec3(0.62, 0.145, 0.032) * (0.65 + 0.55 * emberSlit);
    col = mix(col, max(col, emberCol), spikeMask * 0.58 * (0.55 + 0.45 * botGlow));

    // Gentle edge vignette to anchor readability
    float vig = 1.0 - 0.18 * dot(uv - 0.5, uv - 0.5) * 2.0;
    col *= vig;
    return col;
  }

  // Deeply blurred warm atmospheric copper fog stage (used when scrolling into #problem)
  vec3 evalFog(vec2 uv, float t) {
    vec2 p = vec2(uv.x, 1.0 - uv.y);
    float drift = uScroll * 0.24;

    float n1 = fbm(vec2(p.x * 1.45, p.y * 1.25 + drift) + vec2(t * 0.018, -t * 0.012));
    float n2 = fbm(vec2(p.x * 2.1 - 1.4, p.y * 1.6 + drift * 0.7) + vec2(-t * 0.014, t * 0.016));

    // Sculpted moody warm patches around dark espresso center (matches busybox #problem)
    float patchLeft = exp(-length((p - vec2(0.06, fract(0.56 - drift * 0.25))) * vec2(2.6, 1.5)) * 1.75);
    float patchRight = exp(-length((p - vec2(0.92, fract(0.54 - drift * 0.18))) * vec2(2.4, 1.75)) * 1.85);
    float patchLowLeft = exp(-length((p - vec2(0.32, 0.88)) * vec2(2.1, 2.0)) * 1.75);
    float patchTopMid = exp(-length((p - vec2(0.52, 0.08)) * vec2(1.4, 2.3)) * 1.9);

    // Subtle soft vertical silk sheen remaining inside blur
    float softStreak = 0.92 + 0.08 * noise1(p.x * 38.0 + n1 * 1.2);

    float energy =
      0.16
      + patchLeft * (0.44 + 0.2 * n1)
      + patchRight * (0.54 + 0.22 * n2)
      + patchLowLeft * (0.38 + 0.18 * n1)
      + patchTopMid * 0.16
      + n1 * 0.14;

    // Keep upper-center moody dark diagonal slash behind header copy
    float darkCenter = exp(-length((p - vec2(0.45, 0.42)) * vec2(1.75, 2.45)) * 2.2);
    energy *= (1.0 - darkCenter * 0.62);
    energy *= softStreak;

    return copperRamp(energy * 0.82);
  }

  void main() {
    float t = uTime;
    float f = smoothstep(0.0, 1.0, uFog);

    // Branch so we skip evaluating unused heavy FBM pipelines (cuts GPU load in half!)
    vec3 col;
    if (f <= 0.004) {
      col = evalHero(vUv, t);
    } else if (f >= 0.996) {
      col = evalFog(vUv, t);
    } else {
      col = mix(evalHero(vUv, t), evalFog(vUv, t), f);
    }

    // Subtle animated 35mm film grain
    float grain = (hash21(gl_FragCoord.xy + fract(t * 17.3) * 200.0) - 0.5) * 0.04;
    col += grain;

    gl_FragColor = vec4(max(col, 0.0), 1.0);
  }
`;

export function initStage() {
  const stageEl = document.getElementById('stage');
  const canvas = document.getElementById('stage-canvas');
  if (!stageEl || !canvas) return { setState: () => {} };

  const state = {
    fog: 0,
    targetFog: 0,
    scroll: 0,
    targetScroll: 0,
    mouseX: 0.5,
    mouseY: 0.5,
    targetMouseX: 0.5,
    targetMouseY: 0.5,
    hidden: false,
  };

  window.addEventListener(
    'pointermove',
    (e) => {
      state.targetMouseX = e.clientX / Math.max(window.innerWidth, 1);
      state.targetMouseY = e.clientY / Math.max(window.innerHeight, 1);
    },
    { passive: true }
  );

  const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Try WebGL first
  const gl =
    canvas.getContext('webgl', { alpha: false, antialias: false, depth: false, preserveDrawingBuffer: false }) ||
    canvas.getContext('experimental-webgl');

  if (gl) {
    const compile = (type, src) => {
      const sh = gl.createShader(type);
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
        console.warn('Stage shader compile error:', gl.getShaderInfoLog(sh));
        gl.deleteShader(sh);
        return null;
      }
      return sh;
    };

    const vs = compile(gl.VERTEX_SHADER, VERT_SRC);
    const fs = compile(gl.FRAGMENT_SHADER, FRAG_SRC);

    if (vs && fs) {
      const prog = gl.createProgram();
      gl.attachShader(prog, vs);
      gl.attachShader(prog, fs);
      gl.linkProgram(prog);

      if (gl.getProgramParameter(prog, gl.LINK_STATUS)) {
        gl.useProgram(prog);

        const buf = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, buf);
        gl.bufferData(
          gl.ARRAY_BUFFER,
          new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
          gl.STATIC_DRAW
        );
        const locPos = gl.getAttribLocation(prog, 'aPos');
        gl.enableVertexAttribArray(locPos);
        gl.vertexAttribPointer(locPos, 2, gl.FLOAT, false, 0, 0);

        const uRes = gl.getUniformLocation(prog, 'uRes');
        const uTime = gl.getUniformLocation(prog, 'uTime');
        const uFog = gl.getUniformLocation(prog, 'uFog');
        const uScroll = gl.getUniformLocation(prog, 'uScroll');
        const uMouse = gl.getUniformLocation(prog, 'uMouse');

        const resize = () => {
          // Soft atmospheric background looks crisp at <= 1.0 DPR while cutting pixel shader work by >55% on HiDPI screens
          const dpr = Math.min(window.devicePixelRatio || 1, 1);
          const w = Math.max(1, Math.floor(window.innerWidth * dpr));
          const h = Math.max(1, Math.floor(window.innerHeight * dpr));
          if (canvas.width !== w || canvas.height !== h) {
            canvas.width = w;
            canvas.height = h;
            gl.viewport(0, 0, w, h);
          }
        };

        resize();
        window.addEventListener('resize', resize, { passive: true });

        stageEl.classList.add('is-ready');
        const start = performance.now();

        const render = (now) => {
          requestAnimationFrame(render);
          if (state.hidden) return;

          state.fog += (state.targetFog - state.fog) * 0.1;
          state.scroll += (state.targetScroll - state.scroll) * 0.1;
          state.mouseX += (state.targetMouseX - state.mouseX) * 0.05;
          state.mouseY += (state.targetMouseY - state.mouseY) * 0.05;

          const t = prefersReduced ? 0 : (now - start) * 0.001;
          gl.uniform2f(uRes, canvas.width, canvas.height);
          gl.uniform1f(uTime, t);
          gl.uniform1f(uFog, state.fog);
          gl.uniform1f(uScroll, state.scroll);
          gl.uniform2f(uMouse, state.mouseX, state.mouseY);
          gl.drawArrays(gl.TRIANGLES, 0, 6);
        };

        requestAnimationFrame(render);

        return {
          setState({ fog, scroll, hidden }) {
            if (typeof fog === 'number') state.targetFog = fog;
            if (typeof scroll === 'number') state.targetScroll = scroll;
            if (typeof hidden === 'boolean') state.hidden = hidden;
          },
        };
      }
    }
  }

  // High-craft Canvas2D fallback if WebGL fails
  const ctx = canvas.getContext('2d');
  if (!ctx) return { setState: () => {} };

  const drawFallback = () => {
    const w = (canvas.width = window.innerWidth);
    const h = (canvas.height = window.innerHeight);

    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#0a0201');
    bg.addColorStop(0.55, '#190502');
    bg.addColorStop(1, '#3b1105');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Upper-left copper glow
    const g1 = ctx.createRadialGradient(w * 0.06, h * 0.08, 10, w * 0.12, h * 0.25, w * 0.55);
    g1.addColorStop(0, 'rgba(225, 98, 28, 0.82)');
    g1.addColorStop(0.45, 'rgba(130, 34, 8, 0.45)');
    g1.addColorStop(1, 'rgba(12, 3, 1, 0)');
    ctx.fillStyle = g1;
    ctx.fillRect(0, 0, w, h);

    // Lower-right copper wave glow
    const g2 = ctx.createRadialGradient(w * 0.86, h * 0.56, 20, w * 0.78, h * 0.72, w * 0.56);
    g2.addColorStop(0, 'rgba(235, 110, 32, 0.85)');
    g2.addColorStop(0.45, 'rgba(155, 42, 10, 0.48)');
    g2.addColorStop(1, 'rgba(12, 3, 1, 0)');
    ctx.fillStyle = g2;
    ctx.fillRect(0, 0, w, h);

    // Vertical silk striations
    if (state.fog < 0.7) {
      ctx.save();
      ctx.globalAlpha = (1 - state.fog) * 0.22;
      for (let x = 0; x < w; x += 3) {
        const lum = Math.sin(x * 0.07) * 0.5 + 0.5;
        ctx.fillStyle = lum > 0.5 ? '#df661c' : '#080100';
        ctx.fillRect(x, 0, 1.2, h);
      }
      ctx.restore();
    }
  };

  drawFallback();
  stageEl.classList.add('is-ready');
  window.addEventListener('resize', drawFallback, { passive: true });

  return {
    setState({ fog }) {
      if (typeof fog === 'number' && Math.abs(fog - state.fog) > 0.04) {
        state.fog = fog;
        drawFallback();
      }
    },
  };
}
