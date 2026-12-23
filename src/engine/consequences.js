// What the rules make follow from a move, an attack or a loss on the board copy (state.map): a nation wakes up or advances
// on the Political Track, an empty Settlement changes hands, a siege ends, an army destroyed takes its Leaders and
// Characters with it. The app's own moves (walk/carry-out.js) and the player's (the Map window) come through here, so both
// follow the same rules, and each consequence is told in the log. Rulebook: chapter VI (eliminating Leaders and
// Characters, sieges, capturing a Settlement) and chapter VII (activating and advancing nations).
import { REGIONS } from "../ref/map.js";
import { battleOf, foughtBattle } from "./battle-map.js";
import { BESIEGED_LIMIT, leftOutside } from "./battle-plan.js";
import { MINIONS, MINION_STATUS } from "./constants.js";
import { NEWS, log } from "./log.js";
import {
  MAP_CHARACTERS,
  PLACE,
  SIDE,
  STACKING_LIMIT,
  armyAt,
  armyUnits,
  casualtyPlace,
  charactersWith,
  controller,
  figuresOf,
  isKeep,
  keepOf,
  moveArmy,
  regionOf,
  removeLosses,
  setControl,
  shift,
  sideOf,
} from "./map.js";
import { PLAY, notePlay } from "./plays.js";
import { pick } from "./random.js";
import { atWar, unitNations } from "./sense.js";
import { nationAttacked, nationEntered, settlementCaptured } from "./track.js";
import { tableTriggers } from "./triggers.js";

const NAME = (id) => REGIONS[regionOf(id)].name;
const SETTLEMENTS = new Set(["town", "city", "stronghold"]);
const TAKES = {
  [SIDE.SHADOW]: {
    captures: "la Sombra captura ",
    frees: "la Sombra recupera ",
  },
  [SIDE.FP]: {
    captures: "los Pueblos Libres capturan ",
    frees: "los Pueblos Libres recuperan ",
  },
};
// An army in the region of a Settlement of the other side that nobody defends takes it: the Control marker, and its
// nation advances. The side of its own nation frees it.
function takeSettlement(state, id) {
  const { map } = state;
  const { site, nation } = REGIONS[id];
  const army = armyAt(map, id);
  if (!SETTLEMENTS.has(site) || !army?.units || armyAt(map, keepOf(id))?.units)
    return;
  const { side } = army;
  if (controller(map, id) === side) return;
  const own = sideOf(nation) === side;
  setControl(map, id, side);
  log(
    state,
    "Mapa: " + TAKES[side][own ? "frees" : "captures"] + NAME(id) + ".",
    NEWS,
  );
  if (!own) settlementCaptured(state, nation);
}
// The army in the region of a siege has left or fallen, or the garrison has: with no besieger the besieged come out to
// the region, and with nobody inside the besieger takes the Stronghold.
function settleSiege(state, id) {
  const { map } = state;
  const inside = armyAt(map, keepOf(id));
  if (!inside?.units) {
    takeSettlement(state, id);
    return;
  }
  if (armyAt(map, id)?.units) return;
  for (const [nation, figures] of Object.entries(inside.nations))
    shift(map, keepOf(id), id, nation, { ...figures });
  log(
    state,
    "Mapa: termina el asedio de " +
      NAME(id) +
      "; el Ejército del Baluarte vuelve a la región.",
    NEWS,
  );
}
// A choice of units as one word, to keep it in the board copy and in a form: "gondor.regular:2,rohan.elite:1".
export const unitsKey = (units) =>
  Object.entries(units)
    .flatMap(([nation, counts]) =>
      Object.entries(counts).map(([kind, n]) => nation + "." + kind + ":" + n),
    )
    .join(",");
