/* ==========================================================================
   WEDDING INVITATION INTERACTIVE SCRIPT
   Matches the live Framer Motion spring physics, easing curves, and
   responsive choreography using pure vanilla JavaScript + local images.
   ========================================================================== */

(() => {
  "use strict";

  // =========================================================================
  // ENVIRONMENT DETECTION
  // =========================================================================
  const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const isTouchOrNarrow =
    window.matchMedia("(max-width: 820px)").matches ||
    window.matchMedia("(pointer: coarse)").matches;

  // =========================================================================
  // MATH, CUBIC-BEZIER EASING & DAMPED SPRING PHYSICS
  // =========================================================================
  const clamp = (val, min = 0, max = 1) => Math.min(max, Math.max(min, val));
  const lerp = (a, b, t) => a + (b - a) * clamp(t);

  /**
   * Standard cubic-bezier easing solver (matches CSS / Framer Motion curves).
   */
  function cubicBezier(p1x, p1y, p2x, p2y) {
    const cx = 3 * p1x;
    const bx = 3 * (p2x - p1x) - cx;
    const ax = 1 - cx - bx;
    const cy = 3 * p1y;
    const by = 3 * (p2y - p1y) - cy;
    const ay = 1 - cy - by;

    const sampleX = (t) => ((ax * t + bx) * t + cx) * t;
    const sampleY = (t) => ((ay * t + by) * t + cy) * t;
    const sampleDX = (t) => (3 * ax * t + 2 * bx) * t + cx;

    return function ease(x) {
      if (x <= 0) return 0;
      if (x >= 1) return 1;
      let t = x;
      for (let i = 0; i < 6; i++) {
        const err = sampleX(t) - x;
        if (Math.abs(err) < 1e-5) break;
        const d = sampleDX(t);
        if (Math.abs(d) < 1e-6) break;
        t -= err / d;
      }
      t = clamp(t);
      return sampleY(t);
    };
  }

  const easeInOut = cubicBezier(0.65, 0, 0.35, 1);
  const easeOut = cubicBezier(0.22, 1, 0.36, 1);
  const easeScene = cubicBezier(0.3, 0, 0.2, 1);
  const easeArch = cubicBezier(0.55, 0, 0.75, 0.3);
  const easeButtonScroll = cubicBezier(0.45, 0, 0.25, 1);
  const linear = (t) => t;

  /**
   * Piecewise keyframe interpolation (equivalent to Framer Motion useTransform).
   */
  function mapKeyframes(val, input, output, easeFn = linear) {
    if (val <= input[0]) return output[0];
    const last = input.length - 1;
    if (val >= input[last]) return output[last];
    for (let i = 0; i < last; i++) {
      if (val >= input[i] && val <= input[i + 1]) {
        const span = input[i + 1] - input[i];
        const t = span === 0 ? 0 : (val - input[i]) / span;
        return lerp(output[i], output[i + 1], easeFn(t));
      }
    }
    return output[last];
  }

  function mapRange(val, start, end, outStart, outEnd, easeFn = easeInOut) {
    const t = clamp((val - start) / (end - start));
    return lerp(outStart, outEnd, easeFn(t));
  }

  /**
   * Damped harmonic spring (Framer Motion underdamped/critically-damped solver).
   */
  function createSpring(initial, { stiffness = 70, damping = 24, mass = 0.6, restDelta = 0.0002 } = {}) {
    let value = initial;
    let target = initial;
    let velocity = 0;

    return {
      get value() {
        return value;
      },
      get target() {
        return target;
      },
      setTarget(next) {
        target = next;
      },
      jump(next) {
        value = next;
        target = next;
        velocity = 0;
      },
      isSettled() {
        return Math.abs(target - value) < restDelta && Math.abs(velocity) < restDelta;
      },
      step(dtSec) {
        // Sub-step to keep spring numerically stable even on 30fps drops
        const steps = Math.max(1, Math.ceil(dtSec / 0.008));
        const h = dtSec / steps;
        for (let i = 0; i < steps; i++) {
          const force = -stiffness * (value - target);
          const damper = -damping * velocity;
          const accel = (force + damper) / mass;
          velocity += accel * h;
          value += velocity * h;
        }
        if (Math.abs(target - value) < restDelta && Math.abs(velocity) < restDelta) {
          value = target;
          velocity = 0;
        }
        return value;
      }
    };
  }

  function getSectionProgress(section) {
    if (!section) return 0;
    const rect = section.getBoundingClientRect();
    const scrollable = section.offsetHeight - window.innerHeight;
    if (scrollable <= 0) return 0;
    return clamp(-rect.top / scrollable);
  }

  // =========================================================================
  // 1. FLOATING GOLD DUST BOKEH CANVAS (ATMOSPHERE)
  // =========================================================================
  function initGoldDust() {
    const canvas = document.getElementById("gold-dust-canvas");
    if (!canvas || prefersReducedMotion || isTouchOrNarrow) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let w = window.innerWidth;
    let h = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);

    function resize() {
      w = window.innerWidth;
      h = window.innerHeight;
      canvas.width = Math.max(1, Math.floor(w * dpr));
      canvas.height = Math.max(1, Math.floor(h * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    resize();
    window.addEventListener("resize", resize, { passive: true });

    const count = 65;
    const specks = Array.from({ length: count }, (_, i) => {
      const rand = (seed) => {
        const s = Math.sin((i + 1) * 91.7 + seed * 37.3) * 43758.5453;
        return s - Math.floor(s);
      };
      const depth = rand(1); // 0 far -> 1 near
      return {
        x: rand(2),
        y: rand(3),
        phase: rand(4) * Math.PI * 2,
        depth,
        radius: lerp(1.2, 4.2, Math.abs(depth - 0.5) * 1.4),
        speed: 0.008 + rand(5) * 0.016,
        blur: Math.abs(depth - 0.55) * 2
      };
    });

    const startTime = performance.now();
    function frame(now) {
      requestAnimationFrame(frame);
      if (document.hidden) return;
      const t = (now - startTime) / 1000;
      const scrollNorm = window.scrollY / Math.max(1, h);

      ctx.clearRect(0, 0, w, h);
      ctx.globalCompositeOperation = "lighter";

      for (let i = 0; i < count; i++) {
        const s = specks[i];
        const px = ((s.x * w + Math.sin(t * 0.13 + s.phase) * 28) % w + w) % w;
        const yRaw = (s.y - t * s.speed - scrollNorm * (0.12 + s.depth * 0.35)) % 1;
        const py = ((yRaw + 1) % 1) * h;

        const twinkle = 0.45 + 0.55 * Math.pow(0.5 + 0.5 * Math.sin(t * 1.1 + s.phase * 2), 2);
        const alpha = (1 - s.blur * 0.45) * twinkle * 0.38;

        const grad = ctx.createRadialGradient(px, py, 0, px, py, s.radius * (1.8 + s.blur));
        grad.addColorStop(0, `rgba(255, 224, 153, ${alpha})`);
        grad.addColorStop(0.5, `rgba(255, 190, 100, ${alpha * 0.45})`);
        grad.addColorStop(1, "rgba(255, 178, 92, 0)");

        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(px, py, s.radius * (1.8 + s.blur), 0, Math.PI * 2);
        ctx.fill();
      }
    }

    requestAnimationFrame(frame);
  }

  // =========================================================================
  // 2. SPRING-DRIVEN REVEAL ELEMENTS (.reveal)
  // =========================================================================
  function initRevealSprings() {
    const elements = Array.from(document.querySelectorAll(".reveal"));
    if (!elements.length) return { updateTargets: () => {}, stepAll: () => false };

    if (prefersReducedMotion) {
      elements.forEach((el) => {
        el.style.opacity = "1";
        el.style.transform = "translate3d(0, 0, 0) scale(1)";
      });
      return { updateTargets: () => {}, stepAll: () => false };
    }

    const items = elements.map((el) => {
      const isCard = el.classList.contains("reveal-card");
      return {
        el,
        yStart: isCard ? 110 : 56,
        scaleStart: isCard ? 0.92 : 0.97,
        spring: createSpring(0, { stiffness: 90, damping: 26, mass: 0.6, restDelta: 0.001 })
      };
    });

    function updateTargets() {
      const vh = window.innerHeight || 800;
      for (const item of items) {
        const rect = item.el.getBoundingClientRect();
        const enterP = (vh - rect.top) / (vh * 0.42);
        const exitP = rect.bottom / (vh * 0.3);
        item.spring.setTarget(clamp(Math.min(1, enterP, exitP)));
      }
    }

    function stepAll(dt) {
      let active = false;
      for (const item of items) {
        if (!item.spring.isSettled()) {
          active = true;
          item.spring.step(dt);
        }
        const s = item.spring.value;
        item.el.style.opacity = String(s);
        item.el.style.transform = `translate3d(0, ${lerp(item.yStart, 0, s)}px, 0) scale(${lerp(
          item.scaleStart,
          1,
          s
        )})`;
      }
      return active;
    }

    updateTargets();
    stepAll(1 / 60);
    return { updateTargets, stepAll };
  }

  // =========================================================================
  // 3. ENVELOPE INTRO & WAX SEAL (Exact Framer Su component math + spring)
  // =========================================================================
  function initEnvelope() {
    const section = document.getElementById("envelope-section");
    const sticky = document.getElementById("envelope-sticky");
    if (!section || !sticky) return { updateTarget: () => {}, step: () => false };

    const paperBg = document.getElementById("env-paper-bg");
    const warmGlow = document.getElementById("env-warm-glow");
    const header = document.getElementById("env-header");
    const mantra = document.getElementById("env-mantra");
    const back = document.getElementById("env-back");
    const front = document.getElementById("env-front");
    const card = document.getElementById("env-card");
    const cardContent = document.getElementById("env-card-content");
    const cardMantra = document.getElementById("env-card-mantra");
    const cardIntro = document.getElementById("env-card-intro");
    const cardNames = document.getElementById("env-card-names");
    const cardDate = document.getElementById("env-card-date");
    const cardPlace = document.getElementById("env-card-place");
    const flapWrap = document.getElementById("env-flap-wrap");
    const flap = document.getElementById("env-flap");
    const flapInner = document.getElementById("env-flap-inner");
    const flapShadow = document.getElementById("env-flap-shadow");
    const sealWrap = document.getElementById("env-seal-wrap");
    const sealLeft = document.getElementById("env-seal-left");
    const sealRight = document.getElementById("env-seal-right");
    const sealRing = document.getElementById("env-seal-ring");
    const sealBurst = document.getElementById("env-seal-burst");
    const openBtn = document.getElementById("open-seal-btn");
    const hint = document.getElementById("env-hint");
    const scrollCue = document.getElementById("env-scroll-cue");
    const fade = document.getElementById("env-fade");
    const petalsWrap = document.getElementById("env-petals");

    const spring = createSpring(0, { stiffness: 70, damping: 24, mass: 0.6, restDelta: 0.0002 });

    // Populate continuous falling petals (matching Framer's deterministic distribution)
    const petalColors = [
      "linear-gradient(160deg,#FFC15E,#D9822B)",
      "linear-gradient(160deg,#D8424F,#7A0F1E)",
      "linear-gradient(160deg,#FFE3A3,#C9A24D)"
    ];
    const hash = (a, b) => {
      const n = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
      return n - Math.floor(n);
    };
    const petalEls = [];
    if (petalsWrap && !prefersReducedMotion) {
      const count = isTouchOrNarrow ? 10 : 26;
      for (let i = 0; i < count; i++) {
        const span = document.createElement("span");
        span.className = "env-petal";
        span.style.left = `${hash(i, 1) * 100}%`;
        span.style.width = `${9 + hash(i, 7) * 7}px`;
        span.style.height = `${13 + hash(i, 8) * 9}px`;
        span.style.background = petalColors[i % 3];
        span.style.animationDuration = `${7 + hash(i, 4) * 6}s`;
        span.style.animationDelay = `${-hash(i, 5) * 8}s`;
        span.style.setProperty("--env-sway", `${(hash(i, 2) - 0.5) * 60}px`);
        span.style.setProperty("--env-sway-end", `${(hash(i, 6) - 0.5) * 120}px`);
        span.style.setProperty("--env-rot-mid", `${hash(i, 3) * 270}deg`);
        span.style.setProperty("--env-rot", `${hash(i, 3) * 540}deg`);
        petalsWrap.appendChild(span);
        petalEls.push(span);
      }
    }

    // Responsive geometry matching Framer's exact Su formula
    let dims = {};
    function layout() {
      const w = window.innerWidth;
      const h = window.innerHeight;
      const P = Math.min(w * 0.84, h * 0.8, 620);
      const F = P * (622 / 988);
      const ee = F * 0.84;
      const te = ee * 0.75;
      const ne = Math.min((h * 0.88) / ee, (w * 0.92) / te);
      const re = -(ee - F * 0.1);
      const I = Math.min(Math.max(h * 0.56 - F / 2, h * 0.06 - re), h * 0.86 - F);
      const ie = (w - P) / 2;
      const ae = (yPos) => yPos + ee / 2 - h / 2;
      const Ce = (ratio) => te * ne * ratio;

      dims = { w, h, P, F, ee, te, ne, re, I, ie, ae };

      sticky.style.perspectiveOrigin = `50% ${I}px`;

      if (warmGlow) {
        warmGlow.style.top = `${I - F * 0.5}px`;
        warmGlow.style.width = `${P * 1.6}px`;
        warmGlow.style.height = `${P * 1.6}px`;
        warmGlow.style.marginLeft = `${-P * 0.8}px`;
      }

      if (header) header.style.top = `${Math.max(24, I * 0.28)}px`;
      if (mantra) mantra.style.fontSize = `${Math.max(20, P * 0.05)}px`;

      [back, front].forEach((el) => {
        if (!el) return;
        el.style.left = `${ie}px`;
        el.style.top = `${I}px`;
        el.style.width = `${P}px`;
        el.style.height = `${F}px`;
      });

      if (flapWrap) {
        flapWrap.style.left = `${ie}px`;
        flapWrap.style.top = `${I}px`;
        flapWrap.style.width = `${P}px`;
        flapWrap.style.height = `${P * (468 / 988)}px`;
      }
      if (flapInner) {
        flapInner.style.height = `${P * (534 / 988)}px`;
      }

      if (card) {
        card.style.left = `${w / 2 - (te * ne) / 2}px`;
        card.style.top = `${h / 2 - (ee * ne) / 2}px`;
        card.style.width = `${te * ne}px`;
        card.style.height = `${ee * ne}px`;
        card.style.borderRadius = `${6 * ne}px`;
      }

      if (cardContent) cardContent.style.gap = `${Ce(0.018)}px`;
      if (cardMantra) cardMantra.style.fontSize = `${Ce(0.036)}px`;
      if (cardIntro) cardIntro.style.fontSize = `${Ce(0.031)}px`;
      if (cardNames) {
        const lines = (cardNames.innerText || "").split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
        const longest = Math.max(...lines.map((s) => s.length), 5);
        const ratio = longest > 8 ? Math.max(0.044, 0.074 * (8 / longest)) : 0.074;
        cardNames.style.fontSize = `${Ce(ratio)}px`;
        cardNames.style.marginTop = `${Ce(0.016)}px`;
      }
      if (cardDate) cardDate.style.fontSize = `${Ce(0.03)}px`;
      if (cardPlace) cardPlace.style.fontSize = `${Ce(0.026)}px`;

      if (sealWrap) {
        sealWrap.style.left = `${ie + P * 0.5 - P * 0.12}px`;
        sealWrap.style.top = `${I + F * 0.744 - P * 0.12}px`;
        sealWrap.style.width = `${P * 0.24}px`;
        sealWrap.style.height = `${P * 0.24}px`;
      }

      document.querySelectorAll(".wax-seal-initials").forEach((el) => {
        el.style.fontSize = `${P * 0.042}px`;
      });

      if (hint) {
        hint.style.top = `${I + F + Math.max(28, h * 0.045)}px`;
      }
    }

    layout();
    window.addEventListener("resize", layout, { passive: true });

    // Smooth auto-open animation when clicking the wax seal (interruptible by user wheel/touch)
    let autoScrollRaf = 0;
    const cancelAutoScroll = () => {
      if (autoScrollRaf) {
        cancelAnimationFrame(autoScrollRaf);
        autoScrollRaf = 0;
      }
    };
    window.addEventListener("wheel", cancelAutoScroll, { passive: true });
    window.addEventListener("touchstart", cancelAutoScroll, { passive: true });

    if (openBtn) {
      openBtn.addEventListener("click", () => {
        cancelAutoScroll();
        const rect = section.getBoundingClientRect();
        const targetY = rect.top + window.scrollY + (section.offsetHeight - window.innerHeight) * 0.9;
        if (prefersReducedMotion) {
          window.scrollTo(0, targetY);
          return;
        }
        const startY = window.scrollY;
        const startTime = performance.now();
        const duration = 4200;

        function animateScroll(now) {
          const t = clamp((now - startTime) / duration);
          const eased = easeButtonScroll(t);
          window.scrollTo(0, startY + (targetY - startY) * eased);
          if (t < 1) {
            autoScrollRaf = requestAnimationFrame(animateScroll);
          } else {
            autoScrollRaf = 0;
          }
        }
        autoScrollRaf = requestAnimationFrame(animateScroll);
      });
    }

    function render(p) {
      const { h, P, F, ne, re, I, ae } = dims;

      if (paperBg) {
        paperBg.style.transform = `scale(${lerp(1, 1.15, p)})`;
      }

      // Wax seal break
      const sealAlpha = mapKeyframes(p, [0.03, 0.08, 0.15], [1, 1, 0]);
      const lx = mapRange(p, 0.03, 0.15, 0, -P * 0.16, linear);
      const ly = mapRange(p, 0.03, 0.15, 0, P * 0.1, linear);
      const lrot = mapRange(p, 0.03, 0.15, 0, -32, linear);
      const rx = mapRange(p, 0.03, 0.15, 0, P * 0.16, linear);
      const ry = mapRange(p, 0.03, 0.15, 0, P * 0.12, linear);
      const rrot = mapRange(p, 0.03, 0.15, 0, 28, linear);
      const burstAlpha = mapKeyframes(p, [0, 0.03, 0.05], [0, 1, 0]);

      if (sealLeft) {
        sealLeft.style.transform = `translate3d(${lx}px, ${ly}px, 0) rotate(${lrot}deg)`;
        sealLeft.style.opacity = String(sealAlpha);
      }
      if (sealRight) {
        sealRight.style.transform = `translate3d(${rx}px, ${ry}px, 0) rotate(${rrot}deg)`;
        sealRight.style.opacity = String(sealAlpha);
      }
      if (sealBurst) sealBurst.style.opacity = String(burstAlpha);

      const headerOpacity = mapRange(p, 0, 0.12, 1, 0, linear);
      const headerY = mapRange(p, 0, 0.12, 0, -30, linear);

      if (sealRing && sealRing.parentElement) {
        sealRing.parentElement.style.opacity = String(headerOpacity);
      }
      if (openBtn) {
        openBtn.style.opacity = String(headerOpacity);
        openBtn.style.pointerEvents = p > 0.15 ? "none" : "auto";
      }
      if (header) {
        header.style.opacity = String(headerOpacity);
        header.style.transform = `translate3d(0, ${headerY}px, 0)`;
      }
      if (hint) hint.style.opacity = String(headerOpacity);

      // Flap 3D open (0.10 -> 0.33)
      const flapDeg = mapRange(p, 0.1, 0.33, 0, 180, easeInOut);
      if (flap) flap.style.transform = `rotateX(${flapDeg}deg)`;
      if (flapWrap) flapWrap.style.zIndex = p < 0.215 ? "4" : "1";
      if (flapShadow) {
        flapShadow.style.opacity = String(mapKeyframes(p, [0.1, 0.2, 0.215, 0.33], [0, 0.45, 0.45, 0]));
      }

      // Envelope drop & rotate (0.58 -> 0.82)
      const pocketY = mapRange(p, 0.58, 0.82, 0, h * 0.8, easeInOut);
      const pocketOpacity = mapRange(p, 0.62, 0.8, 1, 0, linear);
      const pocketRot = mapRange(p, 0.58, 0.82, 0, 5, linear);
      [back, front, flapWrap, sealWrap].forEach((el) => {
        if (!el) return;
        el.style.transform = `translate3d(0, ${pocketY}px, 0) rotate(${pocketRot}deg)`;
        el.style.opacity = String(pocketOpacity);
      });

      // Rising card
      const cardY = mapKeyframes(
        p,
        [0.3, 0.56, 0.6, 0.84],
        [ae(I + F * 0.14), ae(I + re), ae(I + re), 0],
        easeInOut
      );
      const cardScale = mapRange(p, 0.6, 0.84, 1 / ne, 1, easeInOut);
      if (card) {
        card.style.zIndex = p < 0.57 ? "2" : "6";
        card.style.transform = `translate3d(0, ${cardY}px, 0) scale(${cardScale})`;
      }

      // Warm glow & inner card text
      if (warmGlow) {
        warmGlow.style.opacity = String(mapKeyframes(p, [0.28, 0.5, 0.84, 0.95], [0, 1, 0.7, 0]));
      }
      const textOp = mapRange(p, 0.78, 0.88, 0, 1, linear);
      const textY = mapRange(p, 0.78, 0.9, 18, 0, linear);
      [cardMantra, cardIntro, cardDate, cardPlace].forEach((el) => {
        if (!el) return;
        el.style.opacity = String(textOp);
        el.style.transform = `translate3d(0, ${textY}px, 0)`;
      });

      // Petals fade in smoothly as card emerges
      const petalOp = mapKeyframes(p, [0, 0.35, 0.6, 1], [0.35, 0.35, 1, 1]);
      for (const pt of petalEls) {
        pt.style.opacity = String(petalOp);
      }

      if (scrollCue) {
        scrollCue.style.opacity = String(mapKeyframes(p, [0.88, 0.94, 0.985, 1], [0, 1, 1, 0]));
      }
      if (fade) {
        fade.style.opacity = String(mapRange(p, 0.93, 1, 0, 1, linear));
      }
    }

    function updateTarget() {
      spring.setTarget(prefersReducedMotion ? 0.84 : getSectionProgress(section));
    }

    function step(dt) {
      const active = !spring.isSettled();
      if (active) spring.step(dt);
      render(spring.value);
      return active;
    }

    updateTarget();
    spring.jump(spring.target);
    render(spring.value);

    return { updateTarget, step };
  }

  // =========================================================================
  // 4. HERO PALACE REVEAL (Exact Framer Iu component math + spring)
  // =========================================================================
  function initHero() {
    const section = document.getElementById("hero-section");
    const sticky = document.getElementById("hero-sticky");
    if (!section || !sticky) return { updateTarget: () => {}, step: () => false };

    const scene = document.getElementById("hero-scene");
    const skyWrap = document.getElementById("hero-sky-wrap");
    const skyImg = document.getElementById("hero-sky-img");
    const lake = document.getElementById("hero-lake");
    const lakeRefl = document.getElementById("hero-lake-reflection");
    const palaceRefl = document.getElementById("hero-palace-reflection");
    const palace = document.getElementById("hero-palace");
    const boat = document.getElementById("hero-boat");
    const textScrim = document.getElementById("hero-text-scrim");
    const glow = document.getElementById("hero-glow");
    const typography = document.getElementById("hero-typography");
    const mantra = document.getElementById("hero-mantra");
    const families = document.getElementById("hero-families");
    const names = document.getElementById("hero-names");
    const pill = document.getElementById("hero-pill");
    const pillDate = document.getElementById("hero-pill-date");
    const pillPlace = document.getElementById("hero-pill-place");
    const couple = document.getElementById("hero-couple");
    const toran = document.getElementById("hero-toran");
    const petalsWrap = document.getElementById("hero-petals-wrap");
    const arch = document.getElementById("hero-arch");
    const curtainLeft = document.getElementById("hero-curtain-left");
    const curtainRight = document.getElementById("hero-curtain-right");
    const scrollHint = document.getElementById("hero-scroll-hint");
    const fadeTop = document.getElementById("hero-fade-top");
    const fadeBottom = document.getElementById("hero-fade-bottom");

    const spring = createSpring(0, { stiffness: 70, damping: 24, mass: 0.6, restDelta: 0.0002 });

    // Populate falling hero petals
    const petalImgs = [
      "images/petal-1.webp",
      "images/petal-2.webp",
      "images/petal-3.webp",
      "images/petal-4.webp"
    ];
    let dims = {};

    function populatePetals(w) {
      if (!petalsWrap || prefersReducedMotion) return;
      petalsWrap.innerHTML = "";
      const count = isTouchOrNarrow ? 6 : 16;
      const r = (i, k) => (Math.sin(i * 91.7 + k * 13.3) + 1) / 2;
      for (let i = 0; i < count; i++) {
        const img = document.createElement("img");
        img.className = "hero-petal";
        img.alt = "";
        img.draggable = false;
        img.src = petalImgs[i % 4];
        img.style.left = `${r(i, 1) * w}px`;
        img.style.width = `${14 + r(i, 2) * 20}px`;
        const dur = 9 + r(i, 3) * 8;
        const delay = -r(i, 4) * 16;
        const sway = 30 + r(i, 5) * 60;
        const spin = (r(i, 6) > 0.5 ? 1 : -1) * (180 + r(i, 7) * 360);
        img.style.animationDuration = `${dur}s`;
        img.style.animationDelay = `${delay}s`;
        img.style.setProperty("--sway", `${sway}px`);
        img.style.setProperty("--sway-neg", `${-sway * 0.4}px`);
        img.style.setProperty("--spin-a", `${spin * 0.33}deg`);
        img.style.setProperty("--spin-b", `${spin * 0.66}deg`);
        img.style.setProperty("--spin", `${spin}deg`);
        petalsWrap.appendChild(img);
      }
    }

    function layout() {
      const w = sticky.clientWidth || window.innerWidth;
      const T = sticky.clientHeight || window.innerHeight;
      const E = w / T < 0.9; // portrait / mobile check

      const D = T * (E ? 0.63 : 0.64);
      const O = Math.max(D / 0.85, w / 1.777);
      const k = O * 1.777;
      const A = D - 0.85 * O;
      const j = (w - k) / 2;

      const M = E ? w * 0.98 : Math.min(w * 0.56, T * 1.25);
      const N = (M * 573) / 1134;
      const P = E ? -w * 0.2 : w * 0.02;
      const F = D + T * 0.035;

      const ee = E ? w * 0.6 : Math.min(w * 0.25, T * 0.42);
      const te = (ee * 723) / 1200;
      const ne = D + (T - D) * 0.66;

      const re = E ? T * 0.36 : T * 0.66;
      const I = (re * 1074) / 1403;
      const ie = E ? (w - I) / 2 : w * 0.63 - I / 2;

      const ae = E ? w * 1.3 : Math.min(w * 1.04, (T * 0.3 * 1800) / 567);
      const oe = (ae * 567) / 1800;

      const R = Math.min(T * 0.9, (w * 0.95 * 1444) / 1054);
      const se = (R * 1054) / 1444;

      const z = T * 1.04;
      const ce = Math.max(w * 0.34, z * 0.31);
      const B = E ? Math.min(w * 0.125, 56) : Math.min(w * 0.062, T * 0.11, 96);

      const rawNames = names ? (names.dataset.raw || names.textContent || "").trim() : "";
      if (names) names.dataset.raw = rawNames;
      const multiLineNames = E || rawNames.length > 16;
      const formattedNames = multiLineNames
        ? rawNames.replace(/\s*&\s*/, "\n&\n")
        : rawNames.replace(/\n&\n/g, " & ");
      const longestNameLine = Math.max(
        ...formattedNames.split("\n").map((s) => s.trim().length),
        8
      );
      const Bnames =
        longestNameLine > 10 ? B * Math.min(1, (10 / longestNameLine) * 1.15) : B;

      const V = E
        ? { left: w * 0.05, width: w * 0.9, top: oe * 1.02 }
        : {
            left: w * 0.04,
            width: w * 0.44,
            top: multiLineNames ? Math.max(oe * 0.54, T * 0.16) : Math.max(oe * 0.72, T * 0.22)
          };
      const H = E ? w * 0.8 : w * 0.36;

      dims = { w, T, E, ee, re, oe, ce };

      if (skyWrap) {
        skyWrap.style.left = `${-w * 0.05}px`;
        skyWrap.style.width = `${w * 1.1}px`;
        skyWrap.style.height = `${D}px`;
      }
      if (skyImg) {
        skyImg.style.left = `${j - w * 0.03 + w * 0.05}px`;
        skyImg.style.top = `${A}px`;
        skyImg.style.width = `${k + w * 0.06}px`;
        skyImg.style.height = `${O}px`;
      }
      if (lake) {
        lake.style.top = `${D}px`;
        lake.style.width = `${w}px`;
        lake.style.height = `${T - D}px`;
      }
      if (lakeRefl) {
        lakeRefl.style.left = `${j - w * 0.03}px`;
        lakeRefl.style.top = `${-0.15 * O}px`;
        lakeRefl.style.width = `${k + w * 0.06}px`;
        lakeRefl.style.height = `${O}px`;
      }
      if (palaceRefl) {
        palaceRefl.style.top = `${F - D}px`;
        palaceRefl.style.right = `${P}px`;
        palaceRefl.style.width = `${M}px`;
        palaceRefl.style.height = `${N}px`;
      }
      if (palace) {
        palace.style.top = `${F - N}px`;
        palace.style.right = `${P}px`;
        palace.style.width = `${M}px`;
        palace.style.height = `${N}px`;
      }
      if (boat) {
        boat.style.top = `${ne - te}px`;
        boat.style.width = `${ee}px`;
        boat.style.height = `${te}px`;
      }
      if (textScrim) {
        textScrim.style.background = E
          ? "linear-gradient(180deg, rgba(30,4,10,.82) 0%, rgba(30,4,10,.72) 40%, rgba(30,4,10,.35) 56%, rgba(30,4,10,0) 66%)"
          : "linear-gradient(90deg, rgba(30,4,10,.78) 0%, rgba(30,4,10,.5) 38%, rgba(30,4,10,0) 58%)";
      }
      if (glow) {
        glow.style.width = `${H}px`;
        glow.style.height = `${H}px`;
        glow.style.left = `${V.left + V.width / 2 - H / 2}px`;
        glow.style.top = `${V.top + B * (E ? 3.4 : 2.6) - H / 2}px`;
      }
      if (typography) {
        typography.style.left = `${V.left}px`;
        typography.style.width = `${V.width}px`;
        typography.style.top = `${V.top}px`;
      }
      if (mantra) {
        mantra.style.fontSize = `${Math.max(18, B * 0.36)}px`;
        mantra.style.marginBottom = `${B * 0.18}px`;
      }
      if (families) {
        families.style.fontSize = `${Math.max(11, B * 0.19)}px`;
        families.style.marginBottom = `${B * 0.28}px`;
      }
      if (names) {
        names.style.fontSize = `${Bnames}px`;
        names.textContent = formattedNames;
      }
      if (pill) pill.style.marginTop = `${B * 0.32}px`;
      if (pillDate) pillDate.style.fontSize = `${Math.max(14, B * 0.25)}px`;
      if (pillPlace) pillPlace.style.fontSize = `${Math.max(11, B * 0.17)}px`;

      if (couple) {
        couple.style.left = `${ie}px`;
        couple.style.top = `${T - re * 0.94}px`;
        couple.style.width = `${I}px`;
        couple.style.height = `${re}px`;
      }
      if (toran) {
        toran.style.left = `${(w - ae) / 2}px`;
        toran.style.width = `${ae}px`;
        toran.style.height = `${oe}px`;
      }
      if (arch) {
        arch.style.left = `${(w - se) / 2}px`;
        arch.style.top = `${(T - R) / 2}px`;
        arch.style.width = `${se}px`;
        arch.style.height = `${R}px`;
      }
      [curtainLeft, curtainRight].forEach((el) => {
        if (!el) return;
        el.style.top = `${-T * 0.02}px`;
        el.style.width = `${ce}px`;
        el.style.height = `${z}px`;
      });
      if (scrollHint) scrollHint.style.bottom = `${T * 0.05}px`;
      if (fadeBottom) fadeBottom.style.height = `${T * 0.22}px`;
      if (fadeTop) fadeTop.style.height = `${T * 0.3}px`;

      populatePetals(w);
    }

    layout();
    window.addEventListener("resize", layout, { passive: true });

    function render(S) {
      const { w, E, ee, re, oe, ce } = dims;

      const curtainX = mapRange(S, 0.03, 0.3, 0, ce * 1.08);
      const curtainSkew = mapRange(S, 0.03, 0.3, 0, 4);
      const hintOpacity = mapRange(S, 0, 0.08, 1, 0);
      const topFadeOpacity = mapRange(S, 0, 0.14, 1, 0);

      const archScale = mapRange(S, 0.16, 0.56, 1, 5.2, easeArch);
      const archOpacity = mapRange(S, 0.44, 0.56, 1, 0);

      const sceneScale = mapRange(S, 0.16, 0.58, 1.32, 1, easeScene);
      const skyX = mapRange(S, 0.2, 1, w * 0.015, -w * 0.015, linear);
      const palX = mapRange(S, 0.2, 1, w * 0.03, -w * 0.025, linear);
      const boatX = mapRange(S, 0.18, 1, -ee * 1.05, E ? w * 0.32 : w * 0.33, linear);

      const toranY = mapRange(S, 0.47, 0.66, -oe * 1.25, -oe * 0.12, easeOut);
      const toranT = clamp((S - 0.5) / 0.32);
      const toranRot = toranT <= 0 ? 0 : 5 * Math.exp(-4 * toranT) * Math.sin(toranT * 15);

      const glowOpacity = mapRange(S, 0.52, 0.72, 0, E ? 0.16 : 0.3);
      const glowRotate = lerp(0, 140, S);
      const glowScale = mapRange(S, 0.5, 0.8, 0.7, 1);

      const scrimOpacity = mapRange(S, 0.5, 0.66, 0, 1);
      const mantraOp = mapRange(S, 0.52, 0.6, 0, 1);
      const mantraY = mapRange(S, 0.52, 0.62, 14, 0, easeOut);
      const famOp = mapRange(S, 0.56, 0.64, 0, 1);
      const namesOp = mapRange(S, 0.58, 0.7, 0, 1);
      const namesTrack = mapRange(S, 0.58, 0.76, 0.5, 0.04, easeOut);
      const namesBlur = mapRange(S, 0.58, 0.72, 10, 0);
      const pillOp = mapRange(S, 0.7, 0.8, 0, 1);
      const pillY = mapRange(S, 0.7, 0.8, 12, 0, easeOut);
      const coupleY = mapRange(S, 0.72, 0.94, re * 0.55, 0, easeOut);
      const coupleOp = mapRange(S, 0.72, 0.84, 0, 1);
      const petalsOp = mapRange(S, 0.48, 0.62, 0, 1);

      if (curtainLeft) curtainLeft.style.transform = `translate3d(${-curtainX}px, 0, 0) skewY(${curtainSkew}deg)`;
      if (curtainRight) curtainRight.style.transform = `translate3d(${curtainX}px, 0, 0) skewY(${-curtainSkew}deg)`;
      if (scrollHint) scrollHint.style.opacity = String(hintOpacity);
      if (fadeTop) fadeTop.style.opacity = String(topFadeOpacity);

      if (arch) {
        arch.style.transform = `scale(${archScale})`;
        arch.style.opacity = String(archOpacity);
      }

      if (scene) scene.style.transform = `scale(${sceneScale})`;
      if (skyWrap) skyWrap.style.transform = `translate3d(${skyX}px, 0, 0)`;
      if (palace) palace.style.transform = `translate3d(${palX}px, 0, 0)`;
      if (palaceRefl) palaceRefl.style.transform = `translate3d(${palX}px, 0, 0) scaleY(-1)`;
      if (boat) boat.style.transform = `translate3d(${boatX}px, 0, 0)`;

      if (toran) toran.style.transform = `translate3d(0, ${toranY}px, 0) rotate(${toranRot}deg)`;
      if (textScrim) textScrim.style.opacity = String(scrimOpacity);
      if (glow) {
        glow.style.opacity = String(glowOpacity);
        glow.style.transform = `rotate(${glowRotate}deg) scale(${glowScale})`;
      }
      if (mantra) {
        mantra.style.opacity = String(mantraOp);
        mantra.style.transform = `translate3d(0, ${mantraY}px, 0)`;
      }
      if (families) families.style.opacity = String(famOp);
      if (names) {
        names.style.opacity = String(namesOp);
        names.style.letterSpacing = `${namesTrack}em`;
        const blurPart = namesBlur > 0.05 ? `blur(${namesBlur.toFixed(2)}px) ` : "";
        names.style.filter = `${blurPart}drop-shadow(0 3px 10px rgba(20,2,6,.95)) drop-shadow(0 0 2px rgba(20,2,6,.8))`;
      }
      if (pill) {
        pill.style.opacity = String(pillOp);
        pill.style.transform = `translate3d(0, ${pillY}px, 0)`;
      }
      if (couple) {
        couple.style.opacity = String(coupleOp);
        couple.style.transform = `translate3d(0, ${coupleY}px, 0)`;
      }
      if (petalsWrap) petalsWrap.style.opacity = String(petalsOp);
    }

    function updateTarget() {
      spring.setTarget(prefersReducedMotion ? 0.85 : getSectionProgress(section));
    }

    function step(dt) {
      const active = !spring.isSettled();
      if (active) spring.step(dt);
      render(spring.value);
      return active;
    }

    updateTarget();
    spring.jump(spring.target);
    render(spring.value);

    return { updateTarget, step };
  }

  // =========================================================================
  // 5. INTERACTIVE GOLD SCRATCH CARD (Local Foil + 36 Confetti Petals)
  // =========================================================================
  function initScratchCard() {
    const card = document.getElementById("scratch-card");
    const canvas = document.getElementById("scratch-canvas");
    const revealBtn = document.getElementById("scratch-reveal-btn");
    const dateEl = document.getElementById("scratch-date");
    const placeEl = document.getElementById("scratch-place");
    if (!card || !canvas) return;

    const ctx = canvas.getContext("2d");
    const cols = 24;
    const rows = 12;
    const totalCells = cols * rows;
    const threshold = 0.5;
    const brush = 36;

    const scratchedCells = new Set();
    let lastPoint = null;
    let hasStarted = false;
    let isDone = false;
    let box = { w: 420, h: 220 };

    const foilImg = new Image();
    let foilLoaded = false;
    foilImg.onload = () => {
      foilLoaded = true;
      if (!hasStarted) paintFoil();
    };
    foilImg.src = "images/gold-foil.webp";

    function paintFoil() {
      if (hasStarted) return;
      const rect = card.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      box = { w: rect.width || 420, h: rect.height || 220 };

      canvas.width = Math.max(1, Math.floor(box.w * dpr));
      canvas.height = Math.max(1, Math.floor(box.h * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.globalCompositeOperation = "source-over";

      ctx.fillStyle = "#C9A24D";
      ctx.fillRect(0, 0, box.w, box.h);

      if (foilLoaded) {
        const scale = Math.max(box.w / foilImg.width, box.h / foilImg.height);
        const drawW = foilImg.width * scale;
        const drawH = foilImg.height * scale;
        ctx.drawImage(foilImg, (box.w - drawW) / 2, (box.h - drawH) / 2, drawW, drawH);
      }

      if (dateEl) dateEl.style.fontSize = `${Math.min(38, box.w * 0.085)}px`;
      if (placeEl) placeEl.style.fontSize = `${Math.min(20, box.w * 0.048)}px`;
    }

    function burstConfetti() {
      if (prefersReducedMotion) return;
      const confettiBgs = [
        "linear-gradient(160deg,#FFC15E,#D9822B)",
        "linear-gradient(160deg,#D8424F,#7A0F1E)",
        "linear-gradient(160deg,#FFD98A,#C9A24D)"
      ];
      const uu = (i, k) => {
        const n = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
        return n - Math.floor(n);
      };
      for (let i = 0; i < 36; i++) {
        const angle = uu(i, 1) * Math.PI * 2;
        const dist = 120 + uu(i, 2) * 220;
        const tx = Math.cos(angle) * dist;
        const tyBase = Math.sin(angle) * dist;
        const span = document.createElement("span");
        span.className = "scratch-confetti-petal";
        span.style.background = confettiBgs[i % 3];
        span.style.setProperty("--tx", `${tx}px`);
        span.style.setProperty("--ty-mid", `${tyBase - 60}px`);
        span.style.setProperty("--ty-end", `${tyBase + 160}px`);
        span.style.setProperty("--rot", `${uu(i, 3) * 720}deg`);
        span.style.setProperty("--dur", `${2.2 + uu(i, 4)}s`);
        card.appendChild(span);
        setTimeout(() => span.remove(), 3500);
      }
    }

    function finishReveal() {
      if (isDone) return;
      isDone = true;
      canvas.classList.add("is-revealed");
      card.classList.add("is-done");
      burstConfetti();
    }

    function scratchStroke(x, y) {
      if (isDone) return;
      ctx.globalCompositeOperation = "destination-out";
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.lineWidth = brush;
      ctx.beginPath();
      const prev = lastPoint ?? { x, y };
      ctx.moveTo(prev.x, prev.y);
      ctx.lineTo(x, y);
      ctx.stroke();
      lastPoint = { x, y };

      const radius = brush / 2;
      const minC = Math.floor(((x - radius) / box.w) * cols);
      const maxC = Math.floor(((x + radius) / box.w) * cols);
      const minR = Math.floor(((y - radius) / box.h) * rows);
      const maxR = Math.floor(((y + radius) / box.h) * rows);
      for (let c = minC; c <= maxC; c++) {
        for (let r = minR; r <= maxR; r++) {
          if (c >= 0 && c < cols && r >= 0 && r < rows) {
            scratchedCells.add(r * cols + c);
          }
        }
      }
      if (scratchedCells.size / totalCells >= threshold) {
        finishReveal();
      }
    }

    function getPos(e) {
      const rect = canvas.getBoundingClientRect();
      return { x: e.clientX - rect.left, y: e.clientY - rect.top };
    }

    canvas.addEventListener("pointerdown", (e) => {
      if (isDone) return;
      hasStarted = true;
      card.classList.add("is-scratching");
      canvas.setPointerCapture(e.pointerId);
      lastPoint = null;
      const pt = getPos(e);
      scratchStroke(pt.x, pt.y);
    });

    canvas.addEventListener("pointermove", (e) => {
      if (isDone || lastPoint === null) return;
      const pt = getPos(e);
      scratchStroke(pt.x, pt.y);
    });

    const endStroke = () => {
      lastPoint = null;
    };
    canvas.addEventListener("pointerup", endStroke);
    canvas.addEventListener("pointercancel", endStroke);

    if (revealBtn) {
      revealBtn.addEventListener("click", finishReveal);
    }

    paintFoil();
    if ("ResizeObserver" in window) {
      const ro = new ResizeObserver(() => {
        if (!hasStarted) paintFoil();
      });
      ro.observe(card);
    }
  }

  // =========================================================================
  // 6. LIVE COUNTDOWN TIMER
  // =========================================================================
  function initCountdown() {
    const section = document.getElementById("countdown");
    if (!section) return;

    const targetIso = section.dataset.weddingDate || "2027-07-08T19:30:00+05:30";
    const targetMs = new Date(targetIso).getTime();

    const daysEl = document.getElementById("cd-days");
    const hoursEl = document.getElementById("cd-hours");
    const minsEl = document.getElementById("cd-minutes");
    const secsEl = document.getElementById("cd-seconds");

    const ringDays = document.getElementById("ring-days");
    const ringHours = document.getElementById("ring-hours");
    const ringMins = document.getElementById("ring-minutes");
    const ringSecs = document.getElementById("ring-seconds");
    const gridEl = document.getElementById("countdown-grid");

    const CIRCUMFERENCE = 2 * Math.PI * 46;
    const pad = (n) => String(Math.max(0, n)).padStart(2, "0");

    function setRing(el, fraction) {
      if (!el) return;
      el.style.strokeDashoffset = String(CIRCUMFERENCE * (1 - clamp(fraction)));
    }

    function tick() {
      const diff = Number.isNaN(targetMs) ? 0 : Math.max(0, targetMs - Date.now());
      const totalSecs = Math.floor(diff / 1000);
      const days = Math.floor(totalSecs / 86400);
      const hours = Math.floor((totalSecs % 86400) / 3600);
      const mins = Math.floor((totalSecs % 3600) / 60);
      const secs = totalSecs % 60;

      if (daysEl) daysEl.textContent = pad(days);
      if (hoursEl) hoursEl.textContent = pad(hours);
      if (minsEl) minsEl.textContent = pad(mins);
      if (secsEl) secsEl.textContent = pad(secs);

      setRing(ringDays, (days % 365) / 365);
      setRing(ringHours, hours / 24);
      setRing(ringMins, mins / 60);
      setRing(ringSecs, secs / 60);

      if (gridEl) {
        gridEl.setAttribute(
          "aria-label",
          `${days} days, ${hours} hours, ${mins} minutes and ${secs} seconds to go`
        );
      }
    }

    tick();
    setInterval(tick, 1000);
  }

  // =========================================================================
  // 7. CELEBRATION DETAILS PROCESSION CAROUSEL (Exact Framer id math + spring)
  // =========================================================================
  function initProcession() {
    const section = document.getElementById("celebrations");
    const sticky = document.getElementById("procession-sticky");
    const track = document.getElementById("procession-track");
    const viewport = document.getElementById("procession-viewport");
    const elephant = document.getElementById("procession-elephant");
    const elephantImg = elephant ? elephant.querySelector("img") : null;
    const line = document.getElementById("procession-line");
    const header = document.getElementById("procession-header");
    const titleEl = document.getElementById("procession-title");
    const accentEl = document.getElementById("procession-accent");
    if (!section || !sticky || !track) return { updateTarget: () => {}, step: () => false };

    const cards = Array.from(track.querySelectorAll(".event-card"));
    if (!cards.length) return { updateTarget: () => {}, step: () => false };

    const spring = createSpring(0, { stiffness: 70, damping: 24, mass: 0.6, restDelta: 0.0002 });
    let dims = {};

    function layout() {
      const g = sticky.clientWidth || window.innerWidth;
      const b = sticky.clientHeight || window.innerHeight;
      const S = g / b < 0.9;
      const w = cards.length;
      const T = S ? Math.min(g * 0.8, b * 0.49 * 0.75) : Math.min(b * 0.6 * 0.75, 400);
      const E = (T * 4) / 3;
      const D = S ? g * 0.1 : T * 0.22;
      const O = S ? b * 0.53 - E / 2 : b * 0.55 - E / 2;
      const k = g / 2 - T / 2 + (S ? g * 0.15 : g * 0.22);
      const A = g / 2 - T / 2 - (w - 1) * (T + D);

      const M = S ? g * 0.42 : Math.min(g * 0.17, b * 0.26);
      const N = (M * 967) / 1200;
      const P = b * 0.985;

      dims = { g, b, S, T, D, k, A, M };

      if (header) header.style.top = `${S ? b * 0.05 : b * 0.06}px`;
      if (titleEl) titleEl.style.fontSize = `${S ? 34 : Math.min(52, b * 0.065)}px`;
      if (accentEl) accentEl.style.fontSize = `${S ? 20 : 24}px`;

      if (viewport) viewport.style.top = `${O}px`;
      track.style.gap = `${D}px`;

      const h = (r) => T * r;
      cards.forEach((card) => {
        card.style.width = `${T}px`;
        card.style.height = `${E}px`;
        const kicker = card.querySelector(".event-kicker");
        const tit = card.querySelector(".event-title");
        const tim = card.querySelector(".event-time");
        const div = card.querySelector(".event-divider");
        const desc = card.querySelector(".event-desc");

        if (kicker) kicker.style.fontSize = `${Math.max(15, h(0.05))}px`;
        if (tit) {
          tit.style.fontSize = `${Math.max(19, h(0.068))}px`;
          tit.style.margin = `${h(0.006)}px 0 ${h(0.012)}px`;
        }
        if (tim) {
          tim.style.fontSize = `${Math.max(10, h(0.03))}px`;
          tim.style.marginBottom = `${h(0.018)}px`;
        }
        if (div) {
          div.style.width = `${h(0.22)}px`;
          div.style.marginBottom = `${h(0.018)}px`;
        }
        if (desc) desc.style.fontSize = `${Math.max(13, h(0.041))}px`;
      });

      if (line) line.style.top = `${P - 1}px`;
      if (elephant) {
        elephant.style.top = `${P - N}px`;
        elephant.style.width = `${M}px`;
        elephant.style.height = `${N}px`;
      }
    }

    layout();
    window.addEventListener("resize", layout, { passive: true });

    function render(hVal) {
      const { g, T, D, k, A, M } = dims;
      const trackX = mapRange(hVal, 0.04, 0.94, k, A, linear);
      track.style.transform = `translate3d(${trackX}px, 0, 0)`;

      const denom = Math.max(g * 0.55, T * 1.2);
      cards.forEach((card, i) => {
        const s = i * (T + D) + T / 2;
        const c = (trackX + s - g / 2) / denom;
        const rotY = clamp(c, -1, 1) * -28;
        const scale = 1 - Math.min(1, Math.abs(c)) * 0.16;
        const opacity = 1 - Math.min(1.3, Math.abs(c)) * 0.5;
        const y = Math.min(1, Math.abs(c)) * T * 0.06;

        card.style.opacity = String(opacity);
        card.style.transform = `translate3d(0, ${y}px, 0) scale(${scale}) rotateY(${rotY}deg)`;
      });

      if (header) header.style.opacity = String(mapRange(hVal, 0, 0.05, 0.6, 1, linear));

      if (elephant) {
        const eleX = lerp(-M * 1.05, g + M * 0.05, hVal);
        elephant.style.transform = `translate3d(${eleX}px, 0, 0)`;
      }
      if (elephantImg) {
        const eleY = Math.abs(Math.sin(hVal * 70)) * -3;
        const eleRot = Math.sin(hVal * 70) * 1.1;
        elephantImg.style.transform = `translate3d(0, ${eleY}px, 0) rotate(${eleRot}deg)`;
      }
    }

    function updateTarget() {
      spring.setTarget(prefersReducedMotion ? 0.3 : getSectionProgress(section));
    }

    function step(dt) {
      const active = !spring.isSettled();
      if (active) spring.step(dt);
      render(spring.value);
      return active;
    }

    updateTarget();
    spring.jump(spring.target);
    render(spring.value);

    return { updateTarget, step };
  }

  // =========================================================================
  // 8. TRADITIONS THAT BIND GENERATIONS (7 PHERAS - Exact Framer Zu math + spring)
  // =========================================================================
  function initPheras() {
    const section = document.getElementById("traditions");
    const sticky = document.getElementById("pheras-sticky");
    const header = document.getElementById("pheras-header");
    const titleEl = document.getElementById("pheras-title");
    const accentEl = document.getElementById("pheras-accent");
    const mandala = document.getElementById("pheras-mandala");
    const firePhoto = document.getElementById("pheras-fire-photo");
    const ringSvg = document.getElementById("pheras-ring-svg");
    const progressRing = document.getElementById("pheras-progress-ring");
    const flamesWrap = document.getElementById("pheras-flames");
    const orb = document.getElementById("pheras-orb");
    const listViewport = document.getElementById("pheras-list-viewport");
    const listTrack = document.getElementById("pheras-list-track");
    if (!section || !sticky || !listTrack) return { updateTarget: () => {}, step: () => false };

    const items = Array.from(listTrack.querySelectorAll(".phera-item"));
    const w = Math.max(1, items.length);
    const spring = createSpring(0, { stiffness: 70, damping: 24, mass: 0.6, restDelta: 0.0002 });

    const flames = [];
    if (flamesWrap) {
      flamesWrap.innerHTML = "";
      for (let i = 0; i < w; i++) {
        const flame = document.createElement("div");
        flame.className = "phera-flame";
        flamesWrap.appendChild(flame);
        flames.push(flame);
      }
    }

    let dims = {};
    function layout() {
      const g = sticky.clientWidth || window.innerWidth;
      const b = sticky.clientHeight || window.innerHeight;
      const S = g / b < 0.9;
      const T = S ? Math.min(g * 0.8, b * 0.4) : Math.min(b * 0.6, g * 0.38);
      const E = T / 2;
      const D = E - 10;
      const O = S ? (g - T) / 2 : g * 0.3 - E;
      const k = S ? b * 0.17 : b * 0.6 - E;
      const A = S ? 150 : 170;
      const j = S
        ? { left: g * 0.08, width: g * 0.84, top: k + T + b * 0.03, height: b * 0.97 - (k + T + b * 0.03) }
        : { left: g * 0.54, width: Math.min(g * 0.38, 460), top: b * 0.25, height: b * 0.7 };

      dims = { E, D, A, jH: j.height };

      if (header) header.style.top = `${S ? b * 0.04 : b * 0.06}px`;
      if (titleEl) titleEl.style.fontSize = `${S ? 30 : Math.min(50, b * 0.062)}px`;
      if (accentEl) accentEl.style.fontSize = `${S ? 19 : 23}px`;

      if (mandala) {
        mandala.style.left = `${O}px`;
        mandala.style.top = `${k}px`;
        mandala.style.width = `${T}px`;
        mandala.style.height = `${T}px`;
      }
      if (firePhoto) {
        firePhoto.style.left = `${T * 0.16}px`;
        firePhoto.style.top = `${T * 0.16}px`;
        firePhoto.style.width = `${T * 0.68}px`;
        firePhoto.style.height = `${T * 0.68}px`;
      }
      if (ringSvg) {
        ringSvg.setAttribute("viewBox", `0 0 ${T} ${T}`);
        const circles = ringSvg.querySelectorAll("circle");
        circles.forEach((c) => {
          c.setAttribute("cx", String(E));
          c.setAttribute("cy", String(E));
          c.setAttribute("r", String(D));
        });
      }

      flames.forEach((flame, i) => {
        const angle = (i / w) * Math.PI * 2 - Math.PI / 2;
        flame.style.left = `${E + Math.cos(angle) * D - 7}px`;
        flame.style.top = `${E + Math.sin(angle) * D - 7}px`;
      });

      if (listViewport) {
        listViewport.style.left = `${j.left}px`;
        listViewport.style.width = `${j.width}px`;
        listViewport.style.top = `${j.top}px`;
        listViewport.style.height = `${j.height}px`;
      }
      items.forEach((item) => {
        item.style.height = `${A}px`;
      });
    }

    layout();
    window.addEventListener("resize", layout, { passive: true });

    function render(hVal) {
      const { E, D, A, jH } = dims;
      const M = clamp((hVal - 0.06) / 0.88);
      const N = Math.min(w - 1, Math.max(0, M * w - 0.5));
      const P = M * w;
      const F = jH / 2 - A / 2 - N * A;
      const ee = M * 360 - 90;
      const orbX = E + Math.cos((ee * Math.PI) / 180) * D - 9;
      const orbY = E + Math.sin((ee * Math.PI) / 180) * D - 9;
      const fireScale = lerp(0.92, 1.04, M);

      if (progressRing) progressRing.style.strokeDashoffset = String(1 - M);
      if (firePhoto) firePhoto.style.transform = `scale(${fireScale})`;
      if (orb) {
        orb.style.left = `${orbX}px`;
        orb.style.top = `${orbY}px`;
      }

      flames.forEach((flame, i) => {
        const o = clamp((P - i) * 2 + 1);
        flame.style.transform = `scale(${lerp(0.6, 1.15, o)}) rotate(-45deg)`;
        flame.style.opacity = String(lerp(0.35, 1, o));
        flame.style.boxShadow = `0 0 ${4 + o * 18}px ${o * 6}px rgba(255,190,90,${0.15 + o * 0.55})`;
      });

      listTrack.style.transform = `translate3d(0, ${F}px, 0)`;

      items.forEach((item, i) => {
        const dist = Math.abs(N - i);
        const op = mapKeyframes(dist, [0, 1, 2.2], [1, 0.32, 0.08]);
        const sc = mapKeyframes(dist, [0, 1], [1, 0.94]);
        item.style.opacity = String(op);
        item.style.transform = `scale(${sc})`;
      });
    }

    function updateTarget() {
      spring.setTarget(prefersReducedMotion ? 0.4 : getSectionProgress(section));
    }

    function step(dt) {
      const active = !spring.isSettled();
      if (active) spring.step(dt);
      render(spring.value);
      return active;
    }

    updateTarget();
    spring.jump(spring.target);
    render(spring.value);

    return { updateTarget, step };
  }

  // =========================================================================
  // 9. BOOTSTRAP & UNIFIED 60/120FPS SPRING LOOP
  // =========================================================================
  document.addEventListener("DOMContentLoaded", () => {
    initGoldDust();
    initScratchCard();
    initCountdown();

    const reveals = initRevealSprings();
    const envelope = initEnvelope();
    const hero = initHero();
    const procession = initProcession();
    const pheras = initPheras();

    let rafId = 0;
    let lastTime = performance.now();

    function tick(now) {
      rafId = 0;
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      let stillMoving = false;
      if (reveals.stepAll(dt)) stillMoving = true;
      if (envelope.step(dt)) stillMoving = true;
      if (hero.step(dt)) stillMoving = true;
      if (procession.step(dt)) stillMoving = true;
      if (pheras.step(dt)) stillMoving = true;

      if (stillMoving) {
        rafId = requestAnimationFrame(tick);
      }
    }

    function onScrollOrResize() {
      reveals.updateTargets();
      envelope.updateTarget();
      hero.updateTarget();
      procession.updateTarget();
      pheras.updateTarget();

      if (!rafId) {
        lastTime = performance.now();
        rafId = requestAnimationFrame(tick);
      }
    }

    window.addEventListener("scroll", onScrollOrResize, { passive: true });
    window.addEventListener("resize", onScrollOrResize, { passive: true });
    onScrollOrResize();
  });
})();
