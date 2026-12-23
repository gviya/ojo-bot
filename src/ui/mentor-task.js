// The action the mentor is guiding: the steps of a simple one, or moving the Fellowship with the Hunt that follows it (the
// roll, the tile, the damage, being revealed). One builder per stage of mentor/task.js. What the app can put on the map by
// itself is asked for here (mentor/on-map.js); the rest has a button to the Map window.
import * as mentor from "../mentor/index.js";
import { FP_FACE_NAME, OPTION, STAGE } from "../mentor/index.js";
import * as engine from "../game.js";
import { advanceHTML, battleWaits } from "./battle-panel.js";
import { MAP_FORM } from "./constants.js";
import { NATION_NAME, boxWords, ofNation } from "./map-words.js";
import { PHASE_ACTION, mainPhaseButtonHTML } from "./next-step.js";
import {
  formButton,
  mapButton,
  phaseBtn,
  pickHTML,
  regionOptions,
} from "./parts.js";
import { state } from "./session.js";
import { leavingHTML } from "./mentor-company.js";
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
} from "./mentor-parts.js";
import { checkboxRowHTML, numberRowHTML } from "./widgets.js";

const cancelButton = () =>
  button("cancel", "Mejor hago otra cosa", { cls: "ghost" });
const doneButton = (options) =>
  button("done", "Hecho", { cls: "primary", ...options });
const taskCheckbox = (key, label, checked) =>
  checkboxRowHTML(
    "mt-" + key,
    label,
    checked,
    'data-mentor-check="' + key + '"',
  );
// Where the action ends, asked with «Hecho» when the app can put it on the map: the label of the list for each option.
const PLACE_LIST = "mt-where";
const WHERE = {
  [OPTION.MOVE]: "La figura acaba en",
  [OPTION.SEPARATE]: "El grupo llega a",
  [OPTION.GANDALF]: "Aparece en",
  [OPTION.ARAGORN]: "Está en",
  [OPTION.POLITICS]: "La Nación que avanza",
};
// A sleeping nation is told apart: a Companion may wake it by ending there.
const sleeps = (id) => {
  const nation = engine.wokenIn(state, id);
  return nation ? " (" + NATION_NAME[nation] + ", pasiva)" : "";
};
const nationOptions = (nations) =>
  nations.map((nation) => ({
    value: nation,
    words:
      NATION_NAME[nation] + ", " + boxWords(engine.trackSteps(state, nation)),
  }));
// «Hecho», with the list of places when there is something to choose.
function doneHTML(task, memory) {
  const places = mentor.taskChoices(state, memory);
  if (!places.length) return actionsHTML(doneButton());
  const politics = task.id === OPTION.POLITICS;
  return pickHTML({
    id: PLACE_LIST,
    label: WHERE[task.id],
    empty: politics ? "Elige la Nación" : "Elige la región",
    options: politics
      ? nationOptions(places)
      : regionOptions(places, task.id === OPTION.SEPARATE ? sleeps : undefined),
    button: doneButton({ from: PLACE_LIST }),
  });
}
// The way into the Map window for the actions that are noted there.
const ON_MAP = {
  [OPTION.ARMY]: () => formButton("Mover en el mapa", MAP_FORM.MOVE),
  [OPTION.RECRUIT]: () => formButton("Reclutar en el mapa", MAP_FORM.MUSTER),
  [OPTION.COMPANIONS]: () => mapButton("Moverlos en el mapa"),
  [OPTION.CARD]: () => mapButton("Apuntar en el mapa lo que cambie"),
};
const onMapHTML = ({ id }) =>
  ON_MAP[id] && engine.mapUsable(state)
    ? '<p class="mapDo">' + ON_MAP[id]() + "</p>"
    : "";
// An attack is a battle, walked on the Battle page: the button that starts it goes first, and once it is over the card is
// about what it leaves.
const battleFought = () => !!state.walk?.done && state.walk.entry.page === "BA";
function battleButton() {
  if (battleWaits(state)) return mainPhaseButtonHTML();
  return engine.mapUsable(state)
    ? formButton("Atacar en el mapa", MAP_FORM.ATTACK, true)
    : phaseBtn(PHASE_ACTION.BATTLE_1, "Batalla", true);
}
const toBattleHTML = () =>
  outcomeHTML() +
  actionsHTML(
    battleButton(),
    button("done", "Ya la he resuelto en la mesa"),
    cancelButton(),
  );