// An enemy army comes into the region of a Stronghold that holds more than five units: a siege begins, and the ones that
// do not fit go back to the reinforcements (rulebook page 31). The player has said which of theirs (map.battle.out);
// the bot keeps the best garrison.
function siegeBegins(state, id) {
  const { map } = state;
  const inside = armyAt(map, keepOf(id));
  if (!inside?.units || inside.side === armyAt(map, id)?.side) return;
  const { best, ways } = leftOutside(state, map, keepOf(id));
  if (!ways.length) return;
  const chosen = ways.find((way) => unitsKey(way) === map.battle?.out);
  for (const [nation, counts] of Object.entries(chosen ?? pick(best)))
    shift(map, keepOf(id), PLACE.RESERVE, nation, { ...counts });
  log(
    state,
    "Mapa: empieza el asedio de " +
      NAME(id) +
      " y en el Baluarte solo caben " +
      BESIEGED_LIMIT +
      " unidades: " +
      (inside.units - BESIEGED_LIMIT) +
      " vuelven a los refuerzos.",
    NEWS,
  );
}
// An army moves from a place to another, whole or in part, with its Characters or only `chars`, and what follows. Going
// into the Stronghold of its own region, or coming out of it, is not entering a region. `play`: what the move is, for the
// plays the game remembers (engine/plays.js). `through`: the regions a card takes it across.
export function march(
  state,
  from,
  to,
  { part = null, chars = null, play = PLAY.MOVE, through = [] } = {},
) {
  const { map } = state;
  const moving = armyAt(map, from);
  const units = Object.values(part ?? moving?.nations ?? {}).reduce(
    (sum, counts) => sum + armyUnits(counts),
    0,
  );
  // shutting itself in, or coming out, is a play only when the army leaves a battle so
  if (units && (regionOf(from) !== regionOf(to) || play === PLAY.RETREAT))
    notePlay(state, { side: moving.side, what: play, from, to, units });
  moveArmy(map, from, to, part, chars);
  if (map.advance?.from === from && map.advance.to === to) map.advance = null;
  if (regionOf(from) === regionOf(to)) return;
  settleSiege(state, regionOf(from));
  // Nazgûl and Characters on their own change nothing where they go
  const army = armyAt(map, to);
  if (!units || !army?.units) return;
  if (army.side === SIDE.SHADOW)
    for (const id of [...through, to]) {
      const { nation } = REGIONS[id];
      if (nation && sideOf(nation) === SIDE.FP) nationEntered(state, nation);
    }
  siegeBegins(state, to);
  takeSettlement(state, to);
}
// The noted battle begins: the nations of the army attacked become active and advance one box, once per battle whatever
// its rounds.
export function countAttack(state) {
  const battle = battleOf(state.map);
  if (!battle || state.map.battle.counted) return;
  state.map.battle.counted = true;
  const [from, at] = battle.shadowAttacks
    ? [battle.shadow, battle.fp]
    : [battle.fp, battle.shadow];
  notePlay(state, {
    side: battle.shadowAttacks ? SIDE.SHADOW : SIDE.FP,
    what: PLAY.ATTACK,
    from,
    to: at,
    units: armyAt(state.map, from).units,
  });
  for (const nation of unitNations(armyAt(state.map, at)))
    nationAttacked(state, nation, regionOf(at));
}
// The player's army leaves a battle at the start of a round: into its Stronghold, with the units that will not fit if
// the enemy comes in (`out`, a unitsKey), or to a free region next to it.
export function leaveBattle(state, to, out = "") {
  const { map } = state;
  const { fp } = foughtBattle(map);
  if (out) map.battle.out = out;
  march(state, fp, to, { play: PLAY.RETREAT });
  log(
    state,
    isKeep(to)
      ? "Mapa: tu Ejército se encierra en el Baluarte de " + NAME(to) + "."
      : "Mapa: tu Ejército se retira de " + NAME(fp) + " a " + NAME(to) + ".",
  );
  if (!isKeep(to) && armyAt(map, to).units > STACKING_LIMIT)
    log(
      state,
      "Mapa: en " +
        NAME(to) +
        " hay más de " +
        STACKING_LIMIT +
        " unidades: retira las que sobran y corrígelo en el mapa.",
      NEWS,
    );
}
// The battle is over. When the player's army attacked from the next region and nobody holds the one it attacked, it may
// go in: the app asks (map.advance), and until then an army shut in the Stronghold stays there.
export function endBattle(state) {
  const { map } = state;
  const battle = foughtBattle(map);
  map.battle = null;
  if (!battle) return;
  const { shadow, fp, shadowAttacks } = battle;
  const [from, to] = (shadowAttacks ? [shadow, fp] : [fp, shadow]).map(
    regionOf,
  );
  const won =
    !shadowAttacks &&
    from !== to &&
    figuresOf(map, from, SIDE.FP)?.units > 0 &&
    !figuresOf(map, to, SIDE.SHADOW)?.units;
  if (won) map.advance = { from, to };
  else settleSiege(state, to);
}
// The army that may go in: all but the units and Leaders of a nation not At War, its rearguard; and whether it fits.
export function advancing(state) {
  const { map } = state;
  const { from, to } = map.advance;
  const part = Object.fromEntries(
    Object.entries(armyAt(map, from).nations)
      .filter(([nation]) => atWar(state, nation) !== false)
      .map(([nation, counts]) => [nation, { ...counts }]),
  );
  const units = Object.values(part).reduce((n, c) => n + armyUnits(c), 0);
  const there = figuresOf(map, to, SIDE.FP)?.units ?? 0;
  return { part, fits: units + there <= STACKING_LIMIT };
}
export function takeAdvance(state) {
  const { from, to } = state.map.advance;
  const { part, fits } = advancing(state);
  if (!fits) throw new Error("no caben todas las unidades en " + NAME(to));
  log(state, "Mapa: avanzas de " + NAME(from) + " a " + NAME(to) + ".");
  march(state, from, to, { part, play: PLAY.ADVANCE });
}
// It stays where it is: an army shut in the Stronghold comes out again.
export function leaveAdvance(state) {
  const { map } = state;
  if (!map.advance) return;
  const { to } = map.advance;
  map.advance = null;
  settleSiege(state, to);
}
// A Character leaves the game for good; the tracker follows, and a card on the table that looks at him.
export function characterFalls(state, key) {
  const { chars } = state.board;
  delete state.map.chars[key];
  state.playable = {};
  log(
    state,
    "Mapa: " + MAP_CHARACTERS[key].name + " queda fuera del juego.",
    NEWS,
  );
  if (typeof chars[key] === "boolean") chars[key] = false;
  if (!MINIONS.includes(key)) return;
  const from = chars[key];
  chars[key] = MINION_STATUS.ELIMINATED;
  tableTriggers(state, { key: "chars." + key, from, to: chars[key] });
}
// Losses of the army in a place: {nation: {regular, elite, leader, nazgul, reduce}}, `reduce` Elites swapped for
// Regulars. When its last unit goes, so do its Leaders; in a battle its Nazgûl go back to the reinforcements and its
// Characters leave the game, while by an Event card they stay (rulebook, pages 23 and 30).
function loseFigures(state, place, losses, inBattle) {
  const { map } = state;
  const { side } = armyAt(map, place);
  const chars = charactersWith(map, place);
  removeLosses(map, place, losses);
  const left = figuresOf(map, place, side);
  if (!left?.units) {
    for (const [nation, { leader = 0, nazgul = 0 }] of Object.entries(
      left?.nations ?? {},
    ))
      shift(map, place, casualtyPlace(nation), nation, {
        leader,
        nazgul: inBattle ? nazgul : 0,
      });
    if (inBattle) for (const key of chars) characterFalls(state, key);
  }
}
export function takeLosses(state, place, losses, { inBattle = true } = {}) {
  loseFigures(state, place, losses, inBattle);
  settleSiege(state, regionOf(place));
}
// Both armies of the battle on the map take the casualties of the round, {shadow, fp}, and then what follows from them:
// neither side's come first, for a siege ends only if one of the two is left.
export function roundLosses(state, { shadow = {}, fp = {} }) {
  const battle = foughtBattle(state.map);
  for (const [place, losses] of [
    [battle.shadow, shadow],
    [battle.fp, fp],
  ])
    if (Object.keys(losses).length) loseFigures(state, place, losses, true);
  for (const region of new Set([battle.shadow, battle.fp].map(regionOf)))
    settleSiege(state, region);
}
