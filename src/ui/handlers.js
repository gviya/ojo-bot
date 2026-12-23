// What the controls do: answers, die taps, phase buttons and table cards.
import * as debug from "../debug.js";
import { mentorAct, mentorOn, scripted } from "../mentor/index.js";
import * as engine from "../game.js";
import {
  DIE_KIND,
  DIE_STATE,
  PHASE,
  SIDE,
  YES_NO_PROMPTS,
  cardById,
} from "../game.js";
import { act } from "./actions.js";
import { ask, openModal } from "./ask.js";
import { MAP_FORM, MODAL } from "./constants.js";
import { find } from "./dom.js";
import { giveAnswer } from "./bot-map.js";
import {
  PHASE_ACTION,
  playerAttacks,
  turnAct,
  victoryCheckText,
} from "./next-step.js";
import { waitsForDie } from "./player-turn.js";
import { render } from "./render.js";
import { setShownCard, shownCard, state } from "./session.js";
import { rememberOptions } from "./storage.js";

// «Tíralo por mí»: the app rolls the bot's die and answers with the range it falls in ("1-3", "4-6").
const DIE_SIDES = 6;
export function onRollForMe() {
  const prompt = state.walk?.prompt;
  if (prompt?.type !== engine.PROMPT.ROLL) return;
  const roll = engine.randomBelow(DIE_SIDES) + 1;
  const option = prompt.options.find((range) => {
    const [lo, hi = lo] = String(range).split("-").map(Number);
    return roll >= lo && roll <= hi;
  });
  if (option) onAnswer(option, roll);
}
export function onAnswer(answer, rolled) {
  const walk = state.walk,
    prompt = walk?.prompt;
  if (!prompt) return;
  act(
    () => {
      let value = answer;
      if (YES_NO_PROMPTS.includes(prompt.type)) value = answer === "yes";
      const change = () => {
        if (rolled)
          engine.log(
            state,
            "La aplicación tira el dado del Ojo: " + rolled + ".",
          );
        giveAnswer(state, value);
        goOn();
      };
      scripted(state, change, { answer: value });
    },
    {
      action: "answer",
      prompt: prompt.type,
      page: walk.page,
      node: walk.node,
      text: prompt.text ? String(prompt.text).slice(0, 80) : undefined,
      card: prompt.card,
      value: answer,
    },
  );
}
// A tracker field's value: checkboxes give a boolean, numeric fields a number, the rest their text.
export function trackerValue(el) {
  if (el.type === "checkbox") return el.checked;
  return el.dataset.num ? +el.value : el.value;
}
// The player marks an available die as used by hand (the [data-spend] buttons in the dice row).
export function spendDieClick(index) {
  const die = state.dice.pool[index];
  if (die?.status !== DIE_STATE.AVAIL) return;
  ask({
    title: "¿Marcar este dado como usado?",
    text:
      "El dado de " +
      (die.kind === DIE_KIND.FACTION ? "facción: " : "") +
      engine.faceName(die.face) +
      " quedará marcado como usado para el resto del turno. Deshacer lo revierte.",
    buttons: [
      { v: "ok", label: "Marcar como usado", primary: true },
      { v: "no", label: "Cancelar" },
    ],
    onPick: (choice) => {
      if (choice !== "ok") return;
      act(
        () => {
          const dieNow = state.dice.pool[index];
          if (dieNow?.status === DIE_STATE.AVAIL)
            engine.spendDie(state, dieNow, "marcado por ti");
        },
        { action: "spendDie", index, face: die.face },
      );
    },
  });
}
// The mentor explains Phases 2 to 4 one by one; without it, one press walks them all.
function goOn() {
  if (!mentorOn(state)) engine.goOn(state);
}
// The bot is next because the player's action is over: it has cost a die, or they have passed. The mentor counts the dice
// on its own (mentor/state.js), and without a count there is nothing to say.
function playerActed(passed) {
  if (mentorOn(state) || engine.sideToAct(state) !== SIDE.FP) return;
  engine.fpActed(state, { passed });
  engine.log(
    state,
    passed
      ? "Pasas."
      : "Has actuado. Dados que te quedan: " +
          engine.turnsNow(state).dice +
          ".",
  );
}
// What each start-point button does.
function startFrom(id) {
  const finishedBefore = state.walk?.done ? state.walk : null;
  if (id === PHASE_ACTION.ABANDON) {
    engine.abandonWalk(state);
    engine.log(state, "Decisión del Ojo cancelada.");
    return;
  }
  if (id === PHASE_ACTION.NEXT_TURN) {
    engine.nextTurn(state);
    return;
  }
  if (id === PHASE.P6) {
    state.phase = PHASE.P6;
    engine.abandonWalk(state);
    engine.log(state, "Fase 6: " + victoryCheckText());
    return;
  }
  if (id === PHASE_ACTION.BATTLE_1) {
    engine.startBattle(state, 1);
    engine.afterWalk(state, finishedBefore);
    return;
  }
  if (id === PHASE_ACTION.BATTLE_2) {
    engine.startBattle(state, 2);
    engine.afterWalk(state, finishedBefore);
    return;
  }
  if (id === PHASE_ACTION.BATTLE_END) {
    engine.stopBattle(
      state,
      playerAttacks()
        ? "Dejas de atacar: la batalla ha terminado."
        : "La batalla ha terminado.",
    );
    return;
  }
  const passed = id === PHASE_ACTION.PASS;
  if (passed || id === PHASE.P5) playerActed(passed);
  engine.startPhase(state, passed ? PHASE.P5 : id);
  engine.afterWalk(state, finishedBefore);
  goOn();
}
// Opening Jump changes nothing in the game, so it is not an Undo step (and act's re-render would replace its opener).
export function onPhase(id) {
  if (engine.gameOver(state)) return;
  if (id === PHASE_ACTION.JUMP_TO) {
    openModal(MODAL.JUMP);
    return;
  }
  act(() => scripted(state, () => startFrom(id), { phase: id }), {
    action: "phase",
    id,
  });
}
// What the player has done in their turn, or a count put right (ui/next-step.js).
const KEEPS_DICE = new Set(["faces", "roll", "count"]);
export function onTurn(deed, value) {
  act(() => turnAct(deed, value), { action: "turn", what: deed, value });
  // the next game keeps the player's dice the same way
  if (KEEPS_DICE.has(deed)) rememberOptions({ fpDice: state.settings.fpDice });
  // what a battle fought on the table has cost goes on the map
  if (deed === "fought" && engine.mapUsable(state))
    openModal(MODAL.MAP, { form: MAP_FORM.LOSS });
}
// The player's own action, noted in the Map window, may end there: whether it is their turn and nothing is open, and the
// end of it, as the card's own button does.
export const mayEndAction = () =>
  !!state &&
  !engine.gameOver(state) &&
  !mentorOn(state) &&
  !state.battleOpen &&
  !(state.walk && !state.walk.done) &&
  engine.sideToAct(state) === SIDE.FP &&
  !waitsForDie(engine.turnsNow(state));
