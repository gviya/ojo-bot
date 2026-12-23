// Which cards are playable: the die held is checked by the app, and the player is asked about each condition the app
// cannot judge (the answers are kept until the bot's next action, see forgetLastAction in walk/phases.js). What the map
// is sure of, about a condition or about the card itself, it settles with «Usar el mapa: Responder», and tells next to the
// question otherwise. Settled so, nothing is written down: a card in the bot's hand stays hidden from the player until it
// is played, and the board may change before it is looked at again.
import * as engine from "../engine/index.js";
import { DIE_REQUIREMENT, FACE, cardById } from "../engine/index.js";
import { setPrompt } from "./core.js";
import { cardReading } from "./decisions/card-reading.js";
import { situationalReading } from "./decisions/map-reading.js";
import { mapDecides } from "./map-plans.js";
import { PENDING, PROMPT } from "./prompt.js";

// The faces a held die may show when the app does not know the face itself (dice off): what the player said the bot has.
const FACES_FOR_REQUIREMENT = {
  [DIE_REQUIREMENT.EVENT]: [FACE.EVENT],
  [DIE_REQUIREMENT.CHARACTER]: [FACE.CHARACTER],
  [DIE_REQUIREMENT.ARMY]: [FACE.ARMY],
  [DIE_REQUIREMENT.MUSTER]: [FACE.MUSTER],
  [DIE_REQUIREMENT.CHAR_OR_MUSTER]: [FACE.CHARACTER, FACE.MUSTER],
  [DIE_REQUIREMENT.FACTION_PLAY]: [FACE.PLAY_DRAW],
  [DIE_REQUIREMENT.FACTION_RECRUIT]: [],
  [DIE_REQUIREMENT.FACTION_DRAW]: [],
};
// The Army page's "Muster 3" box is reached only with an Army/Muster die.
const heldForMuster3 = (walk) =>
  walk.stack.some((frame) => frame.page + "." + frame.node === "AR.jMuster3");
// The faces of the die the walk holds, or null when the decision comes before a die is chosen: the Phase 5 pages pick
// the card first and take the die for it afterwards.
function heldFaces(state) {
  const walk = state.walk;
  if (!walk?.die || walk.page === "C5" || walk.page === "M5") return null;
  if (state.settings.dice && walk.dieIndex != null) {
    const face = state.dice.pool[walk.dieIndex].face;
    return walk.dieViaMessenger ? [face, FACE.ARMY] : [face];
  }
  if (heldForMuster3(walk)) return [FACE.ARMY_MUSTER];
  const faces = FACES_FOR_REQUIREMENT[walk.die];
  return walk.dieViaMessenger ? [...faces, FACE.MUSTER] : faces;
}
// The cards the held die can play (a combat card needs no die). This is never remembered: the next die may play them.
function playableByDie(ids, faces) {
  if (!faces) return ids;
  return ids.filter((id) =>
    faces.some((face) => engine.facePlaysCard(face, cardById[id])),
  );
}
// Where state.playable keeps the answer about a card: its combat half apart.
export const playableKey = (id, combat) => (combat ? "B:" : "") + id;
// With «Responder», a card the app has judged playable by itself: the player may still say that it is not
// (walk/answers.js).
export const judgedByMap = (state, id, combat) =>
  mapDecides(state) && state.playable[playableKey(id, combat)] === undefined;
// A card's precondition in this context: the combat test in a battle, the board test when the tracker is on, otherwise taken as met.
function playablePre(state, card, id, ctx) {
  if (ctx === "combat") return engine.combatPrecondition(state, card);
  return state.settings.tracker ? engine.precondition(state, id) : true;
}
// The candidates a decision left behind, narrowed to one card by initiative when no priority list has chosen yet.
export function chooseByInitiative(state, walk) {
  if (walk.chosen || !walk.cands?.length) return;
  const picked = engine.applyPriority(state, walk.cands, [
    "Orden ascendente de iniciativa",
  ]);
  walk.chosen = picked.chosen;
  walk.steps = picked.steps;
}
const pend = (state, prompt, reading) => {
  setPrompt(state, { ...(reading ? { map: reading } : {}), ...prompt });
  return PENDING;
};
// Is this card playable now? true, false or, while the player is being asked about it, PENDING.
function judge(state, id, ctx, faces) {
  const card = cardById[id];
  const cacheKey = playableKey(id, ctx === "combat");
  if (state.playable[cacheKey] !== undefined) return state.playable[cacheKey];
  const met = playablePre(state, card, id, ctx);
  if (!met) {
    state.playable[cacheKey] = false;
    return false;
  }
  if (typeof met === "object") {
    const reading = situationalReading(state, met.key);
    if (!reading || !mapDecides(state))
      return pend(
        state,
        { type: PROMPT.SITUATIONAL, key: met.key, text: met.q },
        reading,
      );
    if (!reading.answer) return false;
  }
  const reading = cardReading(state, id, ctx, faces);
  return reading && mapDecides(state)
    ? reading.answer
    : pend(state, { type: PROMPT.CONFIRM, card: id, ctx }, reading);
}
export function evalPlayable(state, ids, ctx) {
  const { walk } = state;
  const faces = ctx === "combat" ? null : heldFaces(state);
  const out = [];
  for (const id of playableByDie(ids, faces)) {
    const playable = judge(state, id, ctx, faces);
    if (playable === PENDING) return PENDING;
    if (playable) out.push(id);
  }
  // the box that looks at them again if the player says that the one it chooses cannot be played (walk/answers.js)
  if (mapDecides(state))
    walk.candsFrom = {
      page: walk.page,
      node: walk.node,
      depth: walk.stack.length,
    };
  return out;
}
