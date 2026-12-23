// The open prompt as HTML: one renderer per prompt type, each giving the body and the answer buttons.
import { emblemSVG } from "../art/emblem.js";
import { FLOW, NODE, NODE_KIND } from "../flow/index.js";
import * as engine from "../game.js";
import { PROMPT, cardById } from "../game.js";
import { battleFormHTML, dieHelpText } from "./battle-form.js";
import { casualtyAnswer, countsCasualties } from "./battle-panel.js";
import { CARD_HALF, cardHTML } from "./card.js";
import { MODAL } from "./constants.js";
import { ANSWER_WORDS, marchHTML, planAnswer, botMapHTML } from "./bot-map.js";
import { ringIcon } from "./dice.js";
import {
  cardListHTML,
  deedHTML,
  deedTitle,
  drawnCard,
  listHelpHTML,
} from "./deeds.js";
import { escapeHTML, formatText } from "./dom.js";
import {
  CARD_CHOICES,
  COMBAT_CHOICES,
  NO_CHOICE,
  NO_COMBAT_CHOICE,
} from "../ref/card-choices.js";
import { mayBlock } from "../ref/fp-table-cards.js";
import { levelNoteHTML } from "./levels.js";
import { howToHTML, plainQuestion } from "./questions.js";
import { state } from "./session.js";

export const NODE_KIND_NAME = {
  [NODE_KIND.ACTION]: "Acción",
  [NODE_KIND.DECISION]: "Decisión",
  [NODE_KIND.FOLLOW_UP]: "Decisión adicional",
  [NODE_KIND.JUMP]: "Salto",
  [NODE_KIND.PRIORITY]: "Lista de prioridades",
  [NODE_KIND.STEP]: "Paso",
  [NODE_KIND.NOTE]: "Nota",
};
// The prompt renderers: each turns the open prompt into {body, answers} (the buttons carry data-ans values).
const YES_NO_BUTTONS =
  '<button class="btn yes" data-ans="yes">Sí</button><button class="btn no" data-ans="no">No</button>';
const doneButton = (answer, words) =>
  '<button class="btn yes" data-ans="' + answer + '">' + words + "</button>";
const DONE_BUTTON = doneButton("done", ANSWER_WORDS.done);
// The first move of an Army die: one Army leaves the second move (rule 9), two use the die; "Mover/Atacar" may attack. A
// card moves its armies one by one. With «Usar el mapa: Responder» and a plan the map is sure of, only the button that says it was carried out.
function actionDoneButtons(prompt, key) {
  if (!prompt.armyMove) return DONE_BUTTON;
  const plan =
    state && engine.mapDecides(state) && !prompt.byHand
      ? engine.surePlan(state, key)
      : null;
  if (plan) return doneButton(...planAnswer(prompt, plan));
  return (
    doneButton("done", ANSWER_WORDS.movedOne) +
    (prompt.oneArmy ? "" : doneButton("movedBoth", ANSWER_WORDS.movedBoth)) +
    (prompt.moveOrAttack ? doneButton("attacked", ANSWER_WORDS.attacked) : "")
  );
}
const orderedListHTML = (items) =>
  items
    ? "<ol>" +
      items.map((item) => "<li>" + formatText(item) + "</li>").join("") +
      "</ol>"
    : "";
// A condition list (ANY/ALL) is a bulleted list, as the diagram draws it; a priority list is numbered.
const conditionListHTML = (items) =>
  "<ul>" +
  items.map((item) => "<li>" + formatText(item) + "</li>").join("") +
  "</ul>";
const stepsHTML = (steps) =>
  steps?.length
    ? '<ol class="steps">' +
      steps.map((step) => "<li>" + formatText(step) + "</li>").join("") +
      "</ol>"
    : "";
// A flowchart box is a statement: ask it as a question, unless the text already is one or introduces a list.
const asQuestion = (text) =>
  text.includes("¿") || text.endsWith(":") ? text : "¿" + text + "?";
const questionHTML = (text) => '<p class="q">' + formatText(text) + "</p>";
// An action or a step the map is sure of: what it says goes first, and how such a thing is done after it, folded.
const planFirst = (walk) =>
  !!state &&
  engine.mapDecides(state) &&
  !walk.prompt?.byHand &&
  !!engine.surePlan(state, boxKey(walk));
