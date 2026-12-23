// Decision handlers for the Character and Army pages: (state, node, facts), each answering a box from the state or asking the player.
import {
  DIE_REQUIREMENT,
  FACE,
  TRAIL,
  faceName,
  minionInPlay,
} from "../../engine/index.js";
import {
  answerAuto,
  answerFromTracker,
  answerIfOtherDie,
  ask,
} from "./common.js";
import { forExposedMove } from "../jumps-table.js";
import { STEP_DONE } from "../prompt.js";
import { decideWitchKingInPlay } from "./phase-5.js";

// ---- Character
function decideNazgulInPlay(state, node, { board }) {
  const witchKing = minionInPlay(state, "witchKing");
  answerFromTracker(
    state,
    node,
    witchKing || board.nazgul > 0,
    "seguimiento: " +
      board.nazgul +
      " Nazgûl" +
      (witchKing ? ", Rey Brujo en juego" : ""),
  );
}
function decideNazgulOnMap(state, node, { trackerOn, board }) {
  if (trackerOn && board.nazgul === 0)
    return answerAuto(state, node, false, "no hay Nazgûl en el mapa");
  ask(state, node);
}
function decideMouthInPlay(state, node, { trackerOn }) {
  if (trackerOn && !minionInPlay(state, "mouth"))
    return answerAuto(state, node, false, "Boca de Sauron no está en juego");
  ask(state, node);
}
// "The Witch-king was mustered": with the tracker, when he was not in play and the step before has just placed him.
// Started by hand at «Personaje 3 / Reclutar al Rey Brujo», one in play may be the one a Muster die has just brought
// (Alistar, «Recluta al Servidor»), so the player says.
function decideWitchKingMustered(state, node, { trackerOn, walk }) {
  const byHand =
    walk.entry.page === "CH" &&
    !walk.stack.length &&
    walk.trail[0]?.node === "start3";
  if (!trackerOn || (byHand && minionInPlay(state, "witchKing")))
    return ask(state, node);
  if (minionInPlay(state, "witchKing"))
    return answerAuto(state, node, false, "el Rey Brujo ya estaba en juego");
  const { kind, answer } = walk.trail[walk.trail.length - 1] ?? {};
  const placed = kind === TRAIL.STEP && answer === STEP_DONE;
  answerAuto(
    state,
    node,
    placed,
    placed
      ? "no estaba en juego y acaba de entrar"
      : "no se ha podido reclutar al Rey Brujo",
  );
}
function decideDieUsed(state, node, { walk }) {
  answerAuto(
    state,
    node,
    walk.dieUsed,
    walk.dieUsed ? "se hizo un movimiento" : "no se movió nada",
  );
}
// ---- Army
function decideHuntDiceForArmy(state, node, { diceOn, trackerOn, board }) {
  if (diceOn && state.dice.hunt === 0)
    return answerAuto(
      state,
      node,
      false,
      "no hay dados en la Casilla de Búsqueda",
    );
  if (trackerOn && board.fs.mordor)
    return answerAuto(state, node, false, "Comunidad en Mordor");
  ask(state, node);
}

// "Using an Army/Muster die": the die the Army page was entered with.
function decideArmyMusterDie(state, node, { walk, diceOn }) {
  if (answerIfOtherDie(state, node, DIE_REQUIREMENT.ARMY)) return;
  if (walk.march)
    return answerAuto(state, node, false, "es la carta la que mueve");
  if (walk.armyMoves)
    return answerAuto(
      state,
      node,
      false,
      "el dado ya ha hecho un movimiento de Ejército",
    );
  if (diceOn && walk.dieIndex != null) {
    const face = state.dice.pool[walk.dieIndex].face;
    return answerAuto(
      state,
      node,
      face === FACE.ARMY_MUSTER,
      "dado de " + faceName(face),
    );
  }
  ask(state, node);
}

// "Threat exists": a Character die brought for rule 11 makes only the move towards exposed, so the threat moves are
// not for it.
function decideThreatExists(state, node, { walk }) {
  if (forExposedMove(walk))
    return answerAuto(
      state,
      node,
      false,
      "el dado de Personaje solo hace el movimiento hacia el *expuesto* (regla 11)",
    );
  ask(state, node);
}
// The decision boxes of the Character and Army pages, keyed by page and node id.
export const DICE_PAGE_DECISIONS = {
  "CH.wkJoin": decideWitchKingInPlay,
  "CH.nazInPlay": decideNazgulInPlay,
  "CH.musteredWK": decideWitchKingMustered,
  "CH.nazFs": decideNazgulOnMap,
  "CH.nazJoin": decideNazgulOnMap,
  "CH.mosMob": decideMouthInPlay,
  "CH.dieUsed": decideDieUsed,
  "AR.threatEx": decideThreatExists,
  "AR.huntDice": decideHuntDiceForArmy,
  "AR.amDie": decideArmyMusterDie,
};
