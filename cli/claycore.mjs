#!/usr/bin/env node
// claycore: start a claymation project, or install the claycore skill for an agent.
import { cpSync, existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve, basename } from 'node:path';
import { fileURLToPath } from 'node:url';
import { homedir } from 'node:os';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const SKILL = join(ROOT, 'skills', 'claycore');
const TEMPLATES = ['world', 'tabletop', 'scene', 'game', 'board'];
const { version } = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'));
const [cmd, ...args] = process.argv.slice(2);
const flag = (n) => args.includes(n);
const opt = (n) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : undefined; };
const positional = args.filter((a, i) => !a.startsWith('--') && !['--dir', '--template', '-t'].includes(args[i - 1]));
const notEmpty = (d) => existsSync(d) && readdirSync(d).length > 0;
function fail(msg) { console.error(`claycore: ${msg}`); process.exit(1); }

function init() {
  const name = positional[0] || 'clay-film', dir = resolve(name);
  const t = opt('--template') || opt('-t') || 'world';
  if (!TEMPLATES.includes(t)) fail(`no template "${t}"; choose one of ${TEMPLATES.join(', ')}`);
  if (notEmpty(dir) && !flag('--force')) fail(`${dir} is not empty (use --force to write into it anyway)`);
  cpSync(join(SKILL, 'assets', 'templates', t), dir, { recursive: true });
  const pj = join(dir, 'package.json'), p = JSON.parse(readFileSync(pj, 'utf8'));
  p.name = basename(dir).toLowerCase().replace(/[^a-z0-9._-]+/g, '-') || 'clay-film';
  writeFileSync(pj, JSON.stringify(p, null, 2) + '\n');
  const next = t === 'board'
    ? `  npm run dev                                   # 1, 2 choose a piece
  npm run build && node tools/shot.mjs beach out/beach.jpg   # a still (needs Chrome with a GPU)
  npm run build && node tools/film.mjs beach out/beach       # the making, frame by frame

Pieces live in src/pieces/; the engine is in src/board/.`
    : `  npm run dev
  npm run build                                 # one self-contained dist/index.html

The library is in src/lib/; your scene starts in src/main.js. Compare your first frame with
the lighthouse look: ${join(SKILL, 'assets', 'gallery', 'lighthouse.jpg')}`;
  console.log(`Clay project (${t}) ready in ${dir}\n\n  cd ${name}\n  npm install\n${next}`);
}

function skill() {
  const base = opt('--dir') ? resolve(opt('--dir')) : flag('--project') ? resolve('.claude', 'skills') : join(homedir(), '.claude', 'skills');
  const dest = join(base, 'claycore');
  if (notEmpty(dest) && !flag('--force')) fail(`${dest} exists (use --force to replace it)`);
  cpSync(SKILL, dest, { recursive: true, force: true });
  console.log(`Installed the claycore skill (v${version}) in ${dest}
Ask your agent for claymation or stop-motion and it will load. In Claude Code the plugin adds /clay-new:
  /plugin marketplace add KunalSiyag/claycore
  /plugin install claycore@claycore`);
}

function help() {
  console.log(`claycore ${version}: real-looking stop-motion claymation in code

Usage
  npx github:KunalSiyag/claycore init [folder] [--template world|tabletop|scene|game|board] [--force]
                                                      start a project (default: world)
  npx github:KunalSiyag/claycore skill [--project | --dir <skills dir>] [--force]
                                                      install the skill for your agent
                                                      (default ~/.claude/skills; --project: ./.claude/skills)
  npx github:KunalSiyag/claycore path
                                                      print where the skill files are

Claude Code plugin (the skill + /clay-new):
  /plugin marketplace add KunalSiyag/claycore
  /plugin install claycore@claycore`);
}

({ init, skill, path: () => console.log(SKILL), '-v': () => console.log(version), '--version': () => console.log(version) }[cmd] || help)();
