// The step-by-step helper modal: works out a glossary idea with one small question at a time (ref/helpers.js). Its
// place in the steps lives in this module while the modal is open.
import * as engine from "../game.js";
import { HELPERS } from "../ref/helpers.js";
import { MODAL } from "../ui/constants.js";
import { formatText as fmt } from "../ui/dom.js";
import * as ui from "../ui/index.js";
import { armyValue } from "./calc.js";
import { closeModal, renderModal } from "./framework.js";

const END_PREFIX = "end:";
const SIDE_MAX = 10; // units or leadership a comparison's stepper reaches (the stacking limit)
const newSide = (strong) => ({
  reg: 0,
  elite: 0,
  lead: 0,
  fort: false,
  strong: !!strong,
});
let run = null; // {modal, topic, step, past: [step], sides: [side, side]}
const currentStep = () => HELPERS[run.topic].steps[run.step];
function goTo(step) {
  run.step = step;
  const compare = currentStep()?.compare;
  if (compare) run.sides = [newSide(false), newSide(compare.stronghold)];
}
// Opening the helper starts it again at its first step; a re-render of the same modal keeps its place.
function beforeRender(modal) {
  if (run?.modal === modal) return;
  const topic = Object.hasOwn(HELPERS, modal.arg) ? modal.arg : "threat";
  run = { modal, topic, past: [], sides: [] };
  goTo(HELPERS[topic].start);
}
// Whether the first Army reaches what the comparison needs. `edge` is what the difficulty level adds to an attacking
// Shadow Army ("equal" comparisons: the aggressive ones).
export function comparisonMet(compare, [first, second], edge = 0) {
  const a =
      armyValue({ cotw: 0, ...first }).value +
      (compare.needs === "more" ? 0 : edge),
    b = armyValue({ cotw: 0, ...second }).value;
  return compare.needs === "more" ? a > b : a >= b;
}
const SIDE_NUMBERS = [
  ["reg", "Regulares"],
  ["elite", "Élites"],
  ["lead", "Liderazgo"],
];
function sideHTML(title, index) {
  const side = run.sides[index];
  const checkbox = (key, label) =>
    ui.checkboxRowHTML(
      "h-" + index + "-" + key,
      label,
      side[key],
      'data-hc="' + index + "." + key + '"',
    );
  return (
    '<section class="tracker"><h3>' +
    title +
    "</h3>" +
    SIDE_NUMBERS.map(([key, label]) =>
      ui.numberRowHTML(
        "h-" + index + "-" + key,
        label,
        side[key],
        'data-hs="' + index + "." + key + '"',
      ),
    ).join("") +
    (index === 1
      ? checkbox("fort", "En una Ciudad o Fortificación") +
        checkbox("strong", "En un Baluarte")
      : "") +
    '<p class="sideValue">' +
    fmt("*Valor*") +
    ': <b id="h-' +
    index +
    '-value">' +
    armyValue({ cotw: 0, ...side }).value +
    "</b></p></section>"
  );
}
const helpButton = (answer, label, cls) =>
  '<button type="button" class="btn ' +
  cls +
  '" data-help="' +
  answer +
  '">' +
  label +
  "</button>";
// What a step shows: its text and the buttons that answer it.
const compareStep = (compare) => ({
  main:
    '<p class="q">' +
    fmt(compare.text) +
    "</p>" +
    (compare.needs === "equal" && engine.boldness(ui.state)
      ? '<p class="notice">El nivel de dificultad ya está contado al comparar.</p>'
      : "") +
    '<div class="sides">' +
    sideHTML(compare.first, 0) +
    sideHTML(compare.second, 1) +
    "</div>",
  buttons: helpButton("compare", "Comparar", "primary"),
});
const questionStep = (step) => ({
  main:
    '<p class="q">' +
    fmt(step.ask) +
    "</p>" +
    (step.hint ? '<p class="notice">' + fmt(step.hint) + "</p>" : ""),
  buttons: helpButton("yes", "Sí", "yes") + helpButton("no", "No", "no"),
});
const endStep = (text) => ({
  main:
    '<div class="result" role="status"><div class="big">' +
    fmt(text) +
    "</div></div>",
  buttons: helpButton("close", "Volver a la pregunta", "primary"),
});
function stepView(helper) {
  if (run.step.startsWith(END_PREFIX))
    return endStep(helper.ends[run.step.slice(END_PREFIX.length)]);
  const step = currentStep();
  return step.compare ? compareStep(step.compare) : questionStep(step);
}
function helperContent() {
  if (!run) beforeRender({ name: MODAL.HELPER });
  const helper = HELPERS[run.topic];
  const { main, buttons } = stepView(helper);
  const started = run.past.length > 0;
  return {
    title: helper.title,
    body:
      '<div class="body helper">' +
      (started ? "" : '<p class="notice">' + fmt(helper.intro) + "</p>") +
      main +
      '<div class="answers">' +
      buttons +
      (started ? helpButton("back", "Paso anterior", "ghost") : "") +
      "</div></div>",
    narrow: true,
  };
}
function answerStep(answer) {
  if (answer === "back") goTo(run.past.pop());
  else {
    const step = currentStep();
    const met =
      answer === "compare"
        ? comparisonMet(step.compare, run.sides, engine.boldness(ui.state))
        : answer === "yes";
    run.past.push(run.step);
    goTo(met ? step.yes : step.no);
  }
  renderModal();
}
function wireHelper(modal, el) {
  const showValue = (index) =>
    (el.querySelector("#h-" + index + "-value").textContent = armyValue({
      cotw: 0,
      ...run.sides[index],
    }).value);
  ui.onClickEach(
    "[data-help]",
    (button) => {
      const answer = button.dataset.help;
      if (answer === "close") closeModal();
      else answerStep(answer);
    },
    el,
  );
  ui.onClickEach(
    "[data-hs]",
    (button) => {
      const [index, key] = button.dataset.hs.split(".");
      const side = run.sides[index];
      side[key] = Math.max(
        0,
        Math.min(SIDE_MAX, side[key] + +button.dataset.d),
      );
      el.querySelector("#h-" + index + "-" + key + "-n").textContent =
        side[key];
      showValue(index);
    },
    el,
  );
  el.querySelectorAll("[data-hc]").forEach(
    (input) =>
      (input.onchange = () => {
        const [index, key] = input.dataset.hc.split(".");
        run.sides[index][key] = input.checked;
        showValue(index);
      }),
  );
}

// What the modal framework needs to show this modal.
export const helper = {
  beforeRender,
  content: helperContent,
  wire: wireHelper,
};
