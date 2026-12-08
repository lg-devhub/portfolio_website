import Lenis from 'lenis';

const SCRAMBLE_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789*/-+';

function attachScramble(el) {
  const target = el.querySelector('[data-scramble-text]') || el;
  const original = target.textContent;
  let rafId = null;

  el.addEventListener('mouseenter', () => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (rafId) cancelAnimationFrame(rafId);

    const start = performance.now();
    const duration = 360;

    const tick = (now) => {
      const progress = Math.min((now - start) / duration, 1);
      const revealed = Math.floor(progress * original.length);
      let out = '';
      for (let i = 0; i < original.length; i++) {
        const ch = original[i];
        if (ch === ' ' || ch === ',' || ch === '*') {
          out += ch;
        } else if (i < revealed) {
          out += ch;
        } else {
          out += SCRAMBLE_CHARS[Math.floor(Math.random() * SCRAMBLE_CHARS.length)];
        }
      }
      target.textContent = out;
      if (progress < 1) {
        rafId = requestAnimationFrame(tick);
      } else {
        target.textContent = original;
        rafId = null;
      }
    };

    rafId = requestAnimationFrame(tick);
  });

  el.addEventListener('mouseleave', () => {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    target.textContent = original;
  });
}

function initCustomCursor() {
  const cursor = document.getElementById('cursor');
  if (!cursor) return;
  const isTouch =
    window.matchMedia('(hover: none)').matches ||
    window.matchMedia('(pointer: coarse)').matches;
  if (isTouch) return;

  document.documentElement.classList.add('has-cursor');

  let mx = window.innerWidth / 2;
  let my = window.innerHeight / 2;
  let cx = mx;
  let cy = my;
  let visible = false;

  const interactiveSelector =
    'a, button, .srow, .bcard, .hub-tag, input, textarea, [role="button"]';

  window.addEventListener(
    'pointermove',
    (e) => {
      mx = e.clientX;
      my = e.clientY;
      if (!visible) {
        visible = true;
        cx = mx;
        cy = my;
        cursor.classList.add('is-visible');
      }
      const isLink = Boolean(e.target && e.target.closest(interactiveSelector));
      cursor.classList.toggle('is-link', isLink);
    },
    { passive: true }
  );

  document.addEventListener('pointerleave', () => {
    visible = false;
    cursor.classList.remove('is-visible');
  });

  const loop = () => {
    cx += (mx - cx) * 0.22;
    cy += (my - cy) * 0.22;
    cursor.style.transform = `translate3d(${cx}px, ${cy}px, 0)`;
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}

/**
 * High-resolution peaked vertical tick-mark scrubbing ruler (Process section)
 * Replicates the signature bell-shaped vertical ruler mask with glowing center needle
 */
function createProcessRuler(canvas) {
  if (!canvas) return { draw: () => {} };
  const ctx = canvas.getContext('2d');
  if (!ctx) return { draw: () => {} };

  let width = 0;
  let height = 0;
  let dpr = 1;

  const resize = () => {
    const rect = canvas.getBoundingClientRect();
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = Math.max(rect.width, 1);
    height = Math.max(rect.height, 1);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };

  resize();
  window.addEventListener('resize', resize, { passive: true });

  // 5 steps => indices 0..4, spaced by 10 minor ticks each
  const STEP_TICKS = 10;
  const TOTAL_STEPS = 5;
  const TICK_SPACING = 66; // desktop generous spacing matching screenshot

  const draw = (stepFloat) => {
    if (!width || !height) return;
    ctx.clearRect(0, 0, width, height);

    const cx = width * 0.5;
    const spacing = width < 640 ? 40 : TICK_SPACING;
    const maxTickH = height * 0.92;
    const activeTickIndex = stepFloat * STEP_TICKS;

    const minI = -14;
    const maxI = (TOTAL_STEPS - 1) * STEP_TICKS + 14;

    for (let i = minI; i <= maxI; i++) {
      const dx = (i - activeTickIndex) * spacing;
      const x = cx + dx;
      if (x < -10 || x > width + 10) continue;

      // Normalized distance from center [0..1]
      const nd = Math.abs(dx) / Math.max(width * 0.48, 220);
      if (nd > 1.08) continue;

      const isMajor = i >= 0 && i <= (TOTAL_STEPS - 1) * STEP_TICKS && i % STEP_TICKS === 0;

      // Triangular / Gaussian peaked height envelope
      const envelope = Math.max(0.06, Math.pow(1 - Math.min(nd, 1), 1.65));
      const proximityCenter = Math.exp(-Math.pow(dx / (spacing * 1.15), 2));

      const tickH = maxTickH * (isMajor ? Math.min(1, envelope * 1.14) : envelope * 0.88);
      const topY = height - tickH;

      const baseAlpha = isMajor ? 0.55 : 0.22;
      const alpha = Math.min(
        0.96,
        (baseAlpha + proximityCenter * (isMajor ? 0.42 : 0.25)) * Math.pow(1 - Math.min(nd, 1), 0.7)
      );

      const grad = ctx.createLinearGradient(x, topY, x, height);
      grad.addColorStop(0, `rgba(242, 227, 224, ${alpha})`);
      grad.addColorStop(0.55, `rgba(242, 227, 224, ${alpha * 0.42})`);
      grad.addColorStop(1, `rgba(242, 227, 224, 0.04)`);

      ctx.strokeStyle = grad;
      ctx.lineWidth = isMajor ? 1.5 : 1;
      ctx.beginPath();
      ctx.moveTo(Math.round(x) + 0.5, topY);
      ctx.lineTo(Math.round(x) + 0.5, height);
      ctx.stroke();

      // Subtle glowing needle highlight when a major tick aligns at center
      if (isMajor && proximityCenter > 0.5) {
        ctx.strokeStyle = `rgba(255, 240, 236, ${(proximityCenter - 0.5) * 0.9})`;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(Math.round(x) + 0.5, topY);
        ctx.lineTo(Math.round(x) + 0.5, topY + tickH * 0.45);
        ctx.stroke();
      }
    }
  };

  return { draw, resize };
}

function createSoftReverbImpulse(ctx, duration = 1.85, decay = 2.6) {
  const rate = ctx.sampleRate;
  const len = Math.floor(rate * duration);
  const impulse = ctx.createBuffer(2, len, rate);
  for (let ch = 0; ch < 2; ch++) {
    const data = impulse.getChannelData(ch);
    let lp = 0;
    for (let i = 0; i < len; i++) {
      const env = Math.pow(1 - i / len, decay);
      // Warm low-passed tail for silky, non-harsh ASMR room ambience
      const white = Math.random() * 2 - 1;
      lp = lp * 0.78 + white * 0.22;
      data[i] = lp * env;
    }
  }
  return impulse;
}

function createPinkNoiseBuffer(ctx, duration = 2.0) {
  const rate = ctx.sampleRate;
  const len = Math.floor(rate * duration);
  const buf = ctx.createBuffer(2, len, rate);
  for (let ch = 0; ch < 2; ch++) {
    const out = buf.getChannelData(ch);
    // Paul Kellet refined pink-noise filter (velvety, zero harsh treble hiss)
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      out[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.06;
      b6 = white * 0.115926;
    }
  }
  return buf;
}

function playEntryChime() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    // Master output + soft warm low-pass shelf + subtle room reverb bus
    const master = ctx.createGain();
    master.gain.setValueAtTime(0.9, now);

    const warmth = ctx.createBiquadFilter();
    warmth.type = 'lowpass';
    warmth.frequency.setValueAtTime(4200, now);
    warmth.Q.setValueAtTime(0.4, now);

    master.connect(warmth);
    warmth.connect(ctx.destination);

    const convolver = ctx.createConvolver();
    convolver.buffer = createSoftReverbImpulse(ctx, 1.9, 2.5);
    const wetGain = ctx.createGain();
    wetGain.gain.setValueAtTime(0.42, now);
    convolver.connect(wetGain);
    wetGain.connect(master);

    const makePan = (value) => {
      if (typeof ctx.createStereoPanner === 'function') {
        const p = ctx.createStereoPanner();
        p.pan.setValueAtTime(value, now);
        return p;
      }
      const fallback = ctx.createGain();
      return fallback;
    };

    // 1) Tactile ASMR "thock" — soft fingertip tap on frosted glass/wood (0ms -> 60ms)
    const tapOsc = ctx.createOscillator();
    tapOsc.type = 'sine';
    tapOsc.frequency.setValueAtTime(195, now);
    tapOsc.frequency.exponentialRampToValueAtTime(66, now + 0.052);
    const tapGain = ctx.createGain();
    tapGain.gain.setValueAtTime(0.0001, now);
    tapGain.gain.linearRampToValueAtTime(0.24, now + 0.004);
    tapGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.068);
    tapOsc.connect(tapGain);
    tapGain.connect(master);
    tapOsc.start(now);
    tapOsc.stop(now + 0.08);

    // Delicate wooden/glass contact click transient
    const clickBuf = createPinkNoiseBuffer(ctx, 0.05);
    const clickSrc = ctx.createBufferSource();
    clickSrc.buffer = clickBuf;
    const clickFilter = ctx.createBiquadFilter();
    clickFilter.type = 'bandpass';
    clickFilter.frequency.setValueAtTime(1650, now);
    clickFilter.frequency.exponentialRampToValueAtTime(520, now + 0.032);
    clickFilter.Q.setValueAtTime(1.8, now);
    const clickGain = ctx.createGain();
    clickGain.gain.setValueAtTime(0.0001, now);
    clickGain.gain.linearRampToValueAtTime(0.22, now + 0.0025);
    clickGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.038);
    clickSrc.connect(clickFilter);
    clickFilter.connect(clickGain);
    clickGain.connect(master);
    clickGain.connect(convolver);
    clickSrc.start(now);
    clickSrc.stop(now + 0.045);

    // 2) Stereo frosted-crystal droplets — clean delicate harmonics (D5, A5, E6)
    const droplets = [
      { freq: 587.33, delay: 0.016, dur: 1.05, gain: 0.072, pan: -0.22 },
      { freq: 880.0,  delay: 0.095, dur: 1.15, gain: 0.048, pan: 0.24 },
      { freq: 1318.5, delay: 0.19,  dur: 0.95, gain: 0.02,  pan: -0.1 },
    ];
    droplets.forEach(({ freq, delay, dur, gain, pan }) => {
      const t0 = now + delay;
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq * 0.996, t0);
      osc.frequency.exponentialRampToValueAtTime(freq, t0 + 0.04);

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(gain, t0 + 0.014);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

      const pNode = makePan(pan);
      osc.connect(g);
      g.connect(pNode);
      pNode.connect(master);
      pNode.connect(convolver);
      osc.start(t0);
      osc.stop(t0 + dur + 0.05);
    });

    // 3) Velvety stereo pink-noise silk brush / air whisper during the dive (40ms -> 2.0s)
    const pinkBuf = createPinkNoiseBuffer(ctx, 2.05);
    const breeze = ctx.createBufferSource();
    breeze.buffer = pinkBuf;

    const breezeFilter = ctx.createBiquadFilter();
    breezeFilter.type = 'bandpass';
    breezeFilter.Q.setValueAtTime(0.95, now);
    breezeFilter.frequency.setValueAtTime(220, now + 0.03);
    breezeFilter.frequency.exponentialRampToValueAtTime(640, now + 0.72);
    breezeFilter.frequency.exponentialRampToValueAtTime(175, now + 1.98);

    const breezeGain = ctx.createGain();
    breezeGain.gain.setValueAtTime(0.0001, now + 0.03);
    breezeGain.gain.exponentialRampToValueAtTime(0.11, now + 0.56);
    breezeGain.gain.exponentialRampToValueAtTime(0.0001, now + 2.02);

    breeze.connect(breezeFilter);
    breezeFilter.connect(breezeGain);
    breezeGain.connect(master);
    breezeGain.connect(convolver);
    breeze.start(now + 0.03);
    breeze.stop(now + 2.06);

    // 4) Warm subtle felt-pad exhale on arrival inside the site (D3, A3, F#4)
    const padNotes = [
      { freq: 146.83, gain: 0.048, pan: -0.14 },
      { freq: 220.0,  gain: 0.032, pan: 0.14 },
      { freq: 369.99, gain: 0.018, pan: 0 },
    ];
    padNotes.forEach(({ freq, gain, pan }, i) => {
      const t0 = now + 0.18 + i * 0.06;
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t0);
      osc.detune.setValueAtTime(i === 1 ? 3 : i === 2 ? -3 : 0, t0);

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(gain, t0 + 0.52);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 2.15);

      const pNode = makePan(pan);
      osc.connect(g);
      g.connect(pNode);
      pNode.connect(convolver);
      pNode.connect(master);
      osc.start(t0);
      osc.stop(t0 + 2.22);
    });

    window.setTimeout(() => {
      ctx.close().catch(() => {});
    }, 3100);
  } catch {
    // Web Audio unavailable — harmless
  }
}

