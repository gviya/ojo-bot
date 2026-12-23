// What the map says about the combat half of a card (see card-reading.js): would it do something in the battle noted on
// the map, as it stands at the start of the round? The card's own condition is already met (engine/preconditions.js).
// Null when the map cannot tell, and always when the player has put the facts of the battle right: the map is not the
// table then.
import * as engine from "../../engine/index.js";
import { factsAsMapped } from "../map-plans.js";
import { name, no, yes } from "./army-reading.js";

const { FP } = engine.SIDE;

const MET = () => yes("se cumple lo que pide y siempre tiene efecto.");
const isCompanion = (key) => engine.MAP_CHARACTERS[key].side === FP;
const companionsIn = (map, { fp }) =>
  engine.charactersWith(map, fp).filter(isCompanion);

// The dice of both armies this round (engine/battle-plan.js).
const diceOf = (state, map) =>
  engine.battleDice(state, map, state.walk?.battleRound ?? 1);
// The cards that ask for hits on the bot's own units (rule 13).
function costly(state, map) {
  const spare = engine.maySpare(state, map);
  if (spare === null) return null;
  return spare
    ? yes("su Ejército puede perder algo sin volverse *pasivo* (regla 13).")
    : no("con una baja más, su Ejército sería *pasivo* (regla 13).");
}
// "Your units are at least double the enemy's after the casualties".
function greatHost(state, map, { shadow, fp, shadowAttacks }) {
  const behind = engine.rearGuard(state, map);
  if (!behind) return null;
  const left = Object.values(behind).reduce(
    (sum, counts) => sum + engine.armyUnits(counts),
    0,
  );
  const count = (place, attacks) =>
    engine.armyAt(map, place).units - (attacks ? left : 0);
  const mine = count(shadow, shadowAttacks);
  const yours = count(fp, !shadowAttacks);
  const words = "El Ojo tiene " + mine + " unidades y tú, " + yours + ".";
  if (mine >= 2 * yours) return yes(words);
  // each hit takes a unit away at most, and what is left has to be somebody
  const fewest = Math.max(1, yours - diceOf(state, map).shadow.dice);
  return mine < 2 * fewest ? no(words + " No llegará a tener el doble.") : null;
}
// The Nazgûl's Leadership against all of the player's: their re-roll is lost.
function foulStench(state, map) {
  const nazgul = state.battle.nazLead;
  const { lead } = diceOf(state, map).fp; // no Leadership of the player's is in doubt: Saruman's alone is
  if (!lead.hi) return no("tu Ejército no tiene Liderazgo que anular.");
  return nazgul >= lead.hi
    ? yes("el Liderazgo de los Nazgûl llega al de tu Ejército.")
    : no("el Liderazgo de los Nazgûl es menor que el de tu Ejército.");
}
const dreadAndDespair = (state, map) =>
  diceOf(state, map).fp.dice > 1
    ? yes("tiras más de un dado, y el Ojo puede quitarte alguno.")
    : no("solo tiras un dado, y ese no se quita.");
// It costs one point of Leadership and helps the dice of the others.
function theyAreTerrible(state, map) {
  const { again } = diceOf(state, map).shadow;
  if (again.lo > 1) return yes("le queda Liderazgo para repetir la tirada.");
  return again.hi < 2
    ? no("sin ese punto no le queda Liderazgo para repetir la tirada.")
    : null;
}
// A Leader of the player's in the battle, or a Companion with a Level that the re-rolled dice may reach.
function blackBreath(state, map, battle) {
  const { shadow } = diceOf(state, map);
  const behind = engine.rearGuard(state, map);
  if (!behind) return null;
  const leaders = Object.entries(engine.armyAt(map, battle.fp).nations).some(
    ([nation, counts]) => counts.leader > 0 && !behind[nation],
  );
  if (leaders) return yes("en la batalla hay un Líder tuyo.");
  const companions = companionsIn(map, battle);
  const reached = (most) =>
    companions.find((key) => engine.companionLevel(key) <= most);
  const sure = reached(shadow.again.lo);
  if (sure)
    return yes(engine.MAP_CHARACTERS[sure].name + " está en la batalla.");
  return reached(shadow.again.hi)
    ? null
    : no("no hay Líderes ni Compañeros tuyos que pueda eliminar.");
}
const wordsOfPower = (state, map, battle) =>
  companionsIn(map, battle).length
    ? yes("hay un Compañero en la batalla.")
    : no("no hay ningún Compañero en la batalla de " + name(battle.fp) + ".");
// It cancels the player's combat card or, with none played, helps the Leaders' re-roll.
const bats = (state, map) =>
  diceOf(state, map).shadow.again.lo > 0
    ? yes("juegues o no una Carta de Combate, tiene efecto.")
    : null;

const COMBAT_READINGS = {
  "Asalto Implacable": costly,
  "Batalla Desesperada": MET,
  "Brujería de Orthanc": MET,
  "Crueles como la Muerte": MET,
  "El Daño de Durin": MET,
  Embestida: costly,
  "Gran Hueste": greatHost,
  "Hedor Repelente": foulStench,
  "Horror y Desesperación": dreadAndDespair,
  "Hálito Negro": blackBreath,
  "Lucha Enconada": MET,
  Mûmakil: MET,
  "Nube de Murciélagos": bats,
  "Palabras de Poder": wordsOfPower,
  "Son Terribles": theyAreTerrible,
  "Uno para el Señor Oscuro": MET,
  "Venimos a Matar": MET,
};
export function combatReading(state, map, card) {
  const battle = engine.battleOf(map);
  const read = COMBAT_READINGS[card.combatTitle];
  return battle && read && factsAsMapped(state, map)
    ? read(state, map, battle)
    : null;
}
