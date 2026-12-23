// The board as the app keeps it (state.map): the armies in each region, the reinforcements and the Free Peoples
// casualties, which settlements changed hands, where the Fellowship and the characters stand. The regions and their
// borders are in ref/map.js; this module only reads and changes a game's copy.
import { BORDERS, REGIONS, RESERVE, START } from "../ref/map.js";
import { FP_TRACK_START } from "./track.js";
import { FP_NATIONS, SHADOW_NATIONS } from "./constants.js";
import { forget, once } from "./memo.js";

// The figures an army is made of. A Nazgûl is a Shadow leader that flies (page 24).
export const UNIT_KINDS = ["regular", "elite", "leader", "nazgul"];
export const NATIONS = [...FP_NATIONS, ...SHADOW_NATIONS];
export const SIDE = { FP: "fp", SHADOW: "shadow" };
// settings.map: OFF keeps the board out of the game, SUGGEST shows what the board says next to the bot's questions,
// AUTO also answers the questions the board settles for certain.
export const MAP_MODE = { OFF: "off", SUGGEST: "suggest", AUTO: "auto" };
export const STACKING_LIMIT = 10; // army units (Regulars and Elites) in a region; 5 inside a besieged Stronghold (rulebook)
export const sideOf = (nation) =>
  SHADOW_NATIONS.includes(nation) ? SIDE.SHADOW : SIDE.FP;
// Where the Fellowship starts: Rivendell (page 17).
export const FELLOWSHIP_START = "rivendell";
// The characters a figure of which can stand on the map apart from the Fellowship: the Companions (mentor/company.js),
// Gandalf the White, Aragorn and the three minions.
export const MAP_CHARACTERS = {
  gandalf: { name: "Gandalf el Gris", side: SIDE.FP },
  strider: { name: "Trancos", side: SIDE.FP },
  legolas: { name: "Legolas", side: SIDE.FP },
  gimli: { name: "Gimli", side: SIDE.FP },
  boromir: { name: "Boromir", side: SIDE.FP },
  merry: { name: "Meriadoc", side: SIDE.FP },
  pippin: { name: "Peregrin", side: SIDE.FP },
  gandalfWhite: { name: "Gandalf el Blanco", side: SIDE.FP },
  aragorn: { name: "Aragorn", side: SIDE.FP },
  witchKing: { name: "Rey Brujo", side: SIDE.SHADOW },
  saruman: { name: "Saruman", side: SIDE.SHADOW },
  mouth: { name: "Boca de Sauron", side: SIDE.SHADOW },
};

const copyCounts = (counts) => ({ ...counts });
// The board at the start of a game: pages 16 and 17.
export function newMap() {
  const armies = {};
  for (const [nation, regions] of Object.entries(START))
    for (const [id, figures] of Object.entries(regions))
      (armies[id] ??= {})[nation] = copyCounts(figures);
  return {
    armies,
    reserve: Object.fromEntries(
      Object.entries(RESERVE).map(([nation, counts]) => [
        nation,
        copyCounts(counts),
      ]),
    ),
    lost: {},
    keeps: {},
    control: {},
    fellowship: FELLOWSHIP_START,
    chars: {},
    track: { ...FP_TRACK_START },
    tableCards: { fp: [], shadow: [] },
    trackUnsure: false,
    ties: {},
    battle: null,
    campaign: null, // The bot's plan, {front, since}, when it plays with one (engine/campaign.js)
    plays: [], // what both sides have done, the oldest first (engine/plays.js)
    advance: null, // {from, to}: the region the player's army has won and may go into (engine/consequences.js)
    declared: 0, // the turn the Fellowship was declared in last: only once in each (engine/fellowship.js)
    passed: false, // a Stronghold of the Shadow the Fellowship has gone by: which, true, or null when nobody can tell
    sarumanLead: null, // what the player reads on his card, once (engine/sense.js)
    fromStart: false,
  };
}

