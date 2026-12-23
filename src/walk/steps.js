// The orange boxes: steps the app performs itself (dice, cards) or prompts the player to do.
import * as engine from "../engine/index.js";
import { DECK, TRAIL, cardById } from "../engine/index.js";
import { NODE } from "../flow/index.js";
import { drawStep, promptPlayCard } from "./actions.js";
import {
  askBoardQuestion,
  follow,
  setPrompt,
  settleBoardQuestion,
  trail,
} from "./core.js";
import { normalizeText } from "./graph.js";
import { mapDecides, mapStays } from "./map-plans.js";
import {
  FALL_THROUGH,
  PENDING,
  PROMPT,
  STRATEGY_ROLL,
  isLowRoll,
} from "./prompt.js";

// A step the app performed itself: record it and move on.
function continueStep(state, label, why) {
  trail(state, { kind: TRAIL.STEP, text: label, auto: true, why });
  follow(state, null);
}
// A step for the player to do (items: a list shown under the text; move: a movement step that may be impossible).
function promptStep(state, node, text, extra) {
  setPrompt(state, {
    type: PROMPT.STEP,
    text,
    node: state.walk.node,
    ...extra,
  });
}
const stepFacts = (state, label) => ({
  walk: state.walk,
  label,
  cardsOn: state.settings.cards,
  diceOn: state.settings.dice,
  trackerOn: state.settings.tracker,
  wome: state.settings.wome,
});
function recoverDiceStep(state, node, { diceOn, wome, label }) {
  if (!diceOn)
    return promptStep(
      state,
      node,
      "Recupera los Dados de Acción del Ojo" +
        (wome
          ? " (y el dado de facción si hay una facción de la Sombra en juego)"
          : "") +
        ".",
    );
  engine.recoverDice(state);
  continueStep(state, label, "reserva: " + state.dice.pool.length + " dados");
}
function drawTurnCardsStep(state, node, { cardsOn, wome, label }) {
  if (!cardsOn)
    return promptStep(
      state,
      node,
      "Roba una Carta de Evento de Personaje y una de Estrategia para el Ojo" +
        (wome ? ", y una carta de evento de facción" : "") +
        ".",
    );
  engine.drawCard(state, DECK.CHARACTER);
  engine.drawCard(state, DECK.STRATEGY);
  if (wome) engine.drawCard(state, DECK.FACTION);
  continueStep(
    state,
    label,
    "mano: " +
      engine.handCounts(state).total +
      (wome ? " + " + engine.handCounts(state).faction + " de facción" : ""),
  );
}
// "Discard one card": the card the priority list before it chose.
function discardChosenStep(state, node, { walk, cardsOn, label }) {
  if (!cardsOn || !walk.chosen) return FALL_THROUGH;
  const id = walk.chosen;
  engine.discardCard(
    state,
    id,
    ["mano por encima del límite", ...(walk.steps || [])].join("; "),
  );
  walk.chosen = null;
  continueStep(state, label, "descartó «" + cardById[id].title + "»");
}
// The game minimum of 1 Hunt die (rulebook p.20: Fellowship dice were in the Hunt Box at the end of the previous turn),
// asked once per node when the flowchart gives 0 dice; turn 1 has no previous turn. True, false, or PENDING.
const huntPart = (walk, name) => walk.page + "." + walk.node + "." + name;
const HUNT_MINIMUM_QUESTION =
  "¿Sacaron los Pueblos Libres un dado de la Casilla de Búsqueda en la Fase 1?";
