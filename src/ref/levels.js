// The difficulty levels in the player's words (what each one changes is in engine/level.js). Data only.
// `note` goes under the questions where the level changes how two Armies are compared.
// In any text, *term* marks a glossary term (rendered as a tooltip link).
export const LEVELS = [
  {
    id: "easy",
    name: "Fácil",
    summary: "Prudente y despistado. Ideal para la primera partida.",
    changes: [
      "Aparta solo los dados de Búsqueda que obliga el manual.",
      "Solo ataca con mucha ventaja.",
      "Juega y descarta las cartas al azar, entre las que puede.",
      "No usa los Anillos Élficos.",
    ],
    note: "Nivel Fácil: el Ojo es prudente. Para ver si un Ejército suyo es *agresivo*, réstale 3 a su *valor*.",
  },
  {
    id: "normal",
    name: "Normal",
    summary: "El Ojo juega con los diagramas de Queller Bot, sin cambios.",
    changes: [
      "Sigue los diagramas al pie de la letra, salvo en lo que decide su propio plan, si lo tiene activado.",
    ],
    note: null,
  },
  {
    id: "hard",
    name: "Difícil",
    summary: "Más atrevido y con mejor uso de lo que tiene.",
    changes: [
      "Aparta más dados de Búsqueda cuanto más avanzas, y todavía más si ya tienes Corrupción, hasta un tercio de los suyos.",
      "Ataca un poco antes.",
      "Juega primero la carta que más le sirve en ese momento. Para descartar, o para gastarla en una batalla, elige la que menos falta le hace.",
      "Si le sobra un dado, conserva los que mejor le van a su estrategia.",
    ],
    note: "Nivel Difícil: el Ojo es más atrevido. Para ver si un Ejército suyo es *agresivo*, súmale 1 a su *valor*.",
  },
  {
    id: "veryHard",
    name: "Muy difícil",
    summary: "No te deja respirar. Para cuando ya domines el juego.",
    changes: [
      "Te busca desde el primer turno, y puede apartar hasta la mitad de sus dados.",
      "Ataca todavía antes y alarga más los asaltos.",
      "Usa las cartas y los dados como en Difícil.",
    ],
    note: "Nivel Muy difícil: el Ojo es muy atrevido. Para ver si un Ejército suyo es *agresivo*, súmale 2 a su *valor*.",
  },
];
export const FAIR_PLAY =
  "En ningún nivel hace trampas: tira los mismos dados, roba las mismas cartas y cumple el manual. Solo cambia cómo usa lo que le toca.";