const count = (counts, kind) => counts?.[kind] ?? 0;
// The units of an army that count for the stacking limit and the hits: Regulars and Elites.
export const armyUnits = (counts) =>
  count(counts, "regular") + count(counts, "elite");
// A Stronghold region holds two places: the region itself and, during a siege, the Stronghold, where the besieged army
// stands (rulebook, sieges). The Stronghold of region "x" is the place "x:keep".
const KEEP = ":keep";
export const keepOf = (id) => id + KEEP;
export const isKeep = (place) => place.endsWith(KEEP);
export const regionOf = (place) =>
  isKeep(place) ? place.slice(0, -KEEP.length) : place;
const store = (map, place) =>
  isKeep(place) ? map.keeps[regionOf(place)] : map.armies[place];
// The figures in a place, by side: [{side, nations, totals, units}], the army first. A place holds one army; but Nazgûl on
// their own may stand over an enemy one, untouched by it and no part of it (rulebook, Nazgûl): they come second.
const NOBODY = Object.freeze([]);
const figuresIn = (map, id) =>
  store(map, id) ? once(map, "figures", id, () => groupsIn(map, id)) : NOBODY;
function groupsIn(map, id) {
  const sides = {};
  for (const [nation, counts] of Object.entries(store(map, id) ?? {})) {
    if (!UNIT_KINDS.some((kind) => count(counts, kind) > 0)) continue;
    const side = sideOf(nation);
    const group = (sides[side] ??= {
      side,
      nations: {},
      totals: Object.fromEntries(UNIT_KINDS.map((kind) => [kind, 0])),
      units: 0,
    });
    group.nations[nation] = counts;
    group.units += armyUnits(counts);
    for (const kind of UNIT_KINDS) group.totals[kind] += count(counts, kind);
  }
  return Object.values(sides).sort((a, b) => (b.units > 0) - (a.units > 0));
}
// The army in a place, or null: {side, nations, totals, units}. Nazgûl alone in a region are one too, with no units.
export const armyAt = (map, id) => figuresIn(map, id)[0] ?? null;
// The Nazgûl on their own in the place of an enemy army, in the same form, or null.
export const nazgulOver = (map, id) => figuresIn(map, id)[1] ?? null;
// One side's figures in a place, in the same form, or null.
export const figuresOf = (map, id, side) =>
  figuresIn(map, id).find((group) => group.side === side) ?? null;
const armySide = (map, id) => armyAt(map, id)?.side ?? null;
// The Characters with the army in a place: those of its side in its region. In a siege each side has one army there, so
// a Character's side also says which side of the walls it is on.
export function charactersWith(map, place) {
  const side = armySide(map, place);
  if (!side) return [];
  const region = regionOf(place);
  return Object.keys(map.chars).filter(
    (key) => map.chars[key] === region && MAP_CHARACTERS[key]?.side === side,
  );
}
// A siege: an army inside the Stronghold and an enemy army in its region. Returns {inside, outside} or null.
export function siegeAt(map, id) {
  const inside = armyAt(map, keepOf(id));
  const outside = armyAt(map, id);
  return inside?.units && outside?.units && inside.side !== outside.side
    ? { inside, outside }
    : null;
}
// Who holds a settlement now: whoever captured it last, else the side of its nation (none for a region with no nation).
export function controller(map, id) {
  if (map.control[id]) return map.control[id];
  const nation = REGIONS[id]?.nation;
  return nation ? sideOf(nation) : null;
}
// Victory Points a side gets for the settlements of the other side it holds: 1 a City, 2 a Stronghold (page 44).
export const SITE_POINTS = { city: 1, stronghold: 2 };
export function victoryPoints(map, side) {
  let points = 0;
  for (const [id, holder] of Object.entries(map.control)) {
    const { site, nation } = REGIONS[id];
    if (holder !== side || !nation || sideOf(nation) === side) continue;
    points += SITE_POINTS[site] ?? 0;
  }
  return points;
}

