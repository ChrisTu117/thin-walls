// Voice the six voicemails from Margaret, the day manager, with ElevenLabs text-to-speech -> public/vo/<level>.mp3
// Usage: node scripts/gen-vo.mjs [--force] [--voice <voice_id>]
import fs from 'node:fs';
import path from 'node:path';
import { levels } from '../src/levels.js';
import { ROOT, env, logAsset, writeResponse, force } from './lib/common.mjs';

const key = env('ELEVENLABS_API_KEY');
const headers = { 'xi-api-key': key, 'Content-Type': 'application/json' };

async function pickVoice() {
  const i = process.argv.indexOf('--voice');
  if (i > -1) return { voice_id: process.argv[i + 1], name: 'given' };
  const res = await fetch('https://api.elevenlabs.io/v1/voices', { headers });
  if (!res.ok) throw new Error(`voices ${res.status}`);
  const { voices } = await res.json();
  const score = (v) => {
    const l = v.labels ?? {};
    return (l.gender === 'female') * 4 + /brit|english/i.test(l.accent ?? '') * 3 + /middle|old/i.test(l.age ?? '') * 2 + (v.category === 'premade') * 1;
  };
  voices.sort((a, b) => score(b) - score(a));
  return voices[0];
}

const voice = await pickVoice();
console.log(`voice: ${voice.name} (${voice.voice_id})`);
for (const l of levels) {
  const out = path.join(ROOT, 'public', 'vo', `${l.id}.mp3`);
  if (fs.existsSync(out) && !force) continue;
  const body = { text: l.voicemail, model_id: 'eleven_multilingual_v2', voice_settings: { stability: 0.45, similarity_boost: 0.8, style: 0.3 } };
  const res = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voice.voice_id}?output_format=mp3_44100_128`, { method: 'POST', headers, body: JSON.stringify(body) });
  const bytes = await writeResponse(res, out);
  logAsset({ tool: 'ElevenLabs', api: 'v1/text-to-speech', voice: voice.name, file: `public/vo/${l.id}.mp3`, text: l.voicemail, bytes });
  console.log(`vo ${l.id}: ${bytes} bytes`);
}