function huntMinimumApplies(state) {
  if (state.turn === 1) return false;
  const part = huntPart(state.walk, "huntMinimum");
  if (part in state.walk.parts) return state.walk.parts[part];
  const answer = engine.tookHuntDieBack(state);
  return answer === null
    ? askBoardQuestion(state, part, HUNT_MINIMUM_QUESTION)
    : settleBoardQuestion(state, part, HUNT_MINIMUM_QUESTION, {
        answer,
        why: answer
          ? "el turno pasado moviste la Comunidad"
          : "el turno pasado no moviste la Comunidad",
      });
}
// Place `count` dice (dice on) or tell the player to (dice off); `roll` is the app's hunt allocation roll, if any.
function placeHuntDice(state, node, { diceOn, label }, count, roll, minimum) {
  const notes = [
    roll == null ? "" : "salió " + roll,
    minimum ? "el mínimo del juego" : "",
  ].filter(Boolean);
  if (!diceOn)
    return promptStep(
      state,
      node,
      "Asigna " +
        count +
        (count === 1 ? " dado" : " dados") +
        " a la Casilla de Búsqueda" +
        (notes.length ? " (" + notes.join("; ") + ")" : "") +
        ".",
    );
  if (count) engine.assignHunt(state, count);
  else
    engine.log(
      state,
      "No se coloca ningún dado en la Casilla de Búsqueda antes de la tirada.",
    );
  continueStep(
    state,
    label,
    (roll == null ? "" : "salió " + roll + " → ") +
      count +
      " en la Casilla de Búsqueda" +
      (minimum ? " (el mínimo del juego)" : ""),
  );
}
// The number the difficulty level places instead of the flowchart's (engine/level.js), as a fixed allocation; none is
// the same as the flowchart's 0.
function placeAtLevel(state, node, facts, count) {
  const none = {
    ...facts,
    label: "No asignar dados a la Casilla de Búsqueda",
  };
  if (!count)
    return zeroHuntDiceOrMinimum(state, node, none, null, () =>
      promptStep(state, node, none.label + "."),
    );
  placeHuntDice(
    state,
    node,
    { ...facts, label: diceToHunt(count) },
    facts.trackerOn || facts.diceOn
      ? Math.min(count, engine.huntCap(state))
      : count,
    null,
  );
}
// The flowchart's 0 dice, unless the minimum applies; `offStep` (dice off, nothing placed) is the player's step.
function zeroHuntDiceOrMinimum(state, node, facts, roll, offStep) {
  const minimum = huntMinimumApplies(state);
  if (minimum === PENDING) return minimum;
  if (!minimum && !facts.diceOn && offStep) return offStep();
  placeHuntDice(state, node, facts, minimum ? 1 : 0, roll, minimum);
}
// The app's roll is kept in walk.parts, so a re-run (after the minimum question, or after dice were switched on or off
// mid-walk) never rolls again. With dice off and no roll, the minimum is asked first (it makes the player's roll moot).
function rollHuntAllocationStep(state, node, facts) {
  const { walk, diceOn, label } = facts;
  const rollPart = huntPart(walk, "huntRoll");
  if (diceOn && !(rollPart in walk.parts)) {
    walk.parts[rollPart] = engine.randomBelow(6) + 1;
    engine.log(
      state,
      "Salió " + walk.parts[rollPart] + " para la asignación de Búsqueda.",
    );
  }
  const roll = walk.parts[rollPart];
  if (roll == null)
    return zeroHuntDiceOrMinimum(state, node, facts, null, () =>
      promptStep(state, node, label),
    );
  const count = isLowRoll(roll) ? 0 : 1,
    wanted = engine.huntAtLevel(state, count);
  if (wanted !== count) return placeAtLevel(state, node, facts, wanted);
  if (count) return placeHuntDice(state, node, facts, count, roll);
  return zeroHuntDiceOrMinimum(state, node, facts, roll);
}
const diceToHunt = (count) =>
  "Asigna " +
  count +
  (count === 1 ? " dado" : " dados") +
  " a la Casilla de Búsqueda";
const companionsText = (state) => {
  const count = state.board.fs.companions ?? 0;
  return count + (count === 1 ? " Compañero" : " Compañeros");
};
// The rulebook's maximum when only the player knows how many Companions are left.
const HUNT_CAP_REMINDER =
  "Nunca más dados que Compañeros queden en la Comunidad, aunque siempre se puede colocar al menos 1 (regla 41).";
