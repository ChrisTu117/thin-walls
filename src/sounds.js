// Sound library. `prompt` is the text sent to the ElevenLabs sound-effects API
// (scripts/gen-sfx.mjs). `caption` is shown in Caption Mode and in the register.
export const SOUNDS = {
  snore: { caption: 'snoring', icon: '💤', prompt: 'a man snoring loudly and steadily in a quiet hotel room at night, heard through a wooden door, loopable' },
  parrot: { caption: 'a parrot', icon: '🦜', prompt: 'an african grey parrot chattering and whistling softly at night, indoors, loopable' },
  typewriter: { caption: 'a typewriter', icon: '⌨️', prompt: 'a vintage manual typewriter typing in bursts with carriage return bell, small room, loopable' },
  cello: { caption: 'a cello', icon: '🎻', prompt: 'a solo cello practising a slow melancholy phrase in a small hotel room, loopable' },
  drip: { caption: 'a dripping tap', icon: '💧', prompt: 'a leaky bathroom tap dripping slowly into a sink, quiet night, loopable' },
  cough: { caption: 'coughing', icon: '😷', prompt: 'an elderly man coughing occasionally in bed, muffled, loopable' },
  baby: { caption: 'a baby', icon: '👶', prompt: 'a baby fussing and babbling softly at night, a parent hushing, loopable' },
  dog: { caption: 'a small dog', icon: '🐕', prompt: 'a small dog whining and yapping occasionally behind a door, loopable' },
  clock: { caption: 'a ticking clock', icon: '⏰', prompt: 'a loud antique mantel clock ticking steadily, loopable' },
  kettle: { caption: 'a kettle', icon: '🫖', prompt: 'an electric kettle coming to the boil and clicking off, cup clinking, loopable' },
  radio: { caption: 'an old radio', icon: '📻', prompt: 'an old valve radio playing faint 1940s swing music with crackle, loopable' },
  sewing: { caption: 'a sewing machine', icon: '🧵', prompt: 'a vintage treadle sewing machine running in short bursts, loopable' },
  footsteps: { caption: 'pacing', icon: '👣', prompt: 'heavy footsteps pacing back and forth on creaky wooden floorboards, loopable' },
  laughter: { caption: 'a TV comedy', icon: '📺', prompt: 'a television playing an old sitcom with studio audience laughter, muffled, loopable' },
  purr: { caption: 'a cat', icon: '🐈', prompt: 'a cat purring and meowing softly close by, loopable' },
  harmonica: { caption: 'a harmonica', icon: '🎵', prompt: 'a harmonica playing a slow lonely blues tune, loopable' },
  musicbox: { caption: 'a music box', icon: '🎶', prompt: 'a wind-up music box playing a gentle waltz, slowing down, loopable' },
};

export const SOUND_IDS = Object.keys(SOUNDS);