// Who attacks whom is on the map already (the prepared opening puts it there).
const attackReadyHTML = (task) =>
  cardHTML(
    "A la batalla",
    "Tu acción" + payText(task),
    "<p>Ya está apuntado quién ataca a quién. Pulsa «Batalla» y te guío en cada ronda.</p>" +
      toBattleHTML(),
  );
const attackOverHTML = (task) =>
  cardHTML(
    "Tu batalla ha terminado",
    "Tu acción" + payText(task),
    afterBattleHTML() +
      advanceHTML(state) +
      outcomeHTML() +
      actionsHTML(doneButton()),
  );
// How the card ends: what the player says when the action is on the table, and the way back.
function endHTML(task, memory) {
  if (task.id === OPTION.ATTACK) return toBattleHTML();
  const nobody = task.id === OPTION.SEPARATE && !task.leaving.length;
  return (nobody ? "" : doneHTML(task, memory)) + actionsHTML(cancelButton());
}
// The option's own steps.
function simpleTaskHTML(task, memory) {
  if (task.id === OPTION.ATTACK) {
    if (battleFought()) return attackOverHTML(task);
    if (battleWaits(state)) return attackReadyHTML(task);
  }
  const option = mentor
    .adviceFor(state, memory)
    .find(({ id }) => id === task.id);
  if (!option)
    return cardHTML("Tu acción", "Fase 5", actionsHTML(cancelButton()));
  return cardHTML(
    option.title,
    "Tu acción" + payText(task),
    adviceHTML(
      {
        do: option.how,
        careful: option.careful,
        page: option.page,
        art: option.art,
      },
      "Hazlo en el tablero",
    ) +
      onMapHTML(task) +
      (task.id === OPTION.SEPARATE ? leavingHTML(task, memory) : "") +
      endHTML(task, memory),
  );
}
const payText = ({ face }) =>
  face ? ", con un dado de " + FP_FACE_NAME[face] : "";
// The group has arrived where a nation sleeps, and only their cards tell whether they may wake it.
const wakeHTML = ({ wakes }) =>
  cardHTML(
    "¿Se activa la Nación " + ofNation(wakes) + "?",
    "Separar Compañeros",
    "<p>El grupo ha acabado en una plaza suya, y esa Nación está pasiva. Mira en sus cartas el símbolo de abajo a la derecha: si es el de esa Nación, o el de los Pueblos Libres, se activa.</p>" +
      '<p class="mentorPage">Manual, pág. 34</p>' +
      actionsHTML(
        button("done", "Sí, se activa", { value: wakes, cls: "primary" }),
        button("done", "No, sigue pasiva"),
      ),
  );
function huntRollHTML(task, memory) {
  const dice = engine.huntDice(state),
    target = mentor.huntTarget(memory, task.crebain),
    chance = mentor.huntChance(state, memory, task);
  return cardHTML(
    "La Sombra te busca",
    "Avanzar la Comunidad: la Tirada de Búsqueda",
    "<p>La Sombra tira " +
      countText(dice, "dado", "dados") +
      " y necesita sacar " +
      (target === 6 ? "un 6" : target + " o más") +
      " en alguno. " +
      (engine.mapUsable(state)
        ? "La <b>figura</b> de los Portadores del Anillo está en " +
          engine.REGION_NAME(state.map.fellowship) +
          ", y he marcado lo que hay en esa región según el mapa. Compruébalo en tu tablero:"
        : "Mira la región donde está la <b>figura</b> de los Portadores del Anillo y marca lo que haya en ella:") +
      '</p><div class="tracker">' +
      taskCheckbox(
        "stronghold",
        "Un Baluarte controlado por la Sombra",
        task.foes.stronghold,
      ) +
      taskCheckbox(
        "army",
        "Unidades de Ejército de la Sombra",
        task.foes.army,
      ) +
      taskCheckbox("nazgul", "Algún Nazgûl", task.foes.nazgul) +
      (engine.crebainOnTable(state)
        ? taskCheckbox(
            "crebain",
            "El Ojo descarta «Bandadas de Crebain» (+1 a cada dado)",
            task.crebain,
          )
        : "") +
      "</div>" +
      noteHTML(
        "why",
        "Por qué:",
        "Cada cosa que marques le deja repetir un dado fallado. Ahora mismo te encontraría " +
          Math.round(chance * 100) +
          " % de las veces.",
      ) +
      actionsHTML(
        button("huntRoll", "Tirar por la Sombra", { cls: "primary" }),
        cancelButton(),
      ) +
      '<details data-key="tableRoll"><summary>Prefiero tirar los dados en la mesa</summary><p>Tira tú y dime cuántos éxitos ha habido:</p>' +
      actionsHTML(
        ...Array.from({ length: dice + 1 }, (_, hits) =>
          button("huntHits", String(hits), { value: hits, cls: "small" }),
        ),
      ) +
      "</details>",
  );
}
const rollsText = (task) =>
  task.rolls.length
    ? "La Sombra ha sacado " +
      task.rolls.join(", ") +
      (task.rerolls.length ? "; al repetir, " + task.rerolls.join(", ") : "") +
      ". "
    : "";
