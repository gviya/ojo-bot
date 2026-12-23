// Where the action being guided ends on the app's copy of the board (state.map): what the mentor's card asks the player, a
// region or a nation, and what the answer changes there. The actions with more to tell (armies, new units, cards) are noted
// in the Map window, which the card opens.
import {
  SIDE,
  companionWakes,
  controller,
  nationsToAdvance,
  revealPlaces,
  separatePlaces,
  wokenIn,
} from "../engine/index.js";
import { REGIONS } from "../ref/map.js";
import { mapUsable } from "../walk/index.js";
import {
  COMPANIONS,
  PLACE,
  bringBack,
  companionById,
  gandalfOnMap,
  sendAway,
} from "./company.js";
import { mentorMemory, mentorOn, openMemory } from "./state.js";
import { OPTION, STAGE } from "./task.js";

const EVERYWHERE = Object.keys(REGIONS);
// Gandalf the White comes in Fangorn or in an Elven Stronghold the Free Peoples control, even under siege (page 25).
const whitePlaces = (map) =>
  EVERYWHERE.filter(
    (id) =>
      id === "fangorn" ||
      (REGIONS[id].nation === "elves" &&
        REGIONS[id].site === "stronghold" &&
        controller(map, id) === SIDE.FP),
  );
const ASKS = {
  [OPTION.MOVE]: (state, { task }) =>
    task.stage === STAGE.REVEALED
      ? revealPlaces(state, state.board.fs.progress + 1)
      : [],
  [OPTION.SEPARATE]: (state, { task }) =>
    task.leaving.length ? separatePlaces(state, task.leaving) : [],
  // the Grey on the map gives him his place, and Strider gives his to Aragorn: asked only when the app does not know it
  [OPTION.GANDALF](state, memory) {
    if (state.map.chars.gandalf) return [];
    return gandalfOnMap(memory) ? EVERYWHERE : whitePlaces(state.map);
  },
  [OPTION.ARAGORN]: ({ map }) => (map.chars.strider ? [] : EVERYWHERE),
  [OPTION.POLITICS]: nationsToAdvance,
};
// The ids to choose from in the card of the action being guided; none when there is nothing to ask.
export const taskChoices = (state, memory) =>
  mapUsable(state) ? (ASKS[memory.task.id]?.(state, memory) ?? []) : [];
// The group being separated arrives. A nation that sleeps there wakes up with those who may activate any (page 34); with the
// others their cards tell, and the card asks (STAGE.WAKE).
export function putCompanions(state, task, region) {
  for (const id of task.leaving) state.map.chars[id] = region;
  const nation = wokenIn(state, region);
  if (!nation) return;
  if (task.leaving.some((id) => companionById(id).wakesAny))
    companionWakes(state, nation);
  else Object.assign(task, { stage: STAGE.WAKE, wakes: nation });
}
// A Companion becomes somebody else where he stands, or in the `region` the player has said.
export function takePlace(state, was, now, region) {
  if (!mapUsable(state)) return;
  const { chars } = state.map;
  const at = chars[was] ?? region;
  delete chars[was];
  if (at) chars[now] = at;
}

// ---- What the player changes in the Map window

const BECOMES = { gandalf: "gandalfWhite", strider: "aragorn" };
// The mentor knows the Companions by name, and follows their figures: whoever has come to the map has left the Fellowship
// and whoever is no longer there has fallen. `before` is who was on the map before the change (boardFacts in
// engine/follow.js). What the mentor's own actions put there is already in its memory.
export function followCompany(state, { chars: before }) {
  if (!mentorOn(state) || !mapUsable(state)) return;
  const { chars } = state.map;
  const { company } = mentorMemory(state);
  const came = (key) => key in chars && !(key in before);
  const nowIn = (id) => {
    if (came(BECOMES[id])) return PLACE.CHANGED;
    if (came(id)) return PLACE.MAP;
    const gone = id in before && !(id in chars);
    return gone && company[id] === PLACE.MAP ? PLACE.FALLEN : company[id];
  };
  for (const { id } of COMPANIONS)
    if (nowIn(id) !== company[id])
      sendAway(state, openMemory(state), [id], nowIn(id));
}
// Taken off the map by hand, he never left.
export const companionBack = (state, id) =>
  bringBack(state, openMemory(state), id);
