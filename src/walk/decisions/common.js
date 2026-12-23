// What every decision handler builds on: recording an answer, asking the player, board facts and playable-card counts.
import * as engine from "../../engine/index.js";
import { DECK, MINION_STATUS, TRAIL } from "../../engine/index.js";
import { NODE, NODE_KIND } from "../../flow/index.js";
import {
  askBoardQuestion,
  cur,
  doReturn,
  endWalk,
  follow,
  setPrompt,
  trail,
} from "../core.js";
import { dieWithArticle } from "../jumps-table.js";
import { mapDecides, mapUsable } from "../map-plans.js";
import { mapReading } from "./map-reading.js";
import { FP_NATION_NAME } from "../nations.js";
import { evalPlayable } from "../playable.js";
import { armRing, ringNeedAnswered } from "../rings.js";
import { PENDING, PROMPT, WALK_RESULT } from "../prompt.js";

// The Witch-king has entered play: his card activates the Free Peoples nations (engine.activateFPNations), in the
// tracker and in the log.
export function witchKingEntersPlay(state) {
  const turned = engine.activateFPNations(state);
  engine.log(
    state,
    state.settings.tracker
      ? "El Rey Brujo activa a los Pueblos Libres" +
          (turned.length
            ? ": " +
              turned.map((nation) => FP_NATION_NAME[nation]).join(", ") +
              " pasan a «Activa»."
            : ": ninguna Nación seguía «Pasiva».")
      : "El Rey Brujo activa todas las Naciones de los Pueblos Libres: gira sus Fichas Políticas a «Activa».",
  );
  // Wormtongue keeps Rohan passive; with the bot's cards on the real table only the player can see it
  if (!state.settings.cards)
    engine.log(
      state,
      "Excepción: si «Lengua de Serpiente» está sobre la mesa, deja Rohan en «Pasiva».",
    );
  else if (
    state.settings.tracker &&
    state.board.nations.rohan === engine.FP_STANCE.PASSIVE
  )
    engine.log(
      state,
      "Rohan sigue «Pasiva»: «Lengua de Serpiente» está sobre la mesa.",
    );
}
// Board consequences of a decision the player answered (the tracker keeps up with what the flowchart just established).
const DECIDE_HOOKS = {
  "BA.attacking": (state, answer) => {
    state.walk.attacking = answer;
  },
  "CH.musteredWK": (state, answer) => {
    if (answer && !engine.minionInPlay(state, "witchKing")) {
      state.board.chars.witchKing = MINION_STATUS.IN_PLAY;
      state.playable = {};
      engine.log(
        state,
        "El Rey Brujo ya está en juego (seguimiento actualizado; su dado se une a la reserva el próximo turno).",
      );
      witchKingEntersPlay(state);
    }
  },
  // the map learns from the player what it could not tell of the Fellowship's way (engine/fellowship.js)
  "C14.route": (state, answer, automatic) => {
    if (!automatic && mapUsable(state)) engine.noteItsWay(state, answer);
  },
  // the player has no Will of the West left, and nothing gives them one before the next turn (engine/turns.js)
  "MU.wotw": (state, answer, automatic) => {
    if (!answer && !automatic && state.settings.tracker)
      engine.noWestLeft(state);
  },
};
// Record a decision (`text` as shown; `ringCondition` when the question is an Elven Ring condition) and follow its Yes/No arrow.
export function recordDecision(
  state,
  { text: question, ringCondition, answer, auto: automatic, why },
) {
  const walk = state.walk;
  trail(state, {
    kind: TRAIL.QUESTION,
    text: question,
    answer: answer ? "Sí" : "No",
    auto: !!automatic,
    why,
    ring: !!ringCondition,
  });
  const key = walk.page + "." + walk.node;
  armRing(
    state,
    key,
    NODE.kind(cur(state)) === NODE_KIND.DECISION,
    answer,
    ringCondition,
  );
  walk.sub = 0;
  walk.parts = {};
  if (ringNeedAnswered(state, key, answer)) return doReturn(state);
  const hook = DECIDE_HOOKS[key];
  if (hook) hook(state, answer, !!automatic);
  if (!follow(state, answer ? "Yes" : "No")) {
    endWalk(
      state,
      WALK_RESULT.NO_ACTION,
      "El diagrama no tiene ninguna flecha para esa respuesta.",
    );
  }
}
// What the map is sure of answers the box, or one part of it: a No to the bold part goes on to the plain one.
function answerByMap(state, node, question, sub, reading) {
  const { answer } = reading;
  const why = "según el mapa, " + reading.why;
  if (!sub) return answerAuto(state, node, answer, why);
  if (answer || sub !== 1)
    return recordDecision(state, {
      text: question,
      ringCondition: sub === 1,
      answer,
      auto: true,
      why,
    });
  trail(state, {
    kind: TRAIL.QUESTION,
    text: question,
    answer: "No",
    auto: true,
    why,
  });
  state.walk.sub = 2;
}
// A box asked of the player: first what the map says (walk/decisions/map-reading.js). With «Usar el mapa: Responder» a
// sure reading answers it; otherwise the reading is shown next to the question for the player to check.
export function ask(state, node, question, promptExtra) {
  const sub = promptExtra?.sub;
  const reading = mapReading(state, sub);
  if (reading && mapDecides(state))
    return answerByMap(state, node, question, sub, reading);
  setPrompt(state, {
    ...(reading ? { map: reading } : {}),
    type: PROMPT.YES_NO,
    text: question || NODE.text(node),
    node: state.walk.node,
    page: state.walk.page,
    kind: NODE.kind(node),
    ...promptExtra,
  });
}
// A yes/no board fact: from the tracker when it is on, otherwise asked of the player once per node (answers live in walk.parts). Returns PENDING while the question is open.
export function boardFactYesNo(state, factKey, question, trackerValue) {
  if (state.settings.tracker) return trackerValue;
  const walk = state.walk;
  return askBoardQuestion(
    state,
    walk.page + "." + walk.node + "." + factKey,
    question,
  );
}
// A decision as the trail records it: a condition list adds the items that apply to this game.
export function decisionText(state, node) {
  if (!NODE.extra(node).items) return NODE.text(node);
  return (
    NODE.text(node) +
    " " +
    listParts(state, node)
      .items.map((item) => item.text)
      .join("; ")
  );
}
// Record an automatic answer to the current decision box and follow its arrow.
export function answerAuto(state, node, answer, why) {
  recordDecision(state, {
    text: decisionText(state, node),
    ringCondition: NODE.extra(node).bold,
    answer,
    auto: true,
    why,
  });
}
// A "Using a <die> die and …" box: No when the walk holds another die; with no die held (a walk started from the Jump
// modal), the player says whether the bot uses that die; then `decide` answers the rest of the box.
export const requiringDie = (required, decide) =>
  function decideWithDie(state, node, facts) {
    if (answerIfOtherDie(state, node, required)) return;
    if (!facts.walk.die) {
      const using = askDiePart(state, required);
      if (using === PENDING) return;
      if (!using)
        return answerAuto(
          state,
          node,
          false,
          "no usa " + dieWithArticle(required),
        );
    }
    return decide(state, node, facts);
  };
