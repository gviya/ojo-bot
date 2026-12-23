// Facts about a board that a plan or a reading works out again and again (which armies there are, what is under threat,
// which army is mobile). Inside reading(work) each one is worked out once per board; outside it nothing is kept, so a
// change to the game is never missed. `work` must not change the game: it may only change boards it has copied itself,
// and the functions of engine/map.js that change a board forget what was kept about it.
let kept = null;
// the board looked at last, with its facts: most questions come in a row about the same one
let last = null;
let lastFacts = null;
export function reading(work) {
  if (kept) return work();
  kept = new WeakMap();
  try {
    return work();
  } finally {
    kept = null;
    last = null;
    lastFacts = null;
  }
}
// `kind` and `key` name the fact: apart, since joining them into one word for every look costs more than the fact itself.
export function once(map, kind, key, work) {
  if (!kept) return work();
  if (map !== last) {
    last = map;
    lastFacts = kept.get(map);
    if (!lastFacts) kept.set(map, (lastFacts = new Map()));
  }
  let facts = lastFacts.get(kind);
  if (!facts) lastFacts.set(kind, (facts = new Map()));
  let fact = facts.get(key);
  if (fact === undefined) facts.set(key, (fact = work()));
  return fact;
}
export function forget(map) {
  kept?.delete(map);
  if (map === last) last = null;
}
