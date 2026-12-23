// What the walkthrough says of the bot's figures on the map: the plan the map works out for the step (walk/map-plans.js),
// which the app puts there itself when the player presses the step's button (walk/carry-out.js, from ui/handlers.js,
// inside the same act(), so Undo takes both back); a die button for a tie (rule 3), and the buttons to note by hand what
// the map cannot settle. The flowchart still decides what the bot does. Pure: builds HTML; ui/wire.js wires the buttons.
import { FLOW, NODE, NODE_KIND } from "../flow/index.js";
import * as engine from "../game.js";
import {
  battleDiceHTML,
  casualtiesHTML,
  countedCasualties,
  countsCasualties,
} from "./battle-panel.js";
import { escapeHTML } from "./dom.js";
import { SHADOW_PEOPLE } from "../walk/nations.js";

const name = (id) => escapeHTML(engine.REGION_NAME(id));
const usable = (state) => !!state && engine.mapUsable(state);

// ---- What the map says the bot does

// The button that says the player has carried a plan out: its answer and its words (see ui/prompts.js).
export const ANSWER_WORDS = {
  done: "Hecho",
  movedOne: "Movió un Ejército",
  movedBoth: "Movió dos Ejércitos",
  attacked: "Atacó",
};
export function planAnswer(prompt, plan) {
  if (plan.attack && prompt.moveOrAttack)
    return ["attacked", ANSWER_WORDS.attacked];
  if (!prompt.armyMove) return ["done", ANSWER_WORDS.done];
  return plan.moves.length > 1
    ? ["movedBoth", ANSWER_WORDS.movedBoth]
    : ["done", ANSWER_WORDS.movedOne];
}
const hintHTML = (text) => '<p class="mapNote mapHint">' + text + "</p>";
// A tie is between regions or, for the Elite of an assault, between nations.
const tiedName = (id) =>
  SHADOW_PEOPLE[id] ? escapeHTML(SHADOW_PEOPLE[id]) : name(id);
const tieHTML = ({ role, among }) =>
  '<div class="mapNote botMap" role="note"><p>Según el mapa, para ' +
  engine.tieRole(role) +
  " hay un empate entre " +
  among.map(tiedName).join(", ") +
  ". El Ojo lo decide con un dado (regla 3).</p><p>" +
  '<button type="button" class="btn small primary" data-bot-map="tie" data-role="' +
  role +
  '" data-among="' +
  among.join(",") +
  '">Tirar el dado</button></p></div>';
// What the step's button does, for a plan that changes the board.
function buttonHintHTML(state, plan) {
  if (plan.board && !plan.moves.length && !plan.witchKing) return "";
  const button = "«" + planAnswer(state.walk.prompt ?? {}, plan)[1] + "»";
  const stay = plan.board || plan.char ? "" : engine.stayWords(plan);
  return (
    (stay ? "<p>Se quedan atrás: " + escapeHTML(stay) + ".</p>" : "") +
    '<p class="mapHint">' +
    (plan.attack
      ? "Al pulsar " +
        button +
        ", la aplicación apunta la batalla. Después, resuélvela con «Batalla»."
      : "Hazlo en tu mesa. Al pulsar " +
        button +
        ", la aplicación lo pone en el mapa.") +
    "</p>"
  );
}
const REST_OF_CARD =
  '<p class="mapHint">Lo demás que diga la carta, hazlo en tu mesa y apúntalo en el mapa.</p>';
// The armies a card also moves, with «Responder» (walk/answers.js): what it does next, by whom each one has to contain.
const MARCH_NEXT = {
  witchKing: "qué hace después el Ejército del Rey Brujo",
  nazgul: "qué hacen después los Ejércitos que lleven un Nazgûl",
};
export function marchHTML(state, card) {
  const march = engine.mapDecides(state) && engine.cardMarch(card);
  return march
    ? '<p class="mapHint">Al pulsar «Hecho», el Ojo elige ' +
        (MARCH_NEXT[march.only] ??
          "qué Ejércitos mueve con la carta, de uno en uno") +
        ".</p>"
    : "";
}
// The manual does not print the card of Saruman (engine/muster-plan.js).
const CHECK_SARUMAN =
  '<p class="mapHint">Compruébalo en la carta de Saruman: si no es lo que dice, haz lo que ponga y corrígelo en el mapa.</p>';
function planHTML(state, key, plan) {
  if (plan.tie) return tieHTML(plan.tie);
  if (plan.unsure)
    return hintHTML(
      "El mapa no puede elegirlo solo: " +
        escapeHTML(plan.unsure) +
        ". Hazlo tú en el mapa.",
    );
  if (plan.none)
    return hintHTML(
      "Según el mapa, " +
        (plan.needless ? "no hace falta: " : "no es posible: ") +
        escapeHTML(plan.none) +
        ".",
    );
  const [page, node] = key.split(".");
  const list = NODE.kind(FLOW[page].nodes[node]) === NODE_KIND.PRIORITY;
  return (
    '<div class="mapNote botMap" role="note"><p><b>Según el mapa, el Ojo ' +
    escapeHTML(engine.planSays(plan)) +
    "</b>" +
    (plan.why?.length ? " (" + escapeHTML(plan.why.join("; ")) + ")" : "") +
    ".</p>" +
    (list ? "" : buttonHintHTML(state, plan)) +
    (plan.rest && !list
      ? marchHTML(state, state.walk.prompt?.card) || REST_OF_CARD
      : "") +
    (plan.voice && !list ? CHECK_SARUMAN : "") +
    "</div>"
  );
}
// ---- Mustering by hand

