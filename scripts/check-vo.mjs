// Check: transcribe each voicemail with ElevenLabs speech-to-text and compare to the on-screen text.
// Prints word-level similarity; fails below 0.9.
import fs from 'node:fs';
import path from 'node:path';
import { levels } from '../src/levels.js';
import { ROOT, env } from './lib/common.mjs';

const key = env('ELEVENLABS_API_KEY');
const words = (s) => s.toLowerCase().replace(/[‘’']/g, '').replace(/[^a-z0-9 ]+/g, ' ').split(/\s+/).filter(Boolean);
function similarity(a, b) {
  // longest common subsequence over words / length of the longer
  const m = Array.from({ length: a.length + 1 }, () => new Array(b.length + 1).fill(0));
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) m[i][j] = a[i - 1] === b[j - 1] ? m[i - 1][j - 1] + 1 : Math.max(m[i - 1][j], m[i][j - 1]);
  return m[a.length][b.length] / Math.max(a.length, b.length);
}
let bad = 0;
for (const l of levels) {
  const file = path.join(ROOT, 'public', 'vo', `${l.id}.mp3`);
  const form = new FormData();
  form.set('model_id', 'scribe_v1');
  form.set('file', new Blob([fs.readFileSync(file)], { type: 'audio/mpeg' }), `${l.id}.mp3`);
  const res = await fetch('https://api.elevenlabs.io/v1/speech-to-text', { method: 'POST', headers: { 'xi-api-key': key }, body: form });
  if (!res.ok) throw new Error(`${res.status} ${await res.text()}`);
  const { text } = await res.json();
  const sim = similarity(words(l.voicemail), words(text));
  if (sim < 0.9) bad++;
  console.log(`${l.id}: ${sim.toFixed(3)} ${sim < 0.9 ? 'FAIL: ' + text : 'OK'}`);
}
process.exit(bad ? 1 : 0);
