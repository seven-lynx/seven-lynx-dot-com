// The preview server: `dist/` as a browser reads it, on the loopback interface, so a page is seen before a
// push rather than after one. It sits beside the build, `README.md` documents the
// command - `node src/serve.js`, the tree `node src/build.js` wrote, one address - and
// `04-publishing/01-add-local-preview-server` is the step that owed it.
//
// It rebuilds nothing and watches nothing: the tree it serves is the one the build wrote, which is why it is a
// preview and not a second build. It answers `/` and `/dir/` from their `index.html`, a miss from the site's
// own `dist/404.html`, and nothing at all outside the root - a request that climbs out of it
// (`/../package.json`, `/%2e%2e/package.json`) is a 404 naming the path, because a preview that could read the
// repository would be a way to publish the repository.
//
// The port and the root are arguments rather than constants, so `npm test` constructs the server and never
// binds one: the mapping, the refusals and the response are proved without a socket, and the one real listen is
// `node src/serve.js` in a terminal. `--base` is folded by the rule `src/render.js`'s `url()` folds it by, so
// the deployed tree - built with `--base /seven-lynx-dot-com/` - previews at the path it is served from rather
// than at a path no page links to.
//
// What is deliberately not here. No `--host`: it binds `127.0.0.1` and has no flag that widens it, because a
// preview answering every interface is a deploy nobody reviewed. No directory listing: a tree the build did not
// write is a tree with no page in it. No range requests: a file read from the local disk is not a transfer to
// optimise. Every response is `no-store`, because a preview showing yesterday's page is the one failure this
// command exists to prevent, and `nosniff` beside it, because a miss prints the path it was asked for as text.

import { createServer as createHttpServer } from 'node:http';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { extname, join, resolve, sep } from 'node:path';
import { pathToFileURL } from 'node:url';

/** The interface a preview binds: this machine, not the network it is on. There is no flag for another. */
const HOST = '127.0.0.1';

/** The tree the build writes, the page a directory is served from, and the page a host serves on a miss. */
const OUT = 'dist';
const INDEX = 'index.html';
const MISS = '/404.html';
const SENTINEL = '.base';

/** The path with nothing in front of it: `dist/` served at `/`, and what `url()` calls the root. */
const AT_ROOT = '/';

/** The port a person gets when they type none, and the last one a machine can bind. */
const PORT = 8000;
const LAST_PORT = 65535;

/** What a refusal and a tree with no `404.html` answer as, and the type of a file the build does not write. */
const PLAIN = 'text/plain; charset=utf-8';
const ANY = 'application/octet-stream';

/**
 * The type a file is served as, from the extensions `dist/` actually holds: the build writes HTML, CSS, one
 * script, one JSON index, XML, text sentinels and the pictures a page names. Anything else is
 * `application/octet-stream`, which a browser downloads rather than renders - a file outside this map is a file
 * the build started writing, and it is added here in the same edit that writes it.
 */
const TYPES = new Map([
  ['.css', 'text/css; charset=utf-8'],
  ['.html', 'text/html; charset=utf-8'],
  ['.ico', 'image/x-icon'],
  ['.jpeg', 'image/jpeg'],
  ['.jpg', 'image/jpeg'],
  ['.js', 'text/javascript; charset=utf-8'],
  ['.json', 'application/json; charset=utf-8'],
  ['.png', 'image/png'],
  ['.svg', 'image/svg+xml'],
  ['.txt', 'text/plain; charset=utf-8'],
  ['.webp', 'image/webp'],
  ['.woff2', 'font/woff2'],
  ['.xml', 'application/xml; charset=utf-8'],
]);

/** A refusal from this module: the flag or the tree it could not use, and what to do about it. */
export class ServeError extends Error {
  constructor(message) {
    super(message);
    this.name = 'ServeError';
  }
}

/** A path as the build reports one, so a message and an expectation are read in one alphabet. */
const slash = (path) => String(path).split(sep).join('/');


/**
 * The command's arguments: `--root` is the tree to serve (`dist`, the one the build writes), `--port` is the
 * port to answer on, and `--base` is the path it is served from. Each takes its value either way a shell
 * writes it, `--port 8123` or `--port=8123`, and a flag the command does not have is refused rather than
 * ignored, because a preview that quietly dropped `--port` answers somewhere a person is not looking.
 */
