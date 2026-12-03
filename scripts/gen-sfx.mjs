// Generate every room sound with the ElevenLabs sound-effects API -> public/sfx/<id>.mp3
// Usage: node scripts/gen-sfx.mjs [--force] [--only snore,parrot]
import fs from 'node:fs';
import path from 'node:path';
import { SOUNDS } from '../src/sounds.js';
import { ROOT, env, logAsset, writeResponse, force, only } from './lib/common.mjs';

const key = env('ELEVENLABS_API_KEY');
for (const [id, s] of Object.entries(SOUNDS)) {
  if (only && !only.has(id)) continue;
  const out = path.join(ROOT, 'public', 'sfx', `${id}.mp3`);
  if (fs.existsSync(out) && !force) continue;
  const body = { text: s.prompt, loop: true, duration_seconds: 6, prompt_influence: 0.5 };
  const res = await fetch('https://api.elevenlabs.io/v1/sound-generation?output_format=mp3_44100_128', {
    method: 'POST',
    headers: { 'xi-api-key': key, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const bytes = await writeResponse(res, out);
  logAsset({ tool: 'ElevenLabs', api: 'v1/sound-generation', file: `public/sfx/${id}.mp3`, prompt: s.prompt, params: body, bytes });
  console.log(`sfx ${id}: ${bytes} bytes`);
}
