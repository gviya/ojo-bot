// The plain-words version of a flowchart question (ref/questions.js): what it asks, how to check it and the button of
// the step-by-step helper. Off with the "plain" setting, which shows the diagram's own text.
import { artHTML } from "../art/index.js";
import { QUESTIONS } from "../ref/questions.js";
import { MODAL } from "./constants.js";
import { formatText } from "./dom.js";
import { levelNoteHTML } from "./levels.js";
import { state } from "./session.js";

// The entry for the open prompt, or null (no plain version, or the player prefers the original text). A text two boxes
// share has one entry per box, under its "PAGE.node".
export function plainQuestion(prompt, walk) {
  if (state && !state.settings.plain) return null;
  const boxKey = walk.page + "." + walk.node;
  if (prompt.items && Object.hasOwn(QUESTIONS, boxKey))
    return QUESTIONS[boxKey];
  return Object.hasOwn(QUESTIONS, prompt.text) ? QUESTIONS[prompt.text] : null;
}
const HELPER_LABEL = {
  threat: "¿Hay una amenaza?",
  exposed: "¿Hay algo expuesto?",
  mobile: "¿Es móvil?",
  aggressive: "¿Es agresivo?",
};
const helperButtonsHTML = (topics) =>
  '<div class="helpers"><span>Ayúdame a comprobarlo:</span>' +
  topics
    .map(
      (topic) =>
        '<button type="button" class="btn small" data-helper="' +
        topic +
        '">' +
        HELPER_LABEL[topic] +
        "</button>",
    )
    .join("") +
  '<button type="button" class="btn small" data-modal="' +
  MODAL.CALC +
  '">Calculadora</button></div>';
// How to check the question, with the diagram's own text at the end. Open to begin with; once closed it stays
// closed (ui/render.js keeps the state of a <details> by its data-key).
export function howToHTML(plain, prompt) {
  return (
    '<details class="howto" data-key="how"' +
    (plain.look || plain.example ? " open" : "") +
    "><summary>Cómo comprobarlo</summary>" +
    (plain.look
      ? "<ul>" +
        plain.look.map((line) => "<li>" + formatText(line) + "</li>").join("") +
        "</ul>"
      : "") +
    (plain.example
      ? "<p><b>Ejemplo:</b> " + formatText(plain.example) + "</p>"
      : "") +
    levelNoteHTML([prompt.text, ...(plain.look || [])].join(" ")) +
    artHTML(plain.art) +
    (plain.why
      ? "<p><b>Por qué lo pregunta:</b> " + formatText(plain.why) + "</p>"
      : "") +
    '<p class="orig">En el diagrama: «' +
    formatText(prompt.text) +
    "»</p></details>" +
    (plain.helper ? helperButtonsHTML(plain.helper) : "")
  );
}
