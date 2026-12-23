// The WebGL arm of the single-ring caustic bench: three.js on WebGL2, three full-screen passes a
// frame (wall+ring, RGB refraction through a specimen plate, post), a damped pointer spring, and
// the reduced-motion / pause / visibility lifecycle from `./lifecycle.js`. The DOM bench is the
// page's real content; this canvas is decorative and never owns focus.

import {
  WebGLRenderer,
  Scene,
  OrthographicCamera,
  Mesh,
  BufferGeometry,
  BufferAttribute,
  RawShaderMaterial,
  WebGLRenderTarget,
  Vector2,
  LinearFilter,
  RGBAFormat,
  UnsignedByteType,
} from 'three';
import { createSpring, stepSpring } from './spring.js';
import { createStageController } from './lifecycle.js';
import { PASS_COUNT, PASS_NAMES, sceneFor, summarize, tierFor } from './scene.js';
import { VERTEX_SHADER, BACK_FRAGMENT, REFRACT_FRAGMENT, POST_FRAGMENT } from './shaders.js';

const ACCENTS = {
  vermilion: [0.70, 0.23, 0.11],
  pine: [0.12, 0.30, 0.23],
  cobalt: [0.12, 0.25, 0.56],
  plum: [0.35, 0.16, 0.32],
  ochre: [0.48, 0.29, 0.0],
  teal: [0.07, 0.34, 0.35],
  moss: [0.25, 0.35, 0.10],
  brick: [0.54, 0.18, 0.11],
};
const EMBER = [1.0, 0.35, 0.18];

function accentOf(name) {
  return ACCENTS[String(name ?? '')] ?? EMBER;
}

function clamp(value, low, high) {
  return Math.min(high, Math.max(low, value));
}

const canvas = document.querySelector('[data-flagship-canvas]');
if (canvas !== null) boot(canvas);