const TILES = [
  ["0", "0"],
  ["1", "1"],
  ["2", "2"],
  ["3", "3"],
  ["eye", "Ojo"],
];
// The special tiles (only in Mordor): two that heal and the one whose damage is a die roll.
const SPECIAL_TILES = [
  ["-1", "−1"],
  ["-2", "−2"],
  ["4", "4"],
  ["5", "5"],
  ["6", "6"],
];
function tileText(task) {
  if (task.extra)
    return "Pasar por un Baluarte de la Sombra estando descubierto cuesta otra loseta. En esta, el Ojo no hace daño.";
  if (state.board.fs.mordor)
    return "En Mordor cada paso saca una loseta, sin tirada.";
  return (
    rollsText(task) +
    (task.successes > 1
      ? "Te ha encontrado, con " + task.successes + " éxitos."
      : "Te ha encontrado.")
  );
}
function huntTileHTML(task) {
  const { mordor } = state.board.fs;
  const tiles = mordor ? TILES.concat(SPECIAL_TILES) : TILES;
  return cardHTML(
    "Saca una Loseta de Búsqueda",
    "Avanzar la Comunidad: la loseta",
    "<p>" +
      tileText(task) +
      " Saca una loseta de la bolsa sin mirar. " +
      (task.extra
        ? "Pulsa su número:"
        : "Marca primero sus iconos y después pulsa su número:") +
      "</p>" +
      (task.extra
        ? ""
        : '<div class="tracker">' +
          taskCheckbox("reveal", "Tiene el icono de Descubrir", task.reveal) +
          (mordor
            ? taskCheckbox("stop", "Tiene el icono de Parada", task.stop)
            : "") +
          "</div>") +
      actionsHTML(
        ...tiles.map(([value, label]) => button("tile", label, { value })),
      ) +
      (mordor
        ? '<p class="notice">Si la loseta muestra un dado, tira uno y pulsa lo que salga. Un número negativo te cura.</p>'
        : ""),
  );
}
// Who falls: a button for each Companion, or one for each level it may have when only its card gives it (1 or 2: the two
// of level 3 are known).
const companionButtons = (damage, memory) =>
  mentor
    .withFellowship(memory)
    .flatMap(({ id, name, level }) =>
      (level === null ? [1, 2] : [level]).map((own) =>
        button(
          "companion",
          "Cae " +
            name +
            (id === memory.guide ? ", el Guía" : "") +
            (level === null ? ", si su Nivel es " + own : "") +
            (damage > own ? " (y " + (damage - own) + " de Corrupción)" : ""),
          { value: id + "." + own },
        ),
      ),
    );
// The Guide has just fallen and part of the damage is left: the new one may still help before it becomes Corruption.
const restOfDamageHTML = (task, memory) =>
  cardHTML(
    "Queda " + task.damage + " de daño",
    "Avanzar la Comunidad: el daño",
    "<p>El Compañero no bastaba. Lo que queda es Corrupción, pero antes mira si " +
      (mentor.guideName(memory) || "el nuevo Guía") +
      ' tiene una habilidad de Guía que lo reduzca: puede usarla ya.</p><div class="tracker">' +
      numberRowHTML(
        "mentorDamage",
        "Daño que queda",
        task.damage,
        'data-mentor-damage="1"',
      ) +
      '</div><p class="mentorPage">Manual, pág. 42</p>' +
      actionsHTML(
        button(
          "corruption",
          task.damage
            ? "Sumar " + task.damage + " de Corrupción"
            : "No queda daño: seguir",
          { cls: "primary" },
        ),
      ),
  );
