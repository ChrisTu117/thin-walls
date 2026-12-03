// Background music with the ElevenLabs music API -> public/music/<name>.mp3
// Usage: node scripts/gen-music.mjs [--force]
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, env, logAsset, writeResponse, force } from './lib/common.mjs';

const key = env('ELEVENLABS_API_KEY');
const TRACKS = [
  { name: 'night', ms: 120000, prompt: 'Quiet late-night hotel lobby music: soft brushed jazz piano and upright bass, slow tempo, warm and a little melancholy, sparse so that sounds can be heard over it, seamless loop' },
  { name: 'dawn', ms: 12000, prompt: 'Short gentle resolution sting: celesta and soft strings rising like the first light of dawn, hopeful, ends on a held major chord' },
  { name: 'farewell', ms: 60000, prompt: 'Tender waltz on a slightly out-of-tune upright piano with a music box melody on top, nostalgic farewell to an old hotel, slow' },
];
for (const t of TRACKS) {
  const out = path.join(ROOT, 'public', 'music', `${t.name}.mp3`);
  if (fs.existsSync(out) && !force) continue;
  const body = { prompt: t.prompt, music_length_ms: t.ms, force_instrumental: true };
  const res = await fetch('https://api.elevenlabs.io/v1/music?output_format=mp3_44100_128', {
    method: 'POST',
    headers: { 'xi-api-key': key, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const bytes = await writeResponse(res, out);
  logAsset({ tool: 'ElevenLabs', api: 'v1/music', file: `public/music/${t.name}.mp3`, prompt: t.prompt, params: body, bytes });
  console.log(`music ${t.name}: ${bytes} bytes`);
}