export function parseArgs(argv = []) {
  const args = { root: OUT, port: PORT, base: null };
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === '--root') {
      args.root = tree(following(argv, index, '--root', 'the directory it serves'));
      index += 1;
      continue;
    }
    if (arg.startsWith('--root=')) {
      args.root = tree(arg.slice('--root='.length));
      continue;
    }
    if (arg === '--port') {
      args.port = port(following(argv, index, '--port', 'the port it answers on'));
      index += 1;
      continue;
    }
    if (arg.startsWith('--port=')) {
      args.port = port(arg.slice('--port='.length));
      continue;
    }
    if (arg === '--base') {
      args.base = following(argv, index, '--base', 'the path the site is served under');
      index += 1;
      continue;
    }
    if (arg.startsWith('--base=')) {
      args.base = arg.slice('--base='.length);
      continue;
    }
    throw new ServeError(
      `${arg}: is not an argument this command takes, and --root, --port and --base are the three it has`,
    );
  }
  if (args.base === null) {
    args.base = resolveBase(args.root);
  } else {
    refuseBlindTree(args.root, args.base);
  }
  return args;
}

/**
 * A `--base` the tree was not built for is a preview of nothing: the page loads, and every stylesheet and script
 * beside it 404s, so the browser shows unstyled text and a person calls the site broken. `resolveBase` already
 * knows the base the tree was built with, so a flag that disagrees with it is refused here rather than served:
 * the message names both paths and the flag, because the person overriding it is the one who can settle it.
 *
 * The two are compared folded, by `prefix`, so `--base /` and `--base` `/seven-lynx-dot-com/` meet a tree built for
 * `/seven-lynx-dot-com/` as the two different paths they are - the flag a person types when the path looks wrong
 * is the one this check exists for, and it is refused rather than answered with a page whose every asset is a 404.
 *
 * A root with no page (a build that has not run, an empty directory) has no base to disagree with, so it is
 * served at whatever was asked and answers its misses the way it already does.
 */
function refuseBlindTree(root, asked) {
  const built = resolveBase(root);
  if (prefix(built) === prefix(asked)) return;
  if (built === AT_ROOT && !existsSync(join(String(root), INDEX)) && !existsSync(join(String(root), SENTINEL))) {
    return;
  }
  throw new ServeError(
    `--base ${asked}: the tree at ${slash(String(root))} was built for ${built}, so serving it at ${asked} answers every stylesheet and script with a 404 - pass --base ${built}, or the base it was built with`,
  );
}

/**
 * The base a tree was built with, read from the pages the build wrote: the one prefix every `href` and `src` on
 * its `index.html` starts with. A tree built with `--base /seven-lynx-dot-com/` links
 * `/seven-lynx-dot-com/styles.css`, so serving it at `/` answers every asset with a 404 and shows the browser an
 * unstyled page - the failure this reading exists to prevent.
 *
 * `dist/.base` is written by the build and answers first, because a line the build wrote is not a guess about
 * markup. The page is the fallback so a `dist/` from before the sentinel still previews. A root with no
 * `index.html` (or one not built yet) is `/`, which is what the command answered before and is the only base a
 * tree nobody can read is served at.
 */
export function resolveBase(root = OUT) {
  const sentinel = join(String(root), SENTINEL);
  try {
    const written = prefix(readFileSync(sentinel, 'utf8').trim());
    return written;
  } catch {
    // No sentinel: a tree written before the build recorded one, so the page is read instead.
  }
  const page = join(String(root), INDEX);
  try {
    const html = readFileSync(page, 'utf8');
    const first = /(?:href|src)="(\/[^"]*\/[^"]*)"/.exec(html);
    if (!first) return AT_ROOT;
    const asset = first[1];
    const cut = asset.lastIndexOf('/');
    if (cut <= 0) return AT_ROOT;
    return prefix(asset.slice(0, cut + 1));
  } catch {
    return AT_ROOT;
  }
}

/** The value after a flag, or a refusal - a value swallowed by the next flag is the same mistake as none. */
function following(argv, index, flag, what) {
  const value = argv[index + 1];
  if (value === undefined || value.startsWith('--')) {
    throw new ServeError(`${flag}: nothing follows it, and the flag takes ${what}`);
  }
  return value;
}

