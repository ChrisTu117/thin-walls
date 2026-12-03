// Core puzzle logic for "Thin Walls". Pure functions, no DOM.
//
// A level has rooms, guests (each with a set of sound ids), listening points
// (each covers one or more rooms) and optional text clues from the register.
// The player hears, at each point, the UNION of the sounds made by whoever
// occupies the covered rooms. They must find the one guest -> room assignment
// that matches every point and every clue. Rooms may be vacant.

/** Sorted, de-duplicated list of sounds audible at a point for an assignment. */
export function soundsAt(level, point, assignment) {
  const byRoom = invert(assignment);
  const set = new Set();
  for (const roomId of point.rooms) {
    const guestId = byRoom[roomId];
    if (!guestId) continue;
    for (const s of guestById(level, guestId).sounds) set.add(s);
  }
  return [...set].sort();
}

/** What the player can observe: point id -> sorted sound list, under the true solution. */
export function observations(level, assignment = level.solution) {
  const out = {};
  for (const p of level.points) out[p.id] = soundsAt(level, p, assignment);
  return out;
}

export function roomById(level, id) {
  const r = level.rooms.find((x) => x.id === id);
  if (!r) throw new Error(`unknown room ${id}`);
  return r;
}

export function guestById(level, id) {
  const g = level.guests.find((x) => x.id === id);
  if (!g) throw new Error(`unknown guest ${id}`);
  return g;
}

/** Rooms share a wall (same floor, neighbouring column) or a floor/ceiling (same column, neighbouring floor). */
export function areAdjacent(level, a, b) {
  const ra = roomById(level, a);
  const rb = roomById(level, b);
  const sameFloor = ra.floor === rb.floor && Math.abs(ra.col - rb.col) === 1;
  const stacked = ra.col === rb.col && Math.abs(ra.floor - rb.floor) === 1;
  return sameFloor || stacked;
}

/** Does an assignment satisfy one register clue? */
export function clueHolds(level, clue, assignment) {
  switch (clue.kind) {
    case 'floor':
      return roomById(level, assignment[clue.guest]).floor === clue.floor;
    case 'notFloor':
      return roomById(level, assignment[clue.guest]).floor !== clue.floor;
    case 'adjacent':
      return areAdjacent(level, assignment[clue.a], assignment[clue.b]);
    case 'notAdjacent':
      return !areAdjacent(level, assignment[clue.a], assignment[clue.b]);
    case 'endRoom': {
      const r = roomById(level, assignment[clue.guest]);
      const cols = level.rooms.filter((x) => x.floor === r.floor).map((x) => x.col);
      return r.col === Math.min(...cols) || r.col === Math.max(...cols);
    }
    case 'notRoom':
      return assignment[clue.guest] !== clue.room;
    default:
      throw new Error(`unknown clue kind ${clue.kind}`);
  }
}

/** Is a full assignment consistent with everything the player can know? */
export function isConsistent(level, assignment, obs = observations(level)) {
  for (const c of level.clues ?? []) if (!clueHolds(level, c, assignment)) return false;
  for (const p of level.points) {
    const heard = soundsAt(level, p, assignment);
    const truth = obs[p.id];
    if (heard.length !== truth.length || heard.some((s, i) => s !== truth[i])) return false;
  }
  return true;
}

/** Every assignment consistent with the observations (brute force over injections guests -> rooms). */
export function allSolutions(level, limit = Infinity) {
  const obs = observations(level);
  const guests = level.guests.map((g) => g.id);
  const rooms = level.rooms.map((r) => r.id);
  const found = [];
  const used = new Set();
  const current = {};
  const rec = (i) => {
    if (found.length >= limit) return;
    if (i === guests.length) {
      if (isConsistent(level, current, obs)) found.push({ ...current });
      return;
    }
    for (const r of rooms) {
      if (used.has(r)) continue;
      used.add(r);
      current[guests[i]] = r;
      rec(i + 1);
      used.delete(r);
      delete current[guests[i]];
    }
  };
  rec(0);
  return found;
}

/** Number of keys on the right hook — what the dawn bell reports. */
export function countCorrect(level, guess) {
  return level.guests.filter((g) => guess[g.id] === level.solution[g.id]).length;
}

/** Structural checks that do not depend on solving. Returns a list of problems. */
export function validateLevel(level) {
  const problems = [];
  const roomIds = new Set(level.rooms.map((r) => r.id));
  if (roomIds.size !== level.rooms.length) problems.push('duplicate room id');
  if (level.guests.length > level.rooms.length) problems.push('more guests than rooms');
  const placed = new Set();
  for (const g of level.guests) {
    const r = level.solution[g.id];
    if (!roomIds.has(r)) problems.push(`solution puts ${g.id} in unknown room ${r}`);
    if (placed.has(r)) problems.push(`two guests in ${r}`);
    placed.add(r);
    if (!g.name || !g.blurb) problems.push(`guest ${g.id} lacks name or blurb`);
  }
  for (const p of level.points) {
    for (const r of p.rooms) if (!roomIds.has(r)) problems.push(`point ${p.id} covers unknown room ${r}`);
    if (p.kind === 'wall' && p.rooms.length === 2 && !areAdjacent(level, p.rooms[0], p.rooms[1]))
      problems.push(`wall point ${p.id} joins non-adjacent rooms`);
  }
  for (const c of level.clues ?? []) {
    if (!c.text) problems.push(`clue ${c.kind} has no text`);
    else if (!clueHolds(level, c, level.solution)) problems.push(`clue "${c.text}" is false for the solution`);
  }
  return problems;
}

function invert(assignment) {
  const out = {};
  for (const [g, r] of Object.entries(assignment)) out[r] = g;
  return out;
}
