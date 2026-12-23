// The Political Track as the Map window shows it. The Shadow nations' boxes are the tracker's (board.nations: steps above
// At War); a Free Peoples nation's stance is the tracker's too (passive, active, At War), and its box is kept with the
// board copy (map.track), so the bot's own play and its saved games do not change. Rulebook: the starting boxes (setup,
// step 11), a passive nation never enters At War, an enemy army in one of its regions turns it active, and a nation
// advances one box when one of its armies is attacked (and then becomes active) or one of its Settlements is captured
// (chapter VII, The Politics of Middle-earth). The cards on the table that depend on it are looked at too (triggers.js).
import { REGIONS } from "../ref/map.js";
import { CARD, FP_NATIONS, FP_STANCE, SHADOW_NATIONS } from "./constants.js";
import { NEWS, log } from "./log.js";
import { TRACK_CAUSE, onTable, tableTriggers } from "./triggers.js";

export const TRACK_BOXES = 3; // boxes above At War
// The Free Peoples' starting boxes, counted above At War: Rohan, the North, the Elves and the Dwarves at the top, Gondor
// on the second box (setup, step 11).
export const FP_TRACK_START = {
  gondor: 2,
  rohan: 3,
  north: 3,
  dwarves: 3,
  elves: 3,
};
const NAME = {
  gondor: "Gondor",
  rohan: "Rohan",
  north: "El Norte",
  dwarves: "Los Enanos",
  elves: "Los Elfos",
  sauron: "Sauron",
  isengard: "Isengard",
  se: "Los Hombres del Sur y del Este",
};
const PLURAL = new Set(["dwarves", "elves", "se"]);
// "Gondor pasa", "Los Elfos pasan"
const says = (nation, verb) =>
  NAME[nation] + " " + verb + (PLURAL.has(nation) ? "n" : "");
const isShadow = (nation) => SHADOW_NATIONS.includes(nation);
// A nation's box, as steps above At War (0 is At War).
export function trackSteps(state, nation) {
  if (isShadow(nation)) return state.board.nations[nation] ?? 0;
  const stance = state.board.nations[nation];
  if (stance === FP_STANCE.WAR) return 0;
  return Math.max(1, state.map?.track?.[nation] ?? FP_TRACK_START[nation]);
}
const where = (steps) =>
  steps === 0
    ? "«En Guerra»"
    : steps === 1
      ? "1 casilla de «En Guerra»"
      : steps + " casillas de «En Guerra»";
function setSteps(state, nation, steps) {
  if (isShadow(nation)) {
    state.board.nations[nation] = steps;
    return;
  }
  state.map.track[nation] = Math.max(1, steps);
  if (steps === 0) state.board.nations[nation] = FP_STANCE.WAR;
  else if (state.board.nations[nation] === FP_STANCE.WAR)
    state.board.nations[nation] = FP_STANCE.ACTIVE;
}
// Move a nation `boxes` towards At War (negative: back). Throws when the rule forbids it; tells whether it has moved.
function advance(state, nation, boxes, why = "") {
  const now = trackSteps(state, nation);
  const next = Math.max(0, Math.min(TRACK_BOXES, now - boxes));
  if (next === now) return false;
  if (
    next === 0 &&
    !isShadow(nation) &&
    state.board.nations[nation] === FP_STANCE.PASSIVE
  )
    throw new Error(
      NAME[nation] +
        ": la Nación está pasiva y no puede entrar en «En Guerra» hasta que se active.",
    );
  setSteps(state, nation, next);
  state.playable = {}; // a nation At War or not changes which cards the bot may play
  log(
    state,
    "Marcador Político: " +
      says(nation, next === 0 ? "pasa" : "queda") +
      " a " +
      where(next) +
      (why ? ": " + why + "." : "."),
    why ? NEWS : undefined,
  );
  return true;
}
// Turn a Free Peoples nation active or passive. A nation At War is active.
function turn(state, nation, active, why = "") {
  state.board.nations[nation] = active ? FP_STANCE.ACTIVE : FP_STANCE.PASSIVE;
  state.playable = {};
  log(
    state,
    "Marcador Político: " +
      says(nation, active ? "se activa" : "vuelve") +
      (active ? "" : " a «Pasiva»") +
      (why ? ": " + why + "." : "."),
    why ? NEWS : undefined,
  );
}
const isPassive = (state, nation) =>
  FP_NATIONS.includes(nation) &&
  state.board.nations[nation] === FP_STANCE.PASSIVE;
// Do something to a nation's marker, then look at the cards on the table that depend on it: the ones the app can settle
// are discarded, and the questions about the others come back, [{card, q}].
function change(state, nation, cause, work) {
  const from = state.board.nations[nation];
  const advanced = work() === true;
  return tableTriggers(state, {
    key: "nations." + nation,
    from,
    to: state.board.nations[nation],
    cause,
    advanced,
  });
}

