// Shared helpers for asset generation scripts. Keys come from .env (chmod 600, git-ignored)
// and are never printed.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

export function env(name) {
  const file = path.join(ROOT, '.env');
  if (fs.existsSync(file)) {
    for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
      if (m && !(m[1] in process.env)) process.env[m[1]] = m[2].replace(/^['"]|['"]$/g, '');
    }
  }
  // instabox Secrets: the environment holds a placeholder that the outbound proxy swaps for the real key
  const ALIASES = { ELEVENLABS_API_KEY: ['ELEVEN_LAB_API_KEY', 'ELEVEN_LABS_API_KEY'], RODIN_API_KEY: ['HYPER3D_API_KEY'] };
  const v = process.env[name] ?? (ALIASES[name] ?? []).map((a) => process.env[a]).find(Boolean);
  if (!v) {
    console.error(`${name} is not set. Add it to ${path.relative(process.cwd(), file)} (see chroma/用户要做的事.md).`);
    process.exit(2);
  }
  return v;
}

/** Append a record to assets/asset-log.json: evidence of which AI tool made which file (needed for tool awards). */
export function logAsset(entry) {
  const file = path.join(ROOT, 'assets', 'asset-log.json');
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const log = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : [];
  const rest = log.filter((e) => e.file !== entry.file);
  rest.push({ ...entry, createdAt: new Date().toISOString() });
  fs.writeFileSync(file, JSON.stringify(rest, null, 2) + '\n');
}

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export async function writeResponse(res, out) {
  if (!res.ok) throw new Error(`${res.status} ${await res.text().catch(() => '')}`.slice(0, 500));
  const buf = Buffer.from(await res.arrayBuffer());
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, buf);
  return buf.length;
}

export const force = process.argv.includes('--force');
export const only = (() => {
  const i = process.argv.indexOf('--only');
  return i > -1 ? new Set(process.argv[i + 1].split(',')) : null;
})();