/** The directory to serve, or a refusal: `--root=` with nothing after it is not `dist/` by accident. */
function tree(value) {
  const at = String(value ?? '');
  if (at === '') {
    throw new ServeError('--root: carries nothing, and the flag takes the directory it serves');
  }
  return at;
}

/**
 * One `--port` value as the number a machine binds, or a refusal naming the range. `0` is the one value that
 * asks the machine to pick - what a by-hand run on a laptop already answering elsewhere wants - and the
 * address printed on start is the port it actually took.
 */
function port(value) {
  const text = String(value ?? '');
  if (!/^\d+$/.test(text) || Number(text) > LAST_PORT) {
    throw new ServeError(`${text}: is not a port, and --port takes a whole number from 0 to ${LAST_PORT}`);
  }
  return Number(text);
}


/**
 * The base as the one prefix every path is matched against, folded the way `src/render.js`'s `url()` folds it:
 * `/seven-lynx-dot-com/` and `seven-lynx-dot-com` are one prefix, and an empty base is `/`. A value carrying a
 * scheme is refused, because a base is a path - `https://seven-lynx.github.io` is the origin the build writes
 * into a `canonical` - and a preview matching `/https:/...` would answer every page with a 404 and no reason.
 */
export function prefix(base = AT_ROOT) {
  const value = String(base ?? AT_ROOT);
  if (value.includes('://')) {
    throw new ServeError(
      `${value}: is not a path, and --base takes the path the site is served under - https://seven-lynx.github.io is the origin the build writes, not a base`,
    );
  }
  const folded = value.replace(/^\/+|\/+$/g, '');
  return folded === '' ? AT_ROOT : `/${folded}/`;
}

/**
 * The path a request asks for, under the base the server was told, or `null` when it is not this tree's at all:
 * outside the base, a `..` anywhere in it, a backslash (the separator that climbs on Windows), a broken `%`
 * escape, or a null byte. The query and the fragment are dropped first and the path is decoded once, so
 * `%2e%2e` meets the same check that refuses `..`.
 */
export function requestPath(url, base = AT_ROOT) {
  const start = prefix(base);
  const raw = String(url ?? AT_ROOT).split('?')[0].split('#')[0];
  let path;
  try {
    path = decodeURIComponent(raw);
  } catch {
    return null;
  }
  if (path.includes('\0') || !path.startsWith(start)) return null;
  const rest = path.slice(start.length);
  if (rest.split('/').some((part) => part === '..' || part.includes('\\'))) return null;
  return `/${rest}`;
}

/**
 * The file a path names in the tree, with `index.html` for a directory - `/` is the root's, `/work/` is
 * `work/index.html` - or `null` for a path that resolves outside it. The base is already gone and the path is
 * already decoded, so this is the second of two checks rather than the only one: however a request is written,
 * it reaches only a file the tree holds.
 */
export function target(root, path) {
  const at = resolve(String(root));
  const trimmed = String(path).replace(/^\/+/, '');
  const file = trimmed === '' ? at : resolve(at, trimmed);
  if (file !== at && !file.startsWith(`${at}${sep}`)) return null;
  if (file === at || (existsSync(file) && statSync(file).isDirectory())) return join(file, INDEX);
  return file;
}

/** The type a file is served as, from the map above, and the download type for anything outside it. */
export function contentType(file) {
  return TYPES.get(extname(String(file)).toLowerCase()) ?? ANY;
}

/**
 * One request answered as data: the status, the path asked for, the file it was read from, its type and its
 * body. It touches no socket, which is what lets the suite prove every answer while binding nothing - `handle`
 * is the few lines that turn one of these into a response. A miss is the site's own `dist/404.html` when the
 * tree has one, so the page a reader meets locally is the page the host would serve; a tree without one prints
 * the line naming the path and the tree rather than a page.
 */
export function respond({ root = OUT, base = AT_ROOT, url = AT_ROOT } = {}) {
  const path = requestPath(url, base);
  if (path === null) return arrived(String(url), base, root);
  const file = target(root, path);
  if (file !== null && existsSync(file) && statSync(file).isFile()) {
    return { status: 200, path, file, type: contentType(file), body: readFileSync(file) };
  }
  const miss = target(root, MISS);
  if (miss !== null && existsSync(miss) && statSync(miss).isFile()) {
    return { status: 404, path, file: miss, type: contentType(miss), body: readFileSync(miss) };
  }
  return refused(path, root);
}