// The card that moves the army, and which of its armies it is (walk/answers.js).
function marchWords({ card, done }) {
  const { armies } = engine.cardMarch(card);
  return (
    ", con «" +
    cardById[card].title +
    "»" +
    (armies > 1 ? ": Ejército " + (done + 1) + " de " + armies : "") +
    (done ? ", uno que no se haya movido con ella" : "")
  );
}
// The line above a prompt, as a sentence: the box kind, the page, the die held and whether this is a ring search.
function promptEyebrowHTML(walk, page, kind) {
  return (
    '<div class="eyebrow"><span class="sw" style="background:var(--n' +
    kind +
    ')"></span><span>' +
    (kind === NODE_KIND.START
      ? ""
      : (NODE_KIND_NAME[kind] || "Paso") + " en ") +
    escapeHTML(page.name) +
    (walk.die
      ? ", con el dado de " + escapeHTML(engine.DIE_REQUIREMENT_NAME[walk.die])
      : "") +
    (walk.mode === "ringAny" ? ", en busca de un uso del Anillo Élfico" : "") +
    (walk.armyMoves
      ? ", segundo movimiento de Ejército: no el Ejército que ya se ha movido (regla 9)"
      : "") +
    (walk.march ? escapeHTML(marchWords(walk.march)) : "") +
    "</span></div>"
  );
}
// What the app's copy of the board says about the box (walk/decisions/map-reading.js), for the player to check, or to
// leave to the map from now on. The prepared opening has its own answers (ui/mentor-opening.js).
const LET_THE_MAP = "Que conteste siempre el mapa";
export const letTheMapWords = (prompt) =>
  prompt.map && !state?.mentor?.opening?.on ? LET_THE_MAP : null;
function mapSaysHTML(prompt, [yes, no] = ["Sí", "No"]) {
  const reading = prompt.map;
  if (!reading) return "";
  const letTheMap = letTheMapWords(prompt);
  return (
    '<div class="mapSays" role="note"><p><b>El mapa dice: ' +
    (reading.answer ? yes : no) +
    "</b>, porque " +
    formatText(reading.why) +
    ' <span class="mapSaysCheck">Compruébalo en tu mesa: el mapa solo sabe lo que has apuntado en él.</span></p><p class="mapSaysDo"><button type="button" class="btn small" data-modal="' +
    MODAL.MAP +
    '">Ver el mapa</button>' +
    (letTheMap
      ? '<button type="button" class="btn small" id="mapAnswers">' +
        letTheMap +
        "</button>"
      : "") +
    "</p></div>"
  );
}
function renderYesNoPrompt(prompt, walk, node) {
  const isRing = prompt.bold || (NODE.extra(node).bold && !prompt.sub);
  const plain = plainQuestion(prompt, walk);
  return {
    body:
      (prompt.board
        ? '<div class="eyebrow">Pregunta sobre el tablero</div>'
        : "") +
      '<p class="q">' +
      (isRing ? ringIcon() + " " : "") +
      formatText(plain?.ask || asQuestion(prompt.text)) +
      "</p>" +
      (isRing
        ? '<div class="bold-note">Condición del Anillo Élfico: si se cumple y al Ojo le falta el dado que necesita el paso siguiente, usa un Anillo Élfico (regla 43).</div>'
        : "") +
      (prompt.conditions
        ? conditionListHTML(prompt.items)
        : orderedListHTML(prompt.items)) +
      mapSaysHTML(prompt) +
      (plain ? howToHTML(plain, prompt) : levelNoteHTML(prompt.text)),
    answers: YES_NO_BUTTONS,
  };
}
function renderChoicePrompt(prompt) {
  return {
    body:
      '<div class="eyebrow">Lista de prioridades: decides tú</div><p class="q">' +
      formatText(prompt.text) +
      "</p>" +
      orderedListHTML(prompt.items || []),
    answers: prompt.options
      .map(
        (option) =>
          '<button class="btn" data-ans="' +
          escapeHTML(option.value) +
          '">' +
          escapeHTML(option.label) +
          "</button>",
      )
      .join(""),
  };
}
function renderSituationalPrompt(prompt) {
  return {
    body:
      '<div class="eyebrow">Comprobación del tablero (para una carta de la mano del Ojo)</div><p class="q">' +
      formatText(prompt.text) +
      "</p>" +
      mapSaysHTML(prompt),
    answers: YES_NO_BUTTONS,
  };
}
const PLAYABLE_WORDS = ["Jugable", "No jugable"];
function renderConfirmPrompt(prompt) {
  const combat = prompt.ctx === "combat";
  const [yes, no] = PLAYABLE_WORDS;
  return {
    body:
      '<div class="eyebrow">' +
      (combat
        ? "Comprobación de una Carta de Combate"
        : "Comprobación de una carta") +
      '</div><p class="q">' +
      formatText(
        "¿Es *jugable* ahora esta carta? Todos los párrafos deben poder usarse y tener efecto (regla 21).",
      ) +
      "</p>" +
      (combat
        ? ""
        : '<div class="help">Responde solo por la carta y por lo que ves en el tablero. Del dado no te preocupes: la aplicación ya comprueba que el Ojo tenga uno que sirva para jugarla.</div>') +
      cardHTML(
        cardById[prompt.card],
        combat ? CARD_HALF.COMBAT : CARD_HALF.EVENT,
      ) +
      mapSaysHTML(prompt, PLAYABLE_WORDS),
    answers:
      '<button class="btn yes" data-ans="yes">' +
      yes +
      '</button><button class="btn no" data-ans="no">' +
      no +
      "</button>",
  };
}
function renderDieCheckPrompt(prompt) {
  return {
    body:
      questionHTML(asQuestion(prompt.text)) +
      '<div class="help">Casilla gris: ' +
      escapeHTML(prompt.label) +
      "</div>",
    answers: YES_NO_BUTTONS,
  };
}
function renderRingPrompt(prompt) {
  return {
    body: questionHTML(prompt.text),
    answers:
      '<button class="btn yes" data-ans="yes">Anillo Élfico usado</button><button class="btn no" data-ans="no">No hay Anillo Élfico disponible</button>',
  };
}
// A prompt's help line, when it has one.
const helpHTML = (help) =>
  help ? '<div class="help">' + formatText(help) + "</div>" : "";
