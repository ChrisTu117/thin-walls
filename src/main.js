import './style.css';
import { levels } from './levels.js';
import { SOUNDS } from './sounds.js';
import { countCorrect, observations } from './puzzle.js';
import { preload, playMix, stopAll, playVoicemail, audioContext, playFile } from './audio.js';
import { Hotel, probeModel } from './scene.js';

const $ = (s) => document.querySelector(s);
const save = JSON.parse(localStorage.getItem('thin-walls') ?? '{}');
save.stars ??= {};
save.captions ??= false;
const persist = () => localStorage.setItem('thin-walls', JSON.stringify(save));

let level, obs, guess, selected, rings, heard;
let music;
function setMusic(name, volume = 0.25) {
  music?.pause();
  music = name ? playFile(`music/${name}.mp3`, { volume, loop: name === 'night' }) : null;
}
const duck = (on) => music && (music.volume = on ? 0.05 : 0.25);

let hotel;
try {
  hotel = new Hotel($('#stage'), {
    onPoint: (id) => listen(id),
    onRoom: (roomId) => hangKey(roomId),
  });
} catch (err) {
  console.error(err);
  document.body.innerHTML =
    '<div class="nogl"><h1>Thin Walls</h1><p>This game needs WebGL, and this browser has it turned off or unavailable.</p><p>Try a recent Chrome, Edge, Firefox or Safari with hardware acceleration enabled.</p></div>';
  throw err;
}

// ---------- screens ----------
function show(id) {
  for (const el of document.querySelectorAll('.screen')) el.hidden = el.id !== id;
}

function renderTitle() {
  show('title');
  const list = $('#nights');
  list.innerHTML = '';
  levels.forEach((l, i) => {
    const unlocked = i === 0 || save.stars[levels[i - 1].id];
    const b = document.createElement('button');
    b.className = 'night';
    b.disabled = !unlocked;
    const stars = save.stars[l.id] ?? 0;
    b.innerHTML = `<span>${l.title}</span><small>${unlocked ? l.subtitle : 'locked'}</small><em>${'★'.repeat(stars)}${'☆'.repeat(stars ? 3 - stars : 0)}</em>`;
    b.onclick = () => start(i);
    list.appendChild(b);
  });
  $('#captions').checked = save.captions;
}

$('#captions').onchange = (e) => {
  save.captions = e.target.checked;
  persist();
};

async function start(i) {
  audioContext();
  level = levels[i];
  obs = observations(level);
  guess = {};
  selected = null;
  rings = 0;
  heard = {};
  show('game');
  setMusic('night');
  hotel.build(level);
  hotel.resize();
  $('#night-title').textContent = `${level.title} — ${level.subtitle}`;
  renderRegister();
  renderLog();
  setStatus('Listen at the glowing points. Pick a key from the register, then click a room to hang it.');
  await preload([...new Set(level.guests.flatMap((g) => g.sounds))]);
  openVoicemail();
}

function openVoicemail() {
  $('#vm-text').textContent = level.voicemail;
  $('#vm-title').textContent = level.title;
  $('#voicemail').hidden = false;
  playVoicemail(level.id);
}
$('#vm-close').onclick = () => ($('#voicemail').hidden = true);
$('#replay').onclick = openVoicemail;
$('#menu').onclick = () => {
  stopAll();
  setMusic(null);
  renderTitle();
};

// ---------- register (guest key tags) ----------
function renderRegister() {
  const reg = $('#register');
  reg.innerHTML = '';
  for (const g of level.guests) {
    const card = document.createElement('div');
    card.className = 'guest';
    card.dataset.id = g.id;
    const chips = g.sounds.length
      ? g.sounds.map((s) => `<button class="chip" data-sound="${s}" title="Hear what ${SOUNDS[s].caption} sounds like">${SOUNDS[s].icon} ${SOUNDS[s].caption}</button>`).join('')
      : '<span class="chip silent">no sound</span>';
    card.innerHTML = `<div class="name">${g.name}<span class="where"></span></div><div class="blurb">${g.blurb}</div><div class="chips">${chips}</div>`;
    card.onclick = (e) => {
      if (e.target.classList.contains('chip') && e.target.dataset.sound) {
        e.stopPropagation();
        playMix([e.target.dataset.sound], { seconds: 3 });
        return;
      }
      selected = selected === g.id ? null : g.id;
      updateRegister();
    };
    reg.appendChild(card);
  }
  const clues = $('#clues');
  clues.innerHTML = (level.clues ?? []).map((c) => `<li>${c.text}</li>`).join('');
  clues.hidden = !(level.clues ?? []).length;
  updateRegister();
}

function updateRegister() {
  for (const card of document.querySelectorAll('.guest')) {
    const id = card.dataset.id;
    card.classList.toggle('selected', selected === id);
    card.querySelector('.where').textContent = guess[id] ? ` → ${guess[id]}` : '';
  }
  for (const r of level.rooms) {
    const g = Object.keys(guess).find((k) => guess[k] === r.id);
    hotel.setTag(r.id, g ? level.guests.find((x) => x.id === g).name : null);
  }
  $('#placed').textContent = `${Object.keys(guess).length} / ${level.guests.length} keys hung`;
}