// The die half of a "Using a <die> die and …" box, asked once per node: true, false, or PENDING while it is open.
function askDiePart(state, required) {
  const walk = state.walk,
    partKey = walk.page + "." + walk.node + ".usingDie";
  if (partKey in walk.parts) return walk.parts[partKey];
  setPrompt(state, {
    type: PROMPT.YES_NO,
    text: "El Ojo usa " + dieWithArticle(required),
    part: partKey,
    node: walk.node,
    page: walk.page,
    kind: NODE_KIND.FOLLOW_UP,
  });
  return PENDING;
}
// A decision that needs a given die: No, naming the die, when the walk holds another one. Returns true when it answered.
export function answerIfOtherDie(state, node, required) {
  const die = state.walk.die;
  if (!die || die === required) return false;
  answerAuto(state, node, false, "usa " + dieWithArticle(die));
  return true;
}
// Answer from the tracker when it is on, otherwise put the question to the player.
export function answerFromTracker(state, node, answer, why) {
  if (state.settings.tracker) answerAuto(state, node, answer, why);
  else ask(state, node);
}
// Evaluate which of `ids` are playable (asking the player as needed), keep them as this walk's candidates and answer "any playable?".
export function answerByPlayableCount(state, node, ids, context, noun) {
  const playable = evalPlayable(state, ids, context);
  if (playable === PENDING) return PENDING;
  state.walk.cands = playable;
  answerAuto(state, node, playable.length > 0, noun + ": " + playable.length);
}
// The facts a decision handler may need, gathered once per decision.
export function decisionFacts(state) {
  const cardsOn = state.settings.cards,
    trackerOn = state.settings.tracker;
  return {
    trackerOn,
    cardsOn,
    diceOn: state.settings.dice,
    wome: state.settings.wome,
    factionsKnown: trackerOn || (cardsOn && state.settings.wome),
    board: state.board,
    walk: state.walk,
    handCount: engine.handCounts(state),
  };
}
// "… holding a *playable* Character card": counted from the hand when the app holds the cards, otherwise asked.
export function decidePlayableCharacterCard(state, node, { cardsOn }) {
  if (cardsOn)
    return answerByPlayableCount(
      state,
      node,
      characterHand(state),
      "event",
      "cartas de Personaje jugables",
    );
  ask(state, node);
}
export const characterHand = (state) =>
  engine.handCardsOfDeck(state, DECK.CHARACTER);
export const strategyHand = (state) =>
  engine.handCardsOfDeck(state, DECK.STRATEGY);
// The items of a condition list that apply to this game (a WoME item only with WoME), split into the Elven Ring
// conditions and the rest.
export function listParts(state, node) {
  const items = NODE.items(node).filter(
    (item) => !item.wome || state.settings.wome,
  );
  return {
    items,
    ring: items.filter((item) => item.bold),
    plain: items.filter((item) => !item.bold),
  };
}
// One part of a condition list as a question: "A o b o c" (each item after the first starts in lower case).
export const partText = (items) =>
  items
    .map((item, index) =>
      index
        ? item.text.replace(
            /^(\**)(\p{Lu})(?=\p{Ll})/u,
            (match, star, letter) => star + letter.toLowerCase(),
          )
        : item.text,
    )
    .join(" o ");
// A decision the app cannot answer: an ANY list with both Elven Ring conditions and plain conditions is asked in two
// parts, the ring part first; any other list shows the items that apply to this game.
export function askDecision(state, node) {
  const nodeExtra = NODE.extra(node);
  const { items, ring, plain } = listParts(state, node);
  if (nodeExtra.any && ring.length && plain.length) {
    if (state.walk.sub === 0)
      return ask(state, node, partText(ring), { sub: 1, bold: true });
    return ask(state, node, partText(plain), { sub: 2 });
  }
  if (!nodeExtra.items) return ask(state, node);
  ask(state, node, null, {
    items: items.map((item) => item.text),
    conditions: !!(nodeExtra.any || nodeExtra.all),
  });
}
