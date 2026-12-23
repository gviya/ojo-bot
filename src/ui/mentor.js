// The mentor panel of the learning game, over the walkthrough: a lesson, a new idea, the player's turn (dice and advice;
// the guided action is in mentor-task.js) or what the bot has just done and why. mentor/ decides; this only draws.
import * as mentor from "../mentor/index.js";
import { FP_FACE_NAME, MENTOR, SIDE, WAITS } from "../mentor/index.js";
import * as engine from "../game.js";
import { PHASE, WALK_RESULT } from "../game.js";
import { battleWaits } from "./battle-panel.js";
import { escapeHTML, formatText } from "./dom.js";
import { fellowshipPhaseHTML } from "./fellowship.js";
import {
  actionsHTML,
  adviceHTML,
  afterBattleHTML,
  button,
  cardHTML,
  countText,
  listHTML,
  noteHTML,
  outcomeHTML,
  botDoneButton,
  sourceHTML,
} from "./mentor-parts.js";
import {
  companyCardHTML,
  guideCardHTML,
  guideRowHTML,
} from "./mentor-company.js";
import {
  openingEndHTML,
  openingHintHTML,
  openingStepHTML,
} from "./mentor-opening.js";
import { taskHTML } from "./mentor-task.js";
import { mainPhaseButtonHTML } from "./next-step.js";
import { faceIcon } from "./player-turn.js";
import { letTheMapWords } from "./prompts.js";
import { state } from "./session.js";
import { attacked } from "./trail.js";
import { numberRowHTML } from "./widgets.js";

// Lessons and ideas.
const LESSON_PLACE = {
  [PHASE.SETUP]: "Preparación de la partida",
  battle: "Batalla",
};
// Groups whose last lesson leads to something else of the mentor's instead of to a phase button.
const endsInMentor = (group) => group === PHASE.P5 || group === "battle";
function lessonButtons({ group, index, count, full }) {
  const last = index === count - 1;
  if (!last)
    return [
      index > 0 && button("back", "Atrás", { cls: "ghost" }),
      button("next", "Hecho, siguiente", { cls: "primary" }),
      button("skip", "Saltar estas explicaciones", { cls: "ghost" }),
    ];
  return [
    index > 0 && button("back", "Atrás", { cls: "ghost" }),
    endsInMentor(group)
      ? full && button("next", "Entendido", { cls: "primary" })
      : mainPhaseButtonHTML(),
  ];
}
function lessonHTML(current) {
  const { group, index, count, lesson } = current;
  return cardHTML(
    lesson.title,
    (LESSON_PLACE[group] || engine.PHASE_LABEL[group]) +
      (count > 1 ? ", paso " + (index + 1) + " de " + count : ""),
    adviceHTML(lesson) +
      (current.prepared ? "" : momentHTML(current)) +
      actionsHTML(...lessonButtons(current)),
  );
}
// What a lesson adds from the state of this game.
function momentHTML({ group, index, count }) {
  if (group === PHASE.P2)
    return (
      (index === 0 ? declareHTML() : "") +
      (index === count - 1 ? guideRowHTML(mentor.mentorMemory(state)) : "")
    );
  if (group === PHASE.P6) return mordorIdleHTML();
  if (group === "battle") return nextRoundHTML();
  return "";
}
// Declaring and entering Mordor: with the map the player says the region; without it, that it is a place of theirs.
function declareHTML() {
  const { fs } = state.board;
  const advice = noteHTML(
    "now",
    "En esta partida:",
    mentor.fellowshipAdvice(state),
  );
  if (fs.mordor) return advice;
  if (engine.mapUsable(state)) return advice + fellowshipPhaseHTML();
  // a revealed Fellowship cannot be declared, but enters Mordor from Morannon or Minas Morgul all the same (p. 43)
  const mayDeclare = !fs.revealed && !engine.declaredNow(state);
  return (
    advice +
    actionsHTML(
      mayDeclare &&
        button("declared", "He declarado en una Ciudad o un Baluarte mío"),
      button(
        "enterMordor",
        "Estoy en Morannon o Minas Morgul: entro en Mordor",
      ),
    ) +
    (mayDeclare && engine.declarationMatters(state)
      ? '<p class="notice">Si declaras, pulsa también «Declarada» en el Seguimiento: puede descartar una carta que el Ojo tiene sobre la mesa.</p>'
      : "")
  );
}
function mordorIdleHTML() {
  if (!state.board.fs.mordor || mentor.mentorMemory(state).fellowshipActed)
    return "";
  return (
    noteHTML(
      "careful",
      "Ojo:",
      "Este turno no has intentado avanzar ni ocultarte en Mordor. Suma 1 de Corrupción.",
    ) + actionsHTML(button("mordorIdle", "Sumar 1 de Corrupción"))
  );
}
// Between two rounds of a battle: another one, or the end of it (a retreat, or an attacker who stops).
const nextRoundHTML = () =>
  state.walk.done
    ? actionsHTML(
        mainPhaseButtonHTML(),
        button("battleOver", "La batalla ha terminado"),
      )
    : "";
