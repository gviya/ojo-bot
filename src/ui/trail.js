// A finished walk's result, the walk trail and the game log.
import * as engine from "../game.js";
import { TRAIL, WALK_RESULT, cardById, phaseFromResult } from "../game.js";
import { LOG_ROWS_SHOWN } from "./constants.js";
import { ringIcon } from "./dice.js";
import { deedHTML, deedTitle, drawnCard } from "./deeds.js";
import { escapeHTML, formatText, stripMarkup } from "./dom.js";
import { state } from "./session.js";

// What a finished walk shows: the big line and the smaller one under it, by the walk's result.
const lastTrailText = (walk) =>
  escapeHTML(walk.trail[walk.trail.length - 1].text);
// The last box of the walk: its key, for the plain words of ref/deeds.js.
const lastEntry = (walk) => walk.trail[walk.trail.length - 1];
const lastKey = (walk) => lastEntry(walk).page + "." + lastEntry(walk).node;
// How a battle ends: what the bot does last, and whose action is next.
const BATTLE_ENDS = {
  "BA.retreatIn": "El Ojo se encierra en su Baluarte.",
  "BA.retreat": "El Ojo se retira.",
  "BA.moveMax": "El Ojo avanza a la región.",
};
const isBattle = (walk) => walk.entry?.page === "BA";
// Whether the action a walk has ended in is an attack still to be fought: some boxes always are attacks and, in the ones
// that may be a move instead, the player says so.
const ATTACKS = new Set(["AR.attackT", "AR.attackA", "CH.attack"]);
const lastAction = (walk) =>
  walk.trail.findLast(({ kind }) => kind === TRAIL.ACTION);
export function attacked(walk) {
  if (!walk?.done || walk.fought || isBattle(walk)) return false;
  if (walk.result !== WALK_RESULT.ACTION) return false;
  return (
    ATTACKS.has(lastKey(walk)) ||
    !!engine.siegeCard(walk) ||
    lastAction(walk)?.answer === engine.ACTION_DONE_ANSWERS.attacked
  );
}
// Only when the bot attacks does the walk end on its advance or on one of the two ends of the page.
const STOPS = new Set(["BA.endA", "BA.endB"]);
const botAttacked = (walk) =>
  walk.attacking ??
  (STOPS.has(lastKey(walk)) || lastKey(walk) === "BA.moveMax");
const afterBattle = (walk) =>
  botAttacked(walk)
    ? "Ahora haz tu próxima acción."
    : "Sigue con la próxima acción del Ojo.";
// Before the next round of the bot's attack the player may leave, when there is somewhere to go (the map knows).
const mayLeave = () =>
  !engine.mapUsable(state) || !engine.foughtBattle(state.map)
    ? " Antes de tirar los dados puedes encerrarte o retirarte, si tienes adónde ir."
    : engine.waysOut(state.map, 2).length
      ? " Antes de tirar los dados podrás encerrarte o retirarte."
      : "";
// What the log says of the walks themselves is not for the player, who sees what came of them.
const WALK_BEGINS = /^Recorrido: .* desde «(Fase \d)»/;
const ABOUT_WALKS = /^(Recorrido: |Se llegó a «|Empieza la Fase 5)/;
export const shownLog = (log) =>
  log.filter(({ text }) => !ABOUT_WALKS.test(text));
const phaseOf = ({ text }) => WALK_BEGINS.exec(text)?.[1];
const didListHTML = (lines) =>
  lines.length
    ? '<ul class="didList">' +
      lines
        .map((text) => "<li>" + escapeHTML(stripMarkup(text)) + "</li>")
        .join("") +
      "</ul>"
    : "";
