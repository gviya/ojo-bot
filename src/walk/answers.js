// The player's answers: what each prompt type does with its value, then the walk goes on.
import * as engine from "../engine/index.js";
import { CARD, DECK, HAND, TRAIL, cardById } from "../engine/index.js";
import { NODE } from "../flow/index.js";
import { exitAction } from "./actions.js";
import {
  cur,
  doReturn,
  endWalk,
  follow,
  goto,
  setPrompt,
  spendCurrentDie,
  trail,
} from "./core.js";
import { findStart } from "./graph.js";
import {
  decisionText,
  recordDecision,
  witchKingEntersPlay,
} from "./decisions/common.js";
import { dieWithArticle } from "./jumps-table.js";
import { mapDecides, mapUsable } from "./map-plans.js";
import { FP_NATION_NAME, SHADOW_NATION_NAME } from "./nations.js";
import {
  asksIfBlocked,
  blockedTrailKind,
  fpCardByKey,
  payForcedDiscard,
} from "./forced.js";
import { playableKey } from "./playable.js";
import { eventDiscardPriority } from "./priority.js";
import { PROMPT, STEP_DONE, WALK_RESULT, isDrawStep } from "./prompt.js";
import { ringDeclined, ringUsed } from "./rings.js";
import { run } from "./run.js";

