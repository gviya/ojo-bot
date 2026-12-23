// The Fellowship as the player moves it in an ordinary game: a step and the bot's Hunt after it, hiding, declaring where
// it is, being revealed and entering Mordor (rulebook, chapters VIII and IX). The mentor guides the same things box by
// box (mentor/actions.js). The tracker (state.board) and the figure on the board copy (state.map) change together, and
// what the player has to do on the table besides is told as news (engine/log.js).
import { REGIONS } from "../ref/map.js";
import { CARD, FP_NATIONS, MORDOR_STEPS, STEP_LIMITS } from "./constants.js";
import {
  REROLLS_MAX,
  crebainOnTable,
  huntDice,
  huntTarget,
  rerollsFor,
  rollHunt,
} from "./hunt.js";
import { NEWS, log } from "./log.js";
import { settle } from "./choice.js";
import {
  SIDE,
  controller,
  distance,
  distancesFrom,
  neighboursOf,
  siegeAt,
} from "./map.js";
import { PLAY, notePlay } from "./plays.js";
import { companionLevel, shadowStrongholds } from "./sense.js";
import { fellowshipDeclaredIn } from "./track.js";
import {
  declarationMatters,
  declaredUnconquered,
  leaveTable,
} from "./triggers.js";
import { turnsNow } from "./turns.js";

const name = (id) => REGIONS[id].name;
const MORDOR_GATES = ["morannon", "minasMorgul"];
const PLACES_OF_POWER = new Set(["city", "stronghold"]);
// A City or Stronghold the Free Peoples hold, whoever's it was.
const heldByFP = (map, id) =>
  PLACES_OF_POWER.has(REGIONS[id].site) && controller(map, id) === SIDE.FP;
// One of a Free Peoples nation's that the enemy does not hold: there the Ring-bearers may rest (page 39).
export const isRefuge = (map, id) =>
  heldByFP(map, id) && FP_NATIONS.includes(REGIONS[id].nation);

// ---- Moving

// The bot rolls for the Hunt. `hunters` is what gives it a failed die to roll again (engine/hunt.js), or null when the
// app does not know where the figure stands: then the player asks for each one (searchAgain).
function search(state, turns, hunters) {
  const dice = huntDice(state);
  const crebain = dice > 0 && crebainOnTable(state);
  if (crebain)
    leaveTable(
      state,
      CARD.FLOCKS_OF_CREBAIN,
      "suma 1 a cada dado de esta Tirada de Búsqueda",
    );
  const target = huntTarget(turns.inHunt, crebain);
  const { rolls, again, hits } = rollHunt(
    dice,
    target,
    hunters ? rerollsFor(hunters) : 0,
  );
  return {
    rolls,
    again,
    target,
    hits,
    open: !hunters,
    eye: hits,
    byCard: false,
    stepped: false,
  };
}
// On the Mordor Track nobody rolls: a tile is always drawn, and an Eye does as much damage as there are dice in the Hunt
// Box, the player's from earlier moves included (page 43).
const searchInMordor = (state, turns) => ({
  rolls: [],
  again: [],
  target: 0,
  hits: 1,
  open: false,
  eye: state.dice.hunt + turns.inHunt,
  byCard: false,
  stepped: false,
});
const needs = (target) => (target === 6 ? "un 6" : target + " o más");
function tellSearch(state, { rolls, again, target, hits }) {
  if (!rolls.length) {
    log(state, "No hay dados en la Casilla de Búsqueda: nadie la busca.");
    return;
  }
  log(
    state,
    "El Ojo busca a la Comunidad (necesita " +
      needs(target) +
      "): " +
      rolls.join(", ") +
      (again.length ? "; repite " + again.join(", ") : "") +
      ". " +
      (hits ? "La encuentra." : "No la encuentra."),
  );
}
// A step forward. The die that pays for it goes to the Hunt Box after the Hunt (page 37).
export function advanceFellowship(state, hunters = null) {
  const { fs } = state.board;
  const turns = turnsNow(state);
  if (fs.revealed)
    throw new Error(
      "la Comunidad está descubierta: antes tienes que ocultarla",
    );
  state.playable = {};
  if (fs.mordor) {
    turns.search = searchInMordor(state, turns);
    log(state, "La Comunidad intenta avanzar por Mordor.");
  } else {
    fs.progress = Math.min(STEP_LIMITS["fs.progress"][1], fs.progress + 1);
    log(state, "La Comunidad avanza: Ficha de Avance en " + fs.progress + ".");
    turns.search = search(state, turns, hunters);
    tellSearch(state, turns.search);
  }
  turns.inHunt++;
  notePlay(state, { side: SIDE.FP, what: PLAY.FELLOWSHIP, units: 0 });
}
// The figure goes on along the Mordor Track, when the tile drawn has no Stop icon: the last step destroys the Ring.
export function stepInMordor(state) {
  const { fs } = state.board;
  fs.mordorStep = Math.min(MORDOR_STEPS, fs.mordorStep + 1);
  const search = turnsNow(state)?.search;
  if (search) search.stepped = true;
  log(state, "La Comunidad está en el paso " + fs.mordorStep + " de Mordor.");
}
// An Event card moved it: its die does not go to the Hunt Box.
export function movedByCard(state) {
  const turns = turnsNow(state);
  if (!turns.search || turns.search.byCard) return;
  turns.search.byCard = true;
  turns.inHunt--;
  log(
    state,
    "La ha movido una carta de Evento: el dado no va a la Casilla de Búsqueda.",
  );
}
// Another failed die rolled again, when only the player knows what is in the figure's region.
export const mayReroll = ({ open, rolls, again, target }) =>
  open &&
  again.length <
    Math.min(REROLLS_MAX, rolls.filter((roll) => roll < target).length);