function hangKey(roomId) {
  const occupant = Object.keys(guess).find((k) => guess[k] === roomId);
  if (!selected) {
    if (occupant) {
      delete guess[occupant];
      selected = occupant;
    }
  } else {
    if (occupant) delete guess[occupant];
    guess[selected] = roomId;
    selected = occupant ?? null;
  }
  updateRegister();
}

// ---------- listening ----------
function listen(pointId) {
  const p = level.points.find((x) => x.id === pointId);
  const sounds = obs[pointId];
  heard[pointId] = true;
  hotel.setPlaying(pointId, true);
  duck(true);
  const where = p.kind === 'door' ? `at the door of ${p.rooms[0]}` : p.kind === 'wall' ? `at the wall between ${p.rooms.join(' and ')}` : `at the vent between ${p.rooms.join(' and ')}`;
  setStatus(`Listening ${where}…`);
  playMix(sounds, {
    muffled: p.kind !== 'door',
    seconds: 5,
    onEnd: () => {
      hotel.setPlaying(pointId, false);
      duck(false);
      setStatus(sounds.length ? `You listened ${where}.` : `You listened ${where}. Silence.`);
    },
  });
  renderLog();
}

function renderLog() {
  const log = $('#log');
  log.innerHTML = level.points
    .map((p) => {
      const name = p.kind === 'door' ? `Door ${p.rooms[0]}` : `${p.kind === 'wall' ? 'Wall' : 'Vent'} ${p.rooms.join(' | ')}`;
      let body = '<span class="dim">not yet</span>';
      if (heard[p.id]) {
        body = save.captions
          ? obs[p.id].length
            ? obs[p.id].map((s) => `${SOUNDS[s].icon} ${SOUNDS[s].caption}`).join(', ')
            : 'silence'
          : '<span class="dim">heard — click to listen again</span>';
      }
      return `<li data-point="${p.id}"><b>${name}</b> ${body}</li>`;
    })
    .join('');
  for (const li of log.querySelectorAll('li')) li.onclick = () => listen(li.dataset.point);
}

// ---------- dawn bell ----------
$('#bell').onclick = () => {
  if (Object.keys(guess).length < level.guests.length) {
    setStatus('Hang every key before you ring the dawn bell.');
    return;
  }
  rings++;
  const n = countCorrect(level, guess);
  if (n === level.guests.length) return solved();
  setStatus(`The morning shift checks the rack: ${n} of ${level.guests.length} keys are on the right hook. Listen again.`);
  $('#bell').classList.remove('shake');
  void $('#bell').offsetWidth;
  $('#bell').classList.add('shake');
};

function solved() {
  const stars = rings === 1 ? 3 : rings === 2 ? 2 : 1;
  save.stars[level.id] = Math.max(save.stars[level.id] ?? 0, stars);
  persist();
  hotel.reveal(level);
  setStatus('Dawn. The lamps come on and every guest is where you said.');
  const i = levels.indexOf(level);
  const last = i === levels.length - 1;
  setMusic(last ? 'farewell' : 'dawn', 0.5);
  if (last) setTimeout(() => hotel.leaveOnDesk('musicbox'), 1800);
  setTimeout(() => {
    $('#done-title').textContent = last ? 'The Halcyon sleeps' : 'Every key in its place';
    $('#done-stars').textContent = '★'.repeat(stars) + '☆'.repeat(3 - stars);
    $('#done-text').textContent = last
      ? 'Room 204 was Mr. Abbott’s first room, seventy years ago. In the morning he leaves the music box on the front desk, with a note: “For the night porter, who always listened.”'
      : `${rings === 1 ? 'Solved on the first ring' : `Solved on ring ${rings}`}. The morning shift finds every key on its hook.`;
    $('#next').textContent = last ? 'Credits' : 'Next night';
    $('#next').onclick = () => {
      $('#done').hidden = true;
      if (last) show('credits');
      else start(i + 1);
    };
    $('#done').hidden = false;
  }, 2600);
}
$('#done-menu').onclick = () => {
  $('#done').hidden = true;
  renderTitle();
};
$('#credits-back').onclick = renderTitle;

function setStatus(t) {
  $('#status').textContent = t;
}

$('#help').onclick = () => ($('#howto').hidden = false);
$('#howto-close').onclick = () => ($('#howto').hidden = true);
$('#play').onclick = () => {
  const next = levels.findIndex((l) => !save.stars[l.id]);
  start(next === -1 ? 0 : next);
};

// test hook used by the Playwright checks
window.__thinWalls = { probeModel, levels, get level() { return level; }, get guess() { return guess; }, hangKey, select: (id) => { selected = id; updateRegister(); }, start, snapshot: () => hotel.snapshot(), screenPos: (k, id) => hotel.screenPos(k, id) };

renderTitle();
