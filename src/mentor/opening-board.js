// What the player does in the prepared opening, on the app's copy of the board (state.map), so that it is the table's
// from the first turn on: the steps of ref/opening.js, [what, …who and where], made with the engine functions the Map
// window uses. The bot's own figures go there by the plan of its boxes (walk/carry-out.js). Nothing when the map is not in
// use.
import {
  MAP_PLACE,
  NEWS,
  REGION_NAME,
  armyAt,
  attempt,
  countAttack,
  keepOf,
  leaveBattle,
  log,
  march,
  moveOnTrack,
  noteBattle,
  placeFellowship,
  shift,
} from "../engine/index.js";
import { mapUsable } from "../walk/index.js";

const STEPS = {
  fellowship: placeFellowship,
  figure({ map }, who, region) {
    map.chars[who] = region;
  },
  politics: (state, nation, boxes = 1) => moveOnTrack(state, nation, boxes),
  recruit: ({ map }, region, nation, kind) =>
    shift(map, MAP_PLACE.RESERVE, region, nation, { [kind]: 1 }),
  move(state, from, to) {
    if (!armyAt(state.map, from))
      throw new Error("no hay ningún Ejército en " + REGION_NAME(from));
    march(state, from, to);
  },
  // The bot attacks from the next region and the player's army shuts itself in the Stronghold: the siege begins
  siege(state, from, at) {
    noteBattle(state.map, { attacker: from, defender: at });
    countAttack(state);
    leaveBattle(state, keepOf(at));
    march(state, from, at);
    state.map.battle = null;
  },
  battle: ({ map }, attacker, defender) =>
    noteBattle(map, { attacker, defender }),
  onTable({ map }, title) {
    if (!map.tableCards.fp.includes(title)) map.tableCards.fp.push(title);
  },
  offTable({ map }, title) {
    map.tableCards.fp = map.tableCards.fp.filter((card) => card !== title);
  },
};

// The board as one number, to know whether the player has changed it by hand during their action.
export function boardMark({ map, board }) {
  const { armies, keeps, chars, track, fellowship } = map;
  const text = JSON.stringify([
    ...[armies, keeps, chars, track, board.nations].map((facts) =>
      Object.entries(facts).sort(([a], [b]) => (a < b ? -1 : 1)),
    ),
    fellowship,
  ]);
  let mark = 0;
  for (let i = 0; i < text.length; i++)
    mark = (mark * 31 + text.charCodeAt(i)) | 0;
  return mark;
}
// Carry out the steps. `mark` is the board when the action began: if it is another one now, the player has written the
// action down already. What the board refuses (a figure it does not have) leaves it as it was and is said.
export function putOnBoard(state, steps, mark = null) {
  if (!steps || !mapUsable(state)) return;
  if (mark !== null && mark !== boardMark(state)) {
    log(
      state,
      "Mapa: lo has cambiado tú durante esta acción, así que la aplicación no lo toca. Comprueba que está como tu mesa.",
      NEWS,
    );
    return;
  }
  const error = attempt(state, () => {
    for (const [what, ...details] of steps) STEPS[what](state, ...details);
  });
  if (error)
    log(
      state,
      "Mapa: no se ha podido apuntar lo que acabas de hacer (" +
        error.message +
        "); apúntalo tú.",
      NEWS,
    );
}