function huntMaxStep(state, node, facts) {
  const { diceOn, trackerOn, label } = facts;
  if (engine.isEasy(state)) return placeAtLevel(state, node, facts, 0);
  if (!diceOn)
    return promptStep(
      state,
      node,
      trackerOn
        ? diceToHunt(engine.huntCap(state)) +
            ": el máximo, con " +
            companionsText(state) +
            " en la Comunidad."
        : label + " (hasta el número de Compañeros, mínimo 1).",
    );
  const placed = engine.assignHunt(state, engine.huntCap(state));
  continueStep(
    state,
    label,
    placed +
      (placed === 1 ? " dado" : " dados") +
      " (Compañeros: " +
      (state.board.fs.companions ?? 0) +
      ")",
  );
}
// "Assign N dice to the Hunt box": rule 41 may cap the number.
const huntFixedStep = (count) =>
  function huntStep(state, node, facts) {
    const { diceOn, trackerOn, label } = facts;
    const wanted = engine.huntAtLevel(state, count);
    if (wanted !== count) return placeAtLevel(state, node, facts, wanted);
    if (!diceOn) {
      const allowed = trackerOn
        ? Math.min(count, engine.huntCap(state))
        : count;
      return promptStep(
        state,
        node,
        diceToHunt(allowed) +
          (allowed < count
            ? " (el diagrama pide " +
              count +
              ", pero con " +
              companionsText(state) +
              " el máximo es " +
              allowed +
              ": regla 41)"
            : "") +
          ".",
        !trackerOn && count > 1 ? { help: HUNT_CAP_REMINDER } : {},
      );
    }
    const placed = engine.assignHunt(state, count);
    continueStep(
      state,
      label,
      placed < count
        ? "limitado a " + placed + " (regla 41: " + companionsText(state) + ")"
        : undefined,
    );
  };
function huntNoneStep(state, node, facts) {
  const wanted = engine.huntAtLevel(state, 0);
  if (wanted) return placeAtLevel(state, node, facts, wanted);
  return zeroHuntDiceOrMinimum(state, node, facts, null, () => FALL_THROUGH);
}
function rollRemainingStep(state, node, { diceOn, label }) {
  if (!diceOn)
    return promptStep(
      state,
      node,
      "Tira los Dados de Acción restantes del Ojo. Pon cada Ojo en la Casilla de Búsqueda.",
    );
  const faces = engine.rollRemaining(state);
  continueStep(state, label, faces.join(", "));
}
// "Roll a die" at the start of the game: 1-3 corruption, 4-6 military.
function strategyRollStep(state, node, { diceOn }) {
  if (!diceOn)
    return setPrompt(state, {
      type: PROMPT.ROLL,
      text: "Tira un dado: 1-3 estrategia de Corrupción, 4-6 estrategia Militar.",
      node: state.walk.node,
      options: [STRATEGY_ROLL.LOW, STRATEGY_ROLL.HIGH],
    });
  const roll = engine.randomBelow(6) + 1;
  engine.log(state, "Tirada de estrategia: " + roll + ".");
  trail(state, {
    kind: TRAIL.STEP,
    text: "Tirar un dado",
    auto: true,
    why: "salió " + roll,
  });
  follow(state, isLowRoll(roll) ? STRATEGY_ROLL.LOW : STRATEGY_ROLL.HIGH);
}
// The Witch-king's Sorcerer ability, when the bot's cards are on the table: the player draws for it.
const SORCERER_REMINDER =
  "Hechicero: si el Rey Brujo participa en la batalla, roba después una Carta de Evento para el Ojo del mazo del mismo tipo que la carta jugada (Personaje o Estrategia). No se aplica a una carta de Llamada a la Batalla.";
function playCombatCardStep(state, node, { walk, cardsOn, trackerOn, label }) {
  if (!cardsOn)
    return walk.battleRound === 1 &&
      (!trackerOn || engine.minionInPlay(state, "witchKing"))
      ? promptStep(state, node, label, { help: SORCERER_REMINDER })
      : FALL_THROUGH;
  if (walk.chosen)
    return promptPlayCard(
      state,
      node,
      walk.chosen,
      "Jugar la Carta de Combate",
      {
        combat: true,
      },
    );
  continueStep(state, label, "no hay ninguna carta que jugar");
}
// The battle steps settled by the battle on the map (engine/battle-map.js) with «Usar el mapa: Responder»: the rearguard,
// told as the round starts (ui/battle-form.js), the Elite of an assault when there is none to swap or the player already
// has (walk/answers.js), and the two rolls, whose dice are told with the casualties (ui/battle-panel.js). Anything else is
// still the player's step.
const battleOnMap = (state) =>
  mapDecides(state) ? engine.foughtBattle(state.map) : null;
