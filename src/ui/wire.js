// Wiring: the handlers of the game screen's controls, attached after every render.
import * as engine from "../game.js";
import { DEFAULT_STEP_LIMIT, PROMPT, STEP_LIMITS } from "../game.js";
import { act, undo } from "./actions.js";
import { askNewGame, openModal } from "./ask.js";
import { readBattleForm } from "./battle-form.js";
import { tieDie } from "./battle-panel.js";
import { MODAL } from "./constants.js";
import { find, onClickEach } from "./dom.js";
import {
  onAnswer,
  onRollForMe,
  onCard,
  onMentor,
  onPhase,
  onMapAnswers,
  onBotMap,
  onTurn,
  spendDieClick,
  trackerValue,
} from "./handlers.js";
import {
  casualtyDraft,
  setBattleDraft,
  setCasualtyDraft,
  setDiceDraft,
  state,
} from "./session.js";
import { toldDice } from "./player-turn.js";
import { render } from "./render.js";
import { boardValue, fellowshipDeclared, trackerChange } from "./tracker.js";

// The second click of a double-click lands on whatever the first one rendered (the next prompt's button), so the
// controls that move the game on ignore it (a modal the first click opened drops it itself, modals/framework.js). A
// keyboard press is a click with detail 0.
const isRepeatClick = (event) => event?.detail > 1;
function wireHeader() {
  find("#undoBtn").onclick = undo;
  const newGameBtn = find("#newGameBtn");
  if (newGameBtn) newGameBtn.onclick = askNewGame;
  onClickEach("[data-new-game]", askNewGame);
  wireLookMenu();
}
// The header's Consult menu: its button shows and hides the list; Escape, the focus leaving it (a press elsewhere) or
// choosing an entry (the dialog takes the focus) closes it; Escape gives the focus back to the button.
function wireLookMenu() {
  const button = find("#lookBtn");
  const menu = find("#lookMenu");
  const group = find(".toolGroup.look");
  if (!button || !menu || !group) return;
  const show = (open) => {
    menu.hidden = !open;
    button.setAttribute("aria-expanded", String(open));
  };
  button.onclick = () => {
    show(menu.hidden);
    if (!menu.hidden) menu.querySelector("button")?.focus();
  };
  menu.onkeydown = (event) => {
    if (event.key !== "Escape") return;
    event.stopPropagation();
    show(false);
    button.focus();
  };
  group.onfocusout = (event) => {
    if (!group.contains(event.relatedTarget)) show(false);
  };
}
// Where a button opens its modal: the diagram the walk is on, or a part of the Map window (a region, a form, a tab).
// `mine`: for the player's own action, which the map then guides.
function modalArg({ modal, region, form, tab, to, mine }) {
  if (modal === MODAL.FLOW) return { current: true };
  return region || form || tab || mine
    ? { region, form, tab, to, mine }
    : undefined;
}
function wireModalButtons() {
  onClickEach("[data-modal]", (button) =>
    openModal(button.dataset.modal, modalArg(button.dataset)),
  );
  onClickEach("[data-helper]", (button) =>
    openModal(MODAL.HELPER, button.dataset.helper),
  );
}
function wirePhaseButtons() {
  onClickEach("[data-phase]", (button, event) => {
    if (!isRepeatClick(event)) onPhase(button.dataset.phase);
  });
}
// Press a button with its `own` value or, when it names a list (data-from), with the one chosen there: until something is,
// the list takes the focus and nothing else happens.
function pressWith(button, own, press) {
  const { from } = button.dataset;
  const list = from && find("#" + from);
  if (list && !list.value) list.focus();
  else press(list ? list.value : own);
}
// The player's own turn (ui/next-step.js, ui/fellowship.js).
function wireTurn() {
  onClickEach("[data-turn]", (button, event) => {
    if (isRepeatClick(event)) return;
    const { turn, d } = button.dataset;
    pressWith(button, d, (value) => onTurn(turn, value));
  });
}
// The dice the player tells the app, before they are in the game (ui/player-turn.js).
function wireDiceTelling() {
  onClickEach("[data-dice-edit]", () => {
    setDiceDraft(toldDice());
    render();
    find("#h-dice")?.focus();
  });
  onClickEach("[data-fp-die]", ({ dataset: { fpDie: face, d } }) => {
    const told = toldDice();
    const total = Object.values(told).reduce((sum, count) => sum + count, 0);
    const by = Number(d);
    if (told[face] + by < 0 || total + by > engine.MAX_FP_DICE) return;
    setDiceDraft({ ...told, [face]: told[face] + by });
    render();
  });
}
function wireAnswerButtons() {
  onClickEach("[data-ans]", (button, event) => {
    if (!isRepeatClick(event)) onAnswer(button.dataset.ans);
  });
}
// The start of a battle round: its Nazgûl stepper, the draft that keeps its answers across a re-render, and the buttons
// that begin the round or take the player's army out of it.
function wireBattleForm() {
  const battleFormOk = find("#bfOk");
  if (!battleFormOk) return;
  const begin = (event, way) => {
    if (isRepeatClick(event)) return;
    const form = { ...readBattleForm(), ...way };
    act(
      () => {
        engine.answer(state, form);
        engine.afterWalk(state);
        setBattleDraft(null);
      },
      { action: "answer", prompt: PROMPT.BATTLE_FORM, value: form },
    );
  };
  battleFormOk.onclick = (event) => begin(event);
  onClickEach("[data-way]", (button, event) =>
    begin(event, { way: button.dataset.way }),
  );
  document
    .querySelectorAll(".bform input, #bf-out, #bf-swap")
    .forEach((input) => {
      input.onchange = () => setBattleDraft(readBattleForm());
    });
  onClickEach("[data-bs]", (button) => {
    const input = find("#bf-nazLead");
    const value = Math.max(
      0,
      Math.min(STEP_LIMITS.nazgul[1], (+input.value || 0) + +button.dataset.d),
    );
    input.value = value;
    find("#bf-nazLead-n").textContent = value;
    setBattleDraft(readBattleForm());
  });
}
function wireDiceSpend() {
  onClickEach("[data-spend]", (button) => spendDieClick(+button.dataset.spend));
}
// The bot's own moves and musters noted on the map from its prompt (walk/carry-out.js).
function wireBotMap() {
  onClickEach("[data-bot-map]", (button) =>
    onBotMap({ ...button.dataset, bot: button.dataset.botMap }),
  );
  onClickEach("#mapAnswers", onMapAnswers);
}
// The battle being fought, picked from the board's possible ones (walk/carry-out.js).
function wireRollForMe() {
  onClickEach("[data-roll-for-me]", (button, event) => {
    if (!isRepeatClick(event)) onRollForMe();
  });
}
function wireBattlePick() {
  const select = find("[data-bot-battle]");
  if (select)
    select.onchange = () => onBotMap({ bot: "battle", battle: select.value });
}
// The casualties of a round (ui/battle-panel.js): the hits the player counts for each side, how they are taken, and the
// army that fought when the battle is not on the map. The first hit rolls the die for the bot's ties (rule 3).
const MAX_HITS = 20;
function wireCasualties() {
  const count = (change) => {
    setCasualtyDraft({ ...casualtyDraft, ...change });
    render();
  };
  onClickEach("[data-battle-hits]", (button) => {
    const side = button.dataset.battleHits;
    const hits = casualtyDraft.hits[side] + Number(button.dataset.d);
    count({
      hits: {
        ...casualtyDraft.hits,
        [side]: Math.max(0, Math.min(MAX_HITS, hits)),
      },
      way: { ...casualtyDraft.way, [side]: "" },
      die: casualtyDraft.die ?? tieDie(),
    });
  });
  document.querySelectorAll("[data-battle-loss]").forEach((select) => {
    select.onchange = () =>
      count({
        way: {
          ...casualtyDraft.way,
          [select.dataset.battleLoss]: select.value,
        },
      });
  });
  const army = find("[data-bot-army]");
  if (army) army.onchange = () => count({ place: army.value });
}
function wireTableCards() {
  onClickEach("[data-card]", (button) =>
    onCard(button.dataset.card, button.dataset.id),
  );
}
function wireTracker() {
  document.querySelectorAll(".tracker [data-t]").forEach((el) => {
    el.onchange = () => trackerChange(el.dataset.t, trackerValue(el));
  });
  const declaredBtn = find("#t-fs-declared");
  // once the last card it may discard is gone the button is too, so focus goes to the tracker heading, not the page
  if (declaredBtn)
    declaredBtn.onclick = () =>
      fellowshipDeclared(() =>
        (find("#t-fs-declared") || find("#h-track"))?.focus(),
      );
}
// The tracker's numbers: its own steppers, and the ones beside the Hunt tile (ui/fellowship.js).
function wireSteppers() {
  onClickEach("[data-step], [data-turn-step]", (button) => {
    const path = button.dataset.step ?? button.dataset.turnStep;
    const limits = STEP_LIMITS[path] || DEFAULT_STEP_LIMIT;
    trackerChange(
      path,
      Math.min(
        limits[1],
        Math.max(limits[0], boardValue(path) + +button.dataset.d),
      ),
    );
  });
}
function wireMentor() {
  onClickEach("[data-mentor]", (button, event) => {
    if (isRepeatClick(event)) return;
    const { mentor, v } = button.dataset;
    pressWith(button, v, (value) => onMentor(mentor, value));
  });
  onClickEach("[data-mentor-die]", (button) =>
    onMentor("die", button.dataset.mentorDie + "." + button.dataset.d, true),
  );
  onClickEach("[data-mentor-damage]", (button) =>
    onMentor("damage", button.dataset.d, true),
  );
  document.querySelectorAll("[data-mentor-check]").forEach((input) => {
    input.onchange = () =>
      onMentor(input.dataset.mentorCheck, input.dataset.v, true);
  });
  document.querySelectorAll("[data-mentor-place]").forEach((select) => {
    select.onchange = () =>
      onMentor("place", select.dataset.mentorPlace + "." + select.value, true);
  });
}
function wireForgetChecks() {
  const resetBtn = find("[data-t-reset]");
  if (resetBtn)
    resetBtn.onclick = () =>
      act(
        () => {
          state.situational = {};
          state.playable = {};
        },
        { action: "forgetCardChecks" },
      );
}
export function wire() {
  wireBotMap();
  wireCasualties();
  wireBattlePick();
  wireRollForMe();
  wireHeader();
  wireModalButtons();
  wirePhaseButtons();
  wireTurn();
  wireDiceTelling();
  wireAnswerButtons();
  wireBattleForm();
  wireDiceSpend();
  wireTableCards();
  wireTracker();
  wireSteppers();
  wireMentor();
  wireForgetChecks();
}
