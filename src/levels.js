// Six nights at the Hotel Halcyon. Listening points were chosen with
// scripts/design-points.mjs so that each night has exactly one solution.

const grid = (floors, cols) => {
  const rooms = [];
  for (const f of floors) for (let c = 0; c < cols; c++) rooms.push({ id: `${f}0${c + 1}`, floor: f, col: c });
  return rooms;
};
const door = (r) => ({ id: `door-${r}`, kind: 'door', rooms: [r] });
const wall = (a, b) => ({ id: `wall-${a}-${b}`, kind: 'wall', rooms: [a, b] });
const vent = (a, b) => ({ id: `vent-${a}-${b}`, kind: 'vent', rooms: [a, b] });

const RUIZ = { id: 'ruiz', name: 'Captain Ruiz', blurb: 'Retired sea captain. Snores like a foghorn. Never travels without Biscuit, his parrot.', sounds: ['snore', 'parrot'] };
const OKAFOR = { id: 'okafor', name: 'Mme. Okafor', blurb: 'Touring cellist. Practises at all hours.', sounds: ['cello'] };
const PELL = { id: 'pell', name: 'Mr. Pell', blurb: 'Novelist, three weeks late with his manuscript. Types through the night.', sounds: ['typewriter'] };
const HALE = { id: 'hale', name: 'Mrs. Hale', blurb: 'Travelling with her baby daughter. Asked for an extra kettle.', sounds: ['baby', 'kettle'] };
const LARK = { id: 'lark', name: 'Miss Lark', blurb: 'Seamstress for the touring opera. Brought her sewing machine and her radio.', sounds: ['sewing', 'radio'] };