// A yes/no answer to a board question asked once per node.
function answerBoardPart(state, walk, prompt, value) {
  walk.parts[prompt.part] = !!value;
  trail(state, {
    kind: TRAIL.QUESTION,
    text: prompt.text,
    answer: value ? "Sí" : "No",
  });
}
// The bold (ring) part of a two-part decision: Yes decides it, No moves on to the plain part.
function answerRingPart(state, walk, prompt, value) {
  if (value)
    return recordDecision(state, {
      text: prompt.text,
      ringCondition: true,
      answer: true,
      auto: false,
    });
  trail(state, { kind: TRAIL.QUESTION, text: prompt.text, answer: "No" });
  walk.sub = 2;
}
function answerPlainPart(state, prompt, value) {
  recordDecision(state, {
    text: prompt.text,
    ringCondition: false,
    answer: value,
    auto: false,
  });
}
function answerYesNo(state, prompt, value) {
  const walk = state.walk;
  if (prompt.part) return answerBoardPart(state, walk, prompt, value);
  if (prompt.sub === 1) return answerRingPart(state, walk, prompt, value);
  if (prompt.sub === 2) return answerPlainPart(state, prompt, value);
  const node = cur(state);
  recordDecision(state, {
    text:
      prompt.text === NODE.text(node) ? decisionText(state, node) : prompt.text,
    ringCondition: NODE.extra(node).bold,
    answer: value,
    auto: false,
  });
}
function answerChoice(state, prompt, value) {
  if (!prompt.options.some((option) => option.value === (value ?? ""))) {
    state.walk.prompt = prompt;
    throw new Error("No es una opción de esta pregunta: " + value);
  }
  state.walk[prompt.set] = value || null;
  trail(state, {
    kind: TRAIL.PRIORITY,
    text: prompt.pri,
    items: prompt.items,
    steps: ["Elegiste: " + (engine.factionName(value) || "ninguna opción")],
    choice: engine.factionName(value) || "ninguna opción",
  });
  follow(state, null);
}
function answerSituational(state, prompt, value) {
  state.situational[prompt.key] = !!value;
  trail(state, {
    kind: TRAIL.QUESTION,
    text: prompt.text,
    answer: value ? "Sí" : "No",
    situ: true,
  });
}
function answerConfirm(state, prompt, value) {
  state.playable[playableKey(prompt.card, prompt.ctx === "combat")] = !!value;
  trail(state, {
    kind: TRAIL.REVEAL,
    text: cardById[prompt.card].title,
    answer: value ? "jugable" : "no jugable",
    card: prompt.card,
  });
}
function answerDieCheck(state, prompt, value) {
  const walk = state.walk;
  if (prompt.messenger) walk.messengerAns = !!value;
  walk.dieAns[prompt.req] = !!value;
  walk.pendingDie = prompt.label;
  trail(state, {
    kind: TRAIL.QUESTION,
    text: prompt.text,
    answer: value ? "Sí" : "No",
  });
}
function answerRing(state, prompt, value) {
  const walk = state.walk;
  // a save from before WoME p.8 was applied may hold a ring offer for a Faction step: a ring cannot make that die
  if (value && engine.isFactionRequirement(prompt.req)) {
    engine.log(
      state,
      "Un Anillo Élfico no puede crear un dado de facción (GTM p. 8): no se usa ningún anillo.",
    );
    value = false;
  }
  if (prompt.messenger) walk.messengerAns = !!value;
  walk.dieAns[prompt.req] = !!value;
  walk.pendingDie = prompt.label;
  if (!value) {
    ringDeclined(state, prompt.req);
    return;
  }
  ringUsed(state, prompt.req, engine.takeRing(state));
  engine.log(
    state,
    "Anillo Élfico usado para crear " +
      dieWithArticle(prompt.req) +
      " (regla 43).",
  );
  trail(state, {
    kind: TRAIL.RING,
    text: "Anillo Élfico usado para crear " + dieWithArticle(prompt.req),
  });
}
// The board consequences of an action the player carried out (the tracker keeps up).
function musterMinionOnBoard(state, minionKey) {
  state.board.chars[minionKey] = engine.MINION_STATUS.IN_PLAY;
  state.playable = {};
  engine.log(
    state,
    state.walk.minionPick + " ya está en juego (seguimiento actualizado).",
  );
  if (minionKey === "witchKing") witchKingEntersPlay(state);
}
function advanceNationOnBoard(state, nationKey) {
  const now = state.board.nations[nationKey] ?? 0;
  state.board.nations[nationKey] = Math.max(0, now - 1);
  state.playable = {};
  engine.log(
    state,
    SHADOW_NATION_NAME[nationKey] +
      ": ahora " +
      engine.politicalTrackLabel(state.board.nations[nationKey]) +
      ".",
  );
}
function bringFactionOnBoard(state, factionKey) {
  state.board.factions[factionKey] = true;
  state.playable = {};
  engine.log(
    state,
    engine.factionName(state.walk.factionChoice) +
      ": facción en juego (seguimiento actualizado; el dado de facción se une a la reserva el próximo turno).",
  );
}
function applyActionToBoard(state, prompt) {
  if (prompt.minion) musterMinionOnBoard(state, prompt.minion);
  if (prompt.nation) advanceNationOnBoard(state, prompt.nation);
  if (prompt.faction) bringFactionOnBoard(state, prompt.faction);
}
// Not possible on an action or a move step. When a Free Peoples card on the table may be what blocks it, ask first
// (rule 19: the bot removes such a card when it tries the blocked action).
function notPossible(state, prompt) {
  if (asksIfBlocked(state, prompt))
    setPrompt(state, {
      type: PROMPT.BLOCKED,
      text: prompt.text,
      original: prompt,
    });
  else skipNotPossible(state, prompt, "no es posible");
}
function skipNotPossible(state, prompt, answer) {
  trail(state, {
    kind: blockedTrailKind(prompt),
    text: prompt.text,
    answer,
  });
  if (prompt.type === PROMPT.STEP) follow(state, null);
  else exitAction(state);
}
// The answer to "blocked by a Free Peoples card?": a card's key (the bot pays to remove it when it can), or no.
function answerBlocked(state, prompt, value) {
  const fpCard = fpCardByKey(value);
  if (fpCard && payForcedDiscard(state, value, prompt.original)) return;
  skipNotPossible(
    state,
    prompt.original,
    fpCard
      ? "no es posible: el Ojo no puede pagar para retirar «" +
          fpCard.title +
          "»"
      : "no es posible",
  );
}
// The answers that carry out an action, as the trail records them (the Army die's first move: rule 9).
export const ACTION_DONE_ANSWERS = {
  done: "hecho",
  movedBoth: "movió dos Ejércitos",
  attacked: "atacó",
};
function answerAction(state, prompt, value) {
  const walk = state.walk;
  if (!ACTION_DONE_ANSWERS[value]) return notPossible(state, prompt);
  trail(state, {
    kind: TRAIL.ACTION,
    text: prompt.text,
    answer: ACTION_DONE_ANSWERS[value],
  });
  if (walk.march) return armyMarched(state, prompt, value);
  if (
    value === "done" &&
    prompt.armyMove &&
    !walk.armyMoves &&
    secondArmyMove(state, walk, prompt)
  )
    return;
  if (prompt.pass) {
    endWalk(state, WALK_RESULT.PASS, "El Ojo pasa.");
    return;
  }
  applyActionToBoard(state, prompt);
  // one log line for the action: the die it used and the action, or the action alone
  if (walk.die) spendCurrentDie(state, "«" + prompt.text + "»");
  else engine.log(state, "El Ojo: " + prompt.text);
  endWalk(state, WALK_RESULT.ACTION, prompt.text, { quiet: true });
}
// Rule 9: after the first move of an Army die, walk the Army page again from the same start point for the second move,
// by another Army. Returns false when the start point is not known, so the move ends the walk and spends the die.
function secondArmyMove(state, walk, prompt) {
  const start =
    typeof walk.armyStart === "string" && findStart("AR", walk.armyStart);
  if (!start) {
    engine.log(
      state,
      "No se conoce el punto de inicio de la página Ejército, así que no se recorre un segundo movimiento de Ejército (regla 9).",
    );
    return false;
  }
  walk.armyMoves = 1;
  // the die has acted: it can no longer pay to remove a Free Peoples card (rule 19)
  walk.dieUsed = true;
  engine.log(
    state,
    "El Ojo: " + prompt.text + " (primer movimiento de Ejército).",
  );
  engine.log(
    state,
    "Primer movimiento de Ejército hecho: de nuevo la página Ejército desde «" +
      walk.armyStart +
      "» para el segundo movimiento, con otro Ejército (regla 9).",
  );
  trail(state, {
    kind: TRAIL.JUMP,
    text: "Segundo movimiento de Ejército: «" + walk.armyStart + "»",
  });
  walk.cands = null;
  walk.chosen = null;
  goto(state, "AR", start);
  follow(state, null);
  return true;
}
// A card that also moves or attacks with armies (engine/card-plan.js): with «Responder» the walk goes on once the card has
// been played, and the Army page says which ones, from the point it has for cards (rule 16), once per army. Otherwise the
// player does as the card says.
const CARD_START = "Carta de Evento de Ejército";
function marchByCard(state, card) {
  if (!engine.cardMarch(card) || !mapDecides(state)) return false;
  state.walk.march = { card, done: 0, moved: [] };
  nextArmy(state);
  return true;
}
function nextArmy(state) {
  const { walk } = state;
  const { card, done } = walk.march;
  const { armies } = engine.cardMarch(card);
  trail(state, {
    kind: TRAIL.JUMP,
    text:
      "«" +
      cardById[card].title +
      "»: " +
      (armies > 1 ? "Ejército " + (done + 1) + " de " + armies : "su Ejército"),
  });
  Object.assign(walk, { cands: null, chosen: null, steps: null });
  goto(state, "AR", findStart("AR", CARD_START));
  follow(state, null);
}
// One of its armies has moved, or attacked, which leaves the others where they are.
function armyMarched(state, prompt, value) {
  const { march } = state.walk;
  march.done += 1;
  engine.log(
    state,
    "El Ojo: " + prompt.text + " («" + cardById[march.card].title + "»).",
  );
  if (value === "done" && march.done < engine.cardMarch(march.card).armies)
    nextArmy(state);
  else endWalk(state, WALK_RESULT.ACTION, prompt.text, { quiet: true });
}
// A card effect can leave the Event hand above six (the Palantír's draw after a Faction Event card): the bot discards
// down to it at once, by the Event page's discard priority (rule 16). Returns the text the player acts on, or "".
function discardAboveHandLimit(state) {
  const texts = engine
    .autoDiscard(state, eventDiscardPriority(), HAND.EVENT)
    .map(
      (id) =>
        "Descartó «" + cardById[id].title + "» (mano por encima del límite)",
    );
  for (const text of texts) trail(state, { kind: TRAIL.NOTE, text });
  return texts.map((text) => " " + text + ".").join("");
}
// Sorcerer (the Witch-king's Character card): when he is in the battle and the Shadow uses a Combat card in its first
// round, he may then draw a card from the deck of the same type. A Call to Battle card belongs to neither deck.
function sorcererDraw(state, card) {
  if (
    state.walk.battleRound !== 1 ||
    !state.battle?.witchKing ||
    ![DECK.CHARACTER, DECK.STRATEGY].includes(card.deck)
  )
    return;
  const drawn = engine.drawCard(state, card.deck);
  trail(state, {
    kind: TRAIL.NOTE,
    text: drawn
      ? "Hechicero (Rey Brujo): robó una carta de " + engine.deckName(card.deck)
      : "Hechicero (Rey Brujo): el mazo de " +
        engine.deckName(card.deck) +
        " está vacío",
  });
}
// The app judged the card playable by itself and the player says that it is not: the walk goes back to the box that looked
// at the cards, to choose again without it.
function refuseCard(state, { card, combat }) {
  const { walk } = state;
  state.playable[playableKey(card, combat)] = false;
  trail(state, {
    kind: TRAIL.SKIP,
    text: "Jugar «" + cardById[card].title + "»",
    why: "dices que ahora no se puede jugar",
  });
  Object.assign(walk, { cands: null, chosen: null, steps: null });
  const from = walk.candsFrom;
  if (from?.page === walk.page && from.depth === walk.stack.length)
    goto(state, from.page, from.node);
  else if (combat) follow(state, null);
  else exitAction(state);
}
function answerPlayCard(state, prompt, value) {
  if (prompt.judged && value === "no") return refuseCard(state, prompt);
  const walk = state.walk;
  const palantirBefore = state.cards.table.includes(CARD.PALANTIR),
    die = walk.die;
  const card = engine.playCard(state, prompt.card, { combat: prompt.combat });
  trail(state, {
    kind: TRAIL.ACTION,
    text: "Jugó «" + card.title + "»",
    answer: "hecho",
    card: prompt.card,
  });
  if (!prompt.combat && walk.die)
    spendCurrentDie(state, "jugó «" + card.title + "»"); // spent first so a card effect on the dice never touches the die that played it
  for (const entry of engine.resolveCardEffects(state, prompt.card, {
    combat: prompt.combat,
    die,
    palantirBefore,
  }))
    trail(state, entry);
  if (prompt.combat) sorcererDraw(state, card);
  const discards = discardAboveHandLimit(state);
  if (prompt.combat) return follow(state, null);
  const played = "El Ojo juega «" + card.title + "»." + discards;
  if (marchByCard(state, prompt.card)) return engine.log(state, played);
  endWalk(state, WALK_RESULT.ACTION, played);
}
function answerStep(state, prompt, value) {
  if (prompt.move && value === "no") return notPossible(state, prompt);
  if (isDrawStep(prompt, state.walk) && value === "no") {
    trail(state, {
      kind: TRAIL.STEP,
      text: prompt.text,
      answer: "no es posible: no hay cartas que robar (regla 25)",
    });
    return doReturn(state);
  }
  trail(state, {
    kind: TRAIL.STEP,
    text: prompt.text,
    answer: value === "no" ? "no es posible" : STEP_DONE,
  });
  if (prompt.move && value !== "no") state.walk.dieUsed = true;
  follow(state, null);
}
function answerRoll(state, prompt, value) {
  trail(state, { kind: TRAIL.STEP, text: prompt.text, answer: value });
  follow(state, value);
}
function answerPriority(state, prompt) {
  trail(state, {
    kind: TRAIL.PRIORITY,
    text: prompt.text,
    items: prompt.items,
    steps: prompt.steps,
    card: prompt.card,
    choice: prompt.choice,
  });
  follow(state, null);
}
// New battle details invalidate every cached combat-card check.
function forgetCombatPlayability(state) {
  state.playable = Object.fromEntries(
    Object.entries(state.playable).filter(([key]) => !key.startsWith("B:")),
  );
}
// `value`: the facts of the battle (ui/battle-form.js) and, for a battle on the map, where the player's army goes instead
// of fighting on (`way`, "" when it fights), its units that will not fit in the Stronghold (`out`) and the nation of the
// Elite the player swaps to go on with an assault (`swap`).
function answerBattleForm(state, prompt, value) {
  const { way = "", out = "", swap = "", ...facts } = value;
  state.battle = facts;
  forgetCombatPlayability(state);
  // the one situational question about the battle itself is asked again in every battle
  if (prompt.round === 1) delete state.situational.siegeEngine;
  trail(state, {
    kind: TRAIL.NOTE,
    text: "Detalles de la batalla registrados",
  });
  if (!mapUsable(state)) return;
  // the battle on the map, now that the player has settled which one it is
  engine.countAttack(state);
  if (swap) swapElite(state, swap);
  if (way) leaveTheField(state, prompt.round, way, out);
  else state.walk.fpStays = true;
}
function swapElite(state, nation) {
  const { map } = state;
  if (!engine.elitesToSwap(state, map).includes(nation))
    throw new Error("no hay ninguna Élite que cambiar de " + nation);
  engine.takeLosses(state, engine.foughtBattle(map).fp, engine.swapOf(nation));
  state.walk.swapped = true;
  engine.log(
    state,
    "Mapa: cambias una Élite de " +
      FP_NATION_NAME[nation] +
      " por un Regular para seguir el asalto.",
  );
}
function leaveTheField(state, round, way, out) {
  if (!engine.waysOut(state.map, round).includes(way))
    throw new Error("tu Ejército no puede ir ahí: " + way);
  engine.leaveBattle(state, way, out);
  trail(state, {
    kind: TRAIL.NOTE,
    text: engine.isKeep(way)
      ? "Tu Ejército se encierra en su Baluarte"
      : "Tu Ejército se retira a " + engine.REGION_NAME(way),
  });
}
// What each prompt type does with the player's answer: (state, prompt, value).
const ANSWER_HANDLERS = {
  [PROMPT.YES_NO]: answerYesNo,
  [PROMPT.CHOICE]: answerChoice,
  [PROMPT.SITUATIONAL]: answerSituational,
  [PROMPT.CONFIRM]: answerConfirm,
  [PROMPT.DIE_CHECK]: answerDieCheck,
  [PROMPT.RING]: answerRing,
  [PROMPT.ACTION]: answerAction,
  [PROMPT.PLAY_CARD]: answerPlayCard,
  [PROMPT.STEP]: answerStep,
  [PROMPT.ROLL]: answerRoll,
  [PROMPT.PRIORITY]: answerPriority,
  [PROMPT.BATTLE_FORM]: answerBattleForm,
  [PROMPT.BLOCKED]: answerBlocked,
};
// The player's answer to the open prompt: apply it, then walk on until the next prompt.
export function answer(state, value) {
  const walk = state.walk;
  if (!walk?.prompt) return;
  const prompt = walk.prompt;
  walk.prompt = null;
  if (Object.hasOwn(ANSWER_HANDLERS, prompt.type))
    ANSWER_HANDLERS[prompt.type](state, prompt, value);
  run(state);
}