const NEIGHBOURS = {};
for (const id of Object.keys(REGIONS)) NEIGHBOURS[id] = [];
for (const [a, b] of BORDERS) {
  NEIGHBOURS[a].push(b);
  NEIGHBOURS[b].push(a);
}
export const neighboursOf = (id) => NEIGHBOURS[id] ?? [];
export const adjacent = (a, b) => neighboursOf(a).includes(b);
// The distance in regions from `from` to every region, along the borders an army may cross; enemy armies are ignored
// (glossary: distance). `through(id)` may refuse a region to pass through (the destination itself is always reached).
// Without it the answer never changes, so it is worked out once: callers only read it.
const DISTANCES = {};
export function distancesFrom(from, through = null) {
  if (!through && DISTANCES[from]) return DISTANCES[from];
  const distance = { [from]: 0 };
  const queue = [from];
  while (queue.length) {
    const here = queue.shift();
    if (through && here !== from && !through(here)) continue;
    for (const next of neighboursOf(here))
      if (distance[next] === undefined) {
        distance[next] = distance[here] + 1;
        queue.push(next);
      }
  }
  if (!through) DISTANCES[from] = distance;
  return distance;
}
export const distance = (a, b) => distancesFrom(a)[b] ?? Infinity;

// Moving figures. A place is a region id, "reserve" (the nation's reinforcements) or "lost" (Free Peoples casualties,
// out of the game, page 30). Shadow casualties go back to the reinforcements.
export const PLACE = { RESERVE: "reserve", LOST: "lost" };
function pile(map, place, nation) {
  if (place === PLACE.RESERVE) return (map.reserve[nation] ??= {});
  if (place === PLACE.LOST) return (map.lost[nation] ??= {});
  const piles = isKeep(place) ? map.keeps : map.armies;
  return ((piles[regionOf(place)] ??= {})[nation] ??= {});
}
function tidy(map, place) {
  if (!REGIONS[regionOf(place)]) return;
  const piles = isKeep(place) ? map.keeps : map.armies;
  const army = piles[regionOf(place)];
  for (const [nation, counts] of Object.entries(army ?? {}))
    if (!UNIT_KINDS.some((kind) => count(counts, kind) > 0))
      delete army[nation];
  if (army && !Object.keys(army).length) delete piles[regionOf(place)];
}
// Move `figures` ({regular: 2, ...}) of `nation` from one place to another. Throws when there are not enough figures,
// so a wrong form never leaves the board half changed (ui/actions.js rolls the whole action back).
export function shift(map, from, to, nation, figures) {
  const source = pile(map, from, nation);
  for (const [kind, n] of Object.entries(figures)) {
    if (!UNIT_KINDS.includes(kind) || !Number.isInteger(n) || n < 0)
      throw new Error("figura no válida: " + kind);
    if (count(source, kind) < n)
      throw new Error("no hay tantas figuras para mover");
  }
  const target = pile(map, to, nation);
  forget(map);
  for (const [kind, n] of Object.entries(figures)) {
    if (!n) continue;
    source[kind] = count(source, kind) - n;
    target[kind] = count(target, kind) + n;
  }
  tidy(map, from);
  tidy(map, to);
}
// Saruman can never leave Orthanc, not even with an army (rulebook, "Mover Nazgûl y Servidores"); every other Character
// goes with the army it is with.
const NEVER_LEAVES = new Set(["saruman"]);
export const mayLeave = (key) => !NEVER_LEAVES.has(key);
// Move an army to a region, whole or in part ({nation: {regular, elite, leader, nazgul}}), with its Characters or only
// the ones in `chars`.
export function moveArmy(map, from, to, part = null, chars = null) {
  const figures = part ?? armyAt(map, from)?.nations ?? {};
  const along = charactersWith(map, from).filter(
    (key) => mayLeave(key) && (!chars || chars.includes(key)),
  );
  for (const [nation, counts] of Object.entries(figures))
    shift(map, from, to, nation, { ...counts });
  for (const key of along) map.chars[key] = regionOf(to);
  forget(map);
}
export const copyMap = (map) => JSON.parse(JSON.stringify(map));
// Where a nation's casualties go: Free Peoples ones leave the game, Shadow ones go back to the reinforcements.
export const casualtyPlace = (nation) =>
  sideOf(nation) === SIDE.FP ? PLACE.LOST : PLACE.RESERVE;
