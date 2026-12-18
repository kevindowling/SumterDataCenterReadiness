// Local preview: builds the site the way the deploy workflow does, serves it on
// this computer only, and rebuilds and reloads the browser when a file changes.
// Run with `npm run preview` from website/. Set PORT to use another port.
//
// Static pages only: sign-in, petition signing and the records log need the API.
import {spawn} from 'node:child_process';
import {watch} from 'node:fs';
import {cp, mkdir, mkdtemp, readFile, readdir, rm} from 'node:fs/promises';
import {createServer} from 'node:http';
import {tmpdir} from 'node:os';
import {extname, join, normalize, sep} from 'node:path';
import {fileURLToPath} from 'node:url';

const root = fileURLToPath(new URL('../..', import.meta.url));
const port = Number(process.env.PORT) || 8791;
const out = await mkdtemp(join(tmpdir(), 'field-desk-preview-'));
const PUBLISHED = /\.(md|pdf|jpg)$/; // what deploy-pages.yml copies from research/
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.md': 'text/markdown; charset=utf-8',
  '.json': 'application/json', '.webmanifest': 'application/manifest+json',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp',
  '.pdf': 'application/pdf', '.woff2': 'font/woff2', '.mp4': 'video/mp4', '.webm': 'video/webm',
  '.xml': 'application/xml', '.txt': 'text/plain; charset=utf-8', '.csv': 'text/csv',
};
const RELOAD = '<script>new EventSource("/__reload").onmessage = () => location.reload();</script>';

const run = (args) => new Promise((resolve, reject) => {
  const child = spawn(process.execPath, args, {cwd: root, stdio: ['ignore', 'ignore', 'inherit']});
  child.on('error', reject);
  child.on('exit', (code) => code === 0 ? resolve() : reject(new Error(`${args.at(-1)} failed`)));
});

async function build() {
  // A typo in app.js blanks every page and the tests never load it, so check
  // the browser modules first and keep the last good build if one is broken.
  const modules = (await readdir(join(root, 'website/client'))).filter((name) => name.endsWith('.js'));
  await Promise.all(modules.map((name) => run(['--check', join(root, 'website/client', name)])));
  await mkdir(join(out, 'research'), {recursive: true});
  for (const name of ['index.html', 'client', 'assets']) {
    await cp(join(root, 'website', name), join(out, name), {recursive: true});
  }
  for (const name of await readdir(join(root, 'research'))) {
    if (PUBLISHED.test(name)) await cp(join(root, 'research', name), join(out, 'research', name));
  }
  await cp(join(root, 'research/records'), join(out, 'research/records'), {recursive: true})
    .catch((error) => { if (error.code !== 'ENOENT') throw error; });
  await run([join(root, 'website/build/prerender.mjs'), out]);
}

const browsers = new Set();
let timer, building = false, again = false;
async function rebuild() {
  if (building) { again = true; return; }
  building = true;
  const started = Date.now();
  try {
    await build();
    console.log(`${new Date().toLocaleTimeString()}  built in ${Date.now() - started} ms`);
    for (const response of browsers) response.write('data: reload\n\n');
  } catch (error) {
    console.error(`${new Date().toLocaleTimeString()}  BUILD FAILED, still showing the last good version: ${error.message}`);
  }
  building = false;
  if (again) { again = false; rebuild(); }
}

const server = createServer(async (request, response) => {
  let path;
  try { path = decodeURIComponent(new URL(request.url, 'http://localhost').pathname); }
  catch { response.writeHead(400).end(); return; }
  if (path === '/__reload') {
    response.writeHead(200, {'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store'});
    response.write('\n');
    browsers.add(response);
    request.on('close', () => browsers.delete(response));
    return;
  }
  // /sw.js is never built here, so it 404s: the offline cache would otherwise
  // keep showing the version from before the edit.
  let file = normalize(join(out, path));
  if (!file.startsWith(out + sep)) { response.writeHead(403).end(); return; }
  if (path.endsWith('/')) file = join(file, 'index.html');
  try {
    let body = await readFile(file);
    const type = TYPES[extname(file)] || 'application/octet-stream';
    if (extname(file) === '.html') body = body.toString().replace('</body>', `${RELOAD}</body>`);
    response.writeHead(200, {'Content-Type': type, 'Cache-Control': 'no-store'}).end(body);
  } catch (error) {
    if (error.code === 'EISDIR') response.writeHead(302, {Location: `${path}/`}).end();
    else response.writeHead(404, {'Content-Type': 'text/plain'}).end('Not found');
  }
});

await rebuild();
for (const folder of ['website/client', 'website/assets', 'website/build', 'research']) {
  watch(join(root, folder), {recursive: true}, () => { clearTimeout(timer); timer = setTimeout(rebuild, 250); });
}
watch(join(root, 'website'), (_, name) => {
  if (name === 'index.html') { clearTimeout(timer); timer = setTimeout(rebuild, 250); }
});
server.listen(port, '127.0.0.1', () => console.log(`Preview at http://localhost:${port}/  (Ctrl+C to stop)`));
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, async () => { await rm(out, {recursive: true, force: true}); process.exit(0); });
}
