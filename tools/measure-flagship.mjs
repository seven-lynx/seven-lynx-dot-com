// Build the two flagship bench arms into a temp dist, serve them on loopback, and measure them in
// headless Chrome over CDP: brotli/raw bundle bytes, p50/p95 frame cost over 300 frames at
// 1440x900 and 390x844, reduced-motion frames, pause and visibility lifecycle, and network requests.
// `--check` exits 1 if a budget or verification row fails. `--screenshots DIR` saves PNG captures.

import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { brotliCompressSync, gzipSync } from 'node:zlib';

import { PERFORMANCE_BUDGETS, buildSite } from '../src/build.js';
import { createServer } from '../src/serve.js';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const args = process.argv.slice(2);
const CHECK = args.includes('--check');
const JSON_ONLY = args.includes('--json');
const shotAt = args.indexOf('--screenshots');
const SHOTS = shotAt === -1 ? '' : args[shotAt + 1] ?? '';

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function findChrome() {
  const candidates = [
    process.env.CHROME_PATH,
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  ].filter(Boolean);
  for (const candidate of candidates) if (existsSync(candidate)) return candidate;
  throw new Error('measure-flagship: no Chrome found; set CHROME_PATH');
}

function connect(wsUrl) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(wsUrl);
    let nextId = 0;
    const pending = new Map();
    const listeners = new Map();
    ws.addEventListener('message', (event) => {
      const message = JSON.parse(event.data);
      if (message.id !== undefined) {
        const entry = pending.get(message.id);
        if (entry === undefined) return;
        pending.delete(message.id);
        if (message.error) entry.reject(new Error(`${message.error.message}`));
        else entry.resolve(message.result);
        return;
      }
      const handlers = listeners.get(message.method) ?? [];
      for (const handler of handlers) handler(message.params);
    });
    ws.addEventListener('error', (error) => reject(error));
    ws.addEventListener('open', () => {
      resolve({
        send(method, params = {}) {
          return new Promise((res, rej) => {
            const id = nextId;
            nextId += 1;
            pending.set(id, { resolve: res, reject: rej });
            ws.send(JSON.stringify({ id, method, params }));
          });
        },
        on(method, handler) {
          const current = listeners.get(method) ?? [];
          current.push(handler);
          listeners.set(method, current);
        },
        close() {
          ws.close();
        },
      });
    });
  });
}

async function evaluate(cdp, expression, awaitPromise = false) {
  const result = await cdp.send('Runtime.evaluate', {
    expression,
    awaitPromise,
    returnByValue: true,
  });
  if (result.exceptionDetails !== undefined) {
    throw new Error(`evaluate failed: ${result.exceptionDetails.text ?? 'unknown'}`);
  }
  return result.result?.value;
}

async function waitFor(cdp, expression, timeoutMs = 20000) {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    try {
      if (await evaluate(cdp, expression)) return;
    } catch {
      // page may still be navigating
    }
    await sleep(100);
  }
  throw new Error(`timed out waiting for: ${expression}`);
}

async function openPage(cdp, url, network) {
  network.length = 0;
  await cdp.send('Page.navigate', { url });
  await waitFor(cdp, 'document.readyState === "complete" && Boolean(window.__causticBench)');
  await sleep(120);
}

async function setMedia(cdp, value) {
  await cdp.send('Emulation.setEmulatedMedia', {
    features: [{ name: 'prefers-reduced-motion', value }],
  });
}

async function setViewport(cdp, width, height, deviceScaleFactor) {
  await cdp.send('Emulation.setDeviceMetricsOverride', {
    width,
    height,
    deviceScaleFactor,
    mobile: false,
  });
}

async function measureArm(cdp, origin, path, width, height, dsf) {
  await setViewport(cdp, width, height, dsf);
  await setMedia(cdp, 'no-preference');
  await openPage(cdp, `${origin}${path}`, []);
  const before = await evaluate(cdp, 'window.__causticBench.metrics');
  const result = await evaluate(cdp, 'window.__causticBench.measure(300)', true);
  const after = await evaluate(cdp, 'window.__causticBench.metrics');
  return { arm: path.includes('2d') ? '2d' : 'webgl', viewport: `${width}x${height}@${dsf}`, before, after, ...result };
}

