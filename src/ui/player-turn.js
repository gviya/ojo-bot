// The player's Action dice and what they do with them, on the card of their turn (ui/next-step.js): how many are left or,
// when they tell the app what they rolled or have it roll for them, which ones. Then they choose the die they act with,
// and the card offers only what that die pays for. The dice being told are not in the game until the player is done
// (ui/session.js keeps them); ui/wire.js wires the controls.
import { iconHTML } from "../art/index.js";
import * as engine from "../game.js";
import { FP_DEED, FP_DICE, FP_FACE, FP_FACE_NAME } from "../game.js";
import { MAP_FORM } from "./constants.js";
import { formButton, mapButton, turnButton } from "./parts.js";
import { diceDraft, setDiceDraft, state } from "./session.js";
import { numberRowHTML } from "./widgets.js";

const FACE_ART = {
  [FP_FACE.CHARACTER]: "dieFpCharacter",
  [FP_FACE.MUSTER]: "dieFpMuster",
  [FP_FACE.ARMY_MUSTER]: "dieFpArmyMuster",
  [FP_FACE.EVENT]: "dieFpEvent",
  [FP_FACE.WEST]: "dieFpWest",
};
export const faceIcon = (face) => iconHTML(FACE_ART[face]);

// ---- Telling the dice

const totalOf = (dice) =>
  Object.values(dice).reduce((sum, count) => sum + count, 0);
// The dice as the player has them so far: what they are telling, what the app knows, or none.
export const toldDice = () => ({
  ...engine.noFpDice(),
  ...(diceDraft ?? engine.turnsNow(state)?.faces),
});
// The rows are open while the player tells the dice, or as soon as the actions begin for whoever told them last time.
export const tellingDice = (turns) =>
  diceDraft !== null ||
  (state.settings.fpDice === FP_DICE.NOTED && !turns.faces);
const allLeft = ({ dice }) => dice === engine.fpDiceCount(state);
function tellHTML(turns) {
  const told = toldDice();
  const total = totalOf(told);
  const fresh = allLeft(turns);
  return (
    '<h4 id="h-dice" tabindex="-1">' +
    (fresh ? "¿Qué te ha salido en los dados?" : "¿Qué dados te quedan?") +
    "</h4><p>Llevas apuntados " +
    total +
    " de " +
    turns.dice +
    '.</p><div class="tracker fpDice">' +
    Object.entries(FP_FACE_NAME)
      .map(([face, name]) =>
        numberRowHTML(
          "fd-" + face,
          name,
          told[face],
          'data-fp-die="' + face + '"',
          faceIcon(face),
        ),
      )
      .join("") +
    '</div><p class="mapHint">¿Usas un Anillo Élfico? Quita el resultado que cambias y pon el nuevo. El Anillo pasa a la Sombra: súmaselo en el Seguimiento.</p><div class="phasebar">' +
    (total ? turnButton("faces", "Ya está", { primary: true }) : "") +
    (fresh ? turnButton("roll", "Tíralos tú por mí") : "") +
    turnButton("count", "Solo contarlos") +
    "</div>"
  );
}

// ---- The dice left

// Both sides' unused dice, one square each.
const miniDice = (count, side = "") =>
  '<span class="miniDice' +
  side +
  '" aria-hidden="true">' +
  "<i></i>".repeat(count) +
  "</span>";
function botRow() {
  const bot = engine.botDice(state);
  return (
    '<div class="row"><span>' +
    miniDice(bot, " shadow") +
    "Los del Ojo</span><b>" +
    bot +
    "</b></div>"
  );
}
const EDIT = '<button type="button" class="btn small ghost" data-dice-edit>';
const countHTML = (turns) =>
  '<div class="tracker turnDice">' +
  numberRowHTML(
    "turn-dice",
    "Tus dados sin usar",
    turns.dice,
    'data-turn="dice"',
    miniDice(turns.dice),
  ) +
  botRow() +
  '</div><p class="diceTell">Si me dices qué te ha salido, solo te enseño lo que puedes hacer con cada dado. ' +
  EDIT +
  "Apuntar mis dados</button>" +
  (allLeft(turns)
    ? " " + turnButton("roll", "Tíralos tú por mí", { small: true })
    : "") +
  "</p>";
