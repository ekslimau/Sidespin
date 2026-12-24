// Builds assets/resources.json for adblock-rust: uBlock Origin's scriptlets
// (from its latest release) plus Brave's own.
//
// uBO's scriptlets are ES modules that register themselves when imported, so we
// import them in Node and serialize what they registered — the same approach
// Brave uses for its resources component.
//
//   node tools/build-resources.mjs
//
// Output licenses: uBlock Origin scriptlets are GPL-3.0; Brave's
// resources are MPL-2.0. See assets/THIRD_PARTY_NOTICES.md.

import { mkdir, writeFile, readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { pathToFileURL, fileURLToPath } from 'node:url';

const UA = { 'User-Agent': 'brave-rust-resource-builder' };
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'assets', 'resources.json');

async function json(url) {
  const r = await fetch(url, { headers: { ...UA, Accept: 'application/vnd.github+json' } });
  if (!r.ok) throw new Error(`${r.status} ${url}`);
  return r.json();
}
async function bytes(url) {
  const r = await fetch(url, { headers: UA });
  if (!r.ok) throw new Error(`${r.status} ${url}`);
  return Buffer.from(await r.arrayBuffer());
}

const tag = (await json('https://api.github.com/repos/gorhill/uBlock/releases/latest')).tag_name;
console.log(`uBlock Origin release: ${tag}`);
const raw = (p) => `https://raw.githubusercontent.com/gorhill/uBlock/${tag}/${p}`;
const work = join(tmpdir(), `brs-ubo-${tag}`);

// Mirror the files we need into a temp folder with the same layout.
async function mirrorDir(dir) {
  const list = await json(`https://api.github.com/repos/gorhill/uBlock/contents/${dir}?ref=${tag}`);
  for (const f of list) {
    if (f.type !== 'file') continue;
    const dest = join(work, f.path);
    if (existsSync(dest)) continue;
    await mkdir(dirname(dest), { recursive: true });
    await writeFile(dest, await bytes(raw(f.path)));
  }
}
await mirrorDir('src/js/resources');

// Some modules import files outside src/js/resources: follow relative imports until none are missing.
import { readdir } from 'node:fs/promises';
import { posix } from 'node:path';
async function jsFiles(dir) {
  const out = [];
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) out.push(...(await jsFiles(p)));
    else if (p.endsWith('.js')) out.push(p);
  }
  return out;
}
for (let round = 0; round < 10; round++) {
  let fetched = 0;
  for (const file of await jsFiles(join(work, 'src'))) {
    const rel = file.slice(work.length + 1).split('\\').join('/');
    const src = await readFile(file, 'utf8');
    for (const m of src.matchAll(/(?:import|export)\s[^'"]*?['"](\.{1,2}\/[^'"]+)['"]|import\s*['"](\.{1,2}\/[^'"]+)['"]/g)) {
      const spec = m[1] || m[2];
      const target = posix.normalize(posix.join(posix.dirname(rel), spec));
      const dest = join(work, target);
      if (existsSync(dest)) continue;
      await mkdir(dirname(dest), { recursive: true });
      await writeFile(dest, await bytes(raw(target)));
      fetched++;
    }
  }
  if (!fetched) break;
}

const resources = new Map();
const b64 = (s) => Buffer.from(s).toString('base64');

// 1) Scriptlets
const { builtinScriptlets } = await import(pathToFileURL(join(work, 'src/js/resources/scriptlets.js')).href);
let trusted = 0;
for (const s of builtinScriptlets) {
  if (!s || !s.name || typeof s.fn !== 'function') continue;
  // adblock-rust only *injects* `application/javascript` scriptlets; `fn/javascript` is for
  // helper functions that scriptlets depend on (uBO names those `*.fn`).
  const res = {
    name: s.name,
    aliases: Array.isArray(s.aliases) ? s.aliases : [],
    kind: { mime: s.name.endsWith('.fn') ? 'fn/javascript' : 'application/javascript' },
    content: b64(s.fn.toString()),
  };
  if (Array.isArray(s.dependencies) && s.dependencies.length) res.dependencies = s.dependencies.filter((d) => typeof d === 'string');
  if (s.requiresTrust) { res.permission = 1; trusted++; }
  resources.set(res.name, res);
}
const scriptletCount = resources.size;

// 2) Brave's own scriptlets. The rest of its list is for Twitch, consent dialogs and other sites. Redirect resources
// are left out as well: they answer blocked requests, and the player only uses page rules (see shields.rs).
const brave = await json('https://raw.githubusercontent.com/brave/adblock-resources/master/dist/resources.json');
const own = brave.filter((r) => r.name.startsWith('brave-'));
for (const r of own) resources.set(r.name, r);

await mkdir(dirname(OUT), { recursive: true });
await writeFile(OUT, JSON.stringify([...resources.values()]));
console.log(`scriptlets: ${scriptletCount} (${trusted} trusted), brave: ${own.length}`);
console.log(`wrote ${OUT} (${resources.size} resources)`);
