// Decision handlers for the Phase 5 pages: (state, node, facts), each answering a box from the state or asking the player.
import * as engine from "../../engine/index.js";
import { TRAIL, cardById } from "../../engine/index.js";
import { trail } from "../core.js";
import { PENDING } from "../prompt.js";
import {
  answerAuto,
  answerByPlayableCount,
  ask,
  askDecision,
  boardFactYesNo,
  listParts,
  partText,
  characterHand,
  recordDecision,
  strategyHand,
  decidePlayableCharacterCard,
} from "./common.js";

// ---- Phase 5
// Character cards in hand while the Fellowship is on the Mordor track or revealed.
function decideCharacterCardsWithFellowshipOut(
  state,
  node,
  { trackerOn, cardsOn, board, handCount },
) {
  if (!trackerOn && !cardsOn) return ask(state, node);
  const onMordorOrRevealed = boardFactYesNo(
    state,
    "mordor",
    "La Comunidad está en el Marcador de Mordor o descubierta",
    board.fs.mordor || board.fs.revealed,
  );
  if (onMordorOrRevealed === PENDING) return PENDING;
  if (!onMordorOrRevealed)
    return answerAuto(
      state,
      node,
      false,
      "la Comunidad no está en el Marcador de Mordor ni descubierta",
    );
  if (cardsOn)
    return answerAuto(
      state,
      node,
      handCount.character > 0,
      "Cartas de Personaje: " + handCount.character,
    );
  ask(
    state,
    node,
    "Cartas de Personaje > 0 (la Comunidad está en el Marcador de Mordor o descubierta)",
  );
}
export function decideWitchKingInPlay(state, node, { trackerOn }) {
  if (trackerOn && !engine.minionInPlay(state, "witchKing"))
    return answerAuto(state, node, false, "el Rey Brujo no está en juego");
  ask(state, node);
}
// Two-part decision: ring part, a minion can be mustered; plain part, Muster 2 can still advance a nation or recruit a faction.
function decideMinionOrMuster2(state, node, { trackerOn, walk, wome }) {
  if (!trackerOn) return askDecision(state, node);
  const { ring, plain } = listParts(state, node);
  if (walk.sub === 0) {
    const minions = engine.minionsAvailable(state);
    if (minions.length)
      return recordDecision(state, {
        text: partText(ring),
        ringCondition: true,
        answer: true,
        auto: true,
        why: minions[0].name + ": " + minions[0].why,
      });
    trail(state, {
      kind: TRAIL.QUESTION,
      text: partText(ring),
      answer: "No",
      auto: true,
      why: "no se puede reclutar ningún Servidor (seguimiento)",
    });
    walk.sub = 1;
  }
  const seNotAtWar = !engine.shadowNationAtWar(state, "se"),
    noFactionInPlay = wome && !engine.shadowFactionInPlay(state);
  let why =
    "Hombres del Sur y Hombres del Este En Guerra" +
    (wome ? ", hay una facción en juego" : "");
  if (seNotAtWar) why = "Hombres del Sur y Hombres del Este no están En Guerra";
  else if (noFactionInPlay) why = "no se ha reclutado ninguna facción";
  recordDecision(state, {
    text: partText(plain),
    ringCondition: false,
    answer: seNotAtWar || noFactionInPlay,
    auto: true,
    why,
  });
}
const MORDOR_TRACK = "Comunidad en el Marcador de Mordor";
function decideMordorWin(state, node, { trackerOn, board, walk }) {
  if (!trackerOn) return askDecision(state, node);
  const { ring, plain } = listParts(state, node);
  if (walk.sub === 0) {
    if (board.fs.mordor)
      return recordDecision(state, {
        text: partText(ring),
        ringCondition: true,
        answer: true,
        auto: true,
        why: MORDOR_TRACK,
      });
    // the tracker says the Mordor half is No: ask the rest of the bold part
    return ask(
      state,
      node,
      partText(ring.filter((item) => item.text !== MORDOR_TRACK)),
      { sub: 1, bold: true },
    );
  }
  ask(state, node, partText(plain), { sub: 2 });
}
function decideAllFactionsInPlay(state, node, { factionsKnown }) {
  if (factionsKnown)
    return answerAuto(
      state,
      node,
      engine.allShadowFactionsInPlay(state),
      "seguimiento",
    );
  ask(state, node);
}
export const decidePlayableRevealedCard = (noun) =>
  function decideRevealedCard(state, node, { cardsOn }) {
    if (cardsOn)
      return answerByPlayableCount(
        state,
        node,
        characterHand(state).filter((id) => cardById[id].revealed),
        "event",
        noun,
      );
    ask(state, node);
  };
export function decidePlayableMusterCard(state, node, { cardsOn }) {
  if (cardsOn)
    return answerByPlayableCount(
      state,
      node,
      strategyHand(state).filter((id) => cardById[id].type === "Muster"),
      "event",
      "cartas de Alistar jugables",
    );
  ask(state, node);
}
function decideAnyConditionOrMordor(state, node, { trackerOn, board }) {
  if (trackerOn && board.fs.mordor)
    return answerAuto(state, node, true, "la Comunidad está en Mordor");
  askDecision(state, node);
}

// The decision boxes of the Phase 5 pages (both strategies), keyed by page and node id.
export const PHASE_5_DECISIONS = {
  "C5.charMordor": decideCharacterCardsWithFellowshipOut,
  "M5.charMordor": decideCharacterCardsWithFellowshipOut,
  "C5.wkNotMob": decideWitchKingInPlay,
  "M5.wkNotMob": decideWitchKingInPlay,
  "C5.minion": decideMinionOrMuster2,
  "M5.minion": decideMinionOrMuster2,
  "C5.mordorWin": decideMordorWin,
  "C5.playChar": decidePlayableCharacterCard,
  "C5.allFac": decideAllFactionsInPlay,
  "M5.revCard": decidePlayableRevealedCard(
    "cartas jugables de «Comunidad descubierta»",
  ),
  "M5.playMuster": decidePlayableMusterCard,
  "M5.anyCond": decideAnyConditionOrMordor,
};
