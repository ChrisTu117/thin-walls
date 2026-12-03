import { describe, it, expect } from 'vitest';
import { levels } from '../src/levels.js';
import { SOUNDS } from '../src/sounds.js';
import { allSolutions, validateLevel, observations, countCorrect, isConsistent } from '../src/puzzle.js';

describe('every night', () => {
  for (const level of levels) {
    describe(level.id, () => {
      it('is structurally valid and every clue is true', () => {
        expect(validateLevel(level)).toEqual([]);
      });
      it('uses only known sounds', () => {
        for (const g of level.guests) for (const s of g.sounds) expect(SOUNDS[s], s).toBeTruthy();
      });
      it('has exactly one solution, the authored one', () => {
        const sols = allSolutions(level, 5);
        expect(sols).toHaveLength(1);
        expect(sols[0]).toEqual(level.solution);
      });
      it('has English text for the player', () => {
        for (const t of [level.title, level.subtitle, level.voicemail, ...level.guests.flatMap((g) => [g.name, g.blurb])])
          expect(t).toMatch(/^[\x20-\x7E’‘“”—]+$/);
      });
    });
  }
});

describe('puzzle rules', () => {
  const l = levels[1];
  it('a wall point hears the union of both rooms', () => {
    const obs = observations(l);
    expect(obs['wall-201-202']).toEqual(['baby', 'kettle', 'radio', 'sewing']);
  });
  it('dawn bell counts correct keys', () => {
    expect(countCorrect(l, l.solution)).toBe(4);
    const swapped = { ...l.solution, lark: l.solution.hale, hale: l.solution.lark };
    expect(countCorrect(l, swapped)).toBe(2);
    expect(isConsistent(l, swapped)).toBe(false);
  });
});
