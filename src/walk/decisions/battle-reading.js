// What the map says about the boxes of the Battle page (see map-reading.js for how a reading is used), for the battle
// noted on it: the one bot started, or the one the player picked (engine/battle-map.js). Some boxes are about the two
// armies that fight, others about what is left of them after the casualties.
import * as engine from "../../engine/index.js";
import { name, no, pointsWith, yes } from "./army-reading.js";

const { SHADOW, FP } = engine.SIDE;
const where = (battle) =>
  " (batalla de " + name(battle.shadow) + " contra " + name(battle.fp) + ")";
const fights = (map, place, side) =>
  (engine.figuresOf(map, place, side)?.units ?? 0) > 0;

// ---- While both armies fight

function valueLow(state, map, b) {
  const units = engine.armyAt(map, b.shadow).units;
  if (units >= 8)
    return no("el Ejército de la Sombra tiene " + units + " unidades.");
  const mine = engine.armyValue(state, map, b.shadow, {
    role: engine.MAP_ROLE.DEFEND,
  });
  const yours = engine.armyValue(state, map, b.fp, {
    role: engine.MAP_ROLE.ATTACK,
  });
  if (!mine || !yours) return null;
  if (mine.hi <= yours.lo)
    return yes(
      "el Ejército de la Sombra vale " +
        mine.hi +
        " y el tuyo " +
        yours.lo +
        ", con " +
        units +
        " unidades.",
    );
  if (mine.lo > yours.hi)
    return no(
      "el Ejército de la Sombra vale " +
        mine.lo +
        " y el tuyo " +
        yours.hi +
        ".",
    );
  return null;
}
const WHILE_FIGHTING = {
  "BA.sortie": (state, map, b) =>
    b.shadowAttacks && engine.isKeep(b.shadow)
      ? yes(
          "el Ejército de la Sombra sale de su Baluarte asediado" +
            where(b) +
            ".",
        )
      : no("no es una salida" + where(b) + "."),
  "BA.wkFirst": (state, map, b) =>
    map.chars.witchKing === engine.regionOf(b.shadow)
      ? yes("el Rey Brujo está con el Ejército de " + name(b.shadow) + ".")
      : no("el Rey Brujo no está con el Ejército de " + name(b.shadow) + "."),
  "BA.laySiege": (state, map, b) =>
    b.shadowAttacks && engine.isKeep(b.fp)
      ? yes("tu Ejército está dentro de su Baluarte asediado" + where(b) + ".")
      : no("no es un asedio de la Sombra" + where(b) + "."),
  "BA.besieged": (state, map, b) =>
    engine.isKeep(b.shadow) || engine.defendsOwnStronghold(map, b)
      ? yes(
          "el Ejército de la Sombra está asediado o defiende en su Baluarte" +
            where(b) +
            ".",
        )
      : no(
          "el Ejército de la Sombra no está asediado ni defiende en su Baluarte" +
            where(b) +
            ".",
        ),
  "BA.defStrong": (state, map, b) =>
    !engine.isKeep(b.shadow) && engine.defendsOwnStronghold(map, b)
      ? yes(
          "el Ejército de la Sombra defiende en la región de su Baluarte, sin asedio" +
            where(b) +
            ".",
        )
      : no(
          "el Ejército de la Sombra no defiende en la región de un Baluarte suyo sin asedio" +
            where(b) +
            ".",
        ),
  "BA.valLow": valueLow,
};

// ---- What is left of the battle

// The player's army has left the region: on the map, or with the round's first prompt (walk/phases.js). While it could
// still leave, the player says so.
function retreated(state, map, b) {
  if (!b.shadowAttacks) return no("atacas tú" + where(b) + ".");
  if (!fights(map, b.fp, FP))
    return yes("tu Ejército ya no está en " + name(b.fp) + ".");
  return state.walk?.fpStays ||
    !engine.waysOut(map, state.walk?.battleRound).length
    ? no("tu Ejército sigue en " + name(b.fp) + where(b) + ".")
    : null;
}
// The next round of the bot's assault is one that its card gives (engine/battle-map.js).
export const nextByCard = ({ map }) =>
  engine.roundByCard(map, engine.nextRound(map));
// The bot's assault on a Stronghold has neither that nor an Elite left to swap for another round.
export function assaultSpent(state) {
  const battle = engine.foughtBattle(state.map);
  return (
    !!battle?.shadowAttacks &&
    engine.isKeep(battle.fp) &&
    !nextByCard(state) &&
    !engine.elitesToSwap(state, state.map).length
  );
}
// "Aggressive if the battle goes on": an assault only does by swapping an Elite.
function goesOn(state, map, b) {
  if (!fights(map, b.shadow, SHADOW))
    return no("al Ojo no le quedan unidades en " + name(b.shadow) + ".");
  if (assaultSpent(state))
    return no("al Ojo no le queda ninguna Élite que cambiar por un Regular.");
  const may = engine.mayGoOn(state, map);
  if (may === null) return null;
  const army =
    "el Ejército de " +
    name(b.shadow) +
    (engine.isKeep(b.fp) && !nextByCard(state) ? ", con una Élite menos," : "");
  return may
    ? yes(army + " sigue siendo agresivo contra el tuyo.")
    : no(army + " ya no es agresivo contra el tuyo.");
}
const wins = (state, map) => (id) => {
  const points = pointsWith(state, map, id);
  return (
    points > (state.board.shadowVP ?? 0) && points >= engine.SHADOW_VP_TO_WIN
  );
};
function mayAdvance(state, map) {
  const reason = engine.advanceReason(state, map, wins(state, map));
  if (!reason || reason.tie) return reason;
  return reason.yes ? yes(reason.why + ".") : no(reason.why + ".");
}
const ONCE_FOUGHT = {
  "BA.attacking": (state, map, b) =>
    b.shadowAttacks
      ? yes("ataca la Sombra" + where(b) + ".")
      : no("atacas tú" + where(b) + "."),
  "BA.retreated": retreated,
  "BA.fpRemain": (state, map, b) =>
    fights(map, b.fp, FP)
      ? yes("tu Ejército sigue en " + name(b.fp) + ".")
      : no("tu Ejército ya no está en " + name(b.fp) + "."),
  "BA.fieldOrMil": (state, map, b) =>
    engine.isKeep(b.fp)
      ? no("es el asalto al Baluarte de " + name(b.fp) + ".")
      : yes("es una Batalla de Campo" + where(b) + "."),
  "BA.aggrCont": goesOn,
  "BA.anyCond": mayAdvance,
};

const reads = (battleIn, table) =>
  Object.entries(table).map(([key, read]) => [
    key,
    (state, map) => {
      const battle = battleIn(map);
      return battle ? read(state, map, battle) : null;
    },
  ]);
export const BATTLE_READINGS = Object.fromEntries([
  ...reads(engine.battleOf, WHILE_FIGHTING),
  ...reads(engine.foughtBattle, ONCE_FOUGHT),
]);
// The battle on the map can go no further, in words, or null: an army has no units left, or an assault has no Elite left
// to swap for another round.
export function battleSettled(state) {
  const { map } = state;
  const battle = engine.foughtBattle(map);
  if (!battle) return null;
  if (!fights(map, battle.shadow, SHADOW))
    return "al Ojo no le quedan unidades en " + name(battle.shadow);
  if (!fights(map, battle.fp, FP))
    return "no te quedan unidades en " + name(battle.fp);
  return !battle.shadowAttacks &&
    engine.isKeep(battle.shadow) &&
    !engine.elitesToSwap(state, map).length
    ? "no te queda ninguna Élite que cambiar por un Regular para seguir el asalto"
    : null;
}