function rearGuardStep(state, node, { label }) {
  const behind = battleOnMap(state) && engine.rearGuard(state, state.map);
  if (!behind) return FALL_THROUGH;
  continueStep(
    state,
    label,
    Object.keys(behind).length
      ? "apartada al empezar la ronda"
      : "según el mapa, todas las unidades de quien ataca son de Naciones En Guerra: no hay nada que apartar",
  );
}
function downgradeStep(state, node, { walk, label }) {
  const battle = battleOnMap(state);
  if (!battle) return FALL_THROUGH;
  const { shadow, fp, shadowAttacks } = battle;
  if (!engine.isKeep(shadowAttacks ? fp : shadow))
    return continueStep(
      state,
      label,
      "según el mapa, no es un asalto a un Baluarte: no hay Élite que reducir",
    );
  if (!walk.swapped) return FALL_THROUGH;
  continueStep(state, label, "ya has cambiado una Élite tuya por un Regular");
}
const rollWithCasualties = (state, node, { label }) => {
  if (!mapDecides(state) || !engine.battleOf(state.map)) return FALL_THROUGH;
  continueStep(
    state,
    label,
    "los dados de cada bando están en el paso de las bajas",
  );
};
// The step boxes the app can perform itself, keyed by page and node id. A handler returns FALL_THROUGH to leave the box
// to the generic prompt.
const STEP_HANDLERS = {
  "C14.rec": recoverDiceStep,
  "M14.rec": recoverDiceStep,
  "C14.draw": drawTurnCardsStep,
  "M14.draw": drawTurnCardsStep,
  "C14.discOne14": discardChosenStep,
  "C14.discOne18": discardChosenStep,
  "M14.discOne": discardChosenStep,
  "C14.discOneF": discardChosenStep,
  "M14.discOneF": discardChosenStep,
  "C14.rollHunt": rollHuntAllocationStep,
  "C14.huntMax": huntMaxStep,
  "M14.huntMax": huntMaxStep,
  "C14.hunt1a": huntFixedStep(1),
  "C14.hunt1b": huntFixedStep(1),
  "M14.hunt1": huntFixedStep(1),
  "C14.hunt2a": huntFixedStep(2),
  "C14.hunt2b": huntFixedStep(2),
  "M14.hunt2": huntFixedStep(2),
  "M14.hunt0": huntNoneStep,
  "C14.rollRest": rollRemainingStep,
  "M14.rollRest": rollRemainingStep,
  "C14.sogRoll": strategyRollStep,
  "M14.sogRoll": strategyRollStep,
  "BA.playCard": playCombatCardStep,
  "BA.rearGuard": rearGuardStep,
  "BA.downgrade": downgradeStep,
  "BA.rollDice": rollWithCasualties,
  "BA.reroll": rollWithCasualties,
  "FA.drawT": drawStep,
  "EV.drawPrefT": drawStep,
};
function promptGenericStep(state, node, label) {
  promptStep(state, node, label, {
    items: NODE.extra(node).items,
    move: label.startsWith("Mover"),
  });
}
export function handleStep(state, node) {
  const walk = state.walk,
    key = walk.page + "." + walk.node,
    label = normalizeText(NODE.text(node));
  const handler = STEP_HANDLERS[key];
  if (handler) {
    const result = handler(state, node, stepFacts(state, label));
    if (result !== FALL_THROUGH) return result;
  }
  // the map is sure that the figures cannot go, or that they are where they should be: the die is not used
  const stays = mapStays(state, key);
  if (!stays) return promptGenericStep(state, node, label);
  trail(state, { kind: TRAIL.SKIP, text: label, why: stays });
  follow(state, null);
}