// ---- By hand (the Map window's Political Track)

// Move a nation `boxes` towards At War (negative: back, to set the app right). Throws when the rule forbids it.
export const moveOnTrack = (state, nation, boxes) =>
  change(
    state,
    nation,
    TRACK_CAUSE.HAND,
    () => advance(state, nation, boxes) && boxes > 0,
  );
export function setActive(state, nation, active) {
  if (state.board.nations[nation] === FP_STANCE.WAR) {
    if (!active)
      throw new Error(
        NAME[nation] + " está En Guerra: ya no puede ser pasiva.",
      );
    return [];
  }
  return change(state, nation, TRACK_CAUSE.HAND, () =>
    turn(state, nation, active),
  );
}

// ---- What the player does with a die (the mentor's guided actions, mentor/on-map.js)

// The nations a Muster die can advance: not those At War, nor a passive one that is a box from it, nor any passive one
// while Threats and Promises is on the table.
export const nationsToAdvance = (state) =>
  FP_NATIONS.filter((nation) => {
    const steps = trackSteps(state, nation);
    if (!isPassive(state, nation)) return steps > 0;
    return steps > 1 && !onTable(state, CARD.THREATS_AND_PROMISES);
  });
export const advanceByDie = (state, nation) =>
  change(state, nation, TRACK_CAUSE.DIE, () => advance(state, nation, 1));
// The passive nation a Companion turns active by ending his move in a region, if he is able to: the one whose City or
// Stronghold is there (page 34). Null when there is none.
export function wokenIn(state, region) {
  const { nation, site } = REGIONS[region];
  return ["city", "stronghold"].includes(site) && isPassive(state, nation)
    ? nation
    : null;
}
export const companionWakes = (state, nation) =>
  change(state, nation, TRACK_CAUSE.COMPANION, () =>
    turn(state, nation, true, "un Compañero acaba allí su movimiento"),
  );

// ---- What follows from the board (engine/consequences.js)

// With Wormtongue on the table, no army that enters Rohan turns it active, and only an attack on Edoras or Helm's Deep
// does (his card; a Companion and a declaration there too, which the player notes by hand).
const ROHAN_HALLS = new Set(["edoras", "helmsDeep"]);
const keptPassive = (state, nation, attackOn = null) =>
  nation === "rohan" &&
  onTable(state, CARD.WORMTONGUE) &&
  !ROHAN_HALLS.has(attackOn);
// An enemy army has entered one of the nation's regions: it becomes active.
export function nationEntered(state, nation) {
  if (!isPassive(state, nation)) return;
  if (keptPassive(state, nation)) {
    log(
      state,
      "Marcador Político: Rohan sigue «Pasiva» por «Lengua de Serpiente».",
    );
    return;
  }
  change(state, nation, TRACK_CAUSE.ENTRY, () =>
    turn(state, nation, true, "un Ejército enemigo entra en su territorio"),
  );
}
// The Fellowship has declared itself in one of the nation's Cities or Strongholds: it becomes active, Rohan too with
// Wormtongue on the table.
export function fellowshipDeclaredIn(state, nation) {
  if (isPassive(state, nation))
    change(state, nation, TRACK_CAUSE.DECLARED, () =>
      turn(state, nation, true, "la Comunidad se declara en su territorio"),
    );
}
// Advance one box; a nation still passive stops a box short of At War.
function advanceOne(state, nation, why) {
  if (isPassive(state, nation) && trackSteps(state, nation) === 1) {
    log(
      state,
      "Marcador Político: " +
        says(nation, "no avanza") +
        ": la Nación está pasiva y ya está a una casilla de «En Guerra».",
    );
    return false;
  }
  return advance(state, nation, 1, why);
}
// One of the nation's armies has been attacked in `region`: it becomes active and advances one box.
export function nationAttacked(state, nation, region = null) {
  change(state, nation, TRACK_CAUSE.ATTACK, () => {
    if (isPassive(state, nation) && !keptPassive(state, nation, region))
      turn(state, nation, true, "un Ejército suyo ha sido atacado");
    return advanceOne(state, nation, "un Ejército suyo ha sido atacado");
  });
}
// One of the nation's Settlements has been captured: it advances one box. The rulebook does not say a capture alone
// activates a nation (the army that enters does).
export function settlementCaptured(state, nation) {
  change(state, nation, TRACK_CAUSE.CAPTURE, () =>
    advanceOne(state, nation, "le han capturado un Asentamiento"),
  );
}
// The Free Peoples' boxes are known once the board copy is kept from the start of the game, or once the player says
// they match the table (a game saved before the app kept them starts with the setup boxes, unsure).
export const trackKnown = (state) => !!state.map && !state.map.trackUnsure;
export const TRACK_NATIONS = [...SHADOW_NATIONS, ...FP_NATIONS];