// Passing (rulebook: only with fewer unused dice than the opponent), with the count when the app holds the bot's dice.
function passHelpHTML() {
  if (!state?.settings.dice)
    return '<div class="help">Solo puede pasar quien tiene <b>menos</b> dados sin usar que su rival. Cuenta los dados sin usar del Ojo y los tuyos.</div>';
  const left = engine.availableDice(state).length;
  return (
    '<div class="help">Al Ojo le ' +
    (left === 1 ? "queda 1 dado" : "quedan " + left + " dados") +
    " sin usar. Solo puede pasar si a ti te quedan <b>más de " +
    left +
    "</b>. Si te quedan " +
    left +
    " o menos, pulsa «No es posible».</div>"
  );
}
// The key of the box a prompt stands at.
const boxKey = (walk) => walk.page + "." + walk.node;
// The steps that change the board besides the ones the map has a plan for (walk/map-plans.js): the player notes them in
// the Map window.
const BOARD_ACTIONS = new Set(["MU.musterCardA", "BA.removeCas"]);
const OPEN_MAP =
  '<p class="mapNote"><button type="button" class="btn small" data-modal="' +
  MODAL.MAP +
  '">Abrir el mapa</button></p>';
function noteOnMapHTML(walk) {
  const key = boxKey(walk);
  const says = botMapHTML(state, key);
  return state?.map && (engine.hasPlan(key) || BOARD_ACTIONS.has(key))
    ? says + OPEN_MAP
    : says;
}
// What a card does on the map (engine/card-plan.js). The cards that move, hurt or remove figures in a way the app cannot
// tell are the player's to note.
const BOARD_CARDS = new Set([
  "sa005",
  "sa008",
  "sa030",
  "sa035",
  "sa036",
  "sa037",
  "sa038b2",
  "sa048",
]);
function cardOnMapHTML({ card, combat }, walk) {
  if (!state?.map || !engine.mapUsable(state)) return "";
  if (combat) return botMapHTML(state, boxKey(walk));
  const march = marchHTML(state, card);
  if (march && engine.cardMarch(card).alone) return march;
  if (BOARD_CARDS.has(card))
    return (
      '<p class="mapNote mapHint">Hazlo en tu mesa y apunta en el mapa lo que cambie.</p>' +
      OPEN_MAP +
      march
    );
  const key = boxKey(walk);
  const says = botMapHTML(state, key);
  return says + (says && !engine.surePlan(state, key) ? OPEN_MAP : "");
}
// The app has judged the card by itself (walk/playable.js): the player is told so, and may say otherwise.
const JUDGED_NOTE =
  '<p class="mapNote mapHint">La aplicación ha comprobado en el mapa que el Ojo puede jugarla. Si en tu mesa no puede, pulsa «No se puede jugar» y elegirá otra cosa.</p>';