function huntDamageHTML(task, memory) {
  if (task.casualty) return restOfDamageHTML(task, memory);
  const { damage } = task;
  const advice = mentor.damageAdvice(state, damage);
  const ring = advice.choice === "ring";
  return cardHTML(
    "Recibes " + damage + " de daño",
    "Avanzar la Comunidad: el daño",
    listHTML([
      "¿Tienes sobre la mesa una carta que reduzca el daño? Úsala y baja el número.",
      "¿Te ayuda la habilidad de tu Guía, " +
        mentor.guideName(memory) +
        "? Léela, úsala y baja el número.",
      "Lo que quede lo paga el Anillo, en Corrupción, o un Compañero, que muere.",
    ]) +
      '<div class="tracker">' +
      numberRowHTML(
        "mentorDamage",
        "Daño que queda",
        damage,
        'data-mentor-damage="1"',
      ) +
      "</div>" +
      (damage
        ? noteHTML(
            "now",
            (advice.tip ? "Consejo mío: " : "") +
              (ring ? "suma la Corrupción." : "pierde a un Compañero."),
            advice.why,
          )
        : "") +
      actionsHTML(
        button(
          "corruption",
          damage
            ? "Sumar " + damage + " de Corrupción"
            : "No queda daño: seguir",
          { cls: ring ? "primary" : "" },
        ),
      ) +
      (damage && state.board.fs.companions
        ? "<h4>O perder a un Compañero</h4><p>Puede ser el Guía, o uno al azar: mezcla las fichas boca abajo, saca una y pulsa su nombre. El Compañero queda eliminado, aunque su Nivel sea mayor que el daño.</p>" +
          actionsHTML(...companionButtons(damage, memory))
        : ""),
  );
}
const revealedHTML = (task, memory) =>
  cardHTML(
    "Te han descubierto",
    "Avanzar la Comunidad: descubierta",
    "<h4>Hazlo en el tablero</h4>" +
      listHTML([
        "Mueve la figura de los Portadores del Anillo hasta " +
          countText(state.board.fs.progress + 1, "región", "regiones") +
          ", por el camino que quieras. No puede acabar en una Ciudad ni en un Baluarte tuyos.",
        "Pon la Ficha de Avance en el 0, con el lado «Descubierta».",
        "Pon el dado que has usado en la Casilla de Búsqueda.",
        ...(engine.mapUsable(state)
          ? []
          : [
              "Si la figura ha quedado en un Baluarte de la Sombra o en una Villa tuya, márcalo en el Seguimiento.",
            ]),
      ]) +
      noteHTML(
        "why",
        "Por qué:",
        "Acércate a Mordor, pero piensa dónde te quedas: si la figura comparte región con tropas, Nazgûl o un Baluarte de la Sombra, la próxima vez te buscarán mejor.",
      ) +
      (task.extra
        ? ""
        : actionsHTML(
            button(
              "extraTile",
              "El camino toca un Baluarte de la Sombra: otra loseta",
            ),
          )) +
      doneHTML(task, memory),
  );
function movedSteps(task, memory) {
  const dieToHunt = "Pon el dado que has usado en la Casilla de Búsqueda.";
  if (!state.board.fs.mordor)
    return [
      "Adelanta la Ficha de Avance una casilla. Sigues oculto.",
      dieToHunt,
    ];
  return [
    task.stop
      ? "La loseta tiene el icono de Parada: la figura no avanza."
      : "Avanza la figura una casilla en el Marcador de Mordor (paso " +
        Math.min(mentor.MORDOR_STEPS, memory.mordorStep + 1) +
        " de " +
        mentor.MORDOR_STEPS +
        ").",
    task.reveal
      ? "Gira la Ficha de Avance al lado «Descubierta»: tendrás que ocultarte antes de seguir."
      : "Sigues oculto.",
    dieToHunt,
  ];
}
function movedHTML(task, memory) {
  const { mordor } = state.board.fs;
  let title = "¡No te han visto!";
  if (task.successes || mordor) title = "Seguís adelante";
  else if (!state.dice.hunt) title = "Nadie te busca";
  return cardHTML(
    title,
    "Avanzar la Comunidad",
    (task.successes ? "" : "<p>" + rollsText(task) + "</p>") +
      listHTML(movedSteps(task, memory)) +
      actionsHTML(doneButton()),
  );
}
const STAGE_HTML = {
  [STAGE.DO]: simpleTaskHTML,
  [STAGE.ROLL]: huntRollHTML,
  [STAGE.TILE]: huntTileHTML,
  [STAGE.DAMAGE]: huntDamageHTML,
  [STAGE.REVEALED]: revealedHTML,
  [STAGE.MOVED]: movedHTML,
  [STAGE.WAKE]: wakeHTML,
};
export const taskHTML = (memory) =>
  STAGE_HTML[memory.task.stage](memory.task, memory);