export function searchAgain(state) {
  const { search: made } = turnsNow(state);
  if (!mayReroll(made)) return;
  const { rolls, hits } = rollHunt(1, made.target, 0);
  made.again.push(...rolls);
  made.hits += hits;
  made.eye = made.hits;
  log(state, "El Ojo repite un dado de Búsqueda: " + rolls[0] + ".");
}
export function hideFellowship(state) {
  state.board.fs.revealed = false;
  state.playable = {};
  log(state, "La Comunidad vuelve a estar oculta.");
}

// ---- Where it is

// The regions the figure may go to when the Fellowship is declared: as far as the Progress counter says, or `steps`, over
// borders that can be crossed (page 38).
export function declarePlaces({ board, map }, steps = board.fs.progress) {
  const far = distancesFrom(map.fellowship);
  return Object.keys(REGIONS).filter((id) => far[id] <= steps);
}
// Whether it may be declared and that changes anything: the figure moves, or it stays in a refuge with Corruption to heal
// or a card on the table that this discards. Once in each Phase 2.
export const declaredNow = ({ map, turn }) => map.declared === turn;
export const worthDeclaring = (state) =>
  !state.board.fs.revealed &&
  !state.board.fs.mordor &&
  !declaredNow(state) &&
  (state.board.fs.progress > 0 ||
    (isRefuge(state.map, state.map.fellowship) &&
      (state.board.corruption > 0 || declarationMatters(state))));
// Revealed, it may not end in a City or Stronghold the Free Peoples hold, unless it has not moved at all.
export const revealPlaces = (state, steps = state.board.fs.progress) =>
  declarePlaces(state, steps).filter(
    (id) => !heldByFP(state.map, id) || (id === state.map.fellowship && !steps),
  );
// The Stronghold of the Shadow that the Fellowship has gone by on its way between two regions, in `steps` at most: true when
// every way goes by one or another, false when none does, null when it hangs on the way it took.
function passedBetween(map, from, to, steps) {
  const near = distancesFrom(from);
  if (!(near[to] <= steps)) return null;
  const keeps = shadowStrongholds(map).filter(
    (id) => id !== to && near[id] + distance(id, to) <= steps,
  );
  if (keeps.includes(from)) return from;
  const without = (barred) =>
    distancesFrom(from, (id) => !barred.includes(id))[to] <= steps;
  if (!keeps.length) return false;
  if (without(keeps)) return null;
  return keeps.find((id) => !without([id])) ?? true;
}
// The Fellowship's figure goes to a region: declared, revealed or put there by hand. map.passed remembers the Stronghold of
// the Shadow it has gone by, for the Hunt of the bot's Corruption strategy (strongholdOnItsWay).
export function placeFellowship({ board, map }, to) {
  const from = map.fellowship;
  if (from !== to && !map.passed) {
    const passed = from && passedBetween(map, from, to, board.fs.progress);
    map.passed =
      passed || (passed === false && map.passed === false) ? passed : null;
  }
  map.fellowship = to;
}
function putFigure(state, id) {
  placeFellowship(state, id);
  state.board.fs.progress = 0;
  state.playable = {};
}
// The Hunt or an Event card reveals the Fellowship, whose figure goes to `id` (null on the Mordor Track, or without the map).
export function revealFellowship(state, id = null) {
  const { fs } = state.board;
  fs.revealed = true;
  state.playable = {};
  if (fs.mordor) {
    log(state, "La Comunidad es descubierta en Mordor.");
    return;
  }
  if (!id) {
    fs.progress = 0;
    log(state, "La Comunidad es descubierta.");
    return;
  }
  putFigure(state, id);
  log(state, "La Comunidad es descubierta en " + name(id) + ".");
}
// The player declares where the Fellowship is (Phase 2, while it is hidden).
export function declareFellowship(state, id) {
  const { board, map } = state;
  putFigure(state, id);
  map.declared = state.turn;
  log(state, "Declaras la Comunidad en " + name(id) + ".");
  if (!isRefuge(map, id)) return;
  if (board.corruption > 0) {
    board.corruption--;
    log(
      state,
      "Los Portadores del Anillo descansan: Corrupción " +
        board.corruption +
        ".",
      NEWS,
    );
  }
  fellowshipDeclaredIn(state, REGIONS[id].nation);
  declaredUnconquered(state);
}
// ---- Its way to Mount Doom

