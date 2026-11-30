// Glimmer Reef — hand-in program (Node 22, standard library only).
//
// It copies this repository's game/ and screenshots/ into /output (or
// $MAKEFUN_OUTPUT_DIR outside the grader) and writes /output/dossier.json
// with buildDossier from the vendored make.fun library, so the gate can
// compare the dossier byte for byte with one the library writes itself.
//
// The library's own caps decide what is refused. This file only adds a
// pre-flight scan of its own: when buildDossier refuses, it lists every
// problem it can find in the copied tree, so one local run names them all
// instead of one at a time.
//
// Local check before submitting:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { closeSync, cpSync, existsSync, lstatSync, mkdirSync, openSync, readSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildDossier,
  DossierError,
  GAME_PATH_MAX_BYTES,
  INDEX_HTML_MAX_BYTES,
  type DossierCaps,
} from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's caps for this competition: the dossier text cap, at most
// four screenshots of 256 KiB, and the game tree's file, byte and path caps.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`main.ts: no dossier.json written: ${err.message}`);
  for (const line of scanProblems(out)) console.error(`  ${line}`);
  process.exitCode = 1;
}

// My own pre-flight scan of the copied tree: every problem buildDossier
// could refuse, one line each. It reads directory listings and each
// screenshot's first 8 bytes, and nothing else.
function scanProblems(dir: string): string[] {
  const problems: string[] = [];
  const gameDir = join(dir, 'game');
  let entries = 0;
  let bytes = 0;
  const walk = (d: string, rel: string): void => {
    let items;
    try {
      items = readdirSync(d, { withFileTypes: true });
    } catch {
      problems.push(`dossier: game/${rel} cannot be read`);
      return;
    }
    for (const e of items) {
      const p = rel ? `${rel}/${e.name}` : e.name;
      entries++;
      if (Buffer.byteLength(p) > GAME_PATH_MAX_BYTES) {
        problems.push(`dossier cap: game/${p} path is over ${GAME_PATH_MAX_BYTES} bytes`);
      }
      const full = join(d, e.name);
      const st = lstatSync(full);
      if (st.isDirectory()) {
        walk(full, p);
      } else if (st.isFile()) {
        bytes += st.size;
        if (p === 'index.html' && st.size > INDEX_HTML_MAX_BYTES) {
          problems.push(`dossier cap: game/index.html is ${st.size} bytes (max ${INDEX_HTML_MAX_BYTES})`);
        }
      } else {
        problems.push(`dossier: game/${p} is not a plain file`);
      }
    }
  };
  if (!existsSync(gameDir)) {
    problems.push('dossier: game/ is missing');
  } else {
    walk(gameDir, '');
  }
  if (entries > caps.game_max_files) {
    problems.push(`dossier cap: game/ has ${entries} entries (max ${caps.game_max_files})`);
  }
  if (bytes > caps.game_max_bytes) {
    problems.push(`dossier cap: game/ is ${bytes} bytes (max ${caps.game_max_bytes})`);
  }

  const shotsDir = join(dir, 'screenshots');
  if (!existsSync(shotsDir)) {
    problems.push('dossier: screenshots/ is missing');
    return problems;
  }
  const shots = readdirSync(shotsDir, { withFileTypes: true })
    .filter((e) => e.isFile() && !e.name.startsWith('.'))
    .map((e) => e.name)
    .sort();
  if (shots.length === 0) problems.push('dossier: screenshots/ holds no image');
  if (shots.length > caps.screenshots.max) {
    problems.push(`dossier cap: screenshots/ has ${shots.length} files (max ${caps.screenshots.max})`);
  }
  const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  for (const name of shots) {
    if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) {
      problems.push(`dossier: screenshots/${name} has an invalid name`);
    }
    const full = join(shotsDir, name);
    const size = lstatSync(full).size;
    if (size > caps.screenshots.max_bytes) {
      problems.push(`dossier cap: screenshots/${name} is ${size} bytes (max ${caps.screenshots.max_bytes})`);
    }
    const head = Buffer.alloc(8);
    const fd = openSync(full, 'r');
    try {
      readSync(fd, head, 0, 8, 0);
    } finally {
      closeSync(fd);
    }
    if (!head.equals(png) && !(head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff)) {
      problems.push(`dossier: screenshots/${name} is neither a PNG nor a JPEG`);
    }
  }
  return problems;
}