export function endAction() {
  if (engine.botDice(state)) onPhase(PHASE.P5);
  else onTurn("done");
}
// A press on what the walkthrough says about the map (walk/carry-out.js). The map may settle the open question after it.
export function onBotMap(data) {
  act(() => engine.pressOnMap(state, data), {
    action: "map",
    what: data.bot,
  });
  if (data.bot === "saruman")
    rememberOptions({ sarumanLead: state.map.sarumanLead });
  askAgain();
}
// «Atacar» in the Map window: the battle picked on the board, and then the Battle page, as the «Batalla» button does.
export function startBattleOnMap(battle) {
  if (engine.gameOver(state)) return;
  const begin = () => {
    engine.pressOnMap(state, { bot: "battle", battle });
    startFrom(PHASE_ACTION.BATTLE_1);
  };
  act(() => scripted(state, begin, { phase: PHASE_ACTION.BATTLE_1 }), {
    action: "phase",
    id: PHASE_ACTION.BATTLE_1,
  });
}
// The map has changed while the bot's walk waits for an answer: the question is asked again, for the map may answer it
// now. Tried on a copy first, so that a question that stays the same leaves no step to undo.
export function askAgain() {
  const walkOf = (game) => JSON.stringify(game.walk);
  if (!state?.walk?.prompt) return;
  const trial = JSON.parse(JSON.stringify(state));
  questionAgain(trial);
  if (walkOf(trial) === walkOf(state)) return;
  act(() => scripted(state, () => questionAgain(state)), {
    action: "askAgain",
  });
}
function questionAgain(game) {
  engine.askAgain(game);
  engine.afterWalk(game);
  if (!mentorOn(game)) engine.goOn(game);
}
// «Que conteste siempre el mapa», next to what it says about a question (ui/prompts.js): the option «Usar el mapa:
// Responder», for this question too and in one step to undo.
export function onMapAnswers() {
  const leave = () => {
    state.settings.map = engine.MAP_MODE.AUTO;
    engine.log(
      state,
      "Desde ahora, lo que el mapa sabe seguro lo contesta la aplicación. Se cambia en «Opciones», en «Usar el mapa».",
    );
    questionAgain(state);
  };
  act(() => scripted(state, leave), { action: "mapAnswers" });
}
export function onMentor(action, value, keepFocus = false) {
  act(() => mentorAct(state, action, value, { giveAnswer }), {
    action: "mentor",
    what: action,
    value,
  });
  if (!keepFocus) find("#mentorTitle")?.focus();
}
export function onCard(action, id) {
  if (action === "discard") {
    const card = cardById[id];
    ask({
      title: "¿Descartar «" + card.title + "»?",
      text: "Hazlo cuando el propio texto de la carta diga que debe descartarse, o cuando una acción de los Pueblos Libres la descarte. Va a la pila de descarte.",
      buttons: [
        { v: "ok", label: "Descartar", primary: true },
        { v: "no", label: "Cancelar" },
      ],
      onPick: (choice) => {
        if (choice !== "ok") return;
        act(
          () => {
            engine.discardCard(state, id, "descartada de la mesa");
            if (shownCard === id) setShownCard(null);
          },
          { action: "discardTable", card: id },
        );
      },
    });
    return;
  }
  setShownCard(action === "show" ? id : null);
  debug.action(
    { action: "tableCard", show: action === "show", card: id },
    state,
  );
  render();
}
