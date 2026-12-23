// The tracker follows the board copy, so that the player writes each thing down once: the Victory Points when a
// Settlement changes hands, the Nazgûl on the map, where the Fellowship's figure stands and the Companions who leave it.
// It follows changes, not totals: what the player has put right by hand in the tracker stays as they left it.
import { REGIONS } from "../ref/map.js";
import { STEP_LIMITS } from "./constants.js";
import { NEWS, log } from "./log.js";
import {
  FELLOWSHIP_START,
  MAP_CHARACTERS,
  MAP_MODE,
  SIDE,
  nazgulInPlay,
  sideOf,
  victoryPoints,
} from "./map.js";

const SETTLEMENTS = new Set(["town", "city", "stronghold"]);
// What the tracker needs to know of the board, to compare it with what it is after a change. Where the figure stands is
// not known until the map is in use: from then on it is read off it.
export const boardFacts = ({ map, settings }) => ({
  shadowVP: victoryPoints(map, SIDE.SHADOW),
  fpVP: victoryPoints(map, SIDE.FP),
  nazgul: nazgulInPlay(map),
  fellowship:
    map.fromStart || settings.map === MAP_MODE.OFF ? null : map.fellowship,
  chars: { ...map.chars },
});
const VP_OF = {
  shadowVP: "la Sombra",
  fpVP: "los Pueblos Libres",
};
function follow(state, key, change) {
  const { board } = state;
  const [min, max] = STEP_LIMITS[key];
  board[key] = Math.min(max, Math.max(min, board[key] + change));
  if (VP_OF[key])
    log(
      state,
      "Puntos de Victoria de " + VP_OF[key] + ": " + board[key] + ".",
      NEWS,
    );
}
// The facts of the region the figure has reached that the cards and the flowcharts look at. A Settlement is a Free
// Peoples one by its nation, whoever holds it (the cards say «invicto» when they mean the other thing).
function figureAt(state, id) {
  const { nation, site } = REGIONS[id];
  Object.assign(state.board.fs, {
    atStart: id === FELLOWSHIP_START,
    inFPSettlement:
      SETTLEMENTS.has(site) && !!nation && sideOf(nation) === SIDE.FP,
    inStrongholdOrSea: site === "stronghold",
  });
  state.playable = {};
}
export function followMap(state, before) {
  const now = boardFacts(state);
  for (const key of ["shadowVP", "fpVP", "nazgul"])
    if (now[key] !== before[key]) follow(state, key, now[key] - before[key]);
  if (now.fellowship && now.fellowship !== before.fellowship)
    figureAt(state, now.fellowship);
}

// ---- The Companions

// Those who may be with the Fellowship: the figures of the box that are neither a minion nor somebody a Companion becomes.
const COMPANIONS = Object.keys(MAP_CHARACTERS).filter(
  (key) =>
    MAP_CHARACTERS[key].side === SIDE.FP &&
    !["gandalfWhite", "aragorn"].includes(key),
);
function changeCompanions(state, change) {
  const { fs } = state.board;
  const [min, max] = STEP_LIMITS["fs.companions"];
  const left = Math.min(max, Math.max(min, fs.companions + change));
  if (left === fs.companions) return;
  fs.companions = left;
  log(
    state,
    "En la Comunidad " +
      (left === 1 ? "queda 1 Compañero." : "quedan " + left + " Compañeros."),
    NEWS,
  );
  // with nobody left, Gollum guides the Ring-bearers (page 37)
  if (!left && !fs.guideGollum)
    log(state, "Gollum es ahora el Guía de la Comunidad.", NEWS);
  fs.guideGollum = !left;
}
// A Companion's figure has been put on the map: he has left the Fellowship. Taken off it again by hand, he never did.
// The mentor, who knows them by name, follows them on its own (mentor/on-map.js).
export function companionLeaves(state, key) {
  if (COMPANIONS.includes(key)) changeCompanions(state, -1);
}
export function companionReturns(state, key) {
  if (COMPANIONS.includes(key)) changeCompanions(state, 1);
}