export const levels = [
  {
    id: 'night-1',
    title: 'Night One',
    subtitle: 'The keys are on the floor',
    voicemail:
      "Evening. It's Margaret. Bit of a mess, I'm afraid: the day porter dropped the key rack and the tags came off. Three guests on the first floor. Have a listen at their doors and hang each key on the right hook before the morning shift. Ring the dawn bell when you're done.",
    rooms: grid([1], 3),
    guests: [RUIZ, OKAFOR, PELL],
    solution: { okafor: '101', pell: '102', ruiz: '103' },
    clues: [],
    points: [door('101'), door('102'), door('103')],
    design: { kinds: ['door'] },
  },
  {
    id: 'night-2',
    title: 'Night Two',
    subtitle: 'Do Not Disturb',
    voicemail:
      "Margaret again. Two of tonight's rooms have hung the Do Not Disturb sign, so no lurking at those doors. The walls in this place are thin, though. Stand between two rooms and you'll hear both of them.",
    rooms: grid([2], 4),
    guests: [
      HALE,
      { id: 'brandt', name: 'Dr. Brandt', blurb: 'A retired physician with a chest cold. Winds his grandfather’s travelling clock every night.', sounds: ['cough', 'clock'] },
      LARK,
      { id: 'toft', name: 'Mr. Toft', blurb: 'Here for the dog show with Duchess, his dachshund. Sleeps soundly. Loudly.', sounds: ['dog', 'snore'] },
    ],
    solution: { lark: '201', hale: '202', toft: '203', brandt: '204' },
    clues: [],
    points: [door('201'), wall('201', '202'), wall('202', '203'), wall('203', '204')],
    design: { kinds: ['door', 'wall'], noDoor: ['202', '203'] },
  },
  {
    id: 'night-3',
    title: 'Night Three',
    subtitle: 'Paper walls',
    voicemail:
      "Five rooms in the west wing tonight and only four guests, so one room is empty. Nobody's answering their door after eleven. You'll have to work it out from the walls.",
    rooms: grid([3], 5),
    guests: [
      { id: 'amos', name: 'Mr. Amos', blurb: 'Night-shift radio engineer. Falls asleep with the wireless on.', sounds: ['snore', 'radio'] },
      { id: 'bea', name: 'Miss Bea Quill', blurb: 'Snores, though she denies it. Smuggled in her cat, Marmalade.', sounds: ['snore', 'purr'] },
      { id: 'cyd', name: 'Cyd Morrow', blurb: 'Sports commentator with a cough. Listens to the late match on the radio.', sounds: ['radio', 'cough'] },
      { id: 'dot', name: 'Dot Fairweather', blurb: 'Busker. Plays harmonica to her cat until it falls asleep.', sounds: ['purr', 'harmonica'] },
    ],
    solution: { amos: '301', bea: '303', dot: '304', cyd: '305' },
    clues: [],
    points: [wall('301', '302'), wall('302', '303'), wall('303', '304'), wall('304', '305')],
    design: { kinds: ['wall', 'door'] },
  },
  {
    id: 'night-4',
    title: 'Night Four',
    subtitle: 'Two floors',
    voicemail:
      "Tonight it's the annex, two floors of three. Sound carries through the heating vents between floors, so use them. One room is empty, and the register has a note or two.",
    rooms: grid([1, 2], 3),
    guests: [
      { id: 'eli', name: 'Eli Brask', blurb: 'Dog walker between jobs. Paces when he can’t sleep. Brought Pepper, a terrier.', sounds: ['dog', 'footsteps'] },
      { id: 'fern', name: 'Fern Oduya', blurb: 'Watches sitcom reruns to fall asleep.', sounds: ['laughter'] },
      { id: 'gus', name: 'Gus Halloran', blurb: 'Insomniac. Paces, then makes tea, then paces.', sounds: ['footsteps', 'kettle'] },
      { id: 'hob', name: 'Mr. Hobbes', blurb: 'Has a cough and a television, and uses both.', sounds: ['laughter', 'cough'] },
      { id: 'ida', name: 'Ida Penn', blurb: 'Show judge. Travelling with Lord Biscuit, a spaniel.', sounds: ['dog'] },
    ],
    solution: { eli: '101', gus: '103', hob: '201', fern: '202', ida: '203' },
    clues: [{ kind: 'floor', guest: 'ida', floor: 2, text: 'Ida Penn asked for a room upstairs, away from the street.' }],
    points: [door('102'), vent('101', '201'), vent('103', '203'), wall('201', '202'), wall('202', '203')],
    design: { kinds: ['wall', 'vent', 'door'] },
  },
  {
    id: 'night-5',
    title: 'Night Five',
    subtitle: 'The quiet guest',
    voicemail:
      "One of tonight's guests is Sister Agnes. She's taken a vow of silence, so you won't hear a thing from her. Silence is still a clue, love.",
    rooms: grid([1, 2], 3),
    guests: [
      { ...OKAFOR, blurb: 'Back again: the cellist. Caught Dr. Brandt’s cold.', sounds: ['cello', 'cough'] },
      { id: 'agnes', name: 'Sister Agnes', blurb: 'Under a vow of silence. Makes no sound at all.', sounds: [] },
      { id: 'lowe', name: 'Mr. Lowe', blurb: 'Court stenographer. Types up the day’s transcript. Keeps a ticking clock for company.', sounds: ['typewriter', 'clock'] },
      { id: 'mags', name: 'Mags Tolliver', blurb: 'Sleeps badly. Coughs, then snores, then coughs.', sounds: ['cough', 'snore'] },
      { id: 'nye', name: 'Nye Varga', blurb: 'Watchmaker. His room is full of clocks and his tap won’t stop dripping.', sounds: ['clock', 'drip'] },
      { id: 'oz', name: 'Oz Ferrante', blurb: 'Sleeps the moment his head hits the pillow.', sounds: ['snore'] },
    ],
    solution: { lowe: '101', okafor: '102', nye: '103', mags: '201', oz: '202', agnes: '203' },
    clues: [{ kind: 'endRoom', guest: 'agnes', text: 'Sister Agnes asked for a room at the end of a corridor.' }],
    points: [wall('101', '102'), wall('102', '103'), vent('102', '202'), wall('202', '203')],
    design: { kinds: ['wall', 'vent'] },
  },
  {
    id: 'night-6',
    title: 'Night Six',
    subtitle: 'Last night at the Halcyon',
    voicemail:
      "Last night before they close us, love. All our regulars came back to say goodbye. Eight rooms, seven bookings. Mr. Abbott, who owned the place, booked one as well. Do this one properly, for him.",
    rooms: grid([1, 2], 4),
    guests: [
      RUIZ,
      { ...OKAFOR },
      { ...PELL, sounds: ['typewriter', 'cough'], blurb: 'The novelist, finally finishing. Still has that cough.' },
      HALE,
      { id: 'toft2', name: 'Mr. Toft', blurb: 'Duchess the dachshund, and the sitcom channel.', sounds: ['dog', 'laughter'] },
      LARK,
      { id: 'abbott', name: 'Mr. Abbott', blurb: 'The owner. Seventy years at the Halcyon. Asked for "his old room".', sounds: ['musicbox'] },
    ],
    solution: { ruiz: '101', lark: '102', okafor: '103', hale: '104', pell: '201', toft2: '202', abbott: '204' },
    clues: [],
    points: [wall('101', '102'), wall('102', '103'), vent('104', '204'), wall('202', '203'), wall('203', '204')],
    design: { kinds: ['wall', 'vent', 'door'] },
  },
];