async function lifecycle(cdp, origin, path) {
  await setMedia(cdp, 'reduce');
  await setViewport(cdp, 1440, 900, 1);
  await openPage(cdp, `${origin}${path}`, []);
  const idle = await evaluate(cdp, 'window.__causticBench.framesRendered');
  await sleep(500);
  const idleAfter = await evaluate(cdp, 'window.__causticBench.framesRendered');
  await evaluate(
    cdp,
    `(() => { const row = document.querySelectorAll('[data-ns-row]')[1] ?? document.querySelector('[data-ns-row]'); window.dispatchEvent(new CustomEvent('ns:select', { detail: { nsId: row.dataset.nsId, preview: row.dataset.preview } })); })()`,
  );
  await sleep(200);
  const afterSelect = await evaluate(cdp, 'window.__causticBench.framesRendered');
  await sleep(400);
  const afterWait = await evaluate(cdp, 'window.__causticBench.framesRendered');

  await setMedia(cdp, 'no-preference');
  await openPage(cdp, `${origin}${path}`, []);
  await sleep(220);
  const beforePause = await evaluate(cdp, 'window.__causticBench.framesRendered');
  await evaluate(cdp, `document.querySelector('[data-freeze]').click()`);
  await sleep(80);
  const pressed = await evaluate(cdp, `document.querySelector('[data-freeze]').getAttribute('aria-pressed')`);
  const pausedA = await evaluate(cdp, 'window.__causticBench.framesRendered');
  await sleep(220);
  const pausedB = await evaluate(cdp, 'window.__causticBench.framesRendered');
  await evaluate(cdp, `document.querySelector('[data-freeze]').click()`);
  await sleep(220);
  const resumed = await evaluate(cdp, 'window.__causticBench.framesRendered');
  const released = await evaluate(cdp, `document.querySelector('[data-freeze]').getAttribute('aria-pressed')`);

  await evaluate(
    cdp,
    `(() => { Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' }); Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); })()`,
  );
  await sleep(100);
  const hiddenA = await evaluate(cdp, 'window.__causticBench.framesRendered');
  await sleep(220);
  const hiddenB = await evaluate(cdp, 'window.__causticBench.framesRendered');
  await evaluate(
    cdp,
    `(() => { Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'visible' }); Object.defineProperty(document, 'hidden', { configurable: true, get: () => false }); document.dispatchEvent(new Event('visibilitychange')); })()`,
  );
  await sleep(260);
  const visible = await evaluate(cdp, 'window.__causticBench.framesRendered');
  const lastDelta = await evaluate(cdp, 'window.__causticBench.lastDelta');

  return {
    path,
    reduced: { idle, idleAfter, afterSelect, afterWait },
    pause: { beforePause, pressed, pausedA, pausedB, resumed, released },
    visibility: { hiddenA, hiddenB, visible, lastDelta },
  };
}

async function screenshot(cdp, file) {
  if (SHOTS === '') return;
  mkdirSync(SHOTS, { recursive: true });
  const shot = await cdp.send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(join(SHOTS, file), Buffer.from(shot.data, 'base64'));
}