const conceptHTML = (concept) =>
  cardHTML(
    concept.title,
    "Algo nuevo",
    adviceHTML(concept) +
      actionsHTML(
        button("told", "Entendido", { value: concept.id, cls: "primary" }),
      ),
  );

// The player's turn.
// What each side has left to act with: the player's dice as they look on the table, and how many the bot has.
function diceLineHTML(memory) {
  const botDice = engine.botDice(state);
  return (
    '<div class="mentorDice"><p><b>Tus dados:</b></p><ul role="list">' +
    (Object.entries(memory.dice)
      .filter(([, left]) => left)
      .map(
        ([face, left]) =>
          "<li>" +
          faceIcon(face).repeat(left) +
          "<span>" +
          (left > 1 ? left + " × " : "") +
          FP_FACE_NAME[face] +
          "</span></li>",
      )
      .join("") || "<li>ninguno</li>") +
    "</ul>" +
    button("diceAgain", "Corregir", { cls: "small ghost" }) +
    '<p class="notice">Al Ojo ' +
    (botDice === 1 ? "le queda" : "le quedan") +
    " " +
    countText(botDice, "dado", "dados") +
    ".</p></div>"
  );
}
const diceEntryHTML = (memory) =>
  cardHTML(
    "¿Qué te ha salido en los dados?",
    "Fase 5: tus dados",
    "<p>Tira tus Dados de Acción en la mesa y apunta aquí los resultados. Tienes " +
      countText(engine.fpDiceCount(state), "dado", "dados") +
      "; llevas apuntados " +
      mentor.diceLeft(memory) +
      '.</p><div class="tracker">' +
      Object.entries(FP_FACE_NAME)
        .map(([face, name]) =>
          numberRowHTML(
            "md-" + face,
            name,
            memory.dice[face],
            'data-mentor-die="' + face + '"',
            faceIcon(face),
          ),
        )
        .join("") +
      "</div>" +
      actionsHTML(
        button("diceDone", "Ya está", { cls: "primary" }),
        button("roll", "Tíralos tú por mí"),
      ),
  );
// One button for each die that can pay for the option.
const payButtons = (option, best) =>
  option.faces.length
    ? option.faces.map((face, i) =>
        button("choose", "Hacerlo con " + FP_FACE_NAME[face], {
          value: option.id + "." + face,
          cls: best && i === 0 ? "primary" : "",
        }),
      )
    : [button("choose", "Pasar", { value: option.id })];
function ringHTML(memory) {
  const from = mentor.ringAdvice(state, memory);
  if (!from) return "";
  return (
    noteHTML(
      "now",
      "Anillo Élfico:",
      "Necesitas un dado de Personaje y no tienes. Es buen momento para gastar uno de tus Anillos Élficos (te quedan " +
        memory.rings +
        "), aunque después lo tendrá la Sombra.",
    ) +
    actionsHTML(
      button("ring", "Cambiar " + FP_FACE_NAME[from] + " por Personaje", {
        value: from + "&gt;character",
      }),
    )
  );
}
// Any other use of an Elven Ring, among the rest of the options.
function ringChoiceHTML(memory) {
  if (!memory.rings || memory.ringUsed) return "";
  const faces = Object.keys(FP_FACE_NAME);
  const swaps = faces
    .filter((from) => memory.dice[from])
    .flatMap((from) =>
      faces
        .filter((to) => to !== from && to !== "west")
        .map((to) => [from, to]),
    );
  return (
    '<details class="option" data-key="option.ring"><summary>Usar un Anillo Élfico (te quedan ' +
    memory.rings +
    ')</summary><p>Cambia el resultado de un dado y después haz tu acción normal. Solo uno por turno, y el Anillo pasa a la Sombra.</p><div class="mentorActions"><select id="mentorRing" class="askctl" aria-label="Cambio de dado">' +
    swaps
      .map(
        ([from, to]) =>
          '<option value="' +
          from +
          "&gt;" +
          to +
          '">' +
          FP_FACE_NAME[from] +
          " por " +
          FP_FACE_NAME[to] +
          "</option>",
      )
      .join("") +
    "</select>" +
    button("ring", "Usar el Anillo", { from: "mentorRing" }) +
    "</div></details>"
  );
}
// Closed, an option is one line: its title and the dice that pay for it.
const otherOptionHTML = (option) =>
  '<details class="option" data-key="option.' +
  option.id +
  '"><summary><span>' +
  formatText(option.title) +
  '</span><span class="optionDice">' +
  option.faces.map(faceIcon).join("") +
  "</span></summary><p>" +
  formatText(option.why) +
  "</p>" +
  sourceHTML(option) +
  actionsHTML(...payButtons(option, false)) +
  "</details>";
