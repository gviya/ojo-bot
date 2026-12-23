// The army value calculator: its inputs live in this module while the page is open.
import { escapeHTML as esc, formatText as fmt } from "../ui/dom.js";
import * as engine from "../game.js";
import { levelInfo } from "../ui/levels.js";
import * as ui from "../ui/index.js";

const CALC_DEFAULTS = {
  reg: 0,
  elite: 0,
  lead: 0,
  cotw: 0,
  fort: false,
  strong: false,
  sortie: false,
};
let calc = { ...CALC_DEFAULTS };
const calcContent = () => ({
  title: "Calculadora de valor de Ejército",
  body: calcHTML(),
  narrow: true,
});
// The army value calculator.
const CALC_MAX = { reg: 10, elite: 10, lead: 10, cotw: 5 };
// The army value rules (glossary: *value*).
const ARMY_VALUE = {
  ELITE_HITS: 2,
  MAX_COMBAT_DICE: 5,
  MAX_LEADERSHIP: 5,
  STRONGEST_UNITS: 5, // a Stronghold defender counts the hits of its five strongest units
  FORTIFICATION_BONUS: 1,
  STRONGHOLD_MULTIPLIER: 1.5,
  SORTIE_MULTIPLIER: 0.5,
};
function calcHTML() {
  const number = (key, label) =>
    ui.numberRowHTML(
      "c-" + key,
      fmt(label),
      calc[key],
      'data-cs="' + key + '"',
    );
  const checkbox = (key, label) =>
    ui.checkboxRowHTML(
      "c-" + key,
      fmt(label),
      calc[key],
      'data-c="' + key + '"',
    );
  return (
    '<div class="body"><p class="notice">' +
    fmt(
      "El *valor* de un Ejército según el glosario. Impactos: 1 por unidad Regular, " +
        ARMY_VALUE.ELITE_HITS +
        " por unidad de Élite. Dados de Combate: uno por unidad de Ejército, máximo " +
        ARMY_VALUE.MAX_COMBAT_DICE +
        ". Liderazgo: máximo " +
        ARMY_VALUE.MAX_LEADERSHIP +
        " y no más que el número de unidades de Ejército.",
    ) +
    '</p><div class="calc tracker">' +
    number("reg", "Unidades Regulares") +
    number("elite", "Unidades de Élite") +
    number("lead", "Liderazgo (Nazgûl, Líderes, Servidores, Compañeros)¹") +
    number(
      "cotw",
      "Capitanes del Oeste (solo los Pueblos Libres; cada uno suma un dado de Combate)",
    ) +
    checkbox(
      "fort",
      "Defiende en una región con una Fortificación o una Ciudad",
    ) +
    checkbox(
      "strong",
      "Defiende en un Baluarte (×" +
        ARMY_VALUE.STRONGHOLD_MULTIPLIER +
        ", impactos de las cinco unidades más fuertes)",
    ) +
    checkbox("sortie", "Salida (×" + ARMY_VALUE.SORTIE_MULTIPLIER + ")") +
    '<div class="out">' +
    calcOut() +
    '</div><p class="notice" style="margin-top:10px">' +
    fmt(
      "¹ Al comprobar si un Ejército es *móvil*, no cuentes a Saruman en su Liderazgo.",
    ) +
    "</p></div></div>"
  );
}
// An Army's *value* from the calculator's inputs: {value, lines} (lines say how it was reached).
export function armyValue(inputs) {
  const units = inputs.reg + inputs.elite;
  const lines = [];
  let hits = inputs.reg + ARMY_VALUE.ELITE_HITS * inputs.elite;
  if (inputs.strong) {
    const top = Math.min(ARMY_VALUE.STRONGEST_UNITS, units);
    const eliteCounted = Math.min(top, inputs.elite);
    hits = eliteCounted * ARMY_VALUE.ELITE_HITS + (top - eliteCounted);
    lines.push("Impactos (las cinco unidades más fuertes): " + hits);
  } else lines.push("Impactos: " + hits);
  const dice = Math.min(ARMY_VALUE.MAX_COMBAT_DICE, units + inputs.cotw);
  lines.push("Dados de Combate: " + dice);
  const lead = Math.min(
    ARMY_VALUE.MAX_LEADERSHIP,
    Math.min(inputs.lead, units),
  );
  lines.push("Liderazgo: " + lead);
  let value = hits + dice + lead;
  if (inputs.fort) {
    value += ARMY_VALUE.FORTIFICATION_BONUS;
    lines.push("Fortificación/Ciudad: +" + ARMY_VALUE.FORTIFICATION_BONUS);
  }
  if (inputs.strong) {
    value = Math.floor(value * ARMY_VALUE.STRONGHOLD_MULTIPLIER);
    lines.push(
      "Baluarte: ×" +
        ARMY_VALUE.STRONGHOLD_MULTIPLIER +
        " redondeando hacia abajo",
    );
  }
  if (inputs.sortie) {
    value = Math.floor(value * ARMY_VALUE.SORTIE_MULTIPLIER);
    lines.push(
      "Salida: ×" + ARMY_VALUE.SORTIE_MULTIPLIER + " redondeando hacia abajo",
    );
  }
  return { value, lines };
}
// What the difficulty level adds when the bot compares this Army with an enemy one to see whether it is aggressive.
export function levelAdjustment(value, state = ui.state) {
  const change = state ? engine.boldness(state) : 0; // no game yet, no level
  if (!change) return "";
  return (
    "Nivel " +
    levelInfo(engine.levelOf(state)).name +
    ": si es un Ejército de la Sombra y quieres saber si es *agresivo* o *móvil*, cuéntalo como " +
    (value + change) +
    " (" +
    value +
    (change > 0 ? " + " : " − ") +
    Math.abs(change) +
    "). El de los Pueblos Libres se queda como está."
  );
}
function calcOut() {
  const { value, lines } = armyValue(calc);
  const adjustment = levelAdjustment(value);
  return (
    '<div class="n">' +
    value +
    "</div><div>" +
    fmt("*Valor* del Ejército") +
    "</div><ul>" +
    lines.map((line) => "<li>" + esc(line) + "</li>").join("") +
    "</ul>" +
    (adjustment ? '<p class="levelNote">' + fmt(adjustment) + "</p>" : "")
  );
}
function wireCalcModal(modal, el) {
  const showResult = () => (el.querySelector(".out").innerHTML = calcOut());
  el.querySelectorAll("[data-c]").forEach(
    (input) =>
      (input.oninput = () => {
        const key = input.dataset.c;
        calc[key] =
          input.type === "checkbox"
            ? input.checked
            : Math.max(0, +input.value || 0);
        showResult();
      }),
  );
  ui.onClickEach(
    "[data-cs]",
    (button) => {
      const key = button.dataset.cs;
      calc[key] = Math.max(
        0,
        Math.min(CALC_MAX[key], calc[key] + +button.dataset.d),
      );
      el.querySelector("#c-" + key + "-n").textContent = calc[key];
      showResult();
    },
    el,
  );
  el.querySelector("#calcClear").onclick = () => {
    Object.assign(calc, CALC_DEFAULTS);
    for (const key in CALC_MAX) {
      const counter = el.querySelector("#c-" + key + "-n");
      if (counter) counter.textContent = calc[key];
    }
    el.querySelectorAll("[data-c]").forEach((input) => {
      if (input.type === "checkbox") input.checked = !!calc[input.dataset.c];
      else input.value = calc[input.dataset.c];
    });
    showResult();
  };
}

// What the modal framework needs to show this modal.
export const calculator = {
  content: calcContent,
  wire: wireCalcModal,
  headerButtons:
    '<button type="button" class="btn" id="calcClear">Borrar</button>',
};
