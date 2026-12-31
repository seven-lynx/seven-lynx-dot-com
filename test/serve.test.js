// `04-publishing/01`: the preview server. This file holds it - the arguments, the base, the path a request
// names in the tree, the type it is served as, and the four answers (the file, the site's own `404.html`, the
// plain 404, and the refusal of a path that climbs out of the root) - because a server that answers the home
// page and answers every other path with the home page looks like a working preview.
//
// Nothing here binds a port. The port and the root are arguments, `handle` takes a `req` and a `res`, and
// `createServer` is asserted while it is not listening, so the suite proves the answers without a socket and
// without a machine that has 8000 taken. The command is proven twice, both times by a spawn that exits before
// it could listen: a root that is not there, and a flag it does not take.
//
// Every tree is built in a temporary directory and removed again, so nothing here depends on `dist/` existing
// or on what a build left in it. `--base` is tested against the same fold `src/render.js`'s `url()` uses,
// because a preview that strips a different base from the one the links were written with is a preview of a
// site nobody deploys.

import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, sep } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import {
  contentType,
  createServer,
  handle,
  parseArgs,
  prefix,
  requestPath,
  resolveBase,
  respond,
  start,
  target,
} from '../src/serve.js';

/** The command as a person runs it, so the spawns below are the documented command and not a copy of it. */
const SERVE = fileURLToPath(new URL('../src/serve.js', import.meta.url));

/** A path as the command reports it, so a message and an expectation are compared in one alphabet. */
const slash = (path) => path.split(sep).join('/');

/** A tree in a temporary directory: `{ 'index.html': 'home' }`, and nothing else. */
function tree(files) {
  const root = mkdtempSync(join(tmpdir(), 'seven-lynx-serve-'));
  for (const [path, text] of Object.entries(files)) {
    const full = join(root, path);
    mkdirSync(dirname(full), { recursive: true });
    writeFileSync(full, text);
  }
  return root;
}

/**
 * One response as it was written: the status, the headers and the body, collected from the two methods `handle`
 * calls. A real `res` would need a socket to exist, and the point of the seam is that it does not.
 */
function recorder() {
  const written = { status: 0, headers: {}, body: '' };
  return {
    written,
    res: {
      writeHead(status, headers) {
        written.status = status;
        written.headers = headers;
      },
      end(body) {
        written.body = body === undefined ? '' : String(body);
      },
    },
  };
}


test('parseArgs reads a root, a port and a base, in both forms, and refuses what it does not take', () => {
  const deployed = tree({ 'index.html': '<link rel="stylesheet" href="/seven-lynx-dot-com/styles.css">' });
  const flat = tree({ 'index.html': '<link rel="stylesheet" href="/styles.css">' });
  assert.deepEqual(
    parseArgs(['--root', flat]),
    { root: flat, port: 8000, base: '/' },
    'a tree built at the root is served on 8000 at the root',
  );
  assert.deepEqual(parseArgs(['--root', 'public']), { root: 'public', port: 8000, base: '/' }, 'a root with no page yet is served at / while the build has not run');
  assert.deepEqual(parseArgs(['--root=public']), { root: 'public', port: 8000, base: '/' });
  assert.deepEqual(parseArgs(['--root', flat, '--port', '0']), { root: flat, port: 0, base: '/' }, '0 is the value that lets the machine pick');
  assert.deepEqual(parseArgs(['--root', flat, '--port=8123']), { root: flat, port: 8123, base: '/' });
  assert.deepEqual(
    parseArgs(['--root', deployed, '--port', '0']),
    { root: deployed, port: 0, base: '/seven-lynx-dot-com/' },
    'the deployed tree previews at the path its links were written with',
  );
  assert.deepEqual(
    parseArgs(['--root', deployed, '--base', '/seven-lynx-dot-com/', '--port', '0']),
    { root: deployed, port: 0, base: '/seven-lynx-dot-com/' },
    'the flag is read before the tree, so an explicit base that agrees is the one the preview answers at',
  );
  assert.deepEqual(parseArgs(['--root', deployed, '--base=seven-lynx-dot-com']), {
    root: deployed,
    port: 8000,
    base: 'seven-lynx-dot-com',
  });

  for (const [argv, message] of [
    [['--root'], /^--root: nothing follows it/],
    [['--root='], /^--root: carries nothing/],
    [['--port'], /^--port: nothing follows it/],
    [['--port', '--base', '/'], /^--port: nothing follows it/],
    [['--prt', '8123'], /^--prt: is not an argument this command takes/],
  ]) {
    assert.throws(
      () => parseArgs(argv),
      { name: 'ServeError', message },
      `${argv.join(' ')} was accepted, so a typo answers somewhere a person is not looking`,
    );
  }
  for (const value of ['', '80.5', 'abc', '-1', '65536']) {
    assert.throws(
      () => parseArgs(['--port', value]),
      { name: 'ServeError', message: /is not a port/ },
      `--port ${value} was accepted, and a machine cannot bind it`,
    );
  }
});