// What the map shows about your armies, your Settlements and the Fellowship (mentor/map.js).
function mapWatchHTML() {
  const items = mentor.mapWatch(state);
  if (!items.length) return "";
  return (
    '<details data-key="map-watch" open><summary>Lo que veo en el mapa (' +
    items.length +
    ")</summary>" +
    items
      .map(
        (item) =>
          "<p><b>" +
          escapeHTML(item.title) +
          ".</b> " +
          formatText(item.text) +
          "</p>",
      )
      .join("") +
    '<p class="notice">Lo saco del mapa de la aplicación. Si algo no cuadra con tu tablero, corrígelo en «Mapa».</p></details>'
  );
}
function playerTurnHTML(memory) {
  const [best, ...others] = mentor.adviceFor(state, memory);
  const options = [...others.map(otherOptionHTML), ringChoiceHTML(memory)];
  return cardHTML(
    best.title,
    "Te toca a ti: mi consejo",
    diceLineHTML(memory) +
      ringHTML(memory) +
      adviceHTML({ ...best, do: best.how }, "Cómo se hace") +
      actionsHTML(...payButtons(best, true)) +
      mapWatchHTML() +
      '<details data-key="options"><summary>Otras cosas que puedes hacer (' +
      options.filter(Boolean).length +
      ')</summary><p class="notice">Toca una para ver para qué sirve y hacerla.</p>' +
      options.join("") +
      "</details>" +
      actionsHTML(
        engine.botDice(state) > 0 &&
          button("swapSide", "No, le toca al Ojo", { cls: "ghost" }),
      ),
  );
}

// The bot's turn.
const BOT_ACTED = "Fase 5: la acción del Ojo";
// What to look at on the table once it has acted. With the map the tracker follows it by itself.
const checkBoard = () =>
  engine.mapUsable(state)
    ? "Si algo no cuadra con el «Mapa» de la aplicación, corrígelo allí: el Seguimiento cambia solo."
    : "Actualiza el Seguimiento si ha cambiado algo: puntos, Naciones, personajes.";
// Its attack is a battle still to be fought: noted on the map, or known by the box it ended in.
const battleIsNext = () => battleWaits(state) || attacked(state.walk);
function botWaitsHTML(memory) {
  const alone = !mentor.diceLeft(memory);
  return cardHTML(
    "Le toca al Ojo",
    "Fase 5",
    "<p>" +
      (alone
        ? "Ya no te quedan dados: el Ojo hace seguidas todas las acciones que le faltan."
        : "Deja que el Ojo elija su acción. Si te pregunta algo, contéstalo mirando el tablero.") +
      "</p>" +
      actionsHTML(
        mainPhaseButtonHTML(),
        !alone &&
          !memory.opening?.on &&
          button("swapSide", "No, me toca a mí", { cls: "ghost" }),
      ),
  );
}
function botDoneHTML(walk) {
  const acted = walk.result === WALK_RESULT.ACTION;
  const battle = acted && battleIsNext();
  const reasons = acted ? mentor.botReasons(walk) : [];
  return cardHTML(
    acted ? "El Ojo ha actuado" : "El Ojo no ha hecho nada",
    BOT_ACTED,
    (acted
      ? "<h4>Qué hacer</h4>" +
        listHTML([
          "Comprueba que tu tablero ha quedado como dice abajo, en «El Ojo actúa».",
          battle
            ? "Te ha atacado: resuelve la batalla. Yo te guío en cada paso."
            : checkBoard(),
        ])
      : "") +
      (reasons.length
        ? "<h4>Por qué lo ha hecho</h4>" + listHTML(reasons, false)
        : "") +
      (acted && !battle ? outcomeHTML() : "") +
      actionsHTML(
        battle && mainPhaseButtonHTML(),
        botDoneButton(battle ? "" : "primary"),
      ),
  );
}
// One noted on the map that is not part of an action the mentor is guiding: its way out is on the card below.
const battleWaitsHTML = () =>
  cardHTML(
    "Hay una batalla",
    "Fase 5",
    "<p>Está apuntada en el mapa y todavía no se ha luchado. Yo te guío en cada paso. Si ya la has resuelto en la mesa, dilo aquí debajo.</p>" +
      actionsHTML(mainPhaseButtonHTML()),
  );
