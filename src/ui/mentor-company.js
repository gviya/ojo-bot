// The mentor's cards about the Companions (mentor/company.js): who is the Guide now, where everybody is when the
// tracker's number says somebody has left, and who goes in the group that is being separated.
import * as mentor from "../mentor/index.js";
import { PLACE } from "../mentor/index.js";
import {
  actionsHTML,
  button,
  cardHTML,
  noteHTML,
  sourceHTML,
} from "./mentor-parts.js";
import { state } from "./session.js";

const levelText = (level) =>
  level === null ? "mira el Nivel en su carta" : "Nivel " + level;
const namesText = (companions) =>
  companions
    .map(({ name }) => name)
    .join(", ")
    .replace(/, ([^,]*)$/, " y $1");
const PLACE_NAME = {
  [PLACE.WITH]: "Con la Comunidad",
  [PLACE.MAP]: "En el mapa",
  [PLACE.FALLEN]: "Eliminado",
};
// The Guide has left: the player chooses another before going on.
export function guideCardHTML(memory) {
  const { candidates, why, tip } = mentor.guideAdvice(state, memory);
  return cardHTML(
    "Elige un nuevo Guía",
    "El Guía ha dejado la Comunidad",
    "<p>El Guía es siempre un Compañero del Nivel más alto que quede. " +
      (candidates.length > 1
        ? "Pueden serlo " + namesText(candidates) + "."
        : "Solo puede serlo " + namesText(candidates) + ".") +
      " Pon su carta arriba del montón, en la Casilla de Guía.</p>" +
      (candidates.some(({ level }) => level === null)
        ? noteHTML(
            "careful",
            "Cuidado:",
            "El Nivel de alguno solo está en su carta. Compáralo: si es más bajo que el de otro, no puede ser el Guía.",
          )
        : "") +
      noteHTML("why", "Por qué importa:", why) +
      sourceHTML({ tip, page: "37 y 42" }) +
      actionsHTML(
        ...candidates.map(({ id, name, level }) =>
          button("guide", name + " (" + levelText(level) + ")", { value: id }),
        ),
      ),
  );
}
// Phase 2: the Guide there is now, and the others who could take the place.
export function guideRowHTML(memory) {
  const { candidates, tip } = mentor.guideAdvice(state, memory);
  const others = candidates.filter(({ id }) => id !== memory.guide);
  return (
    noteHTML(
      "now",
      "Tu Guía:",
      mentor.guideName(memory) +
        "." +
        (others.length ? "" : " Nadie más puede serlo ahora mismo."),
    ) +
    (others.length ? sourceHTML({ tip }) : "") +
    actionsHTML(
      ...others.map(({ id, name }) =>
        button("guide", "Cambiar a " + name, { value: id }),
      ),
      button("askCompany", "Revisar los Compañeros", { cls: "ghost" }),
    )
  );
}
// Where everybody is, when the number in the tracker and the names do not agree, or the player asks for it.
const placeOptions = (id) =>
  Object.entries({
    ...PLACE_NAME,
    ...(mentor.CHANGES[id]
      ? { [PLACE.CHANGED]: "Ya es " + mentor.CHANGES[id] }
      : {}),
  });
export const companyCardHTML = (memory) =>
  cardHTML(
    "¿Dónde está cada Compañero?",
    "Los Compañeros",
    "<p>" +
      (memory.askCompany
        ? "Marca dónde está cada uno. El número de Compañeros del Seguimiento se ajusta solo."
        : "El número de Compañeros del Seguimiento ha cambiado. Dime quién se ha ido, porque mis consejos dependen de quién queda.") +
      '</p><div class="tracker">' +
      mentor.COMPANIONS.map(
        ({ id, name }) =>
          '<div class="row"><label for="mc-' +
          id +
          '">' +
          name +
          '</label><select id="mc-' +
          id +
          '" data-mentor-place="' +
          id +
          '">' +
          placeOptions(id)
            .map(
              ([place, label]) =>
                '<option value="' +
                place +
                '"' +
                (memory.company[id] === place ? " selected" : "") +
                ">" +
                label +
                "</option>",
            )
            .join("") +
          "</select></div>",
      ).join("") +
      "</div>" +
      actionsHTML(button("companyPlaced", "Ya está", { cls: "primary" })),
  );
// Who goes in the group being separated, and how far it can go.
export function leavingHTML({ leaving }, memory) {
  const company = mentor.withFellowship(memory);
  const group = company.filter(({ id }) => leaving.includes(id));
  const { level, unknown } = mentor.highestLevel(group);
  const { progress } = state.board.fs;
  let reach = "Marca al menos a uno.";
  if (group.length && unknown.length)
    reach =
      "El grupo llega hasta tantas regiones como " +
      progress +
      " más el Nivel más alto. Mira el de " +
      namesText(unknown) +
      " en su carta" +
      (level ? "; los demás llegan como mucho a " + level : "") +
      ".";
  else if (group.length)
    reach =
      "El grupo puede llegar a " +
      (progress + level) +
      " regiones: " +
      progress +
      " de la Ficha de Avance y " +
      level +
      " del Nivel más alto.";
  return (
    '<h4>¿Quién se va?</h4><div class="tracker">' +
    company
      .map(
        ({ id, name, level: own }) =>
          '<label class="row chk"><span><span class="lt">' +
          name +
          " (" +
          levelText(own) +
          ")" +
          (id === memory.guide ? ", tu Guía" : "") +
          '</span></span><input type="checkbox" id="ml-' +
          id +
          '" data-mentor-check="leaves" data-v="' +
          id +
          '"' +
          (leaving.includes(id) ? " checked" : "") +
          "></label>",
      )
      .join("") +
    "</div>" +
    noteHTML("now", "Hasta dónde:", reach)
  );
}