// Is there a Stronghold the Shadow holds on the shortest way of the Fellowship to Mount Doom, through the nearer gate of
// Mordor, no more than two regions ahead of where the Progress counter puts it, or has it gone by one (box C14.route)?
// {value, keep, ahead}, `ahead` negative when it is behind and no `keep` when each way has its own; {value, passed} when
// it has gone by one before; {tie} when the ways equally short differ in that (rule 3); {value: null, none} when there is
// none on the way and nobody has said how the figure got where it is.
const REGIONS_AHEAD = 2;
export function strongholdOnItsWay(state) {
  const { board, map, settings } = state;
  const from = map.fellowship;
  if (!from || !settings.tracker) return { value: null };
  if (map.passed) return { value: true, passed: map.passed };
  const { progress } = board.fs;
  const far = distancesFrom(from);
  const length = Math.min(...MORDOR_GATES.map((gate) => far[gate]));
  const gates = MORDOR_GATES.filter((gate) => far[gate] === length);
  const keeps = new Set(shadowStrongholds(map));
  const onwards = (id) =>
    neighboursOf(id).filter(
      (next) =>
        far[next] === far[id] + 1 &&
        gates.some((gate) => far[next] + distance(next, gate) === length),
    );
  // the first Stronghold of each way that goes on from a region, null for the ways that have none so near
  const ahead = (id) => {
    if (keeps.has(id)) return [id];
    const next = far[id] < progress + REGIONS_AHEAD ? onwards(id) : [];
    return next.length ? next.flatMap(ahead) : [null];
  };
  let at = from;
  for (;;) {
    const found = new Set(ahead(at));
    if (!found.has(null)) {
      const keep = found.size === 1 ? [...found][0] : null;
      return { value: true, keep, ahead: keep && far[keep] - progress };
    }
    if (found.size === 1)
      return { value: map.passed === false ? false : null, none: true };
    const { id, tie } = settle(state, "ruta", onwards(at));
    if (tie) return { value: null, tie };
    at = id;
  }
}
// The player has said whether it has gone by one before: remembered until the figure moves.
export function noteItsWay(state, passed) {
  const { value, none } = strongholdOnItsWay(state);
  if (value === null && none) state.map.passed = passed;
}
// Where a group of Companions may go when it leaves the Fellowship: from its figure, as many regions as the Progress
// counter says and the highest level in the group (page 39). They stop on entering a region with a Stronghold the Shadow
// controls, and neither enter nor leave one with a Stronghold of theirs under siege (page 24).
export function separatePlaces({ board, map }, companions) {
  const from = map.fellowship;
  const besieged = (id) => siegeAt(map, id)?.inside.side === SIDE.FP;
  if (besieged(from)) return [from];
  const stops = (id) =>
    REGIONS[id].site === "stronghold" && controller(map, id) === SIDE.SHADOW;
  const far = distancesFrom(from, (id) => !stops(id) && !besieged(id));
  const reach =
    board.fs.progress + Math.max(0, ...companions.map(companionLevel));
  return Object.keys(REGIONS).filter((id) => far[id] <= reach && !besieged(id));
}
// In Phase 2 the Fellowship may go into Mordor from Morannon or Minas Morgul, hidden or not (page 43).
export const mayEnterMordor = (state) =>
  !state.board.fs.mordor && MORDOR_GATES.includes(state.map.fellowship);
export function enterMordor(state) {
  // the figure leaves the map's regions, and what the cards ask of them no longer applies
  Object.assign(state.board.fs, {
    mordor: true,
    mordorStep: 0,
    progress: 0,
    atStart: false,
    inFPSettlement: false,
    inStrongholdOrSea: false,
  });
  state.playable = {};
  log(state, "La Comunidad entra en Mordor.");
  log(
    state,
    "Pon la figura en la primera casilla del Marcador de Mordor y forma otra Reserva de Búsqueda: las losetas que quedaban, todas las de Ojo ya robadas y las especiales que haya puesto en juego una carta (manual, pág. 43).",
    NEWS,
  );
}
