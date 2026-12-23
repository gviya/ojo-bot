// Decision handlers for the Battle page: (state, node, facts), each answering a box from the state or asking the player.
import * as engine from "../../engine/index.js";
import { DECK, STRATEGY, cardById } from "../../engine/index.js";
import { mapDecides } from "../map-plans.js";
import { evalPlayable } from "../playable.js";
import { PENDING } from "../prompt.js";
import { assaultSpent, nextByCard } from "./battle-reading.js";
import {
  answerAuto,
  answerByPlayableCount,
  ask,
  askDecision,
} from "./common.js";

// ---- Battle
function decideUsableCharacterCombatCard(state, node, { cardsOn }) {
  if (cardsOn)
    return answerByPlayableCount(
      state,
      node,
      engine
        .combatCandidates(state)
        .filter((id) => cardById[id].deck === DECK.CHARACTER),
      "combat",
      "cartas de Personaje utilizables",
    );
  ask(state, node);
}
function decideWitchKingFirstRound(state, node, { trackerOn, cardsOn, walk }) {
  if (walk.battleRound !== 1)
    return answerAuto(state, node, false, "no es la primera ronda");
  if (trackerOn && !engine.minionInPlay(state, "witchKing"))
    return answerAuto(state, node, false, "el Rey Brujo no está en juego");
  // the battle form asks it too (the Sorcerer draw needs it in defence as well)
  const inBattle = state.battle?.witchKing;
  if (cardsOn && inBattle !== undefined)
    return answerAuto(
      state,
      node,
      inBattle,
      inBattle
        ? "el Rey Brujo participa en la batalla"
        : "el Rey Brujo no participa en la batalla",
    );
  ask(
    state,
    node,
    "El Ejército incluye al Rey Brujo (esta es la primera ronda)",
  );
}
function decideHandOver4(state, node, { cardsOn, handCount }) {
  if (cardsOn)
    return answerAuto(
      state,
      node,
      handCount.total > 4,
      "Cartas de Evento en la mano: " + handCount.total,
    );
  ask(state, node);
}
function decideCallToBattleUsable(state, node, { cardsOn, wome, walk }) {
  if (!wome) return answerAuto(state, node, false, "GTM no está en juego");
  if (!cardsOn) return ask(state, node);
  const usable = evalPlayable(state, engine.callToBattleCards(state), "combat");
  if (usable === PENDING) return PENDING;
  walk.ctb = usable;
  answerAuto(
    state,
    node,
    usable.length > 0,
    "cartas de Llamada a la Batalla utilizables: " + usable.length,
  );
}
function decideFirstRound(state, node, { walk }) {
  answerAuto(state, node, walk.battleRound === 1, "ronda " + walk.battleRound);
}
function decideFieldBattleOrMilitary(state, node, { trackerOn, board }) {
  if (state.strategy === STRATEGY.MILITARY)
    return answerAuto(state, node, true, "estrategia Militar");
  if (trackerOn && board.fs.mordor)
    return answerAuto(state, node, true, "Comunidad en el Marcador de Mordor");
  // the game's rules first (rule 1): the card says how long this siege lasts
  if (mapDecides(state) && nextByCard(state))
    return answerAuto(
      state,
      node,
      true,
      "con «" +
        cardById[state.map.battle.card].title +
        "» el asedio dura tres Rondas de Combate",
    );
  ask(
    state,
    node,
    "Batalla de Campo (sin estrategia Militar y sin la Comunidad en el Marcador de Mordor)",
  );
}
// The second "Shadow Army attacking" (after casualties): the round already established who attacks.
function decideAttackingThisRound(state, node, { walk }) {
  if (walk.attacking === null) return ask(state, node);
  answerAuto(state, node, walk.attacking, "ya se respondió en esta ronda");
}
// Even with the Fellowship on the Mordor Track an assault stops when the map says there is no Elite left to swap.
function decideAggressiveContinue(state, node, { trackerOn, board }) {
  const stops = mapDecides(state) && assaultSpent(state);
  if (trackerOn && board.fs.mordor && !stops)
    return answerAuto(state, node, true, "Comunidad en el Marcador de Mordor");
  ask(state, node);
}

// The decision boxes of the Battle page, keyed by page and node id.
export const BATTLE_DECISIONS = {
  "BA.playChar": decideUsableCharacterCombatCard,
  "BA.wkFirst": decideWitchKingFirstRound,
  "BA.more4": decideHandOver4,
  "BA.ctb": decideCallToBattleUsable,
  "BA.round1": decideFirstRound,
  "BA.fieldOrMil": decideFieldBattleOrMilitary,
  "BA.aggrCont": decideAggressiveContinue,
  "BA.anyCond": askDecision,
  "BA.attacking2": decideAttackingThisRound,
};