test('resolveBase reads the prefix the tree was built with, and / for a tree built at the root', () => {
  const deployed = tree({
    'index.html': '<link rel="stylesheet" href="/seven-lynx-dot-com/styles.css">',
    'work/index.html': '<a href="/seven-lynx-dot-com/work/calotype/">calotype</a>',
  });
  assert.equal(
    resolveBase(deployed),
    '/seven-lynx-dot-com/',
    'a tree whose pages link /seven-lynx-dot-com/styles.css was built for that base, not for /',
  );

  const flat = tree({ 'index.html': '<link rel="stylesheet" href="/styles.css">' });
  assert.equal(resolveBase(flat), '/', 'a tree built at the root links /styles.css, so its base is /');
});

test('parseArgs takes the base the tree was built with when no --base was given', () => {
  const deployed = tree({ 'index.html': '<link rel="stylesheet" href="/seven-lynx-dot-com/styles.css">' });
  assert.deepEqual(
    parseArgs(['--root', deployed]),
    { root: deployed, port: 8000, base: '/seven-lynx-dot-com/' },
    'a preview of the deployed tree has to answer at the path its links were written with',
  );
  assert.equal(
    parseArgs(['--root', deployed, '--base', '/seven-lynx-dot-com/']).base,
    '/seven-lynx-dot-com/',
    'the flag still wins when it agrees, because a person overriding it is the one who knows',
  );
});