function boot(canvas) {
  const status = document.querySelector('[data-bench-status]');
  const freeze = document.querySelector('[data-freeze]');
  const rows = Array.from(document.querySelectorAll('[data-ns-row]'));
  const items = rows.map((row, index) => ({
    id: row.dataset.nsId || row.dataset.preview || String(index),
    slug: row.dataset.preview || '',
    accent: row.dataset.accent || '',
    azimuth: Number(row.dataset.nsAzimuth || 0),
    focal: Number(row.dataset.nsFocal || 1.4),
  }));

  let renderer;
  try {
    renderer = new WebGLRenderer({
      canvas,
      antialias: false,
      alpha: false,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: false,
    });
  } catch (error) {
    if (status !== null) status.textContent = 'WebGL2 is unavailable; the bench list below stays complete.';
    return;
  }

  const gl = renderer.getContext();
  const debugInfo = gl.getExtension('WEBGL_debug_renderer_info');
  const gpuName = debugInfo !== null
    ? String(gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL))
    : String(gl.getParameter(gl.RENDERER));

  renderer.setClearColor(0x07090b, 1);
  renderer.info.autoReset = false;

  const scene = new Scene();
  const camera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 3, -1, -1, 3]), 2));
  geometry.boundingSphere = null;

  const shared = {
    uRes: { value: new Vector2(1, 1) },
    uTime: { value: 0 },
    uAzimuth: { value: 0 },
    uElevation: { value: 0 },
    uVelocity: { value: 0 },
    uSpread: { value: 0.012 },
    uSlide: { value: 0 },
    uAccent: { value: { x: EMBER[0], y: EMBER[1], z: EMBER[2] } },
  };

  const tBack = new WebGLRenderTarget(1, 1, {
    minFilter: LinearFilter,
    magFilter: LinearFilter,
    format: RGBAFormat,
    type: UnsignedByteType,
    depthBuffer: false,
    stencilBuffer: false,
  });
  const tGlass = tBack.clone();

  const backMaterial = new RawShaderMaterial({
    vertexShader: VERTEX_SHADER,
    fragmentShader: BACK_FRAGMENT,
    uniforms: {
      uRes: shared.uRes,
      uTime: shared.uTime,
      uAzimuth: shared.uAzimuth,
      uElevation: shared.uElevation,
      uVelocity: shared.uVelocity,
      uSlide: shared.uSlide,
      uAccent: shared.uAccent,
    },
    depthTest: false,
    depthWrite: false,
  });
  const refractMaterial = new RawShaderMaterial({
    vertexShader: VERTEX_SHADER,
    fragmentShader: REFRACT_FRAGMENT,
    uniforms: {
      tBack: { value: tBack.texture },
      uRes: shared.uRes,
      uTime: shared.uTime,
      uVelocity: shared.uVelocity,
      uSlide: shared.uSlide,
      uAccent: shared.uAccent,
    },
    depthTest: false,
    depthWrite: false,
  });
  const postMaterial = new RawShaderMaterial({
    vertexShader: VERTEX_SHADER,
    fragmentShader: POST_FRAGMENT,
    uniforms: {
      tGlass: { value: tGlass.texture },
      uRes: shared.uRes,
      uTime: shared.uTime,
      uVelocity: shared.uVelocity,
    },
    depthTest: false,
    depthWrite: false,
  });

  const mesh = new Mesh(geometry, backMaterial);
  mesh.frustumCulled = false;
  scene.add(mesh);

  const sx = createSpring();
  const sy = createSpring();
  const slide = createSpring();
  let selectedIndex = 0;
  let pixelRatio = 1;
  let tier = tierFor(800, 1);
  let lastDrawCalls = 0;
  let lastFrameAt = 0;
  let measureState = null;
  let controller = null;
  let lastWidth = 0;
  let lastHeight = 0;
  let lastPixelRatio = 0;

  function resize() {
    const rect = canvas.getBoundingClientRect();
    const width = Math.max(1, Math.round(rect.width || 800));
    const height = Math.max(1, Math.round(rect.height || Math.round((width * 9) / 16)));
    tier = tierFor(window.innerWidth || width, window.devicePixelRatio || 1);
    const nextPixelRatio = tier.pixelRatio;
    if (width === lastWidth && height === lastHeight && nextPixelRatio === lastPixelRatio) return;
    lastWidth = width;
    lastHeight = height;
    lastPixelRatio = nextPixelRatio;
    pixelRatio = nextPixelRatio;
    renderer.setPixelRatio(pixelRatio);
    renderer.setSize(width, height, false);
    const bufferWidth = Math.max(1, Math.round(width * pixelRatio));
    const bufferHeight = Math.max(1, Math.round(height * pixelRatio));
    tBack.setSize(bufferWidth, bufferHeight);
    tGlass.setSize(bufferWidth, bufferHeight);
    shared.uRes.value.set(bufferWidth, bufferHeight);
    if (status !== null && !reducedNow) {
      status.textContent = `WebGL2 / ${PASS_COUNT} passes / DPR ${pixelRatio.toFixed(2)}`;
    }
    if (controller !== null) controller.refresh();
  }

  const media = typeof window.matchMedia === 'function'
    ? window.matchMedia('(prefers-reduced-motion: reduce)')
    : null;
  let reducedNow = Boolean(media?.matches);

  function setAccent(name) {
    const accent = accentOf(name);
    shared.uAccent.value.x = accent[0];
    shared.uAccent.value.y = accent[1];
    shared.uAccent.value.z = accent[2];
  }
  setAccent(items[0]?.accent);

  function renderFrame({ dt }) {
    const frameStart = performance.now();
    stepSpring(sx, dt);
    stepSpring(sy, dt);
    stepSpring(slide, dt);
    const velocity = Math.abs(sx.v) + Math.abs(sy.v) * 0.8 + Math.abs(slide.v) * 0.25;
    const view = sceneFor({
      items,
      selected: selectedIndex,
      pointer: { x: sx.x, y: sy.x },
      velocity,
      slide: slide.x,
    });
    shared.uTime.value += dt;
    shared.uAzimuth.value = view.azimuth;
    shared.uElevation.value = view.elevation;
    shared.uVelocity.value = velocity;
    shared.uSpread.value = view.spread;
    shared.uSlide.value = view.slide;

    renderer.info.reset();
    mesh.material = backMaterial;
    renderer.setRenderTarget(tBack);
    renderer.render(scene, camera);
    mesh.material = refractMaterial;
    renderer.setRenderTarget(tGlass);
    renderer.render(scene, camera);
    mesh.material = postMaterial;
    renderer.setRenderTarget(null);
    renderer.render(scene, camera);
    lastDrawCalls = renderer.info.render.calls;

    if (measureState !== null) gl.finish();
    const frameEnd = performance.now();
    if (measureState !== null) {
      const raf = lastFrameAt === 0 ? 0 : frameEnd - lastFrameAt;
      lastFrameAt = frameEnd;
      const state = measureState;
      state.samples.push(frameEnd - frameStart);
      if (raf > 0) state.rafs.push(raf);
      if (state.samples.length >= state.remaining) {
        measureState = null;
        state.resolve({
          arm: 'webgl',
          frames: state.samples.length,
          workMs: summarize(state.samples),
          rafMs: summarize(state.rafs),
          drawCalls: lastDrawCalls,
          passes: PASS_COUNT,
          passNames: [...PASS_NAMES],
          renderer: gpuName,
          canvas: [canvas.width, canvas.height],
          dpr: pixelRatio,
          tier: tier.name,
          reducedMotion: reducedNow,
        });
      }
    } else {
      lastFrameAt = frameEnd;
    }
  }

  resize();
  controller = createStageController({
    reducedMotion: reducedNow,
    render: renderFrame,
    requestFrame: (callback) => window.requestAnimationFrame(callback),
    cancelFrame: (id) => window.cancelAnimationFrame(id),
    now: () => performance.now(),
  });

  function setPausedUI(next) {
    controller.setPaused(next);
    if (freeze !== null) {
      freeze.setAttribute('aria-pressed', next ? 'true' : 'false');
      freeze.textContent = next ? 'Release optics' : 'Freeze optics';
    }
  }
  if (freeze !== null && freeze.dataset !== undefined) freeze.dataset.ready = '';
  if (freeze !== null) {
    freeze.addEventListener('click', () => setPausedUI(!controller.paused));
  }
  if (media !== null && typeof media.addEventListener === 'function') {
    media.addEventListener('change', (event) => {
      reducedNow = Boolean(event.matches);
      controller.setReducedMotion(reducedNow);
      if (status !== null && reducedNow) status.textContent = 'Reduced motion / static poster frame';
      else if (status !== null) status.textContent = `WebGL2 / ${PASS_COUNT} passes / DPR ${pixelRatio.toFixed(2)}`;
    });
  }
  document.addEventListener('visibilitychange', () => {
    controller.setHidden(document.visibilityState === 'hidden' || document.hidden === true);
  });

  const stage = canvas.closest('.ns-stage') ?? canvas;
  if (typeof stage.addEventListener === 'function') {
    stage.addEventListener('pointermove', (event) => {
      if (reducedNow || controller.paused) return;
      const rect = canvas.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;
      const nx = ((event.clientX - rect.left) / rect.width - 0.5) * 2;
      const ny = ((event.clientY - rect.top) / rect.height - 0.5) * 2;
      sx.target = clamp(nx * 0.42, -0.55, 0.55);
      sy.target = clamp(ny * 0.26, -0.32, 0.32);
    }, { passive: true });
    stage.addEventListener('pointerleave', () => {
      sx.target = 0;
      sy.target = 0;
    }, { passive: true });
  }

  function resolveIndex(value) {
    if (typeof value === 'number' && Number.isFinite(value)) {
      return clamp(Math.round(value), 0, Math.max(0, items.length - 1));
    }
    const id = String(value ?? '');
    const found = items.findIndex((item) => item.id === id || item.slug === id);
    return found === -1 ? 0 : found;
  }

  function applySelection(value) {
    selectedIndex = resolveIndex(value);
    const item = items[selectedIndex] ?? {};
    setAccent(item.accent);
    const target = selectedIndex / Math.max(1, items.length);
    slide.target = target;
    if (reducedNow) {
      sx.x = 0;
      sy.x = 0;
      sx.v = 0;
      sy.v = 0;
      slide.x = target;
      slide.v = 0;
    }
    controller.select();
  }

  window.addEventListener('ns:select', (event) => {
    const detail = event.detail ?? {};
    applySelection(detail.nsId ?? detail.preview ?? 0);
  });

  if (typeof ResizeObserver === 'function') {
    const observer = new ResizeObserver(() => resize());
    observer.observe(canvas);
  } else {
    window.addEventListener('resize', resize, { passive: true });
  }

  window.__causticBench = {
    arm: 'webgl',
    get framesRendered() {
      return controller.framesRendered;
    },
    get paused() {
      return controller.paused;
    },
    get reducedMotion() {
      return reducedNow;
    },
    get lastDelta() {
      return controller.lastDelta;
    },
    get metrics() {
      return {
        arm: 'webgl',
        passes: PASS_COUNT,
        passNames: [...PASS_NAMES],
        drawCalls: lastDrawCalls,
        renderer: gpuName,
        canvas: [canvas.width, canvas.height],
        dpr: pixelRatio,
        tier: tier.name,
        frames: controller.framesRendered,
        reducedMotion: reducedNow,
        paused: controller.paused,
      };
    },
    state() {
      return { selectedIndex, azimuth: sx.x, elevation: sy.x, slide: slide.x };
    },
    select(value) {
      applySelection(value);
    },
    pause(value) {
      setPausedUI(Boolean(value));
    },
    measure(count = 300) {
      return new Promise((resolve) => {
        if (reducedNow) {
          resolve({ arm: 'webgl', error: 'prefers-reduced-motion is reduce' });
          return;
        }
        if (controller.paused) setPausedUI(false);
        measureState = {
          remaining: Math.max(1, Math.round(count)),
          samples: [],
          rafs: [],
          resolve,
        };
      });
    },
  };
}