// Replace an Elite with a Regular (page 30): the Regular comes from earlier casualties if there are any, else from the
// reinforcements; with neither, the Elite is just removed. Shadow casualties are already back in the reinforcements.
export function reduceElite(map, id, nation) {
  const from =
    count(map.lost[nation], "regular") > 0 ? PLACE.LOST : PLACE.RESERVE;
  shift(map, id, casualtyPlace(nation), nation, { elite: 1 });
  if (count(pile(map, from, nation), "regular") > 0)
    shift(map, from, id, nation, { regular: 1 });
}
// Take losses from the army in a place: {nation: {regular, elite, leader, nazgul, reduce}}, `reduce` Elites swapped for
// Regulars. The Regulars of an Elite just swapped may be lost too: the ones already there go first, for the swap to use.
export function removeLosses(map, place, losses) {
  for (const [nation, { reduce = 0, ...figures }] of Object.entries(losses)) {
    const regulars = () =>
      count(armyAt(map, place)?.nations[nation], "regular");
    const wanted = figures.regular ?? 0;
    const first = Math.min(wanted, regulars());
    const away = casualtyPlace(nation);
    shift(map, place, away, nation, { ...figures, regular: first });
    for (let i = 0; i < reduce; i++) reduceElite(map, place, nation);
    shift(map, place, away, nation, {
      regular: Math.min(wanted - first, regulars()),
    });
  }
}
// Set the figures of one nation in one region to exactly `figures`, taking from or giving back to the reinforcements:
// "Corregir el tablero" when the table and the app no longer agree. Missing reinforcements are not refused here.
export function setArmy(map, id, nation, figures) {
  const here = pile(map, id, nation);
  const reserve = pile(map, PLACE.RESERVE, nation);
  for (const kind of UNIT_KINDS) {
    const want = Math.max(0, Math.trunc(figures[kind] ?? 0));
    const change = want - count(here, kind);
    here[kind] = want;
    reserve[kind] = Math.max(0, count(reserve, kind) - change);
  }
  forget(map);
  tidy(map, id);
}
// Capture or free a settlement. A settlement held by its own nation's side needs no entry.
export function setControl(map, id, side) {
  const nation = REGIONS[id]?.nation;
  if (!nation || side === sideOf(nation)) delete map.control[id];
  else map.control[id] = side;
  forget(map);
}
// Every army on the board and the Nazgûl on their own: [{id, place, inside, side, nations, totals, units}], Free Peoples
// first, then by region name.
export function allArmies(map) {
  return [
    ...Object.keys(map.armies).map((id) => [id, id]),
    ...Object.keys(map.keeps).map((id) => [id, keepOf(id)]),
  ]
    .flatMap(([id, place]) =>
      figuresIn(map, place).map((group) => ({
        id,
        place,
        inside: isKeep(place),
        ...group,
      })),
    )
    .sort(
      (a, b) =>
        (a.side === SIDE.FP ? 0 : 1) - (b.side === SIDE.FP ? 0 : 1) ||
        REGIONS[a.id].name.localeCompare(REGIONS[b.id].name, "es"),
    );
}
export const regionName = (id) => REGIONS[regionOf(id)]?.name ?? id;

// The Nazgûl figures on the board (the Witch-king is a Character, kept apart).
export function nazgulInPlay(map) {
  let count = 0;
  for (const piles of [map.armies, map.keeps])
    for (const army of Object.values(piles))
      for (const counts of Object.values(army)) count += counts.nazgul ?? 0;
  return count;
}
