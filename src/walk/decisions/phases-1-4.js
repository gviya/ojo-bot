// Decision handlers for the Phases 1-4 pages: (state, node, facts), each answering a box from the state or asking the player.
import * as engine from "../../engine/index.js";
import { mapUsable } from "../map-plans.js";
import { answerAuto, answerFromTracker, ask } from "./common.js";

// ---- Phases 1-4
function decideHandOver6(state, node, { cardsOn, handCount }) {
  if (cardsOn)
    return answerAuto(
      state,
      node,
      handCount.total > 6,
      "mano: " + handCount.total,
    );
  ask(state, node);
}
function decideStrategyCardsOver1(state, node, { cardsOn, handCount }) {
  if (cardsOn)
    return answerAuto(
      state,
      node,
      handCount.strategy > 1,
      "Cartas de Estrategia: " + handCount.strategy,
    );
  ask(state, node);
}
function decideFactionHandOver4(state, node, { cardsOn, handCount }) {
  if (cardsOn)
    return answerAuto(
      state,
      node,
      handCount.faction > 4,
      "Cartas de facción: " + handCount.faction,
    );
  ask(state, node);
}
function decideCorruptionBelowVP(state, node, { board }) {
  answerFromTracker(
    state,
    node,
    board.corruption < board.shadowVP,
    "Corrupción " +
      board.corruption +
      " frente a PV de la Sombra " +
      board.shadowVP,
  );
}
function decideVPBelowCorruption(state, node, { board }) {
  answerFromTracker(
    state,
    node,
    board.shadowVP < board.corruption,
    "PV de la Sombra " +
      board.shadowVP +
      " frente a Corrupción " +
      board.corruption,
  );
}
function decideFellowshipAtStart(state, node, { board }) {
  answerFromTracker(
    state,
    node,
    board.fs.atStart && board.fs.progress === 0,
    "seguimiento",
  );
}
function decideFellowshipInMordor(state, node, { board }) {
  answerFromTracker(state, node, board.fs.mordor, "seguimiento");
}
const decideProgressOver = (limit) =>
  function decideProgress(state, node, { board }) {
    answerFromTracker(
      state,
      node,
      board.fs.progress > limit,
      "Avance " + board.fs.progress,
    );
  };
function decideWinOrSevenDice(state, node, { diceOn }) {
  if (diceOn && engine.diceCount(state) === engine.BASE_ACTION_DICE)
    return answerAuto(
      state,
      node,
      true,
      "La Sombra tiene " + engine.BASE_ACTION_DICE + " dados",
    );
  ask(
    state,
    node,
    "Ejército *móvil* *adyacente* a un *objetivo* que ganaría la partida" +
      (diceOn ? "" : ", o la Sombra solo tiene 7 dados"),
  );
}

// With the map there may be only one thing left to know: whether the Fellowship has gone by a Stronghold of the Shadow
// before it stood where its figure is (engine/fellowship.js, noteItsWay).
const PASSED_QUESTION =
  "¿Ha pasado ya la Comunidad por algún Baluarte de la Sombra desde que salió de Rivendel?";
function decideStrongholdOnRoute(state, node) {
  const { value, none } = mapUsable(state)
    ? engine.strongholdOnItsWay(state)
    : {};
  ask(state, node, value === null && none ? PASSED_QUESTION : null);
}

// The decision boxes of the Phases 1-4 pages (both strategies), keyed by page and node id.
export const PHASES_1_4_DECISIONS = {
  "C14.more6": decideHandOver6,
  "M14.more6": decideHandOver6,
  "C14.strat1": decideStrategyCardsOver1,
  "C14.more4f": decideFactionHandOver4,
  "M14.more4f": decideFactionHandOver4,
  "C14.corrLow": decideCorruptionBelowVP,
  "M14.vpLow": decideVPBelowCorruption,
  "C14.fsStart": decideFellowshipAtStart,
  "M14.fsStart": decideFellowshipAtStart,
  "C14.fsMordor": decideFellowshipInMordor,
  "M14.fsMordor": decideFellowshipInMordor,
  "C14.prog4": decideProgressOver(4),
  "M14.prog5": decideProgressOver(5),
  "C14.winOr7": decideWinOrSevenDice,
  "C14.route": decideStrongholdOnRoute,
};
