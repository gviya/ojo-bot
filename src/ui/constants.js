// The modal names, the limits, the tooltip geometry, the localStorage keys and the legal notice.

// The modals (modals/) by the `name` passed to openModal.
export const MODAL = {
  GLOSSARY: "glossary",
  FLOW: "flow",
  RULES: "rules",
  CALC: "calc",
  SAVE: "save",
  SETTINGS: "settings",
  JUMP: "jump",
  HELP: "help",
  DEBUG: "debug",
  ASK: "ask",
  TOOLS: "tools",
  HELPER: "helper",
  COMPONENTS: "components",
  GUIDE: "guide",
  MAP: "map",
};
// The Map window's forms (modals/map-forms.js), by the `form` passed to openModal and the data-form of a button.
export const MAP_FORM = {
  MOVE: "move",
  ATTACK: "attack",
  LOSS: "loss",
  MUSTER: "muster",
  FIX: "fix",
  MORE: "more",
};
// The name of this version, and what it is.
export const APP_NAME = "El Ojo sin Párpado";
export const APP_SUBTITLE = "Rival automático para Guerra del Anillo";
export const UNDO_DEPTH = 60; // snapshots kept for Undo
export const LOG_ROWS_SHOWN = 40;
export const TOOLTIP = {
  MAX_WIDTH: 360,
  VIEWPORT_MARGIN: 12,
  EDGE_MARGIN: 8,
  GAP: 8,
};
export const STORAGE_KEY = {
  AUTOSAVE: "ojo.autosave",
  BROKEN_AUTOSAVE: "ojo.autosave.broken",
  SLOTS: "ojo.slots",
  OPTIONS: "ojo.opts",
  DEBUG: "ojo.debug",
  PROBE: "ojo.probe",
};
export const LEGAL =
  '<p><b>Para jugar necesitas un ejemplar de Guerra del Anillo (2.ª edición).</b> Esta aplicación decide lo que hace la Sombra; no sustituye el tablero, las figuras, los dados ni las cartas. Con la opción Guerreros de la Tierra Media activada, también necesitas esa expansión.</p><p>El Ojo sin Párpado es un proyecto de gviya, hecho con ayuda de IA (Claude) y sin ánimo de lucro. <a href="https://github.com/gviya/ojo-bot" target="_blank" rel="noopener">Código y documentación en GitHub<span class="sr"> (se abre en una pestaña nueva)</span></a>.</p><p>Está basado en <a href="https://boardgamegeek.com/filepage/141333/queller-bot-solo-play" target="_blank" rel="noopener">Queller Bot for War of the Ring<span class="sr"> (se abre en una pestaña nueva)</span></a>, © Quitch, con licencia <a href="https://creativecommons.org/licenses/by-nc/4.0/deed.es" target="_blank" rel="noopener">Creative Commons Atribución-NoComercial 4.0 Internacional<span class="sr"> (se abre en una pestaña nueva)</span></a>, y en el código de <a href="https://github.com/Quitch/wotr-queller-bot" target="_blank" rel="noopener">Queller Bot Runner<span class="sr"> (se abre en una pestaña nueva)</span></a>, también de Quitch, con licencia MIT. Los diagramas, las reglas y el glosario del bot están traducidos al español y adaptados. Su autor no ha revisado esta versión ni la respalda.</p><p>War of the Ring (Guerra del Anillo), Middle-earth y The Lord of the Rings, así como los personajes, objetos, acontecimientos y lugares que aparecen en ellos, son marcas registradas de Middle-earth Enterprises, LLC, utilizadas bajo licencia por Ares Games srl. War of the Ring Second Edition y Warriors of Middle-earth © Ares Games srl. Lo que se dice aquí de cada carta es un resumen, no su texto: manda siempre la carta. El mapa y los dibujos son propios. Esta es una herramienta no oficial hecha por aficionados y no está afiliada a Ares Games, Middle-earth Enterprises ni Devir, ni cuenta con su respaldo o patrocinio.</p>';