// What the bot did in the phases before the actions: the log since the walk of Phase 1 began or, after it, since the next
// phase's did (one press walks them all, ui/handlers.js). {phases, lines}.
function phasesDone(walk) {
  const { log } = state;
  const first = log.findLastIndex((entry) => phaseOf(entry) === "Fase 1");
  const start =
    phaseName(walk) === "Fase 1"
      ? first
      : log.findIndex((entry, i) => i > first && phaseOf(entry));
  const since = start < 0 ? [] : log.slice(start);
  const phases = since.map(phaseOf).filter(Boolean);
  const lines = shownLog(since).map(({ text }) => text);
  if (phases.includes("Fase 2") && !lines.some((text) => /^Cambia/.test(text)))
    lines.unshift("Mantiene la " + engine.strategyName(state.strategy) + ".");
  return { phases, lines };
}
const phaseName = (walk) => engine.normalizeText(walk.entry?.start ?? "");
const PHASE_DONE = {
  "Fase 1": "El Ojo ha recuperado sus dados y tiene cartas nuevas.",
  "Fase 2": "El Ojo ha revisado su estrategia.",
  "Fase 3": "El Ojo ha apartado sus dados para la Búsqueda.",
  "Fase 4": "El Ojo ha tirado sus dados.",
};
function phaseText(walk) {
  const { phases, lines } = phasesDone(walk);
  return {
    big:
      phases.length > 1
        ? "El Ojo se ha preparado."
        : (PHASE_DONE[phaseName(walk)] ?? "Hecho."),
    more: didListHTML(lines),
  };
}
// Which figures the app has moved, placed or taken off the map in the bot's action, in the log since its walk began.
const PUT_ON_MAP = /^Mapa: (?=el Ojo )/;
function putOnMap() {
  const { log } = state;
  const start = log.findLastIndex(({ text }) => text.startsWith("Recorrido: "));
  return log
    .slice(start + 1)
    .filter(({ text }) => PUT_ON_MAP.test(text))
    .map(({ text }) => text.replace(PUT_ON_MAP, ""));
}
// A card, with what it has put on the map: the armies it has moved too, when it moves them (walk/answers.js).
function cardText(walk, id) {
  const title = "«" + cardById[id].title + "».";
  const { march } = walk;
  const small = march
    ? march.done
      ? ""
      : "Ningún Ejército puede moverse con ella."
    : lastEntry(walk).text.split(title).at(-1);
  return {
    big: "El Ojo ha jugado " + escapeHTML(title),
    small: escapeHTML(small.trim()),
    more: didListHTML(putOnMap()),
  };
}
function actionText(walk) {
  const card = walk.march?.card ?? lastAction(walk)?.card;
  if (card && !isBattle(walk)) return cardText(walk, card);
  const { text } = lastEntry(walk);
  // each step was done on the table as it was asked for: here, what it came to
  const more =
    didListHTML(putOnMap()) +
    deedHTML(lastKey(walk), text, walk, { open: false });
  if (isBattle(walk))
    return {
      big: BATTLE_ENDS[lastKey(walk)],
      small: "La batalla ha terminado. " + afterBattle(walk),
      more,
    };
  return {
    big:
      "El Ojo actúa: " +
      escapeHTML(stripMarkup(deedTitle(lastKey(walk), text))),
    small: escapeHTML(drawnCard(text).now),
    more,
  };
}
const RESULT_TEXT = {
  [WALK_RESULT.ACTION]: actionText,
  [WALK_RESULT.PASS]: () => ({ big: "El Ojo pasa." }),
  [WALK_RESULT.NO_ACTION]: (walk) => ({
    big: "El Ojo no tiene ninguna acción utilizable.",
    small: isBattle(walk) ? lastTrailText(walk) : "",
  }),
  [WALK_RESULT.STRATEGY]: (walk) => ({ big: lastTrailText(walk) }),
  [WALK_RESULT.BATTLE_NEXT]: (walk) => ({
    big: walk.attacking ? "El Ojo sigue atacando." : "El combate continúa.",
    small: walk.attacking
      ? "Pulsa «Batalla (siguiente ronda)»." + mayLeave()
      : "Tú decides: para luchar otra ronda, pulsa «Batalla (siguiente ronda)»; si no, «Dejo de atacar».",
  }),
  [WALK_RESULT.END]: (walk) =>
    isBattle(walk) ? battleOverText(walk) : { big: "El Ojo ha terminado." },
};
// The battle is over with nothing else to do for the bot: it stops attacking or stays where it is (with its reason),
// nobody is left on one of the sides, or the player has stopped.
function battleOverText(walk) {
  if (!STOPS.has(lastKey(walk)))
    return { big: lastTrailText(walk), small: afterBattle(walk) };
  const { node, why = "" } =
    walk.trail.findLast(({ kind }) => kind === TRAIL.QUESTION) ?? {};
  const reason = why.replace(/^según el mapa, /, "");
  return {
    big: node === "anyCond" ? "El Ojo no avanza." : "El Ojo deja de atacar.",
    small:
      (reason
        ? formatText(reason[0].toUpperCase() + reason.slice(1)) + " "
        : "") +
      "La batalla ha terminado. " +
      afterBattle(walk),
  };
}
export function resultHTML(walk) {
  const result = walk.result || "";
  const describe =
    (Object.hasOwn(RESULT_TEXT, result) && RESULT_TEXT[result]) ||
    (phaseFromResult(result) ? phaseText : () => ({}));
  const { big = "", small = "", more = "" } = describe(walk);
  return (
    '<div class="result" tabindex="-1"><div class="big">' +
    big +
    "</div>" +
    (small ? '<p class="small">' + small + "</p>" : "") +
    more +
    "</div>"
  );
}
const TRAIL_LABEL = {
  [TRAIL.START]: "Inicio",
  [TRAIL.QUESTION]: "Pregunta",
  [TRAIL.SKIP]: "Saltado",
  [TRAIL.JUMP]: "Ir a",
  [TRAIL.RETURN]: "Volver",
  [TRAIL.BACK]: "De vuelta en",
  [TRAIL.ACTION]: "Acción",
  [TRAIL.STEP]: "Paso",
  [TRAIL.PRIORITY]: "Prioridad",
  [TRAIL.NOTE]: "Nota",
  [TRAIL.REVEAL]: "Carta",
  [TRAIL.RING]: "Anillo Élfico",
  [TRAIL.END]: "Fin",
};
function trailEntryHTML(entry) {
  const kind = entry.kind;
  let label = TRAIL_LABEL[kind] || escapeHTML(kind);
  if (kind === TRAIL.QUESTION && entry.auto) label = "Auto";
  let text = (entry.ring ? ringIcon() + " " : "") + formatText(entry.text);
  if (entry.die)
    text += ' <span class="why">(dado de ' + escapeHTML(entry.die) + ")</span>";
  if (kind === TRAIL.PRIORITY && entry.card)
    text +=
      ' <span class="why">→ ' +
      escapeHTML(cardById[entry.card].title) +
      "</span>";
  if (kind === TRAIL.PRIORITY && entry.choice)
    text += ' <span class="why">→ ' + escapeHTML(entry.choice) + "</span>";
  // the reason goes last, on a line of its own under the entry
  if (entry.why)
    text += '<span class="because">' + formatText(entry.why) + "</span>";
  return (
    '<li class="t-' +
    escapeHTML(kind) +
    (entry.auto ? " auto" : "") +
    '"><span class="k">' +
    label +
    '</span><span class="txt">' +
    text +
    "</span>" +
    (entry.answer
      ? '<span class="a">' + escapeHTML(entry.answer) + "</span>"
      : "") +
    "</li>"
  );
}
export function trailHTML(walk) {
  return (
    '<ul class="trail" role="list" tabindex="0" aria-label="Los pasos del Ojo">' +
    walk.trail.map(trailEntryHTML).join("") +
    "</ul>"
  );
}
export function logHTML() {
  const shown = shownLog(state.log);
  const items = shown.slice(-LOG_ROWS_SHOWN).reverse();
  return (
    '<div class="panel" style="margin-top:14px"><h2 class="ph">Registro <span class="r">' +
    shown.length +
    (shown.length === 1 ? " entrada" : " entradas") +
    '</span></h2><ul class="log" role="list" tabindex="0" aria-label="Registro de la partida">' +
    items
      .map(
        (entry) =>
          '<li class="' +
          (entry.card ? "c" : "") +
          '"><span class="logTurn"><span class="sr">Turno </span>' +
          entry.turn +
          "</span><span>" +
          escapeHTML(stripMarkup(entry.text)) +
          "</span></li>",
      )
      .join("") +
    "</ul></div>"
  );
}
