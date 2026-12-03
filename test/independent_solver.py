"""Independent check of every night, written separately from src/puzzle.js.

Reads the levels as JSON on stdin and, for each night, enumerates all ways to
put the guests in rooms (itertools.permutations), recomputes what every
listening point would hear, applies the register clues, and counts solutions.
Exit code 1 if any night does not have exactly one solution equal to the
authored one.
"""
import itertools, json, sys

def adjacent(ra, rb):
    return (ra['floor'] == rb['floor'] and abs(ra['col'] - rb['col']) == 1) or \
           (ra['col'] == rb['col'] and abs(ra['floor'] - rb['floor']) == 1)

def clue_ok(level, clue, place):
    rooms = {r['id']: r for r in level['rooms']}
    k = clue['kind']
    if k == 'floor':
        return rooms[place[clue['guest']]]['floor'] == clue['floor']
    if k == 'notFloor':
        return rooms[place[clue['guest']]]['floor'] != clue['floor']
    if k == 'adjacent':
        return adjacent(rooms[place[clue['a']]], rooms[place[clue['b']]])
    if k == 'notAdjacent':
        return not adjacent(rooms[place[clue['a']]], rooms[place[clue['b']]])
    if k == 'endRoom':
        r = rooms[place[clue['guest']]]
        cols = [x['col'] for x in level['rooms'] if x['floor'] == r['floor']]
        return r['col'] in (min(cols), max(cols))
    if k == 'notRoom':
        return place[clue['guest']] != clue['room']
    raise ValueError(k)

def heard(level, place):
    occupant = {room: g for g, room in place.items()}
    sounds = {g['id']: frozenset(g['sounds']) for g in level['guests']}
    out = {}
    for p in level['points']:
        s = frozenset()
        for room in p['rooms']:
            if room in occupant:
                s = s | sounds[occupant[room]]
        out[p['id']] = s
    return out

def main():
    levels = json.load(sys.stdin)
    bad = 0
    for level in levels:
        guests = [g['id'] for g in level['guests']]
        rooms = [r['id'] for r in level['rooms']]
        truth = heard(level, level['solution'])
        sols = []
        for perm in itertools.permutations(rooms, len(guests)):
            place = dict(zip(guests, perm))
            if all(clue_ok(level, c, place) for c in level.get('clues', [])) and heard(level, place) == truth:
                sols.append(place)
        ok = len(sols) == 1 and sols[0] == level['solution']
        bad += not ok
        print(f"{level['id']}: {len(sols)} solution(s), {len(level['points'])} points, {'OK' if ok else 'FAIL'}")
    sys.exit(1 if bad else 0)

main()
