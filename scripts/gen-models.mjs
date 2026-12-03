// Generate the 3D props with Hyper3D Rodin (text-to-3D) -> public/models/<name>.glb
// Creator plan = Basic API access, which allows tier Gen-2.5-Low / Gen-2.5-Extreme-Low (0.5 credits each).
// Usage: node scripts/gen-models.mjs [--force] [--only bed,cello]
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, env, logAsset, writeResponse, sleep, force, only } from './lib/common.mjs';

const key = env('RODIN_API_KEY');
const BASE = 'https://api.hyper3d.com/api/v2';
const STYLE = 'stylised low-poly game prop, warm 1950s hotel, hand-painted texture';
export const MODELS = {
  bed: 'a single hotel bed with a wooden headboard, white sheets and a folded wool blanket',
  snore: 'a striped nightcap and a glass of water on a small bedside table',
  parrot: 'an African grey parrot on a brass birdcage stand',
  typewriter: 'a vintage manual typewriter with a sheet of paper',
  cello: 'a cello leaning on its stand with a bow',
  drip: 'a small porcelain washbasin with a brass tap',
  cough: 'a bedside table with a cough syrup bottle, a spoon and a handkerchief',
  baby: 'a wooden baby cot with a knitted blanket',
  dog: 'a dachshund sleeping in a round dog basket',
  clock: 'an antique wooden mantel clock',
  kettle: 'a chrome electric kettle with a teacup and saucer',
  radio: 'a 1940s wooden valve radio with a fabric speaker grille',
  sewing: 'a black and gold vintage sewing machine on a small table with fabric',
  footsteps: 'a pair of leather slippers on a small rug',
  laughter: 'a 1950s television set with rabbit-ear antenna',
  purr: 'an orange tabby cat curled up on a cushion',
  harmonica: 'a harmonica resting on an open songbook',
  musicbox: 'an open wooden music box with a small brass mechanism',
  keyrack: 'a hotel reception key rack with brass hooks and paper key tags',
  bell: 'a brass reception desk bell',
};

async function call(method, url, init = {}) {
  for (;;) {
    const res = await fetch(url, { method, ...init, headers: { Authorization: `Bearer ${key}`, ...(init.headers ?? {}) } });
    if (res.status === 429) {
      await sleep(1000 * Math.max(1, Number(res.headers.get('retry-after')) || 5));
      continue;
    }
    if (!res.ok) throw new Error(`${url} ${res.status} ${(await res.text()).slice(0, 300)}`);
    return res.json();
  }
}

for (const [name, desc] of Object.entries(MODELS)) {
  if (only && !only.has(name)) continue;
  const out = path.join(ROOT, 'public', 'models', `${name}.glb`);
  if (fs.existsSync(out) && !force) continue;
  const prompt = `${desc}, ${STYLE}`;
  const form = new FormData();
  form.set('prompt', prompt);
  form.set('tier', 'Gen-2.5-Low');
  form.set('geometry_file_format', 'glb');
  form.set('mesh_mode', 'Raw');
  form.set('quality', 'low');
  const gen = await call('POST', `${BASE}/rodin`, { body: form });
  const started = Date.now();
  let delay = 5000;
  for (;;) {
    await sleep(delay);
    const st = await call('POST', `${BASE}/status`, { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ subscription_key: gen.jobs.subscription_key }) });
    const states = st.jobs.map((j) => j.status);
    if (states.includes('Failed')) throw new Error(`${name} failed`);
    if (states.length && states.every((s) => s === 'Done')) break;
    if (Date.now() - started > 20 * 60 * 1000) throw new Error(`${name} timed out`);
    delay = Math.min(delay + 5000, 30000);
  }
  const dl = await call('POST', `${BASE}/download`, { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ task_uuid: gen.uuid }) });
  const glb = dl.list.find((f) => f.name.endsWith('.glb'));
  if (!glb) throw new Error(`${name}: no glb in ${dl.list.map((f) => f.name)}`);
  const bytes = await writeResponse(await fetch(glb.url), out);
  logAsset({ tool: 'Hyper3D Rodin', api: 'api/v2/rodin', tier: 'Gen-2.5-Low', file: `public/models/${name}.glb`, prompt, taskUuid: gen.uuid, credits: gen.consumed, bytes });
  console.log(`model ${name}: ${bytes} bytes, ${gen.consumed} credits`);
}
