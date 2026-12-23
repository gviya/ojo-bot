// Decision handlers for the Muster page: (state, node, facts), each answering a box from the state or asking the player.
import * as engine from "../../engine/index.js";
import { MINIONS, MINION_STATUS, cardById } from "../../engine/index.js";
import { answerAuto, answerFromTracker, ask, askDecision } from "./common.js";
import { chooseByInitiative } from "../playable.js";
import { decidePlayableMusterCard } from "./phase-5.js";

// ---- Muster
function decideMinionAvailable(state, node) {
  const minions = engine.minionsAvailable(state);
  answerFromTracker(
    state,
    node,
    minions.length > 0,
    minions.length
      ? minions[0].name + ": " + minions[0].why
      : "no se puede reclutar ningún Servidor (seguimiento)",
  );
}
function decideWillOfTheWest(state, node, { trackerOn, board, walk }) {
  if (walk.fromReserve)
    return answerAuto(
      state,
      node,
      false,
      "el dado reservado para el Servidor debe usarse ahora (regla 34)",
    );
  if (!trackerOn) return askDecision(state, node);
  // "No minion has been recruited": one in play, or one recruited and eliminated since, both answer No.
  if (board.chars.gandalfWhite)
    return answerAuto(state, node, false, "Gandalf el Blanco está en juego");
  const anyMinion = (status) =>
    MINIONS.some((key) => board.chars[key] === status);
  if (anyMinion(MINION_STATUS.IN_PLAY))
    return answerAuto(state, node, false, "ya hay un Servidor en juego");
  if (anyMinion(MINION_STATUS.ELIMINATED))
    return answerAuto(
      state,
      node,
      false,
      "se reclutó un Servidor (eliminado después)",
    );
  const west = engine.westLeft(state);
  if (west !== null)
    return answerAuto(
      state,
      node,
      west > 0,
      west > 0
        ? "te queda un dado de Voluntad del Oeste"
        : "no te queda ningún dado de Voluntad del Oeste",
    );
  ask(state, node, "Los Pueblos Libres tienen un dado de Voluntad del Oeste");
}
function decideNationNotAtWar(state, node, { trackerOn, wome }) {
  if (!trackerOn) return askDecision(state, node);
  const nationNotAtWar = !engine.allShadowNationsAtWar(state);
  const noFactionInPlay = wome && !engine.shadowFactionInPlay(state);
  let why = "todas En Guerra" + (wome ? ", una facción en juego" : "");
  if (nationNotAtWar) why = "una Nación de la Sombra no está En Guerra";
  else if (noFactionInPlay) why = "no hay ninguna facción en juego";
  answerAuto(state, node, nationNotAtWar || noFactionInPlay, why);
}
function decideFactionTopOfPriority(state, node, { walk }) {
  answerAuto(
    state,
    node,
    walk.nationChoice === "Facción",
    walk.nationChoice
      ? "la prioridad eligió " + walk.nationChoice
      : "la prioridad no eligió nada",
  );
}
// "The card lets it choose where to muster": of the card that will be played, the first by initiative.
function decideMusterChoiceCard(state, node, { cardsOn, walk }) {
  if (cardsOn) chooseByInitiative(state, walk);
  if (cardsOn && walk.chosen)
    return answerAuto(
      state,
      node,
      !!engine.MUSTER_CHOICE[walk.chosen],
      "carta: " + cardById[walk.chosen].title,
    );
  ask(state, node);
}
function decideFewerThanSixNazgul(state, node, { board }) {
  answerFromTracker(
    state,
    node,
    board.nazgul < 6,
    board.nazgul + " Nazgûl en el mapa",
  );
}

// The decision boxes of the Muster page, keyed by page and node id.
export const MUSTER_DECISIONS = {
  "MU.musterCard": decidePlayableMusterCard,
  "MU.minion": decideMinionAvailable,
  "MU.wotw": decideWillOfTheWest,
  "MU.notWar": decideNationNotAtWar,
  "MU.facTop": decideFactionTopOfPriority,
  "MU.cardChoice": decideMusterChoiceCard,
  "MU.sixNaz": decideFewerThanSixNazgul,
};