test('a --base that disagrees with the tree it reads refuses, because that preview shows nothing', () => {
  const deployed = tree({ 'index.html': '<link rel="stylesheet" href="/seven-lynx-dot-com/styles.css">' });
  assert.throws(
    () => parseArgs(['--root', deployed, '--base', '/']),
    { name: 'ServeError', message: /\/seven-lynx-dot-com\// },
    'a tree built for /seven-lynx-dot-com/ served at / answers every asset with a 404 and shows an unstyled page',
  );
  assert.match(
    String(
      (() => {
        try {
          parseArgs(['--root', deployed, '--base', '/']);
          return '';
        } catch (error) {
          return error.message;
        }
      })(),
    ),
    /--base/,
    'the refusal names the flag that settles it, so the person knows what to type',
  );
  assert.equal(
    parseArgs(['--root', deployed, '--base', '/seven-lynx-dot-com/']).base,
    '/seven-lynx-dot-com/',
    'a --base that agrees with the tree is the one it previews at',
  );
});

test('prefix folds a base the way url() folds it, and refuses one that is not a path', () => {
  assert.equal(prefix(), '/');
  assert.equal(prefix('/'), '/');
  assert.equal(prefix(''), '/', 'an empty base is the root, which is what dist/ is served at');
  assert.equal(prefix('/seven-lynx-dot-com/'), '/seven-lynx-dot-com/');
  assert.equal(prefix('seven-lynx-dot-com'), '/seven-lynx-dot-com/', 'a base typed without its slashes is the same base');
  assert.equal(
    prefix('//seven-lynx-dot-com//'),
    '/seven-lynx-dot-com/',
    "the fold is not url()'s own, so a preview and a link can disagree about the base",
  );
  assert.throws(
    () => prefix('https://seven-lynx.github.io/'),
    { name: 'ServeError', message: /is not a path, and --base takes the path the site is served under/ },
    'an origin was taken for a base, so every page would answer 404 and say nothing about why',
  );
});

test("a request names a path under the base, and a path outside it is not this tree's", () => {
  assert.equal(requestPath('/'), '/');
  assert.equal(requestPath('/work/'), '/work/');
  assert.equal(requestPath('/work/calotype/index.html'), '/work/calotype/index.html');
  assert.equal(requestPath('/styles.css?v=2'), '/styles.css', 'the query is not part of the path');
  assert.equal(requestPath('/articles/#top'), '/articles/', "a fragment is the browser's, not the server's");
  assert.equal(requestPath('/seven-lynx-dot-com/', '/seven-lynx-dot-com/'), '/', 'under a base the root is the base itself');
  assert.equal(requestPath('/seven-lynx-dot-com/work/', '/seven-lynx-dot-com/'), '/work/');
  assert.equal(
    requestPath('/work/', '/seven-lynx-dot-com/'),
    null,
    'one tree answered at two addresses is a preview that hides a broken link',
  );
  for (const url of [
    '/../package.json',
    '/%2e%2e/package.json',
    '/work/..%2f..%2fpackage.json',
    '/..%5c..%5cpackage.json',
    '/%zz',
    '/x/%00',
  ]) {
    assert.equal(
      requestPath(url),
      null,
      `${url} was read as a path, and a request that climbs out of the tree is a way to publish the repository`,
    );
  }
});

test('a path is a file in the tree, and a directory is its index.html', (t) => {
  const root = tree({
    'index.html': 'home',
    'work/index.html': 'work',
    'work/calotype/index.html': 'calotype',
    'styles.css': 'body { color: black; }',
  });
  t.after(() => rmSync(root, { recursive: true, force: true }));

  assert.equal(target(root, '/'), join(root, 'index.html'));
  assert.equal(target(root, '/work/'), join(root, 'work', 'index.html'));
  assert.equal(
    target(root, '/work'),
    join(root, 'work', 'index.html'),
    'a directory typed without its last slash is still that directory',
  );
  assert.equal(target(root, '/work/calotype/'), join(root, 'work', 'calotype', 'index.html'));
  assert.equal(target(root, '/styles.css'), join(root, 'styles.css'));
  assert.equal(
    target(root, '/nope/'),
    join(root, 'nope'),
    'a page the tree has not got resolves to the path that is missing, which is what respond() answers 404 for',
  );
  assert.equal(target(root, '/../package.json'), null, 'a path that climbs out of the tree resolved to a file outside it');
  assert.equal(target(root, '/work/../../package.json'), null, 'a climb through a directory that exists was not refused');
});

test('contentType serves what the build writes, and hands anything else to a download', () => {
  assert.equal(contentType('index.html'), 'text/html; charset=utf-8');
  assert.equal(contentType(join('work', 'calotype', 'index.html')), 'text/html; charset=utf-8');
  assert.equal(contentType('styles.css'), 'text/css; charset=utf-8');
  assert.equal(contentType('query.js'), 'text/javascript; charset=utf-8');
  assert.equal(contentType('search-index.json'), 'application/json; charset=utf-8');
  assert.equal(contentType('sitemap.xml'), 'application/xml; charset=utf-8');
  assert.equal(contentType('robots.txt'), 'text/plain; charset=utf-8');
  assert.equal(contentType('images/one.WEBP'), 'image/webp', 'the extension is read whatever case the build wrote it in');
  assert.equal(contentType('notes.md'), 'application/octet-stream', 'a file the build does not write is a download, not a page');
  assert.equal(contentType('LICENSE'), 'application/octet-stream');
});

test("the home page, a directory and the stylesheet are served with the file's type and body", (t) => {
  const root = tree({
    'index.html': 'home',
    'work/index.html': 'work',
    'work/calotype/index.html': 'calotype',
    'styles.css': 'body { color: black; }',
  });
  t.after(() => rmSync(root, { recursive: true, force: true }));

  const home = respond({ root, url: '/' });
  assert.equal(home.status, 200);
  assert.equal(home.path, '/');
  assert.equal(home.file, join(root, 'index.html'));
  assert.equal(home.type, 'text/html; charset=utf-8');
  assert.equal(String(home.body), 'home');

  assert.equal(String(respond({ root, url: '/work/calotype/' }).body), 'calotype', 'the page served is not the page asked for');
  assert.equal(respond({ root, url: '/styles.css' }).type, 'text/css; charset=utf-8');

  const based = respond({ root, base: '/seven-lynx-dot-com/', url: '/seven-lynx-dot-com/work/' });
  assert.equal(based.status, 200);
  assert.equal(based.path, '/work/', 'the base was not taken off the path, so the tree was looked for one directory too deep');
  assert.equal(String(based.body), 'work');
});

test("a miss is the site's own 404.html, and a tree without one prints the line naming the path", (t) => {
  const site = tree({ 'index.html': 'home', '404.html': 'the miss page' });
  t.after(() => rmSync(site, { recursive: true, force: true }));
  const page = respond({ root: site, url: '/nope/' });
  assert.equal(page.status, 404);
  assert.equal(page.file, join(site, '404.html'));
  assert.equal(page.type, 'text/html; charset=utf-8');
  assert.equal(String(page.body), 'the miss page', 'a miss did not serve the page the host would serve');

  const bare = tree({ 'index.html': 'home' });
  t.after(() => rmSync(bare, { recursive: true, force: true }));
  const line = respond({ root: bare, url: '/nope/' });
  assert.equal(line.status, 404);
  assert.equal(line.type, 'text/plain; charset=utf-8');
  assert.equal(
    String(line.body),
    `404 /nope/: is not in ${slash(bare)}, and the preview serves what \`node src/build.js\` wrote\n`,
    'the line does not name the path and the tree, so which of the two is wrong is a guess',
  );
});

test('a path that climbs out of the tree answers 404 and reads nothing outside it', (t) => {
  const root = tree({ 'index.html': 'home', '404.html': 'the miss page' });
  t.after(() => rmSync(root, { recursive: true, force: true }));

  for (const url of ['/../package.json', '/%2e%2e/package.json', '/..%5c..%5cpackage.json', '/%2e%2e%2fpackage.json']) {
    const answer = respond({ root, url });
    assert.equal(answer.status, 404, `${url} was served, so the preview can publish the repository`);
    assert.equal(answer.type, 'text/plain; charset=utf-8', `${url} was answered with a page rather than the line naming it`);
    assert.ok(
      !String(answer.body).includes('"name": "seven-lynx-dot-com"'),
      `${url} answered with this repository's package.json`,
    );
  }
});

test('handle writes the status, the type and the body, and a HEAD writes no body', (t) => {
  const root = tree({ 'index.html': 'home', 'work/index.html': 'work' });
  t.after(() => rmSync(root, { recursive: true, force: true }));

  const lines = [];
  const answer = recorder();
  handle({ root, req: { method: 'GET', url: '/work/' }, res: answer.res, log: (line) => lines.push(line) });
  assert.equal(answer.written.status, 200);
  assert.equal(answer.written.headers['content-type'], 'text/html; charset=utf-8');
  assert.equal(answer.written.headers['content-length'], Buffer.byteLength('work'));
  assert.equal(
    answer.written.headers['cache-control'],
    'no-store',
    "a page rebuilt and not seen is a preview answering from the browser's cache",
  );
  assert.equal(answer.written.headers['x-content-type-options'], 'nosniff', 'a 404 prints a request path as text, so the type says not to sniff it');
  assert.equal(answer.written.body, 'work');
  assert.deepEqual(lines, ['200 /work/'], 'the preview printed nothing, so a by-hand run leaves no evidence of what it served');

  const head = recorder();
  handle({ root, req: { method: 'HEAD', url: '/work/' }, res: head.res, log: () => {} });
  assert.equal(head.written.status, 200);
  assert.equal(head.written.headers['content-length'], Buffer.byteLength('work'), 'a HEAD did not carry the length its GET would');
  assert.equal(head.written.body, '', 'a HEAD wrote a body, which a client reads as a broken response');

  const missing = recorder();
  handle({ root, req: { method: 'GET', url: '/nope/' }, res: missing.res, log: () => {} });
  assert.equal(missing.written.status, 404);
  assert.equal(missing.written.headers['content-type'], 'text/plain; charset=utf-8');
});

test('the root redirects to the base a tree was built for, and a tree at the root still answers it', (t) => {
  const root = tree({
    'index.html': '<link rel="stylesheet" href="/seven-lynx-dot-com/styles.css">',
    'styles.css': 'body { color: black; }',
  });
  t.after(() => rmSync(root, { recursive: true, force: true }));

  const door = respond({ root, base: '/seven-lynx-dot-com/', url: '/' });
  assert.equal(door.status, 302, 'the one address a person types first answered 404, so the preview looked broken at the door');
  assert.equal(door.location, '/seven-lynx-dot-com/', 'the redirect does not name the path the tree answers at');
  assert.equal(String(door.body), '', 'a redirect carried a body, which a client reads as a page that exists');

  const answer = recorder();
  handle({ root, base: '/seven-lynx-dot-com/', req: { method: 'GET', url: '/' }, res: answer.res, log: () => {} });
  assert.equal(answer.written.status, 302);
  assert.equal(answer.written.headers.location, '/seven-lynx-dot-com/');

  const flat = tree({ 'index.html': 'home' });
  t.after(() => rmSync(flat, { recursive: true, force: true }));
  const home = respond({ root: flat, url: '/' });
  assert.equal(home.status, 200, 'a tree built at the root was redirected away from its own home page');
  assert.equal(String(home.body), 'home');

  const asset = respond({ root, base: '/seven-lynx-dot-com/', url: '/seven-lynx-dot-com/styles.css' });
  assert.equal(asset.status, 200, 'a request for a file the tree holds was redirected, so nothing would ever load');
  assert.equal(asset.type, 'text/css; charset=utf-8');

  const inside = respond({ root, base: '/seven-lynx-dot-com/', url: '/seven-lynx-dot-com/nope/' });
  assert.equal(inside.status, 404, 'a miss under the base was answered as a redirect rather than as a miss');
});

test('createServer is built and never listening, and refuses a tree that is not there', (t) => {
  const root = tree({ 'index.html': 'home' });
  t.after(() => rmSync(root, { recursive: true, force: true }));

  const server = createServer({ root, log: () => {} });
  assert.equal(server.listening, false, 'the suite bound a port, and the preview takes its port as an argument so it never needs one');

  const missing = join(root, 'dist');
  assert.throws(
    () => createServer({ root: missing }),
    (error) =>
      error.name === 'ServeError' &&
      error.message ===
        `${slash(missing)}: is not there, and the preview serves what \`node src/build.js\` wrote - run it, or hand --root the tree to serve`,
    'a root that is not there was accepted, so every page would answer with the same 404 and no reason',
  );
  assert.throws(
    () => createServer({ root, base: 'https://seven-lynx.github.io/' }),
    { name: 'ServeError', message: /is not a path/ },
    'a base that is not a path was accepted, so every page would answer 404 and the preview would say nothing',
  );
});

test('start prints the address the server actually took, at the base it was told', () => {
  const lines = [];
  const asked = [];
  const server = {
    listen(port, host, ready) {
      asked.push([port, host]);
      ready();
    },
    address() {
      return { port: 8123 };
    },
    on() {},
  };

  assert.equal(start({ root: 'public', port: 0, log: (line) => lines.push(line), server }), server, 'start did not hand back the server it started');
  assert.deepEqual(
    asked,
    [[0, '127.0.0.1']],
    'the preview did not ask for the port it was told, or it bound an interface that is not this machine',
  );
  assert.deepEqual(
    lines,
    ['http://127.0.0.1:8123/  (public, Ctrl+C to stop)'],
    'the printed address is not the port the server took, so --port 0 prints an address nothing answers on',
  );

  const based = [];
  const atBase = {
    listen(_port, _host, ready) {
      ready();
    },
    address() {
      return { port: 8000 };
    },
    on() {},
  };
  start({ root: 'public', base: '/seven-lynx-dot-com/', port: 0, log: (line) => based.push(line), server: atBase });
  assert.deepEqual(
    based,
    ['http://127.0.0.1:8000/seven-lynx-dot-com/  (public, Ctrl+C to stop)'],
    'the base was not printed, so the address it names is one the preview does not answer on',
  );
});

test('a port already answering is one sentence and an exit code, not a stack', (t) => {
  t.after(() => {
    process.exitCode = 0;
  });

  const lines = [];
  let failed;
  const server = {
    listen() {},
    address() {
      return { port: 8000 };
    },
    on(event, handler) {
      assert.equal(event, 'error', 'the preview listened for something other than the failure that names the port');
      failed = handler;
    },
  };

  start({ port: 8000, log: (line) => lines.push(line), server });
  failed({ code: 'EADDRINUSE' });
  assert.deepEqual(
    lines,
    ['serve: 8000: is already answering, and --port takes another number - 0 lets the machine pick one'],
    'a taken port did not name itself, so the fix is a guess',
  );
  assert.equal(process.exitCode, 1, 'a preview that could not listen exited 0, and a script driving it reads that as a page served');
});

test('node src/serve.js refuses a root that is not there, and names it', (t) => {
  const root = mkdtempSync(join(tmpdir(), 'seven-lynx-serve-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const missing = join(root, 'dist');

  let thrown;
  try {
    execFileSync(process.execPath, [SERVE, '--root', missing, '--port', '0'], { encoding: 'utf8', stdio: 'pipe', timeout: 5000 });
  } catch (error) {
    thrown = error;
  }
  assert.ok(thrown !== undefined, 'the command started a preview of a tree that is not there');
  assert.equal(thrown.status, 1, 'the command failed with a status a script would read as something else');
  assert.equal(
    String(thrown.stderr),
    `serve: ${slash(missing)}: is not there, and the preview serves what \`node src/build.js\` wrote - run it, or hand --root the tree to serve\n`,
    'the refusal does not name the tree and the command that writes it, which is the whole reason to refuse',
  );
});

test('node src/serve.js refuses a flag it does not take, and names it', () => {
  let thrown;
  try {
    execFileSync(process.execPath, [SERVE, '--prt', '8123'], { encoding: 'utf8', stdio: 'pipe', timeout: 5000 });
  } catch (error) {
    thrown = error;
  }
  assert.ok(thrown !== undefined, 'the command exited 0 on a flag it does not take, so a typo answers somewhere else');
  assert.equal(thrown.status, 1, 'the command failed with a status a script would read as something else');
  assert.equal(
    String(thrown.stderr),
    'serve: --prt: is not an argument this command takes, and --root, --port and --base are the three it has\n',
    'the refusal does not name the flag, so the fix is a guessing game',
  );
});

test('node src/serve.js refuses --base / on a tree that was built for a base, and names both', (t) => {
  const root = tree({
    'index.html': '<link rel="stylesheet" href="/seven-lynx-dot-com/styles.css">',
    '.base': '/seven-lynx-dot-com/\n',
  });
  t.after(() => rmSync(root, { recursive: true, force: true }));

  const refused = (argv) => {
    try {
      execFileSync(process.execPath, [SERVE, ...argv], { encoding: 'utf8', stdio: 'pipe', timeout: 5000 });
      return null;
    } catch (error) {
      return error;
    }
  };

  const blind = refused(['--root', root, '--base', '/', '--port', '0']);
  assert.ok(blind !== undefined, 'the flag a person types when the path looks wrong started a preview that shows nothing');
  assert.equal(blind.status, 1, 'the refusal exited 0, and a script reads that as a preview answering');
  assert.match(
    String(blind.stderr),
    /--base \/seven-lynx-dot-com\//,
    'the refusal does not name the base the tree was built for, so the fix is a guess',
  );
  assert.match(String(blind.stderr), /--base \//, 'the refusal does not name the flag that was given');

  // The same refusal has to reach a tree with no sentinel, because a `dist/` from before the build wrote one is
  // still a tree a person previews, and the page's own links are the only record of its base.
  rmSync(join(root, '.base'), { force: true });
  const older = refused(['--root', root, '--base', '/', '--port', '0']);
  assert.ok(older !== undefined, 'a tree without the sentinel served a base it was not built for, so every asset 404s');
  assert.match(String(older.stderr), /--base \/seven-lynx-dot-com\//, 'the page-reading fallback does not reach the refusal');
});
