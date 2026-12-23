// The 2D-canvas baseline arm: same shared DOM, `ns:select` state, pointer spring, pause, visibility
// and reduced-motion contract as the WebGL arm, drawn as a seeded 500-point flow field. It is the
// control arm and stays small on purpose; the two arms are compared on look, not payload.

const canvas = document.querySelector('[data-flagship-canvas]');
if (canvas !== null) run(canvas);

function run(canvas) {
  const ctx = canvas.getContext('2d', { alpha: false });
  if (ctx === null) return;
  const rows = [...document.querySelectorAll('[data-ns-row]')];
  const ids = rows.map((row) => row.dataset.nsId || row.dataset.preview || '');
  const accents = rows.map((row) => row.dataset.accent || '');
  const status = document.querySelector('[data-bench-status]');
  const freeze = document.querySelector('[data-freeze]');
  const media = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;
  const COLOURS = { vermilion: '#b23a1d', pine: '#1f4d3a', cobalt: '#1f3f8f', plum: '#5a2a52', ochre: '#7a4a00', teal: '#11575a', moss: '#3f5a1a', brick: '#8a2f1b' };
  const TAU = Math.PI * 2;
  const N = 500;
  let seed = 0x5eed1a7;
  const rnd = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  const pts = Array.from({ length: N }, () => ({ a: rnd() * TAU, r: 0.1 + rnd() * 0.8, z: rnd(), s: 0.5 + rnd() * 1.8 }));

  let reduced = Boolean(media?.matches);
  let picked = 0;
  let accent = '#ff5a2e';
  let w = 800, h = 450, dpr = 1, pw = 0, ph = 0, pdpr = 0;
  let time = 0, frames = 0, paused = false, hidden = false, running = false, raf = 0, last = null, lastDelta = 0;
  let measured = null;
  // Damped spring (stiffness 60, damping 18, mass 2.4), sub-stepped at 1/120 s.
  const spring = () => ({ x: 0, v: 0, t: 0 });
  const sx = spring(), sy = spring(), slide = spring();
  const step = (s, dt) => {
    let left = Math.min(0.05, Math.max(0, dt));
    while (left > 1e-6) {
      const d = Math.min(1 / 120, left);
      s.v += ((-60 * (s.x - s.t) - 18 * s.v) / 2.4) * d;
      s.x += s.v * d;
      left -= d;
    }
  };

  function resize() {
    const r = canvas.getBoundingClientRect();
    const nw = Math.max(1, Math.round(r.width || 800));
    const nh = Math.max(1, Math.round(r.height || (nw * 9) / 16));
    const nd = Math.min(Math.max(1, devicePixelRatio || 1), (innerWidth || nw) < 768 ? 1.25 : 1.75);
    if (nw === pw && nh === ph && nd === pdpr) return;
    pw = nw; ph = nh; pdpr = nd; w = nw; h = nh; dpr = nd;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (status !== null && !reduced) status.textContent = `2D canvas / ${N} points / DPR ${dpr.toFixed(2)}`;
    if (frames > 0 && !running) paint(0);
  }

  function draw(dt = 0) {
    const start = measured === null ? 0 : performance.now();
    step(sx, dt); step(sy, dt); step(slide, dt);
    time += dt;
    const az = (32 * Math.PI) / 180 + sx.x * 0.7 + slide.x * 0.6;
    const cx = w * 0.46 + sx.x * w * 0.06;
    const cy = h * 0.5 + sy.x * h * 0.06;
    const unit = Math.min(w, h);
    ctx.fillStyle = '#07090b';
    ctx.fillRect(0, 0, w, h);

    // 500 seeded points on a polar flow, leaning with the damped spring.
    ctx.globalAlpha = 0.52;
    ctx.fillStyle = '#8cebff';
    for (const p of pts) {
      const a = p.a + time * 0.045 * p.s + az * 0.55;
      const r = p.r * unit * 0.62 + Math.sin(time * 0.35 + p.a * 3) * unit * 0.012;
      ctx.fillRect(cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.72, 0.8 + p.z * 1.4, 0.8 + p.z * 1.4);
    }
    ctx.globalAlpha = 1;

    // One ring with the ember notch, then the plate with an RGB-fringed edge.
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(az * 0.65);
    ctx.scale(1, 0.74 + 0.08 * Math.sin(az));
    const rr = unit * 0.31;
    ctx.lineWidth = Math.max(2, unit * 0.022);
    ctx.strokeStyle = 'rgba(240,233,219,.72)';
    ctx.beginPath(); ctx.arc(0, 0, rr, 0, TAU); ctx.stroke();
    ctx.lineWidth = 1;
    ctx.strokeStyle = 'rgba(140,235,255,.62)';
    ctx.beginPath(); ctx.arc(0, 0, rr * 0.84, 0, TAU); ctx.stroke();
    ctx.lineWidth = 3;
    ctx.strokeStyle = accent;
    ctx.beginPath(); ctx.moveTo(rr - unit * 0.03, 0); ctx.lineTo(rr + unit * 0.045, 0); ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.translate(w * 0.74, h * 0.68 + (slide.x - 0.5) * h * 0.04);
    ctx.rotate(-0.22);
    const bw = w * 0.16, bh = h * 0.16;
    ctx.fillStyle = 'rgba(24,34,44,.62)';
    ctx.fillRect(-bw / 2, -bh / 2, bw, bh);
    ctx.lineWidth = 1;
    ctx.strokeStyle = 'rgba(255,90,46,.55)';
    ctx.strokeRect(-bw / 2 - 2, -bh / 2, bw, bh);
    ctx.strokeStyle = 'rgba(140,235,255,.55)';
    ctx.strokeRect(-bw / 2 + 2, -bh / 2, bw, bh);
    ctx.strokeStyle = 'rgba(240,233,219,.35)';
    ctx.strokeRect(-bw / 2, -bh / 2, bw, bh);
    ctx.restore();

    if (measured !== null) ctx.getImageData(0, 0, 1, 1);
    const end = performance.now();
    if (measured !== null) {
      const gap = lastAt === 0 ? 0 : end - lastAt;
      lastAt = end;
      measured.samples.push(end - start);
      if (gap > 0) measured.rafs.push(gap);
      if (measured.samples.length >= measured.need) finishMeasure();
    } else {
      lastAt = end;
    }
  }
  let lastAt = 0;

  function paint(dt = 0) {
    lastDelta = Math.min(0.05, Math.max(0, dt));
    draw(lastDelta);
    frames += 1;
  }
  function stop() {
    running = false;
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
  }
  function loop(ts) {
    if (!running) return;
    raf = 0;
    const dt = last === null ? 0 : (ts - last) / 1000;
    last = ts;
    paint(dt);
    if (running && !paused && !hidden && !reduced) raf = requestAnimationFrame(loop);
  }
  function start() {
    if (running || paused || hidden || reduced) return;
    running = true;
    last = null;
    raf = requestAnimationFrame(loop);
  }
  function apply(value) {
    const index = typeof value === 'number' ? Math.round(value) : ids.indexOf(String(value ?? ''));
    picked = Math.min(Math.max(0, index < 0 ? 0 : index), Math.max(0, ids.length - 1));
    accent = COLOURS[accents[picked]] || '#ff5a2e';
    const target = picked / Math.max(1, ids.length);
    slide.t = target;
    if (reduced) {
      sx.x = sy.x = sx.v = sy.v = slide.v = 0;
      slide.x = target;
    }
    if (paused) return;
    if (reduced) paint(0);
  }
  function setPaused(next) {
    paused = Boolean(next);
    if (paused) stop();
    else start();
    if (freeze !== null) {
      freeze.setAttribute('aria-pressed', paused ? 'true' : 'false');
      freeze.textContent = paused ? 'Release optics' : 'Freeze optics';
    }
  }
  function stat(samples) {
    const v = samples.slice().sort((a, b) => a - b);
    const q = (k) => v.length === 0 ? 0 : v[Math.min(v.length - 1, Math.floor((v.length - 1) * k))];
    return { count: v.length, p50: q(0.5), p95: q(0.95), mean: v.length === 0 ? 0 : v.reduce((s, x) => s + x, 0) / v.length, max: v.length === 0 ? 0 : v[v.length - 1] };
  }
  function finishMeasure() {
    const state = measured;
    measured = null;
    state.resolve({ arm: '2d', frames: state.samples.length, workMs: stat(state.samples), rafMs: stat(state.rafs), drawCalls: 1, passes: 1, renderer: 'CanvasRenderingContext2D', canvas: [canvas.width, canvas.height], dpr, tier: w < 768 ? 'mobile' : 'desktop', reducedMotion: reduced });
  }

  resize();
  paint(0);
  if (!reduced) start();
  freeze?.addEventListener('click', () => setPaused(!paused));
  media?.addEventListener?.('change', (event) => {
    reduced = Boolean(event.matches);
    if (reduced) { stop(); paint(0); } else start();
    if (status !== null) status.textContent = reduced ? 'Reduced motion / static poster frame' : `2D canvas / ${N} points / DPR ${dpr.toFixed(2)}`;
  });
  document.addEventListener('visibilitychange', () => {
    hidden = document.visibilityState === 'hidden' || document.hidden === true;
    if (hidden) stop();
    else { last = null; start(); }
  });
  const stage = canvas.closest('.ns-stage') ?? canvas;
  stage.addEventListener?.('pointermove', (event) => {
    if (reduced || paused) return;
    const r = canvas.getBoundingClientRect();
    if (!r.width || !r.height) return;
    sx.t = Math.min(0.55, Math.max(-0.55, (((event.clientX - r.left) / r.width - 0.5) * 2) * 0.42));
    sy.t = Math.min(0.32, Math.max(-0.32, (((event.clientY - r.top) / r.height - 0.5) * 2) * 0.26));
  }, { passive: true });
  window.addEventListener('ns:select', (event) => apply(event.detail?.nsId ?? event.detail?.preview ?? 0));
  if (typeof ResizeObserver === 'function') new ResizeObserver(resize).observe(canvas);
  else addEventListener('resize', resize, { passive: true });

  window.__causticBench = {
    arm: '2d',
    get framesRendered() { return frames; },
    get paused() { return paused; },
    get reducedMotion() { return reduced; },
    get lastDelta() { return lastDelta; },
    get metrics() { return { arm: '2d', passes: 1, drawCalls: 1, renderer: 'CanvasRenderingContext2D', canvas: [canvas.width, canvas.height], dpr, tier: w < 768 ? 'mobile' : 'desktop', frames, reducedMotion: reduced, paused }; },
    select: apply,
    pause: setPaused,
    measure(count = 300) {
      return new Promise((resolve) => {
        if (reduced) { resolve({ arm: '2d', error: 'prefers-reduced-motion is reduce' }); return; }
        if (paused) setPaused(false);
        measured = { need: Math.max(1, Math.round(count)), samples: [], rafs: [], resolve };
      });
    },
  };
}
