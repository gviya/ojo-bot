// The rules modal: the numbered rules, the turn sequence and the key to the flowcharts.
import { RULES } from "../ref/rules.js";
import { TURN } from "../ref/turn.js";
import { escapeHTML as esc, formatText as fmt } from "../ui/dom.js";
import * as ui from "../ui/index.js";

const rulesContent = () => ({
  title: "Reglas generales",
  body: rulesHTML(),
  narrow: true,
});
function rulesHTML() {
  let html =
    '<div class="body rules"><p class="notice">Los diagramas y la guía de aprendizaje remiten a estos números.</p>';
  for (const [section, rules] of RULES) {
    html +=
      "<h3>" +
      esc(section) +
      '</h3><ol role="list">' +
      rules
        .map(
          ([number, text]) =>
            '<li><span class="n">' +
            number +
            "</span><span>" +
            fmt(text) +
            "</span></li>",
        )
        .join("") +
      "</ol>";
  }
  html +=
    '<h3>Secuencia del turno</h3><ol role="list">' +
    TURN.map(
      ([phase, text]) =>
        '<li><span class="n"></span><span><b>' +
        esc(phase) +
        ".</b> " +
        fmt(text) +
        "</span></li>",
    ).join("") +
    "</ol>";
  html +=
    '<h3>Leyenda de los diagramas</h3><p class="notice" style="max-width:75ch">Una elipse verde es un punto de inicio. Una elipse roja es una acción: si el Ojo puede hacerla legalmente, la hace y se detiene; si no, aplica la regla 36. Un rectángulo redondeado amarillo o azul es una decisión de sí o no sobre el tablero en ese momento; bajo «Se cumple ALGUNA condición» es Sí cuando se cumple al menos una de las condiciones de la lista, y bajo «Se cumplen TODAS las condiciones» solo cuando se cumplen todas. Una casilla gris rayada es un salto al punto de inicio con ese nombre, normalmente en otro diagrama; un dado entre paréntesis indica que se usa ese dado. Una casilla morada es una lista de prioridades (reglas 37 y 38). Una casilla naranja es un paso: hazlo y continúa. «– GTM –» marca una casilla o una condición que solo se aplica con Guerreros de la Tierra Media: sin la expansión, responde No a esa decisión, ignora esa condición y salta esa casilla gris. El texto en negrita con la marca del anillo ' +
    ui.ringIcon() +
    " es una condición del Anillo Élfico (regla 43): si se cumple y al Ojo le falta el dado que la regla 46 indica, usa un Anillo Élfico. «Fase 5 - continúa desde donde venías» significa volver a la casilla gris que te envió aquí (en el diagrama de la Fase 5 o en la página de otro dado) y seguir la flecha que sale de ella.</p></div>";
  return html;
}

// What the modal framework needs to show this modal.
export const rules = {
  content: rulesContent,
};