// After a battle on the bot's turn: it was its attack, so the player is next.
const battleEndedHTML = () =>
  cardHTML(
    "La batalla ha terminado",
    BOT_ACTED,
    afterBattleHTML() + outcomeHTML() + actionsHTML(botDoneButton("primary")),
  );
const turnOverHTML = () =>
  cardHTML(
    "Se acabaron los dados",
    "Fase 5",
    "<p>Nadie tiene más acciones. Vamos a ver si alguien ha ganado.</p>" +
      actionsHTML(mainPhaseButtonHTML()),
  );
const WAITS_HTML = {
  [WAITS.TASK]: taskHTML,
  [WAITS.ACTION]: () => botDoneHTML(state.walk),
  [WAITS.BATTLE]: battleEndedHTML,
  [WAITS.DICE]: diceEntryHTML,
};
function actionPhaseHTML(memory) {
  const waits = mentor.waitsFor(state, memory);
  if (waits) return WAITS_HTML[waits](memory);
  if (battleWaits(state)) return battleWaitsHTML();
  const side = mentor.sideToAct(state, memory);
  if (!side) return turnOverHTML();
  return side === SIDE.FP ? playerTurnHTML(memory) : botWaitsHTML(memory);
}

function answeringHTML() {
  const letTheMap = letTheMapWords(state.walk.prompt);
  return cardHTML(
    "El Ojo está pensando",
    "Responde abajo",
    "<p>Contesta a cada pregunta mirando el tablero, aunque la respuesta te perjudique. En «Cómo comprobarlo» tienes qué mirar y por qué le interesa a la Sombra.</p>" +
      (letTheMap
        ? "<p>Cuando ya te las sepas, pulsa «" +
          letTheMap +
          "»: la aplicación contestará sola las que vea en él y solo te preguntará lo demás.</p>"
        : ""),
  );
}
const wonHTML = () =>
  cardHTML(
    "¡Has destruido el Anillo!",
    "Fin de la partida",
    "<p>La Comunidad ha llegado a la Grieta del Destino con menos de 12 de Corrupción. Sauron ha caído y los Pueblos Libres ganan. ¡Enhorabuena!</p>",
  );
// What has to be settled about the Companions before going on: where they are, then who is the Guide.
function companyHTML(memory) {
  if (
    memory.askCompany ||
    (!memory.task && !mentor.companyMatches(state, memory))
  )
    return companyCardHTML(memory);
  return mentor.needsGuide(memory) ? guideCardHTML(memory) : "";
}
function contentHTML(memory) {
  if (mentor.ringDestroyed(state, memory)) return wonHTML();
  const battle = mentor.inBattle(state);
  const end = mentor.openingEnd(memory);
  if (end) return openingEndHTML(end);
  if (state.walk && !state.walk.done && !battle) {
    const hint = mentor.openingHint(state);
    return hint ? openingHintHTML(hint) : answeringHTML();
  }
  const step = mentor.openingStep(state);
  if (step?.kind === SIDE.SHADOW) return openingStepHTML(step);
  const concept = !battle && mentor.newConcept(state, memory);
  if (concept) return conceptHTML(concept);
  if (!battle) {
    const company = companyHTML(memory);
    if (company) return company;
  }
  const lesson = mentor.currentLesson(state, memory);
  if (lesson) return lessonHTML(lesson);
  if (step) return openingStepHTML(step);
  return actionPhaseHTML(memory);
}
// The panel, or nothing when the game has no mentor. It needs the bot's dice and the board tracker.
export function mentorHTML() {
  if (state.settings.mentor === MENTOR.OFF) return "";
  const body = mentor.mentorOn(state)
    ? contentHTML(mentor.mentorMemory(state))
    : "<p>Para aconsejarte necesito que la aplicación lleve los dados del Ojo y el seguimiento del tablero. Actívalos en Opciones.</p>";
  return (
    '<section class="panel mentor" aria-labelledby="h-mentor"><h2 class="ph" id="h-mentor">Tu mentor</h2>' +
    body +
    "</section>"
  );
}
