// The grey boxes: JUMPS maps a box's text to the page, start point and die it jumps to (or the kind of jump it is);
// the die names the prompts use; the priority lists whose items are card criteria.
import { DIE_REQUIREMENT, STRATEGY } from "../engine/index.js";
import { normalizeText } from "./graph.js";

// The priority-list boxes whose items are card criteria (check.js verifies the engine understands every item).
export const CARD_CRITERIA_NODES = [
  "C14.disc14",
  "C14.disc18",
  "C14.discF",
  "M14.disc",
  "M14.discF",
  "EV.prefPri",
  "EV.anyPri",
  "EV.discPri",
  "FA.playPri",
  "FA.discPri",
  "BA.sortiePri",
  "BA.wkPri",
  "BA.atkPri",
  "BA.defPri",
];

const JUMPS = [
  [/^Ejército$/, { page: "AR", start: "Ejército", die: DIE_REQUIREMENT.ARMY }],
  [
    /^Ejército 2$/,
    { page: "AR", start: "Ejército 2", die: DIE_REQUIREMENT.ARMY },
  ],
  [
    /^Ejército 3$/,
    { page: "AR", start: "Ejército 3", die: DIE_REQUIREMENT.ARMY },
  ],
  [
    /^Ejército 4$/,
    { page: "AR", start: "Ejército 4", die: DIE_REQUIREMENT.ARMY },
  ],
  [
    /^Ejército 4 \((usa un )?dado de Personaje\)$/,
    { page: "AR", start: "Ejército 4", die: DIE_REQUIREMENT.CHARACTER },
  ],
  [/^Alistar$/, { page: "MU", start: "Alistar", die: DIE_REQUIREMENT.MUSTER }],
  // on the Army page with an Army/Muster die: the die the bot holds is used as a Muster die
  [
    /^Alistar 3$/,
    {
      page: "MU",
      start: "Alistar 3/Carta de Evento de Alistar",
      die: DIE_REQUIREMENT.MUSTER,
      held: true,
    },
  ],
  [
    /^Alistar 2$/,
    { page: "MU", start: "Alistar 2", die: DIE_REQUIREMENT.MUSTER },
  ],
  [
    /^Alistar 3 \/ Carta de Evento de Alistar$/,
    {
      page: "MU",
      start: "Alistar 3/Carta de Evento de Alistar",
      die: DIE_REQUIREMENT.MUSTER,
    },
  ],
  [
    /^Personaje$/,
    { page: "CH", start: "Personaje", die: DIE_REQUIREMENT.CHARACTER },
  ],
  [
    /^Personaje 2$/,
    { page: "CH", start: "Personaje 2", die: DIE_REQUIREMENT.CHARACTER },
  ],
  [
    /^Personaje 3 \/ Reclutar al Rey Brujo$/,
    {
      page: "CH",
      start: "Personaje 3 / Reclutar al Rey Brujo",
      die: DIE_REQUIREMENT.CHAR_OR_MUSTER,
    },
  ],
  [/^Evento$/, { page: "EV", start: "Evento", die: DIE_REQUIREMENT.EVENT }],
  [
    /^Evento \(usa un dado de Personaje\)$/,
    { page: "EV", start: "Evento", die: DIE_REQUIREMENT.CHARACTER },
  ],
  [/^Evento 2$/, { page: "EV", start: "Evento 2", die: DIE_REQUIREMENT.EVENT }],
  [
    /^Evento 2 \(usa un dado de Personaje\)$/,
    { page: "EV", start: "Evento 2", die: DIE_REQUIREMENT.CHARACTER },
  ],
  [
    /^Reclutar Facción$/,
    {
      page: "FA",
      start: "Reclutar Facción",
      die: DIE_REQUIREMENT.FACTION_RECRUIT,
      wome: true,
    },
  ],
  [
    /^Jugar Carta de Facción$/,
    {
      page: "FA",
      start: "Jugar Carta de Facción",
      die: DIE_REQUIREMENT.FACTION_PLAY,
      wome: true,
    },
  ],
  [
    /^Robar Carta de Facción$/,
    {
      page: "FA",
      start: "Robar Carta de Facción",
      die: DIE_REQUIREMENT.FACTION_DRAW,
      wome: true,
    },
  ],
  [/^Fase 5 - continúa/, { kind: "return" }],
  [/^Fase 5 \(usar un Anillo Élfico/, { kind: "ringAny" }],
  [/^Reserva Alistar/, { kind: "reserve" }],
  [
    /^Cambiar a la estrategia Militar/,
    {
      kind: "switch",
      strategy: STRATEGY.MILITARY,
      endWalk: "Fase 3",
      text: "El Ojo cambia a la estrategia Militar. Continúa en «Fase 3» en el diagrama Militar.",
    },
  ],
  [
    /^Cambiar a la estrategia de Corrupción/,
    {
      kind: "switch",
      strategy: STRATEGY.CORRUPTION,
      page: "C14",
      start: "Desde la estrategia Militar",
    },
  ],
  [/^Estrategia .* Fase 5$/, { kind: "endPhase4" }],
  [/^Batalla \(siguiente ronda\)$/, { kind: "battleNext" }],
  [
    /^Batalla \(avance\)$/,
    { kind: "sameWalk", page: "BA", start: "Batalla (avance)" },
  ],
];
export const DIE_REQUIREMENT_NAME = {
  [DIE_REQUIREMENT.ARMY]: "Ejército",
  [DIE_REQUIREMENT.MUSTER]: "Alistar",
  [DIE_REQUIREMENT.CHARACTER]: "Personaje",
  [DIE_REQUIREMENT.EVENT]: "Evento",
  [DIE_REQUIREMENT.CHAR_OR_MUSTER]: "Personaje o de Alistar",
  [DIE_REQUIREMENT.FACTION_RECRUIT]: "facción (Reclutar)",
  [DIE_REQUIREMENT.FACTION_PLAY]: "facción (Jugar)",
  [DIE_REQUIREMENT.FACTION_DRAW]: "facción (Robar)",
};
export function dieWithArticle(requirement) {
  return "un dado de " + (DIE_REQUIREMENT_NAME[requirement] || requirement);
}
// Rule 11: the threat column's "Army" jump for the move towards an exposed target. A Character die it claims makes
// that move only.
export const EXPOSED_ARMY_JUMPS = new Set(["C5.jArmyE", "M5.jArmyE"]);
export function forExposedMove(walk) {
  const frame = walk.stack[walk.stack.length - 1];
  return (
    walk.page === "AR" &&
    walk.die === DIE_REQUIREMENT.CHARACTER &&
    !!frame &&
    EXPOSED_ARMY_JUMPS.has(frame.page + "." + frame.node)
  );
}
export function jumpSpec(boxText) {
  const label = normalizeText(boxText);
  for (const [pattern, spec] of JUMPS) if (pattern.test(label)) return spec;
  return null;
}