async function main() {
  const temp = mkdtempSync(join(tmpdir(), 'seven-lynx-flagship-measure-'));
  let server;
  let chrome;
  try {
    const outRoot = join(temp, 'dist');
    buildSite({ contentRoot: join(ROOT, 'content'), outRoot });

    const files = {};
    for (const rel of [
      'flagship/caustic.js',
      'flagship/caustic-2d.js',
      'site.js',
      'styles.css',
      'flagship/caustic/index.html',
      'flagship/caustic-2d/index.html',
    ]) {
      const bytes = readFileSync(join(outRoot, rel));
      files[rel] = {
        raw: bytes.length,
        brotli: brotliCompressSync(bytes).length,
        gzip: gzipSync(bytes).length,
      };
    }

    server = createServer({ root: outRoot, log: () => {} });
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const port = server.address().port;
    const origin = `http://127.0.0.1:${port}`;

    const userDir = join(temp, 'chrome-profile');
    const chromePath = findChrome();
    const flags = [
      '--headless=new',
      '--no-first-run',
      '--no-default-browser-check',
      '--hide-scrollbars',
      '--disable-background-networking',
      '--disable-component-update',
      '--disable-sync',
      '--metrics-recording-only',
      '--remote-debugging-port=0',
      `--user-data-dir=${userDir}`,
      '--window-size=1440,900',
      'about:blank',
    ];
    chrome = spawn(chromePath, flags, { stdio: 'ignore' });
    const devtoolsFile = join(userDir, 'DevToolsActivePort');
    const started = Date.now();
    while (!existsSync(devtoolsFile) && Date.now() - started < 20000) await sleep(100);
    if (!existsSync(devtoolsFile)) throw new Error('measure-flagship: Chrome never opened its debugging port');
    const devtoolsPort = readFileSync(devtoolsFile, 'utf8').split(/\r?\n/)[0].trim();
    let target;
    for (let tries = 0; tries < 100 && target === undefined; tries += 1) {
      try {
        const list = await (await fetch(`http://127.0.0.1:${devtoolsPort}/json/list`)).json();
        target = list.find((entry) => entry.type === 'page');
      } catch {
        // still starting
      }
      if (target === undefined) await sleep(100);
    }
    if (target === undefined) throw new Error('measure-flagship: Chrome exposed no page target');
    const cdp = await connect(target.webSocketDebuggerUrl);
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    await cdp.send('Network.enable');
    const userAgent = await evaluate(cdp, 'navigator.userAgent');
    const network = [];
    cdp.on('Network.requestWillBeSent', (event) => network.push(event.request.url));

    const measurements = {};
    measurements.webglDesktop = await measureArm(cdp, origin, '/flagship/caustic/', 1440, 900, 1.75);
    await screenshot(cdp, 'webgl-1440x900.png');
    measurements.baselineDesktop = await measureArm(cdp, origin, '/flagship/caustic-2d/', 1440, 900, 1.75);
    await screenshot(cdp, 'baseline-1440x900.png');
    measurements.webglMobile = await measureArm(cdp, origin, '/flagship/caustic/', 390, 844, 1.25);
    await evaluate(cdp, `document.querySelector('[data-flagship-canvas]').scrollIntoView({ block: 'center' })`);
    await sleep(150);
    await screenshot(cdp, 'webgl-390x844.png');
    measurements.baselineMobile = await measureArm(cdp, origin, '/flagship/caustic-2d/', 390, 844, 1.25);
    await evaluate(cdp, `document.querySelector('[data-flagship-canvas]').scrollIntoView({ block: 'center' })`);
    await sleep(150);
    await screenshot(cdp, 'baseline-390x844.png');

    const lifecycleWebgl = await lifecycle(cdp, origin, '/flagship/caustic/');
    const lifecycleBaseline = await lifecycle(cdp, origin, '/flagship/caustic-2d/');

    // Network requests on one fresh load of the WebGL arm: the procedural scene fetches no assets.
    await setMedia(cdp, 'no-preference');
    await setViewport(cdp, 1440, 900, 1);
    await openPage(cdp, `${origin}/flagship/caustic/`, network);
    await sleep(300);
    const requests = [...new Set(network.map((url) => url.replace(origin, '')))].sort();

    const report = {
      date: new Date().toISOString(),
      chrome: chromePath,
      userAgent,
      files,
      measurements,
      lifecycle: { webgl: lifecycleWebgl, baseline: lifecycleBaseline },
      requests,
      origin,
    };

    const routeBrotli = files['flagship/caustic.js'].brotli + files['site.js'].brotli;
    const failures = [];
    if (routeBrotli > PERFORMANCE_BUDGETS.flagshipJsBrotli) {
      failures.push(`WebGL route JS is ${routeBrotli} bytes brotli, over ${PERFORMANCE_BUDGETS.flagshipJsBrotli}`);
    }
    if (files['flagship/caustic-2d.js'].raw > PERFORMANCE_BUDGETS.flagshipBaselineRaw) {
      failures.push(`2D baseline is ${files['flagship/caustic-2d.js'].raw} bytes raw, over ${PERFORMANCE_BUDGETS.flagshipBaselineRaw}`);
    }
    for (const [key, limit, arm] of [
      ['webglDesktop', 2.0, 'webgl'],
      ['webglMobile', 3.5, 'webgl'],
    ]) {
      const sample = measurements[key];
      if (sample.arm !== arm) failures.push(`${key}: measured arm ${sample.arm}, expected ${arm}`);
      if (sample.drawCalls !== 3) failures.push(`${key}: drawCalls ${sample.drawCalls}, expected 3 passes`);
      if (sample.workMs.p50 > limit) failures.push(`${key}: p50 ${sample.workMs.p50.toFixed(3)} ms over ${limit} ms`);
    }
    for (const [name, life] of Object.entries({ webgl: lifecycleWebgl, baseline: lifecycleBaseline })) {
      if (life.reduced.idle !== 1) failures.push(`${name}: reduced-motion idle frames ${life.reduced.idle}, expected 1`);
      if (life.reduced.idleAfter !== 1) failures.push(`${name}: reduced-motion idle advanced to ${life.reduced.idleAfter}`);
      if (life.reduced.afterSelect !== 2) failures.push(`${name}: reduced-motion select frames ${life.reduced.afterSelect}, expected 2`);
      if (life.reduced.afterWait !== 2) failures.push(`${name}: reduced-motion select kept drawing (${life.reduced.afterWait})`);
      if (life.pause.pressed !== 'true') failures.push(`${name}: freeze did not set aria-pressed=true`);
      if (life.pause.pausedB !== life.pause.pausedA) failures.push(`${name}: frames advanced while paused`);
      if (life.pause.resumed <= life.pause.pausedB) failures.push(`${name}: releasing freeze did not resume`);
      if (life.pause.released !== 'false') failures.push(`${name}: freeze did not set aria-pressed=false`);
      if (life.visibility.hiddenB !== life.visibility.hiddenA) failures.push(`${name}: frames advanced while hidden`);
      if (life.visibility.visible <= life.visibility.hiddenB) failures.push(`${name}: visibility resume did not draw`);
      if (life.visibility.lastDelta > 0.05) failures.push(`${name}: resume delta ${life.visibility.lastDelta} over cap`);
    }
    const external = network.filter((url) => !url.startsWith(origin) && !url.startsWith('data:'));
    if (external.length > 0) failures.push(`external requests: ${external.join(', ')}`);
    for (const req of requests) {
      if (!['/flagship/caustic/', '/styles.css', '/site.js', '/flagship/caustic.js', '/favicon.ico'].includes(req)) {
        failures.push(`unexpected request on the WebGL route: ${req}`);
      }
    }

    if (JSON_ONLY) {
      process.stdout.write(`${JSON.stringify({ ...report, failures }, null, 2)}\n`);
    } else {
      console.log(`flagship benchmark (${report.date})`);
      console.log(`chrome: ${chromePath}`);
      console.log(`userAgent: ${userAgent}`);
      for (const [name, size] of Object.entries(files)) {
        console.log(`  ${name}: ${size.raw} raw / ${size.brotli} brotli / ${size.gzip} gzip`);
      }
      for (const [name, sample] of Object.entries(measurements)) {
        console.log(
          `  ${name}: work p50 ${sample.workMs.p50.toFixed(3)} ms p95 ${sample.workMs.p95.toFixed(3)} ms | raf p50 ${sample.rafMs.p50.toFixed(2)} ms | drawCalls ${sample.drawCalls} | canvas ${sample.canvas.join('x')} | renderer ${sample.renderer}`,
        );
      }
      console.log(`  requests: ${requests.join(', ')}`);
      console.log(`  lifecycle webgl: ${JSON.stringify(lifecycleWebgl)}`);
      console.log(`  lifecycle baseline: ${JSON.stringify(lifecycleBaseline)}`);
      if (failures.length === 0) console.log('  checks: pass');
      else for (const failure of failures) console.log(`  FAIL: ${failure}`);
    }

    if (CHECK && failures.length > 0) process.exitCode = 1;
    cdp.close();
  } finally {
    if (server !== undefined) await new Promise((resolve) => server.close(resolve));
    if (chrome !== undefined) {
      if (process.platform === 'win32') spawnSync('taskkill', ['/PID', String(chrome.pid), '/T', '/F'], { stdio: 'ignore' });
      else chrome.kill('SIGTERM');
    }
    await sleep(150);
    try {
      rmSync(temp, { recursive: true, force: true });
    } catch {
      // Chrome may still hold a profile file for a moment; the OS temp cleaner handles it.
    }
  }
}

main().catch((error) => {
  console.error(`measure-flagship: ${error.message}`);
  process.exitCode = 1;
});