/**
 * The answer for a request that landed at the root of a tree built under a base: a redirect to the base, because
 * `/` is the one address a person types and every page the tree holds is written under a path it does not name.
 * A tree built at the root is not redirected - its `/` is its home page - and nothing but `/` exactly is, so a
 * file request and a real miss are answered the way they were before.
 */
function arrived(url, base, root) {
  const path = String(url ?? AT_ROOT).split('?')[0].split('#')[0];
  if (path === AT_ROOT && prefix(base) !== AT_ROOT) {
    return { status: 302, path: AT_ROOT, file: '', type: PLAIN, body: '', location: prefix(base) };
  }
  return refused(String(url), root);
}

/** The answer for a path this preview does not serve: a 404, and one line saying what is served instead. */
function refused(path, root) {
  return {
    status: 404,
    path,
    file: '',
    type: PLAIN,
    body: `404 ${path}: is not in ${slash(root)}, and the preview serves what \`node src/build.js\` wrote\n`,
  };
}

/**
 * One request written to a response: the status, the type, the length, `no-store` and `nosniff`, then the body
 * for a `GET` and none for a `HEAD`, and one line through `log` naming what was served - the printout is the
 * preview's evidence, the way the list of files is the build's. `req` and `res` are arguments, so a test hands
 * over two small objects rather than a port.
 */
export function handle({ root = OUT, base = AT_ROOT, req, res, log = console.log } = {}) {
  const response = respond({ root, base, url: req.url });
  res.writeHead(response.status, {
    'content-type': response.type,
    'content-length': Buffer.byteLength(response.body),
    'cache-control': 'no-store',
    'x-content-type-options': 'nosniff',
    ...(response.location ? { location: response.location } : {}),
  });
  if (req.method === 'HEAD') res.end();
  else res.end(response.body);
  log(`${response.status} ${response.path}`);
  return response;
}

/**
 * The server, built and not started: `node src/serve.js` starts it, and the suite holds one without binding
 * anything. The root and the base are both settled here rather than per request, so a tree that is not there
 * and a base that is not a path are one line at startup instead of every page answering with the same 404 and
 * no sentence saying why - the build's refusal to write half a site, in the other direction.
 */
export function createServer({ root = OUT, base = AT_ROOT, log = console.log } = {}) {
  const at = String(root ?? '');
  const from = prefix(base);
  if (!existsSync(at) || !statSync(at).isDirectory()) {
    throw new ServeError(
      `${slash(at)}: is not there, and the preview serves what \`node src/build.js\` wrote - run it, or hand --root the tree to serve`,
    );
  }
  return createHttpServer((req, res) => handle({ root: at, base: from, req, res, log }));
}

/**
 * The server listening, and the one line that says where: `http://127.0.0.1:8000/  (dist, Ctrl+C to stop)`.
 * The port is read back from the server rather than from the flag, so `--port 0` prints the one the machine
 * picked. `server` is a seam, so the suite proves the line without binding a port; a port already answering
 * prints one sentence naming `--port` and sets the exit code, because the page on the wrong port is a page from
 * another process.
 */
export function start({ root = OUT, base = AT_ROOT, port = PORT, host = HOST, log = console.log, server } = {}) {
  const http = server ?? createServer({ root, base, log });
  http.on('error', (error) => {
    log(
      error.code === 'EADDRINUSE'
        ? `serve: ${port}: is already answering, and --port takes another number - 0 lets the machine pick one`
        : `serve: ${error.message}`,
    );
    process.exitCode = 1;
  });
  http.listen(port, host, () => {
    const bound = http.address();
    const taken = typeof bound === 'object' && bound !== null ? bound.port : port;
    log(`http://${host}:${taken}${prefix(base)}  (${slash(root)}, Ctrl+C to stop)`);
  });
  return http;
}

/** Run as a command, not imported: the address is its whole output, and a refusal is one line on stderr. */
if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    start(parseArgs(process.argv.slice(2)));
  } catch (error) {
    console.error(`serve: ${error.message}`);
    process.exitCode = 1;
  }
}