// The player's own cards on the table, as noted in the Map window: rule 19 is the bot's only use of them.
const fpTableCards = () => state?.map?.tableCards?.fp ?? [];
// the noted cards that may keep the bot from acting (the list's protections, and any card typed by its title)
const blockingCards = () => fpTableCards().filter(mayBlock);
const quoted = (titles) => titles.map((title) => "«" + title + "»").join(", ");
function fpTableHTML(prompt, walk) {
  const titles = blockingCards();
  if (!titles.length || !engine.offersNotPossible(prompt, walk)) return "";
  return (
    '<p class="mapNote mapHint">Tienes sobre la mesa ' +
    escapeHTML(quoted(titles)) +
    (titles.length > 1 ? ". Si una de ellas" : ". Si") +
    " impide esta acción, pulsa «No es posible»: el Ojo intentará retirarla (regla 19).</p>"
  );
}
// The bot draws a card and the app has done it: there is nothing to do on the table.
const renderDrawnPrompt = (prompt, walk) => ({
  body:
    '<p class="q">El Ojo: ' +
    formatText(deedTitle(boxKey(walk), prompt.text)) +
    '.</p><p class="mapNote mapHint">La aplicación ya la ha robado de su mazo: tú no tienes que hacer nada. ' +
    escapeHTML(drawnCard(prompt.text).now) +
    '</p><div class="help">' +
    dieHelpText(walk) +
    "</div>",
  answers: '<button class="btn yes" data-ans="done">Continuar</button>',
});
function renderActionPrompt(prompt, walk) {
  if (prompt.auto) return renderDrawnPrompt(prompt, walk);
  const first = planFirst(walk);
  const deed = deedHTML(boxKey(walk), prompt.text, walk, { open: !first });
  return {
    body:
      '<p class="q">El Ojo: ' +
      formatText(deedTitle(boxKey(walk), prompt.text)) +
      "</p>" +
      (first ? noteOnMapHTML(walk) + deed : deed) +
      (prompt.pass ? passHelpHTML() : helpHTML(prompt.help)) +
      (prompt.pass ? "" : '<div class="help">' + dieHelpText(walk) + "</div>") +
      (first ? "" : noteOnMapHTML(walk)) +
      fpTableHTML(prompt, walk),
    answers:
      actionDoneButtons(prompt, boxKey(walk)) +
      (engine.offersNotPossible(prompt, walk)
        ? '<button class="btn no" data-ans="no">No es posible (regla 36)</button>'
        : ""),
  };
}
// What a card leaves the bot to choose and the app has not settled: the page or the rule that decides, with its list
// folded (ref/card-choices.js). One without an entry says rule 16 as it is.
const BY_PAGE =
  "Resuélvela con la página de decisión que corresponda (regla 16).";
const listItems = (key) => {
  const [page, node] = key.split(".");
  return NODE.extra(FLOW[page].nodes[node]).items;
};
function combatChoice(title, plan) {
  if (plan || NO_COMBAT_CHOICE.has(title)) return {};
  return { words: COMBAT_CHOICES[title] ?? BY_PAGE };
}
function cardChoice({ card, combat }, walk) {
  const plan = engine.surePlan(state, boxKey(walk));
  if (combat) return combatChoice(cardById[card].combatTitle, plan);
  if ((plan && !plan.rest) || NO_CHOICE.has(card)) return {};
  const choice = CARD_CHOICES[card];
  if (!choice) return { words: BY_PAGE };
  const marches = !!state && !!marchHTML(state, card);
  const { say, list, after, afterList } = choice;
  return {
    words: [plan ? null : say, marches ? null : after]
      .filter(Boolean)
      .join(" "),
    lists: [plan ? null : list, marches ? null : afterList].filter(Boolean),
  };
}
// How the lists have picked the card, for whoever wants to know.
const whyThisCardHTML = (steps) =>
  steps?.length
    ? '<details class="howto" data-key="steps"><summary>Por qué juega esta</summary>' +
      stepsHTML(steps) +
      "</details>"
    : "";
