// The battle being fought, as the board copy knows it: state.map.battle = {attacker, defender, by, counted, round, card},
// two places (a region, or a Stronghold "x:keep" in a siege), the side that attacks, whether the attack has moved the
// Political Track (engine/consequences.js), the round and, when a card of the bot's gives the siege its rounds, which one.
// The app notes it itself when the bot attacks with a move it worked out
// (walk/carry-out.js) or the player attacks in the Map window, and the player picks it before pressing «Batalla» otherwise.
// From it the Battle page's questions are read (walk/decisions/battle-reading.js) and the start of a round is told
// (ui/battle-form.js).
import { REGIONS } from "../ref/map.js";
import {
  SIDE,
  armyAt,
  controller,
  distance,
  isKeep,
  neighboursOf,
  regionName,
  regionOf,
} from "./map.js";
import { armiesOf, atWar, nazgulLeadership } from "./sense.js";

const isStrongholdRegion = (id) => REGIONS[id]?.site === "stronghold";
// Every battle the board allows now, both ways round: armies in neighbouring regions (a field battle, or an attack on a
// Stronghold not yet besieged) and the two sides of a siege (the assault, and the sortie of the besieged).
export function possibleBattles(map) {
  const out = [];
  const shadow = armiesOf(map, SIDE.SHADOW);
  const fp = armiesOf(map, SIDE.FP);
  for (const s of shadow)
    for (const f of fp) {
      const siege =
        s.region === f.region && (isKeep(s.place) || isKeep(f.place));
      const field =
        !s.inside && !f.inside && neighboursOf(s.region).includes(f.region);
      if (!siege && !field) continue;
      out.push({ attacker: s.place, defender: f.place });
      out.push({ attacker: f.place, defender: s.place });
    }
  return out;
}
// The cards by which the bot's army assaults the Stronghold it besieges (engine/card-plan.js), by id, with the rounds the
// siege lasts instead of one.
const SIEGE_ROUNDS = { sa012: 3, sa040: 3 };
export const isSiegeCard = (id) => Object.hasOwn(SIEGE_ROUNDS, id);
// The rounds that the card of the noted battle gives, 0 with no such card: no Elite has to be swapped for one of them.
export const cardRounds = (map) => SIEGE_ROUNDS[map.battle?.card] ?? 0;
export const roundByCard = (map, round) => round <= cardRounds(map);
// The round after the one that has just been fought.
export const nextRound = (map) => (map.battle?.round ?? 1) + 1;
// Note the battle about to be fought, with the side that attacks: it is still known once an army has fallen or left.
// `card`: the card the bot assaults a Stronghold with. `goesOn`: it is the battle already being fought, put right.
export function noteBattle(
  map,
  { attacker, defender, card = null },
  goesOn = false,
) {
  const { counted = false, round = 1 } = (goesOn && map.battle) || {};
  const by = armyAt(map, attacker)?.side ?? null;
  map.battle = { attacker, defender, by, counted, round };
  if (isSiegeCard(card) && by === SIDE.SHADOW && isKeep(defender))
    map.battle.card = card;
}
const seenBy = ({ attacker, defender }, by) => {
  const shadowAttacks = by === SIDE.SHADOW;
  return {
    shadow: shadowAttacks ? attacker : defender,
    fp: shadowAttacks ? defender : attacker,
    shadowAttacks,
  };
};
// The noted battle, while both armies are still there and on opposite sides: {shadow, fp, shadowAttacks} or null.
export function battleOf(map) {
  const noted = map?.battle;
  if (!noted) return null;
  const attacker = armyAt(map, noted.attacker);
  const defender = armyAt(map, noted.defender);
  if (!attacker?.units || !defender?.units || attacker.side === defender.side)
    return null;
  return seenBy(noted, attacker.side);
}
// The same whatever has become of its armies, or null when none is noted.
export const foughtBattle = (map) =>
  map?.battle?.by ? seenBy(map.battle, map.battle.by) : battleOf(map);
// A battle in words, with whoever attacks first.
export function battleWords(map, { attacker, defender, by }) {
  const bot = (by ?? armyAt(map, attacker)?.side) === SIDE.SHADOW;
  if (isKeep(defender))
    return (
      (bot ? "El Ojo asalta" : "Asaltas") +
      " el Baluarte de " +
      regionName(defender)
    );
  if (isKeep(attacker))
    return bot
      ? "El Ojo sale del Baluarte de " + regionName(attacker) + " y te ataca"
      : "Sales del Baluarte de " + regionName(attacker) + " y atacas al Ojo";
  return (
    (bot ? "El Ojo ataca " : "Atacas ") +
    regionName(defender) +
    " desde " +
    regionName(attacker)
  );
}
export const battleValue = ({ attacker, defender }) =>
  attacker + ">" + defender;
// The facts the battle form asks, as far as the board copy tells them (ui/battle-form.js): only what the map knows.
const MORIA_REACH = 2;
export function battleFacts(state, map) {
  const battle = battleOf(map);
  if (!battle) return null;
  const army = armyAt(map, battle.shadow);
  const nations = army.nations;
  const defender = regionOf(battle.shadowAttacks ? battle.fp : battle.shadow);
  // the units of a nation not At War take no part in an attack (rulebook page 28)
  const units = (nation, kinds) =>
    (!battle.shadowAttacks || atWar(state, nation) !== false) &&
    kinds.some((kind) => (nations[nation]?.[kind] ?? 0) > 0);
  const elite = (nation) => units(nation, ["elite"]);
  const facts = {
    nazLead: nazgulLeadership(map, battle.shadow),
    shadowElite: Object.keys(nations).some(elite),
    seElite: elite("se"),
    isengardStronghold:
      units("isengard", ["regular", "elite"]) && isStrongholdRegion(defender),
    defInFs: map.fellowship === defender,
    nearMoria: distance(defender, "moria") <= MORIA_REACH,
    underSiege: isKeep(battle.shadow),
    attackingSiege: battle.shadowAttacks && isKeep(battle.fp),
  };
  facts.witchKing = map.chars.witchKing === regionOf(battle.shadow);
  return facts;
}
// "The Shadow army defends in a region with a Stronghold the Shadow controls" (BA.defStrong, BA.besieged).
export const defendsOwnStronghold = (map, battle) =>
  !battle.shadowAttacks &&
  isStrongholdRegion(regionOf(battle.shadow)) &&
  controller(map, regionOf(battle.shadow)) === SIDE.SHADOW;