// The muster: every Settlement where the Shadow may muster now, with a button per figure its reinforcements still
// have. The step says which figures and where; one press puts one figure on the map.
function musterHTML(state) {
  const places = engine.musterPlaces(state, state.map);
  const rows = places
    .map((place) => {
      const reserve = state.map.reserve[place.nation] ?? {};
      const kinds = ["elite", "regular"]
        .filter((kind) => (reserve[kind] ?? 0) > 0 && place.room > 0)
        .concat(place.nazgul && (reserve.nazgul ?? 0) > 0 ? ["nazgul"] : []);
      if (!kinds.length) return "";
      return (
        "<li><b>" +
        name(place.id) +
        "</b> (" +
        escapeHTML(SHADOW_PEOPLE[place.nation]) +
        ") " +
        kinds
          .map(
            (kind) =>
              '<button type="button" class="btn small" data-bot-map="muster" data-kind="' +
              kind +
              '" data-to="' +
              place.id +
              '" data-nation="' +
              place.nation +
              '" aria-label="Apuntar: reclutar ' +
              engine.ONE_FIGURE[kind] +
              " en " +
              name(place.id) +
              '">' +
              engine.ONE_FIGURE[kind] +
              "</button>",
          )
          .join(" ") +
        "</li>"
      );
    })
    .join("");
  return (
    '<details class="mapNote botMap"><summary>Apuntar a mano lo que recluta el Ojo</summary>' +
    (rows
      ? '<p class="mapHint">Solo salen los Asentamientos donde puede reclutar ahora (Nación En Guerra, sin capturar ni asediar, con sitio). Pulsa una figura por cada una que pone el Ojo, en el sitio que dice el paso.</p><ul class="mapList">' +
        rows +
        "</ul>"
      : "<p>Según el mapa, la Sombra no puede reclutar en ningún Asentamiento ahora. Si en tu mesa sí puede, corrige el mapa o el Seguimiento.</p>") +
    "</details>"
  );
}

// The player has changed the bot's figures in the Map window during this step: the app does not put it down again, unless
// asked to.
const BY_HAND =
  '<div class="mapNote botMap" role="note"><p>Ya has cambiado las figuras del Ojo en el mapa durante este paso, así que la aplicación no las moverá otra vez.</p><p><button type="button" class="btn small" data-bot-map="auto">Que lo apunte la aplicación</button></p></div>';
const MUSTER_STEPS = new Set(["MU.musterE", "MU.musterEnd"]);
const DICE_STEPS = new Set(["BA.rollDice", "BA.reroll"]);
export function botMapHTML(state, key) {
  if (!usable(state)) return "";
  if (DICE_STEPS.has(key)) return battleDiceHTML(state);
  if (state.walk?.prompt?.byHand) return BY_HAND;
  if (countsCasualties(key)) return casualtiesHTML(state);
  const plan = engine.planFor(state, key);
  // what a card musters, or what the map cannot choose, is noted by hand
  const byHand = MUSTER_STEPS.has(key) && !plan?.figures && !plan?.upgrade;
  return (
    (plan ? planHTML(state, key, plan) : "") + (byHand ? musterHTML(state) : "")
  );
}

// Saruman's Leadership is on his card and the app cannot tell it: asked once, when he is on the map, and remembered for
// the next games (ui/handlers.js).
export function sarumanHTML(state) {
  if (!usable(state) || !state.map.chars.saruman || state.map.sarumanLead)
    return "";
  return (
    '<div class="mapNote botMap" role="note"><p><b>Mira la carta de Saruman: ¿qué Liderazgo tiene?</b> El Ojo lo usa para calcular el valor de su Ejército. Solo tienes que decirlo una vez.</p><p class="mapDo">' +
    engine.SARUMAN_LEADERSHIP.map(
      (lead) =>
        '<button type="button" class="btn small" data-bot-map="saruman" data-lead="' +
        lead +
        '">Liderazgo ' +
        lead +
        "</button>",
    ).join("") +
    "</p></div>"
  );
}

// ---- The player's answer

// With the casualties counted on the screen, for the box that takes them off the map.
const counted = (state) => {
  const { page, node } = state.walk;
  return usable(state) && countsCasualties(page + "." + node)
    ? countedCasualties(state)
    : undefined;
};
export const giveAnswer = (state, value) =>
  engine.answerAndCarryOut(state, value, counted(state));