// What each result lets the player do (rulebook, table of the Action dice).
const ALLOWS = {
  [FP_FACE.CHARACTER]:
    "Mueve u oculta la Comunidad, separa o mueve Compañeros, o mueve o ataca con un Ejército que tenga un Líder o un Personaje. También puedes jugar una carta de Personaje.",
  [FP_FACE.MUSTER]:
    "Recluta, avanza una Nación en el Marcador Político o juega una carta de Alistar.",
  [FP_FACE.ARMY_MUSTER]:
    "Mueve uno o dos Ejércitos distintos, ataca con uno, recluta, avanza una Nación en el Marcador Político o juega una carta de Ejército o de Alistar.",
  [FP_FACE.EVENT]:
    "Roba una carta del mazo que quieras o juega cualquier carta de tu mano.",
  [FP_FACE.WEST]:
    "Vale por cualquier otro resultado. Además, solo con él entran en juego Gandalf el Blanco y Aragorn, Heredero de Isildur.",
};
const dieButton = (face, count, chosen) =>
  '<button type="button" class="btn fpDie" data-turn="die" data-d="' +
  face +
  '" aria-pressed="' +
  chosen +
  '">' +
  faceIcon(face) +
  "<span>" +
  FP_FACE_NAME[face] +
  (count > 1 ? " × " + count : "") +
  "</span></button>";
const facesHTML = ({ faces, die }) =>
  '<h4 id="h-dice" tabindex="-1">¿Con qué dado actúas?</h4><div class="dicePick" role="group" aria-labelledby="h-dice">' +
  Object.entries(faces)
    .filter(([, count]) => count)
    .map(([face, count]) => dieButton(face, count, face === die))
    .join("") +
  EDIT +
  "Corregir</button></div>" +
  (die ? '<p class="dieAllows">' + ALLOWS[die] + "</p>" : "") +
  '<div class="tracker turnDice">' +
  botRow() +
  "</div>";
export function playerDiceHTML(turns) {
  if (tellingDice(turns)) return tellHTML(turns);
  return turns.faces ? facesHTML(turns) : countHTML(turns);
}

// ---- What the player has done

// The Fellowship is moved here; the figures and the Political Track go on the map. While a die has to be told or chosen
// there is nothing to do with it.
export const waitsForDie = (turns) =>
  tellingDice(turns) || (!!turns.faces && !turns.die);
function fellowshipDeed({ search, die }) {
  if (!state.settings.tracker || search) return "";
  const pays = engine.paysFor(die, FP_DEED.FELLOWSHIP);
  // with Strider as the Guide any die hides it
  if (state.board.fs.revealed)
    return turnButton(
      "hide",
      "Oculto la Comunidad" + (pays ? "" : " (el Guía es Trancos)"),
    );
  return pays ? turnButton("move", "Muevo la Comunidad") : "";
}
export function deedsHTML(turns) {
  if (waitsForDie(turns)) return "";
  const pays = (deed) => engine.paysFor(turns.die, deed);
  const buttons = [fellowshipDeed(turns)];
  if (engine.mapUsable(state))
    buttons.push(
      pays(FP_DEED.MOVE) && formButton("Muevo un Ejército", MAP_FORM.MOVE),
      pays(FP_DEED.ATTACK) && formButton("Ataco", MAP_FORM.ATTACK),
      pays(FP_DEED.MUSTER) && formButton("Recluto", MAP_FORM.MUSTER),
      pays(FP_DEED.POLITICS) &&
        mapButton("Avanzo una Nación", ' data-tab="track" data-mine="1"'),
      mapButton("Otra cosa en el mapa", ' data-mine="1"'),
    );
  const shown = buttons.filter(Boolean);
  return shown.length
    ? '<h4 id="h-deeds">¿Qué has hecho?</h4><div class="deedBar" role="group" aria-labelledby="h-deeds">' +
        shown.join("") +
        "</div>"
    : "";
}

// ---- The buttons of the dice

const keep = (mode) => {
  state.settings.fpDice = mode;
  setDiceDraft(null);
};
export const DICE_DEEDS = {
  dice: (step) =>
    engine.setFpDice(state, engine.turnsNow(state).dice + Number(step)),
  die: (face) => engine.chooseDie(state, face),
  faces() {
    engine.setFaces(state, toldDice());
    keep(FP_DICE.NOTED);
  },
  roll() {
    engine.rollFaces(state);
    keep(FP_DICE.ROLLED);
  },
  count() {
    engine.forgetFaces(state);
    keep(FP_DICE.COUNT);
  },
};