export function initAnimations(stage) {
  const html = document.documentElement;
  const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Garante abertura no topo travado na caixa LG (inclusive após F5)
  if ('scrollRestoration' in window.history) {
    window.history.scrollRestoration = 'manual';
  }
  window.scrollTo(0, 0);

  let siteEntered = false;
  let triggerVideoAudioUnlock = null;

  // 1. Preloader dismissal rápido (revela a caixa LG aguardando o clique)
  const preloader = document.getElementById('preloader');
  window.setTimeout(() => {
    if (preloader) preloader.classList.add('is-done');
  }, prefersReduced ? 0 : 280);

  // 2. Lenis smooth scroll (inicia travado até o clique na caixa LG)
  const lenis = new Lenis({
    duration: 1.15,
    easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
    smoothWheel: !prefersReduced,
    touchMultiplier: 1.4,
  });
  lenis.stop();

  const heroCubeBtn = document.getElementById('hero-cube-btn');
  const enterSite = () => {
    if (siteEntered) return;
    siteEntered = true;

    // 1) Destrava áudio do vídeo do Minecraft SINCRONAMENTE dentro do clique!
    if (typeof triggerVideoAudioUnlock === 'function') {
      triggerVideoAudioUnlock();
    }

    // 2) Micro-pulso sonoro elegante confirmando áudio ativo
    if (!prefersReduced) {
      playEntryChime();
    }

    // 3) Dispara coreografia: onda de choque, giro da caixa, mira cortando a tela e fibras WebGL ficando nítidas
    html.classList.remove('is-locked');
    html.classList.add('is-entering');

    if (heroCubeBtn) {
      heroCubeBtn.setAttribute('tabindex', '-1');
      heroCubeBtn.setAttribute('aria-hidden', 'true');
      heroCubeBtn.blur();
    }

    // Cristaliza o shader WebGL (de aura enevoada -> fibras de cobre super nítidas)
    stage.setState({ fog: 0, scroll: 0, hidden: false });

    // Revela título H1 e eyebrow com máscara horizontal na chegada calma dentro da caixa
    window.setTimeout(() => {
      document.querySelectorAll('.hero .reveal-line').forEach((el) => el.classList.add('is-revealed'));
    }, prefersReduced ? 0 : 1180);

    // Finaliza mergulho suave e libera scroll completo
    window.setTimeout(() => {
      html.classList.remove('is-entering');
      html.classList.add('is-entered');
      window.scrollTo(0, 0);
      lenis.start();
      updateScroll();
    }, prefersReduced ? 60 : 2420);
  };

  heroCubeBtn?.addEventListener('click', enterSite);

  // Impede rolagem via barra/teclado enquanto estiver travado na caixa LG
  window.addEventListener(
    'keydown',
    (e) => {
      if (siteEntered) return;
      if (['Space', 'PageDown', 'PageUp', 'ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.code)) {
        if (document.activeElement === heroCubeBtn && e.code === 'Space') {
          e.preventDefault();
          enterSite();
          return;
        }
        e.preventDefault();
      }
    },
    { passive: false }
  );

  function raf(time) {
    lenis.raf(time);
    requestAnimationFrame(raf);
  }
  requestAnimationFrame(raf);

  // Smooth anchor links
  const scrollToTarget = (selector) => {
    const el = document.querySelector(selector);
    if (!el) return;
    closeMenu();
    lenis.scrollTo(el, { offset: 0, duration: 1.25 });
  };

  document.querySelectorAll('a[href^="#"]').forEach((link) => {
    const href = link.getAttribute('href');
    if (!href || href === '#') return;
    link.addEventListener('click', (e) => {
      e.preventDefault();
      scrollToTarget(href);
    });
  });

  // 3. Dropdown menu toggle
  const burger = document.getElementById('burger-btn');
  const menu = document.getElementById('menu');
  const menuClose = document.getElementById('menu-close');

  const openMenu = () => {
    if (!menu) return;
    menu.classList.add('is-open');
    html.classList.add('is-menu-open');
    burger?.setAttribute('aria-expanded', 'true');
  };

  const closeMenu = () => {
    if (!menu) return;
    menu.classList.remove('is-open');
    html.classList.remove('is-menu-open');
    burger?.setAttribute('aria-expanded', 'false');
  };

  burger?.addEventListener('click', (e) => {
    e.stopPropagation();
    if (menu?.classList.contains('is-open')) closeMenu();
    else openMenu();
  });

  menuClose?.addEventListener('click', closeMenu);

  document.addEventListener('click', (e) => {
    if (
      menu?.classList.contains('is-open') &&
      !menu.contains(e.target) &&
      !burger?.contains(e.target)
    ) {
      closeMenu();
    }
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closeMenu();
      closeModal();
    }
  });

  // 4. Text Scramble on navigation, CTA buttons & footer links
  document.querySelectorAll('[data-scramble]').forEach(attachScramble);

  // 5. Reveal line-mask animations on intersection
  const revealObserver = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-revealed');
          revealObserver.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.2, rootMargin: '0px 0px -6% 0px' }
  );

  document.querySelectorAll('[data-reveal]').forEach((el) => revealObserver.observe(el));

  // 6. Card 01 form pill subtle cycling animation
  const pills = Array.from(document.querySelectorAll('.pcard__fields .field-pill'));
  if (pills.length) {
    let pillIdx = 0;
    window.setInterval(() => {
      pills.forEach((p, i) => p.classList.toggle('is-lit', i === pillIdx));
      pillIdx = (pillIdx + 1) % pills.length;
    }, 1400);
  }

  // 7. Solutions 5-row manual hover/click selection + scroll tracking
  const srows = Array.from(document.querySelectorAll('.srow'));
  let manualSrowLock = false;
  let manualLockTimer = null;

  const setActiveSrow = (index) => {
    srows.forEach((row, i) => row.classList.toggle('is-active', i === index));
  };

  srows.forEach((row, idx) => {
    row.addEventListener('mouseenter', () => {
      manualSrowLock = true;
      clearTimeout(manualLockTimer);
      setActiveSrow(idx);
    });
    row.addEventListener('mouseleave', () => {
      manualLockTimer = window.setTimeout(() => {
        manualSrowLock = false;
      }, 280);
    });
    row.addEventListener('click', (e) => {
      if (e.target.closest('[data-open-modal]')) return;
      setActiveSrow(idx);
    });
  });

  // 8. Build Accordion + Right 4-state Nested Cube Stage
  const baccItems = Array.from(document.querySelectorAll('.bacc__item'));
  const billStage = document.getElementById('bill-stage');
  const billFxLayers = Array.from(document.querySelectorAll('.bill__fx'));

  const setBuildState = (idx) => {
    baccItems.forEach((item, i) => {
      const open = i === idx;
      item.classList.toggle('is-open', open);
      const btn = item.querySelector('.bacc__btn');
      btn?.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
    if (billStage) billStage.dataset.state = String(idx);
    billFxLayers.forEach((fx, i) => fx.classList.toggle('is-active', i === idx));
  };

  baccItems.forEach((item, idx) => {
    const btn = item.querySelector('.bacc__btn');
    btn?.addEventListener('click', () => setBuildState(idx));
  });

  // 9. Process Ruler & Step jump buttons
  const procSection = document.getElementById('proc-track');
  const procIntroTitle = document.getElementById('proc-intro-title');
  const procLabel = document.getElementById('proc-label');
  const procSteps = Array.from(document.querySelectorAll('.pstep'));
  const procDotsWrap = document.getElementById('proc-dots');
  const procDotBtns = Array.from(document.querySelectorAll('.proc__dot-btn'));
  const ptlWrap = document.getElementById('ptl-wrap');
  const ruler = createProcessRuler(document.getElementById('ptl-canvas'));

  procDotBtns.forEach((btn, idx) => {
    btn.addEventListener('click', () => {
      if (!procSection) return;
      const top = procSection.getBoundingClientRect().top + window.scrollY;
      const scrollable = Math.max(procSection.offsetHeight - window.innerHeight, 1);
      // Map step idx 0..4 to timeline progress [0.22 .. 0.94]
      const targetProgress = 0.22 + (idx / 4) * 0.72;
      lenis.scrollTo(top + scrollable * targetProgress, { duration: 0.9 });
    });
  });

  // 10. Hero 3D isometric cube subtle horizontal parallax rotation cue
  const heroCube = document.getElementById('hero-cube-svg');

  // 11. Active nav link tracking
  const sections = ['home', 'projetos', 'stack', 'trajetoria', 'sobre']
    .map((id) => document.getElementById(id))
    .filter(Boolean);
  const allNavLinks = Array.from(document.querySelectorAll('[data-nav-target]'));

  // 12. Problem/Project Cards & Card 03 separation elements
  const pcards = Array.from(document.querySelectorAll('.pcard'));
  const pcard3 = document.getElementById('pcard-3');
  const clientCubeGroup = document.getElementById('client-cube-live');
  const clientDashGroup = document.getElementById('client-cube-docked');
  const solutionsEl = document.getElementById('stack');

  let currentStepFloat = 0;
  let targetStepFloat = 0;

  const updateScroll = () => {
    const y = window.scrollY || window.pageYOffset;
    const vh = Math.max(window.innerHeight, 1);

    // Header scrolled state
    const isScrolled = y > 72;
    html.classList.toggle('is-scrolled', isScrolled);

    // Hero parallax progress [0..1]
    const hp = Math.max(0, Math.min(1, y / vh));
    html.style.setProperty('--hp', hp.toFixed(4));

    // Stage fog blur transition: single-pass evalHero (fog=0) na entrada/home p/ cortar carga da GPU pela metade!
    const fog = !siteEntered
      ? 0
      : Math.max(0, Math.min(1, (y - vh * 0.16) / (vh * 0.68)));
    const solTop = solutionsEl ? solutionsEl.getBoundingClientRect().top : 9999;
    stage.setState({
      fog,
      scroll: y / vh,
      hidden: siteEntered && solTop < -80,
    });
    html.classList.toggle('is-fog', siteEntered && fog > 0.35);

    // Subtle hero cube perspective tilt on scroll (preserves idle cubeFloat when at top)
    if (heroCube) {
      if (siteEntered && hp > 0.002 && hp < 1) {
        const tilt = hp * 14;
        heroCube.style.transform = `translateY(${-hp * 8}px) scale(${1 - hp * 0.12}) rotate(${tilt}deg)`;
      } else {
        heroCube.style.transform = '';
      }
    }

    // Problem card active spotlight (pick card closest to viewport center)
    const midY = vh * 0.52;
    let bestCard = -1;
    let bestCardDist = Infinity;
    pcards.forEach((card, i) => {
      const r = card.getBoundingClientRect();
      if (r.bottom > 40 && r.top < vh - 40) {
        const d = Math.abs(r.top + r.height * 0.5 - midY);
        if (d < bestCardDist) {
          bestCardDist = d;
          bestCard = i;
        }
      }
    });
    pcards.forEach((card, i) => card.classList.toggle('is-active', i === bestCard));

    // Card 03 diagonal cube separation tied directly to scroll
    if (pcard3 && clientCubeGroup && clientDashGroup) {
      const r = pcard3.getBoundingClientRect();
      // 0 when card enters lower viewport, 1 when card centers
      const sep = Math.max(0, Math.min(1, (vh * 0.92 - r.top) / (vh * 0.54)));
      const eased = 1 - Math.pow(1 - sep, 3);
      // Starts docked next to LAW Company at (-126, +74) -> separates to (0, 0)
      const tx = -114 * (1 - eased);
      const ty = 66 * (1 - eased);
      clientCubeGroup.setAttribute('transform', `translate(${tx.toFixed(1)}, ${ty.toFixed(1)})`);
      clientCubeGroup.style.opacity = String(0.18 + eased * 0.82);
      clientDashGroup.style.opacity = String(Math.max(0, 0.85 - eased * 1.1));
    }

    // Solutions active row by viewport center (unless user hovered a row)
    if (!manualSrowLock && srows.length) {
      let bestRow = 0;
      let bestRowDist = Infinity;
      srows.forEach((row, i) => {
        const r = row.getBoundingClientRect();
        const d = Math.abs(r.top + r.height * 0.5 - vh * 0.5);
        if (d < bestRowDist) {
          bestRowDist = d;
          bestRow = i;
        }
      });
      setActiveSrow(bestRow);
    }

    // Process Pinned Horizontal Timeline
    if (procSection) {
      const rect = procSection.getBoundingClientRect();
      const scrollable = Math.max(procSection.offsetHeight - vh, 1);
      const p = Math.max(0, Math.min(1, -rect.top / scrollable));

      // Phase 1: [0.00 -> 0.17] intro headline shrinks & glides up, crossfading to top label
      const introT = Math.max(0, Math.min(1, p / 0.17));
      const introEase = 1 - Math.pow(1 - introT, 3);

      if (procIntroTitle) {
        const scale = 1 - introEase * 0.72;
        const shiftY = -introEase * (vh * 0.37);
        const op = Math.max(0, 1 - introEase * 1.35);
        procIntroTitle.style.transform = `translate(-50%, calc(-50% + ${shiftY.toFixed(1)}px)) scale(${scale.toFixed(3)})`;
        procIntroTitle.style.opacity = op.toFixed(3);
      }

      const stageIn = Math.max(0, Math.min(1, (p - 0.1) / 0.12));
      if (procLabel) {
        procLabel.style.opacity = stageIn.toFixed(3);
        procLabel.style.transform = `translateY(${((1 - stageIn) * 14).toFixed(1)}px)`;
      }
      if (ptlWrap) {
        ptlWrap.style.opacity = stageIn.toFixed(3);
        ptlWrap.style.transform = `translateY(${((1 - stageIn) * 26).toFixed(1)}px)`;
      }
      procDotsWrap?.classList.toggle('is-visible', stageIn > 0.6);

      // Phase 2: [0.18 -> 0.96] scrub smoothly through 5 steps (0..4)
      const scrubP = Math.max(0, Math.min(1, (p - 0.18) / 0.78));
      targetStepFloat = scrubP * 4;
      const activeIdx = stageIn < 0.25 ? -1 : Math.round(targetStepFloat);

      procSteps.forEach((stepEl, i) => {
        stepEl.classList.toggle('is-active', i === activeIdx);
      });
      procDotBtns.forEach((btn, i) => {
        btn.classList.toggle('is-active', i === activeIdx);
      });
    }

    // Active section indicator in header / dropdown menu
    let activeId = 'home';
    for (const sec of sections) {
      const r = sec.getBoundingClientRect();
      if (r.top <= vh * 0.38) activeId = sec.id;
    }
    allNavLinks.forEach((link) => {
      const targetId = link.dataset.navTarget;
      const active = targetId === activeId;
      link.classList.toggle('is-active', active);
      const star = link.querySelector('.nav-star');
      if (star) star.textContent = active ? '*' : '';
    });
  };

  // Smooth inertial ruler needle rendering loop (pauses redraw when settled or offscreen!)
  let lastDrawnStep = -999;
  const renderRuler = () => {
    const diff = targetStepFloat - currentStepFloat;
    if (siteEntered && (Math.abs(diff) > 0.0004 || Math.abs(currentStepFloat - lastDrawnStep) > 0.0004)) {
      currentStepFloat += diff * 0.14;
      if (Math.abs(targetStepFloat - currentStepFloat) < 0.0004) currentStepFloat = targetStepFloat;
      ruler.draw(currentStepFloat);
      lastDrawnStep = currentStepFloat;
    }
    requestAnimationFrame(renderRuler);
  };
  requestAnimationFrame(renderRuler);

  lenis.on('scroll', updateScroll);
  window.addEventListener('scroll', updateScroll, { passive: true });
  window.addEventListener('resize', () => {
    ruler.resize();
    lastDrawnStep = -999;
    updateScroll();
  }, { passive: true });

  // Run initial paint pass
  updateScroll();

  // 13. Custom difference cursor
  initCustomCursor();

  // 13b. Final Section (#contato) Minecraft Animated Video Wallpaper + Smooth Audio Fade
  const ctaSection = document.getElementById('contato');
  const ctaVideo = document.getElementById('cta-video');
  const ctaAudioBar = document.getElementById('cta-audio-bar');
  const ctaSoundBtn = document.getElementById('cta-sound-btn');
  const ctaSoundLabel = document.getElementById('cta-sound-label');
  const ctaVolume = document.getElementById('cta-volume');
  const ctaPlayBtn = document.getElementById('cta-play-btn');
  const ctaIconPause = document.getElementById('cta-icon-pause');
  const ctaIconPlay = document.getElementById('cta-icon-play');

  if (ctaSection && ctaVideo) {
    const envVideoUrl = (import.meta.env?.VITE_BG_VIDEO_URL || '').trim();
    const defaultVideoSrc = ctaVideo.dataset.defaultSrc || '/assets/1207.mp4';
    const resolvedVideoSrc = envVideoUrl || defaultVideoSrc;
    if (resolvedVideoSrc) {
      ctaVideo.src = resolvedVideoSrc;
    }

    const DEFAULT_SLIDER = 100; // Volume máximo (1.0)
    const STORAGE_KEY = 'lg_cta_vol_v2';
    const sliderToGain = (pct) => Math.max(0, Math.min(1, pct / 100));

    let savedSlider = DEFAULT_SLIDER;
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw !== null) {
        const parsed = Number(raw);
        if (Number.isFinite(parsed) && parsed >= 5 && parsed <= 100) savedSlider = parsed;
      }
    } catch {
      // ignore storage errors
    }

    if (ctaVolume) ctaVolume.value = String(savedSlider);

    let videoUnavailable = false;
    let userPaused = false;
    let userMuted = false; // som ligado automaticamente por padrão
    let audioUnlocked = false;
    let coldBlockedByPolicy = false;
    let isPlayingCall = false;
    let unlockingInFlight = false;
    let isNearCta = false;
    let visibilityFactor = 0; // 0..1 conforme #contato está visível na tela
    let baseGain = sliderToGain(savedSlider);
    let currentGain = 0;

    // Mantém loop/inline prontos; tenta iniciar com som máximo (1.0) assim que entrar em #contato
    ctaVideo.loop = true;
    ctaVideo.playsInline = true;
    ctaVideo.defaultMuted = false;
    ctaVideo.volume = baseGain;

    const showVideo = () => ctaSection.classList.add('is-video-ready');
    if (ctaVideo.readyState >= 2) showVideo();

    const setUnmutedProps = () => {
      ctaVideo.removeAttribute('muted');
      ctaVideo.defaultMuted = false;
      ctaVideo.muted = false;
    };

    const setMutedProps = () => {
      ctaVideo.muted = true;
    };

    const applyVolumeSafe = (gain) => {
      try {
        ctaVideo.volume = Math.max(0, Math.min(1, gain));
      } catch {
        // Alguns navegadores mobile mantêm volume somente leitura
      }
    };

    const syncAudioUI = () => {
      if (videoUnavailable) {
        ctaAudioBar?.classList.remove('is-visible', 'is-unmuted', 'needs-gesture');
        return;
      }
      const soundActive = !ctaVideo.muted && !userMuted && !userPaused && !ctaVideo.paused;
      const waitingGesture = !userMuted && ctaVideo.muted && visibilityFactor > 0.05 && !userPaused;
      ctaAudioBar?.classList.toggle('is-visible', visibilityFactor > 0.06);
      ctaAudioBar?.classList.toggle('is-unmuted', soundActive);
      ctaAudioBar?.classList.toggle('is-paused', userPaused);
      ctaAudioBar?.classList.toggle('needs-gesture', waitingGesture);
      ctaSoundBtn?.setAttribute('aria-pressed', soundActive ? 'true' : 'false');
      if (ctaSoundLabel) {
        if (userPaused) ctaSoundLabel.textContent = 'Pausado';
        else if (soundActive) ctaSoundLabel.textContent = 'Som ativo';
        else if (userMuted) ctaSoundLabel.textContent = 'Som mudo';
        else ctaSoundLabel.textContent = 'Ativar som';
      }
      if (ctaIconPause) ctaIconPause.style.display = userPaused ? 'none' : 'block';
      if (ctaIconPlay) ctaIconPlay.style.display = userPaused ? 'block' : 'none';
    };

    const gestureEvents = ['pointerdown', 'click', 'touchend', 'keydown'];
    const removeGestureListeners = () => {
      gestureEvents.forEach((evt) => window.removeEventListener(evt, unlockOnGesture, true));
    };

    // Garante que o VÍDEO esteja sempre rodando quando #contato estiver perto
    const ensureVideoPlaying = async () => {
      if (userPaused || !isNearCta || isPlayingCall || unlockingInFlight) return;
      if (!ctaVideo.paused) {
        showVideo();
        return;
      }
      isPlayingCall = true;
      try {
        await ctaVideo.play();
        showVideo();
      } catch (err) {
        if (err && err.name === 'NotAllowedError' && !ctaVideo.muted) {
          setMutedProps();
          try {
            await ctaVideo.play();
            showVideo();
          } catch {
            // aguarda canplay
          }
        }
      } finally {
        isPlayingCall = false;
        syncAudioUI();
      }
    };

    // Tenta ativar o ÁUDIO com segurança — se o navegador bloquear a frio, mantém o vídeo rodando mudo
    const attemptUnmute = async (fromGesture = false) => {
      if (userMuted || userPaused) return false;
      if (audioUnlocked && !ctaVideo.muted && !ctaVideo.paused) return true;
      if (unlockingInFlight && !fromGesture) return false;

      const hasActivation = Boolean(navigator.userActivation?.hasBeenActive);
      if (!fromGesture && coldBlockedByPolicy && !audioUnlocked && !hasActivation) {
        return false;
      }
      if (!fromGesture && ctaVideo.readyState < 1) {
        // Ainda sem metadados carregados: espera loadedmetadata/loadeddata antes de testar
        return false;
      }

      unlockingInFlight = true;
      setUnmutedProps();

      const desiredGain = isNearCta
        ? Math.max(currentGain, baseGain * Math.max(visibilityFactor, 0.85))
        : 0;
      applyVolumeSafe(desiredGain);

      try {
        await ctaVideo.play();
        if (!ctaVideo.paused && !ctaVideo.muted) {
          audioUnlocked = true;
          coldBlockedByPolicy = false;
          currentGain = desiredGain;
          showVideo();
          removeGestureListeners();
          syncAudioUI();
          return true;
        }
      } catch (err) {
        if (audioUnlocked) return true;
        if (err && err.name === 'AbortError') {
          syncAudioUI();
          return false;
        }
        if (err && err.name === 'NotAllowedError' && !fromGesture) {
          coldBlockedByPolicy = true;
        }
      } finally {
        unlockingInFlight = false;
      }

      // Somente re-muta se o áudio realmente NÃO foi destravado
      if (!audioUnlocked) {
        setMutedProps();
        currentGain = 0;
        applyVolumeSafe(0);
        if (isNearCta && ctaVideo.paused && !userPaused) {
          ctaVideo.play().then(showVideo).catch(() => {});
        }
      }
      syncAudioUI();
      return false;
    };

    // Dispara vídeo + tentativa de áudio automático assim que o stream estiver pronto
    const onMediaReady = () => {
      showVideo();
      if (isNearCta && !userPaused) {
        ensureVideoPlaying().then(() => {
          if (!userMuted && ctaVideo.muted) {
            attemptUnmute(false);
          }
        });
      }
    };

    ctaVideo.addEventListener('loadedmetadata', () => {
      if (isNearCta && !userPaused) {
        ensureVideoPlaying().then(() => {
          if (!userMuted && ctaVideo.muted) attemptUnmute(false);
        });
      }
    });
    ctaVideo.addEventListener('loadeddata', onMediaReady);
    ctaVideo.addEventListener('canplay', onMediaReady);
    ctaVideo.addEventListener('playing', () => {
      showVideo();
      syncAudioUI();
    });
    ctaVideo.addEventListener('error', () => {
      videoUnavailable = true;
      ctaSection.classList.remove('is-video-ready');
      syncAudioUI();
    });
    ctaVideo.addEventListener('pause', syncAudioUI);
    ctaVideo.addEventListener('volumechange', syncAudioUI);
    ctaVideo.addEventListener('timeupdate', () => {
      if (!ctaSection.classList.contains('is-video-ready') && ctaVideo.currentTime > 0) {
        showVideo();
      }
    });

    // Destrava o áudio no PRIMEIRO clique, toque ou tecla em qualquer parte do site
    // (com trava contra concorrência para pointerdown + click não cancelarem um ao outro!)
    function unlockOnGesture(e) {
      if (!siteEntered) return;
      if (
        e.target &&
        typeof e.target.closest === 'function' &&
        (e.target.closest('#cta-audio-bar') || e.target.closest('#hero-cube-btn'))
      ) {
        return;
      }
      if (audioUnlocked) {
        removeGestureListeners();
        return;
      }
      if (userMuted || userPaused || unlockingInFlight) return;

      unlockingInFlight = true;
      setUnmutedProps();

      const startGain = isNearCta
        ? Math.max(currentGain, baseGain * Math.max(visibilityFactor, 0.35))
        : 0;
      applyVolumeSafe(startGain);

      const p = ctaVideo.play();
      if (p && typeof p.then === 'function') {
        p.then(() => {
          unlockingInFlight = false;
          if (!ctaVideo.muted && !ctaVideo.paused) {
            audioUnlocked = true;
            coldBlockedByPolicy = false;
            currentGain = startGain;
            if (isNearCta) showVideo();
            removeGestureListeners();
          }
          syncAudioUI();
        }).catch((err) => {
          unlockingInFlight = false;
          if (audioUnlocked) return;
          if (err && err.name === 'AbortError') return;
          setMutedProps();
          currentGain = 0;
          applyVolumeSafe(0);
          if (isNearCta && ctaVideo.paused && !userPaused) {
            ctaVideo.play().catch(() => {});
          }
          syncAudioUI();
        });
      } else {
        unlockingInFlight = false;
      }
    }

    // Conecta o clique na caixa LG da entrada para destravar o áudio de 1207.mp4 de forma síncrona
    // (pausa imediatamente após destravar enquanto estiver no topo p/ não gastar CPU/GPU decodificando 1080p60 à toa!)
    triggerVideoAudioUnlock = () => {
      if (userMuted || userPaused) return;
      unlockingInFlight = true;
      setUnmutedProps();
      currentGain = 0;
      applyVolumeSafe(0);

      const p = ctaVideo.play();
      if (p && typeof p.then === 'function') {
        p.then(() => {
          unlockingInFlight = false;
          audioUnlocked = true;
          coldBlockedByPolicy = false;
          if (!isNearCta) ctaVideo.pause();
          removeGestureListeners();
          syncAudioUI();
        }).catch((err) => {
          unlockingInFlight = false;
          if (err && err.name !== 'NotAllowedError') {
            coldBlockedByPolicy = false;
          }
          syncAudioUI();
        });
      } else {
        unlockingInFlight = false;
      }
    };

    gestureEvents.forEach((evt) =>
      window.addEventListener(evt, unlockOnGesture, { capture: true, passive: true })
    );

    // Botão manual Ativar som / Som ativo / Som mudo
    ctaSoundBtn?.addEventListener('click', async (e) => {
      e.stopPropagation();
      if (userPaused) {
        userPaused = false;
        userMuted = false;
        await attemptUnmute(true);
        return;
      }
      if (ctaVideo.muted || userMuted) {
        userMuted = false;
        if (baseGain < 0.02) {
          baseGain = sliderToGain(DEFAULT_SLIDER);
          if (ctaVolume) ctaVolume.value = String(DEFAULT_SLIDER);
        }
        await attemptUnmute(true);
      } else {
        userMuted = true;
        setMutedProps();
        currentGain = 0;
        applyVolumeSafe(0);
      }
      syncAudioUI();
    });

    // Controle deslizante de volume (linear 0..100% + salva preferência)
    ctaVolume?.addEventListener('input', async () => {
      const pct = Number(ctaVolume.value);
      baseGain = sliderToGain(pct);
      try {
        if (pct >= 5) window.localStorage.setItem(STORAGE_KEY, String(pct));
      } catch {
        // ignore
      }

      if (pct === 0) {
        userMuted = true;
        setMutedProps();
        currentGain = 0;
        applyVolumeSafe(0);
      } else {
        userMuted = false;
        await attemptUnmute(true);
        currentGain = baseGain * Math.max(visibilityFactor, 0.5);
        applyVolumeSafe(currentGain);
      }
      syncAudioUI();
    });

    // Botão Pausar / Reproduzir
    ctaPlayBtn?.addEventListener('click', async (e) => {
      e.stopPropagation();
      userPaused = !userPaused;
      if (userPaused) {
        ctaVideo.pause();
      } else if (!userMuted) {
        await attemptUnmute(true);
      } else {
        await ensureVideoPlaying();
      }
      syncAudioUI();
    });

    // Atualiza paralaxe, desfoque -> nítido e envelope suave do áudio no scroll
    const updateCtaMotion = () => {
      const vh = Math.max(window.innerHeight, 1);
      const r = ctaSection.getBoundingClientRect();

      const near = r.top < vh + 600 && r.bottom > -200;
      const enteredNow = near && !isNearCta;
      isNearCta = near;

      // Reveal [0..1]
      const revealRaw = (vh * 0.98 - r.top) / (vh * 0.68);
      const reveal = Math.max(0, Math.min(1, revealRaw));
      const revealEase = 1 - Math.pow(1 - reveal, 2.2);

      // Paralaxe [0..1]
      const totalSpan = Math.max(r.height + vh, 1);
      const p = Math.max(0, Math.min(1, (vh - r.top) / totalSpan));

      ctaSection.style.setProperty('--cta-reveal', revealEase.toFixed(4));
      ctaSection.style.setProperty('--cta-p', p.toFixed(4));

      // Envelope de visibilidade (atinge volume máximo 100% já com ~20% da seção na tela)
      const visiblePx = Math.max(0, Math.min(r.bottom, vh) - Math.max(r.top, 0));
      visibilityFactor = Math.max(0, Math.min(1, visiblePx / (vh * 0.2)));

      if (near && !userPaused) {
        if (ctaVideo.preload !== 'auto') ctaVideo.preload = 'auto';
        if (ctaVideo.paused || enteredNow) {
          ensureVideoPlaying();
        }
        if (!userMuted && ctaVideo.muted && visibilityFactor > 0.03) {
          if (audioUnlocked || navigator.userActivation?.hasBeenActive || !coldBlockedByPolicy) {
            attemptUnmute(false);
          }
        }
      }

      syncAudioUI();
    };

    // Rampa suave de volume via rAF (sem estalos ao entrar/sair da seção)
    const tickAudioFade = () => {
      const target =
        !userPaused && !userMuted && !ctaVideo.muted && !ctaVideo.paused && isNearCta
          ? baseGain * visibilityFactor
          : 0;

      currentGain += (target - currentGain) * 0.14;
      if (Math.abs(currentGain - target) < 0.002) currentGain = target;
      applyVolumeSafe(currentGain);

      // Nunca interrompe uma tentativa de play/unlock em andamento!
      if (!isNearCta && !audioUnlocked && !unlockingInFlight && !isPlayingCall && !ctaVideo.paused) {
        ctaVideo.pause();
      }

      requestAnimationFrame(tickAudioFade);
    };

    const ctaObserver = new IntersectionObserver(
      () => updateCtaMotion(),
      { rootMargin: '500px 0px', threshold: [0, 0.05, 0.25, 0.5, 0.8] }
    );
    ctaObserver.observe(ctaSection);

    lenis.on('scroll', updateCtaMotion);
    window.addEventListener('scroll', updateCtaMotion, { passive: true });
    window.addEventListener('resize', updateCtaMotion, { passive: true });

    updateCtaMotion();
    if (isNearCta && !userPaused) {
      ensureVideoPlaying().then(() => {
        if (!userMuted) attemptUnmute(false);
      });
    }
    requestAnimationFrame(tickAudioFade);
  }

  // 14. Interactive Contact Modal (real AJAX email delivery via FormSubmit FormData / Web3Forms + fallbacks)
  const CONTACT_EMAIL = 'ogusta321@gmail.com';
  const FORMSUBMIT_DIRECT = `https://formsubmit.co/${CONTACT_EMAIL}`;
  const FORMSUBMIT_AJAX = `https://formsubmit.co/ajax/${CONTACT_EMAIL}`;
  // Opcional: configure VITE_WEB3FORMS_KEY no .env ou na Vercel (gratuito, sem ativação por domínio)
  const WEB3FORMS_ACCESS_KEY = (import.meta.env?.VITE_WEB3FORMS_KEY || '').trim();

  const modal = document.getElementById('book-modal');
  const modalClose = document.getElementById('modal-close');
  const modalForm = document.getElementById('modal-form');
  const modalStatus = document.getElementById('modal-status');
  const modalSubmitBtn = document.getElementById('modal-submit-btn');
  const modalSubmitLabel = document.getElementById('modal-submit-label');
  const modalSuccess = document.getElementById('modal-success');
  const modalSuccessTitle = document.getElementById('modal-success-title');
  const modalSuccessText = document.getElementById('modal-success-text');
  const modalDone = document.getElementById('modal-done');
  const copyEmailBtn = document.getElementById('copy-email-btn');

  function clearModalStatus() {
    if (!modalStatus) return;
    modalStatus.textContent = '';
    modalStatus.classList.remove('is-visible');
  }

  function submitViaFormSubmitTab({ name, email, notes, subjectText }) {
    const tempForm = document.createElement('form');
    tempForm.method = 'POST';
    tempForm.action = FORMSUBMIT_DIRECT;
    tempForm.target = '_blank';
    tempForm.style.display = 'none';

    const fields = {
      name,
      email,
      message: notes,
      _subject: subjectText,
      _template: 'table',
    };
    Object.entries(fields).forEach(([k, v]) => {
      const input = document.createElement('input');
      input.type = 'hidden';
      input.name = k;
      input.value = v;
      tempForm.appendChild(input);
    });

    document.body.appendChild(tempForm);
    tempForm.submit();
    tempForm.remove();
  }

  function showModalError(message, fallbacks = null) {
    if (!modalStatus) return;
    modalStatus.textContent = '';
    const p = document.createElement('p');
    p.textContent = message;
    modalStatus.appendChild(p);

    if (fallbacks) {
      const bar = document.createElement('div');
      bar.className = 'modal__status-links';

      if (fallbacks.payload) {
        const directBtn = document.createElement('button');
        directBtn.type = 'button';
        directBtn.textContent = 'Ativar / Enviar em nova aba ↗';
        directBtn.addEventListener('click', () => {
          submitViaFormSubmitTab(fallbacks.payload);
        });
        bar.appendChild(directBtn);
      }

      const waLink = document.createElement('a');
      waLink.href = fallbacks.whatsappUrl;
      waLink.target = '_blank';
      waLink.rel = 'noopener noreferrer';
      waLink.textContent = 'Enviar via WhatsApp ↗';
      bar.appendChild(waLink);

      const mailLink = document.createElement('a');
      mailLink.href = fallbacks.mailtoUrl;
      mailLink.textContent = 'Abrir app de e-mail ↗';
      bar.appendChild(mailLink);

      const copyBtn = document.createElement('button');
      copyBtn.type = 'button';
      copyBtn.textContent = 'Copiar mensagem';
      copyBtn.addEventListener('click', async () => {
        try {
          await navigator.clipboard.writeText(fallbacks.plainText);
          copyBtn.textContent = 'Copiada ✓';
        } catch {
          copyBtn.textContent = CONTACT_EMAIL;
        }
      });
      bar.appendChild(copyBtn);

      modalStatus.appendChild(bar);
    }

    modalStatus.classList.add('is-visible');
  }

  function resetModalState() {
    clearModalStatus();
    if (modalForm) {
      modalForm.reset();
      modalForm.style.display = 'flex';
    }
    if (modalSubmitBtn) modalSubmitBtn.disabled = false;
    if (modalSubmitLabel) modalSubmitLabel.textContent = 'Enviar mensagem';
    modalSuccess?.classList.remove('is-visible');
  }

  function openModal() {
    if (!modal) return;
    closeMenu();
    clearModalStatus();
    modal.classList.add('is-open');
    modal.setAttribute('aria-hidden', 'false');
    lenis.stop();
  }

  function closeModal() {
    if (!modal) return;
    modal.classList.remove('is-open');
    modal.setAttribute('aria-hidden', 'true');
    lenis.start();
    if (modalSuccess?.classList.contains('is-visible')) {
      window.setTimeout(resetModalState, 360);
    }
  }

  document.querySelectorAll('[data-open-modal]').forEach((trigger) => {
    trigger.addEventListener('click', (e) => {
      e.preventDefault();
      openModal();
    });
  });

  modalClose?.addEventListener('click', closeModal);
  modalDone?.addEventListener('click', closeModal);

  modal?.addEventListener('click', (e) => {
    if (e.target === modal) closeModal();
  });

  copyEmailBtn?.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(CONTACT_EMAIL);
      copyEmailBtn.textContent = 'E-mail copiado ✓';
      window.setTimeout(() => {
        copyEmailBtn.textContent = 'Copiar e-mail';
      }, 2200);
    } catch {
      copyEmailBtn.textContent = CONTACT_EMAIL;
    }
  });

  modalForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    clearModalStatus();

    const formData = new FormData(modalForm);
    const honey = String(formData.get('_honey') || '').trim();
    if (honey) return; // Anti-spam honeypot triggered

    const name = String(formData.get('name') || '').trim();
    const email = String(formData.get('email') || '').trim();
    const notes = String(formData.get('notes') || '').trim();

    if (!name) {
      showModalError('Por favor, informe seu nome ou empresa.');
      document.getElementById('f-name')?.focus();
      return;
    }

    const emailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
    if (!emailValid) {
      showModalError('Por favor, informe um endereço de e-mail válido.');
      document.getElementById('f-email')?.focus();
      return;
    }

    if (!notes) {
      showModalError('Escreva uma breve mensagem antes de enviar.');
      document.getElementById('f-notes')?.focus();
      return;
    }

    const subjectText = `Contato via Portfólio — ${name}`;
    const plainText = `Olá Luiz Gustavo,\n\n${notes}\n\n---\nDe: ${name}\nE-mail: ${email}`;
    const fallbacks = {
      plainText,
      payload: { name, email, notes, subjectText },
      mailtoUrl: `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(subjectText)}&body=${encodeURIComponent(plainText)}`,
      whatsappUrl: `https://wa.me/5512988447320?text=${encodeURIComponent(plainText)}`,
    };

    if (modalSubmitBtn) modalSubmitBtn.disabled = true;
    if (modalSubmitLabel) modalSubmitLabel.textContent = 'Enviando...';

    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 20000);

    try {
      let response;
      if (WEB3FORMS_ACCESS_KEY) {
        const w3 = new FormData();
        w3.append('access_key', WEB3FORMS_ACCESS_KEY);
        w3.append('name', name);
        w3.append('email', email);
        w3.append('message', notes);
        w3.append('subject', subjectText);
        response = await fetch('https://api.web3forms.com/submit', {
          method: 'POST',
          headers: { Accept: 'application/json' },
          signal: controller.signal,
          body: w3,
        });
      } else {
        // FormData sem Content-Type manual evita preflight CORS OPTIONS (recomendado pelo FormSubmit)
        const payload = new FormData();
        payload.append('name', name);
        payload.append('email', email);
        payload.append('message', notes);
        payload.append('_subject', subjectText);
        payload.append('_template', 'table');
        payload.append('_captcha', 'false');

        response = await fetch(FORMSUBMIT_AJAX, {
          method: 'POST',
          headers: { Accept: 'application/json' },
          signal: controller.signal,
          body: payload,
        });
      }

      const rawText = await response.text();
      let data = {};
      try {
        data = JSON.parse(rawText);
      } catch {
        data = {};
      }

      const msg = String(data?.message || rawText || '').toLowerCase();
      const needsActivation =
        msg.includes('activat') ||
        msg.includes('confirm your email') ||
        msg.includes('activate form');
      const isOk =
        response.ok &&
        (data?.success === true || data?.success === 'true');

      if (needsActivation) {
        if (modalSuccessTitle) modalSuccessTitle.textContent = 'Ativação única enviada';
        if (modalSuccessText) {
          modalSuccessText.innerHTML =
            `Um link de confirmação foi enviado para <strong>${CONTACT_EMAIL}</strong> (verifique também o Spam). Clique em <em>Activate Form</em> uma única vez e os próximos envios chegarão normalmente.`;
        }
        modalForm.style.display = 'none';
        modalSuccess?.classList.add('is-visible');
        return;
      }

      if (isOk) {
        if (modalSuccessTitle) modalSuccessTitle.textContent = 'Mensagem enviada ✓';
        if (modalSuccessText) {
          modalSuccessText.innerHTML =
            `Sua mensagem foi encaminhada diretamente para <strong>${CONTACT_EMAIL}</strong>. Obrigado pelo contato — responderei em breve!`;
        }
        modalForm.style.display = 'none';
        modalSuccess?.classList.add('is-visible');
        return;
      }

      const serverMsg = typeof data?.message === 'string' && data.message.trim()
        ? data.message.trim()
        : `HTTP ${response.status}`;
      throw new Error(serverMsg);
    } catch (err) {
      let reason = 'Não foi possível concluir o envio automático agora';
      if (err && err.name === 'AbortError') {
        reason = 'O servidor de e-mail demorou para responder (tempo esgotado)';
      } else if (err instanceof TypeError) {
        reason = 'Bloqueio de rede/CORS (pode ser VPN, bloqueador do Opera ou 1ª ativação em localhost)';
      } else if (err && err.message) {
        reason = `Servidor respondeu: ${err.message}`;
      }

      showModalError(
        `${reason}. Clique em "Ativar / Enviar em nova aba ↗" para concluir direto pelo FormSubmit (ou use WhatsApp/e-mail):`,
        fallbacks
      );
      if (modalSubmitBtn) modalSubmitBtn.disabled = false;
      if (modalSubmitLabel) modalSubmitLabel.textContent = 'Tentar novamente';
    } finally {
      window.clearTimeout(timeoutId);
    }
  });
}