// The half of the card that is in use; then what the bot moves by itself, or what is left to choose and only after it that
// the player notes it on the map.
function renderPlayCardPrompt(prompt, walk) {
  const { words = "", lists = [] } = cardChoice(prompt, walk);
  const choice =
    (words ? '<div class="help">' + formatText(words) + "</div>" : "") +
    lists.map((key) => cardListHTML(key, listItems(key))).join("");
  const onMap = cardOnMapHTML(prompt, walk);
  const stays =
    engine.staysOnTable(prompt.card) && !prompt.combat
      ? "Se queda sobre la mesa hasta que se descarte."
      : "";
  return {
    body:
      '<p class="q">El Ojo juega una carta' +
      (prompt.combat ? " como Carta de Combate" : "") +
      ":</p>" +
      cardHTML(
        cardById[prompt.card],
        prompt.combat ? CARD_HALF.COMBAT : CARD_HALF.EVENT,
      ) +
      (engine.surePlan(state, boxKey(walk)) ? onMap + choice : choice + onMap) +
      helpHTML(stays) +
      whyThisCardHTML(walk.steps) +
      (prompt.judged ? JUDGED_NOTE : ""),
    answers:
      DONE_BUTTON +
      (prompt.judged
        ? '<button class="btn no" data-ans="no">No se puede jugar</button>'
        : ""),
  };
}
// The casualties of a round, both sides' at once when the battle is on the map: the panel first, and how it is done after.
function renderCasualtiesPrompt(prompt, walk) {
  const key = boxKey(walk);
  // with «Responder» the two rolls have no step of their own (walk/steps.js)
  const rolls = engine.mapDecides(state) && engine.battleOf(state.map);
  return {
    body:
      questionHTML(
        rolls ? "Tirad los dados y quitad las bajas" : "Quitad las bajas",
      ) +
      noteOnMapHTML(walk) +
      deedHTML(key, prompt.text, walk, { open: false }),
    answers: doneButton("done", casualtyAnswer()),
  };
}
function renderStepPrompt(prompt, walk) {
  if (countsCasualties(boxKey(walk)) && state && engine.mapUsable(state))
    return renderCasualtiesPrompt(prompt, walk);
  const first = planFirst(walk);
  const deed = deedHTML(boxKey(walk), prompt.text, walk, { open: !first });
  return {
    body:
      questionHTML(deedTitle(boxKey(walk), prompt.text)) +
      (first ? noteOnMapHTML(walk) + deed : deed) +
      orderedListHTML(prompt.items) +
      helpHTML(prompt.help) +
      (first ? "" : noteOnMapHTML(walk)),
    answers: engine.offersNotPossible(prompt, walk)
      ? DONE_BUTTON +
        '<button class="btn no" data-ans="no">No es posible</button>'
      : first
        ? DONE_BUTTON
        : '<button class="btn yes" data-ans="done">Continuar</button>',
  };
}
// After Not possible: was it a Free Peoples card on the table that blocked it? (Rule 19.) Asked whatever the bot holds.
function renderBlockedPrompt(prompt) {
  const original = prompt.original;
  return {
    body:
      questionHTML(
        "¿No fue posible «" +
          original.text +
          "» porque la bloqueaba una carta de los Pueblos Libres sobre la mesa?",
      ) +
      orderedListHTML(original.items) +
      helpHTML(original.help) +
      (fpTableCards().length
        ? "<p>Tienes apuntadas sobre la mesa: " +
          escapeHTML(quoted(fpTableCards())) +
          ".</p>"
        : "") +
      '<div class="help">En ese caso, el Ojo debe retirar la carta (regla 19): usa un Dado de Acción y descarta una Carta de Evento de Ejército y una carta de Personaje, elegidas con la prioridad de descarte de la página Evento, y esa es su acción. Si el Ojo no puede pagarlo, la acción no es posible.</div>',
    answers:
      engine.FP_PROTECTION_CARDS.map(
        (fpCard) =>
          '<button class="btn" data-ans="' +
          fpCard.key +
          '">Sí: ' +
          escapeHTML(fpCard.title) +
          " (" +
          escapeHTML(fpCard.regions) +
          ")</button>",
      ).join("") + '<button class="btn no" data-ans="no">No</button>',
  };
}
function renderRollPrompt(prompt) {
  return {
    body: questionHTML(prompt.text),
    answers:
      '<button class="btn primary" data-roll-for-me>Tíralo por mí</button>' +
      prompt.options
        .map(
          (option) =>
            '<button class="btn" data-ans="' +
            escapeHTML(option) +
            '">' +
            escapeHTML(option) +
            "</button>",
        )
        .join(""),
  };
}
function renderPriorityPrompt(prompt, walk) {
  const half = walk.page === "BA" ? CARD_HALF.COMBAT : CARD_HALF.EVENT;
  const resolved = prompt.steps || prompt.card;
  const help = resolved ? null : listHelpHTML(boxKey(walk), prompt);
  return {
    body:
      (help ||
        questionHTML(prompt.text) + orderedListHTML(prompt.items || [])) +
      stepsHTML(prompt.steps) +
      (prompt.card
        ? "<div><b>Elegida:</b> " +
          cardHTML(cardById[prompt.card], half) +
          "</div>"
        : "") +
      (prompt.choice
        ? "<p><b>Resultado:</b> " + escapeHTML(prompt.choice) + "</p>"
        : "") +
      (!resolved && !help
        ? '<div class="help">Aplica la lista como una serie de filtros (regla 37) y después continúa.</div>'
        : "") +
      (resolved ? "" : botMapHTML(state, boxKey(walk))),
    answers: '<button class="btn yes" data-ans="ok">Continuar</button>',
  };
}
function renderBattleFormPrompt(prompt) {
  return {
    body: battleFormHTML(prompt),
    answers: '<button class="btn yes" id="bfOk">Empezar la ronda</button>',
  };
}
// One renderer per PROMPT type (test/check.js verifies the two match).
export const PROMPT_RENDERERS = {
  [PROMPT.YES_NO]: renderYesNoPrompt,
  [PROMPT.CHOICE]: renderChoicePrompt,
  [PROMPT.SITUATIONAL]: renderSituationalPrompt,
  [PROMPT.CONFIRM]: renderConfirmPrompt,
  [PROMPT.DIE_CHECK]: renderDieCheckPrompt,
  [PROMPT.RING]: renderRingPrompt,
  [PROMPT.ACTION]: renderActionPrompt,
  [PROMPT.PLAY_CARD]: renderPlayCardPrompt,
  [PROMPT.STEP]: renderStepPrompt,
  [PROMPT.BLOCKED]: renderBlockedPrompt,
  [PROMPT.ROLL]: renderRollPrompt,
  [PROMPT.PRIORITY]: renderPriorityPrompt,
  [PROMPT.BATTLE_FORM]: renderBattleFormPrompt,
};
// The bot's order carries the Eye in its corner (its own ids: the header shows the emblem too).
const SEAL = '<span class="seal">' + emblemSVG("seal") + "</span>";
export function promptHTML(walk) {
  const prompt = walk.prompt,
    page = FLOW[walk.page],
    node = page.nodes[walk.node] || [NODE_KIND.DECISION];
  const kind = prompt.kind || NODE.kind(node) || NODE_KIND.DECISION;
  const renderer = Object.hasOwn(PROMPT_RENDERERS, prompt.type)
    ? PROMPT_RENDERERS[prompt.type]
    : null;
  const { body, answers } = renderer
    ? renderer(prompt, walk, node)
    : { body: "", answers: "" };
  return (
    '<div class="prompt k-' +
    kind +
    '" tabindex="-1" role="group" aria-label="Paso actual">' +
    (kind === NODE_KIND.ACTION ? SEAL : "") +
    promptEyebrowHTML(walk, page, kind) +
    body +
    '<div class="answers">' +
    answers +
    "</div></div>"
  );
}
