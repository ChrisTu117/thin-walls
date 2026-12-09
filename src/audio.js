// Web Audio playback. Each sound id loads public/sfx/<id>.mp3 (ElevenLabs output);
// until those files exist, a simple synthesized stand-in is used so the game stays playable.
import { SOUNDS } from './sounds.js';

let ctx;
const buffers = {};
const active = new Set();

export function audioContext() {
  if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

export async function preload(ids, base = import.meta.env.BASE_URL) {
  const c = audioContext();
  await Promise.all(
    ids.map(async (id) => {
      if (buffers[id]) return;
      try {
        const res = await fetch(`${base}sfx/${id}.mp3`);
        if (!res.ok) throw new Error(res.status);
        buffers[id] = await c.decodeAudioData(await res.arrayBuffer());
      } catch {
        buffers[id] = synth(c, id);
      }
    }),
  );
}

export function hasRecording(id) {
  return buffers[id] && !buffers[id].synthetic;
}

/** Play a set of sounds together for `seconds`. muffled = heard through a wall or vent. */
export function playMix(ids, { muffled = false, seconds = 4.5, onEnd } = {}) {
  stopAll();
  const c = audioContext();
  const out = c.createGain();
  out.gain.value = 0;
  let node = out;
  if (muffled) {
    const lp = c.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 1100;
    out.connect(lp);
    node = lp;
  }
  node.connect(c.destination);
  const t = c.currentTime;
  out.gain.linearRampToValueAtTime(muffled ? 0.75 : 1, t + 0.25);
  out.gain.setValueAtTime(muffled ? 0.75 : 1, t + seconds - 0.6);
  out.gain.linearRampToValueAtTime(0, t + seconds);
  const sources = ids.map((id, i) => {
    const s = c.createBufferSource();
    s.buffer = buffers[id];
    s.loop = true;
    const g = c.createGain();
    g.gain.value = ids.length > 1 ? 0.8 : 1;
    // spread overlapping sounds a little so they can be told apart
    const pan = c.createStereoPanner();
    pan.pan.value = ids.length > 1 ? -0.5 + i / (ids.length - 1) : 0;
    s.connect(g).connect(pan).connect(out);
    s.start(t, (i * 0.37) % Math.max(0.01, s.buffer.duration));
    s.stop(t + seconds);
    return s;
  });
  const handle = { sources, out, onEnd };
  active.add(handle);
  window.__thinWallsAudioLog?.push({ kind: 'mix', ids, muffled, seconds, t: performance.now() });
  setTimeout(() => finish(handle), seconds * 1000);
  return handle;
}

export function stopAll() {
  if (active.size) window.__thinWallsAudioLog?.push({ kind: 'stop', t: performance.now() });
  for (const h of [...active]) {
    for (const s of h.sources) {
      try {
        s.stop();
      } catch {}
    }
    finish(h);
  }
}

function finish(h) {
  if (!active.has(h)) return;
  active.delete(h);
  try {
    h.out.disconnect();
  } catch {}
  h.onEnd?.();
}

let current;
/** Play a single file (voicemail, music). Returns the HTMLAudioElement or null. */
export function playFile(path, { volume = 1, loop = false } = {}) {
  const a = new Audio(`${import.meta.env.BASE_URL}${path}`);
  a.volume = volume;
  a.loop = loop;
  a.play().catch(() => {});
  return a;
}

export function playVoicemail(levelId) {
  current?.pause();
  current = playFile(`vo/${levelId}.mp3`);
  return current;
}

// ---- synthesized stand-ins (used only when no recording exists) ----
function synth(c, id) {
  const sr = c.sampleRate;
  const dur = 3;
  const buf = c.createBuffer(1, sr * dur, sr);
  const d = buf.getChannelData(0);
  const seed = [...id].reduce((a, ch) => a * 31 + ch.charCodeAt(0), 7);
  let rnd = seed;
  const noise = () => ((rnd = (rnd * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff) * 2 - 1;
  const recipe = RECIPES[id] ?? { tone: 300 + (seed % 500), rate: 2 };
  for (let i = 0; i < d.length; i++) {
    const t = i / sr;
    const phase = (t * recipe.rate) % 1;
    const env = phase < (recipe.duty ?? 0.3) ? Math.sin((Math.PI * phase) / (recipe.duty ?? 0.3)) : 0;
    let v = 0;
    if (recipe.tone) v += Math.sin(2 * Math.PI * recipe.tone * t * (1 + (recipe.vibrato ?? 0) * Math.sin(2 * Math.PI * 5 * t)));
    if (recipe.noise) v += noise() * recipe.noise;
    d[i] = v * env * 0.35;
  }
  buf.synthetic = true;
  return buf;
}

const RECIPES = {
  snore: { noise: 1, rate: 0.5, duty: 0.5 },
  parrot: { tone: 1800, vibrato: 0.2, rate: 1.5, duty: 0.15 },
  typewriter: { noise: 1, rate: 9, duty: 0.08 },
  cello: { tone: 130, vibrato: 0.01, rate: 0.4, duty: 0.9 },
  drip: { tone: 1200, rate: 1.2, duty: 0.04 },
  cough: { noise: 0.9, tone: 200, rate: 0.7, duty: 0.12 },
  baby: { tone: 520, vibrato: 0.05, rate: 0.8, duty: 0.5 },
  dog: { tone: 700, noise: 0.3, rate: 1.6, duty: 0.1 },
  clock: { tone: 2500, rate: 2, duty: 0.02 },
  kettle: { noise: 0.4, tone: 2200, rate: 0.33, duty: 0.8 },
  radio: { tone: 440, noise: 0.25, vibrato: 0.03, rate: 3, duty: 0.6 },
  sewing: { noise: 0.6, tone: 90, rate: 12, duty: 0.5 },
  footsteps: { noise: 0.8, tone: 60, rate: 1.8, duty: 0.1 },
  laughter: { noise: 0.5, tone: 350, vibrato: 0.15, rate: 0.6, duty: 0.4 },
  purr: { noise: 0.7, tone: 40, rate: 25, duty: 0.6 },
  harmonica: { tone: 660, vibrato: 0.02, rate: 0.5, duty: 0.8 },
  musicbox: { tone: 1320, rate: 3, duty: 0.2 },
};

export const PLAYABLE = Object.keys(SOUNDS);
