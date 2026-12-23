// Every change to the game: a snapshot for Undo, the action itself (rolled back if it or drawing the game throws),
// autosave and re-render.
import * as debug from "../debug.js";
import { followCompany, mentorOn, tellTurns } from "../mentor/index.js";
import * as engine from "../game.js";
import { showErrBar, showStorageNotice } from "./boot.js";
import { STORAGE_KEY, UNDO_DEPTH } from "./constants.js";
import { endingLine } from "./ending.js";
import { gameHTML, render } from "./render.js";
import { history, restoreState, setNews, state } from "./session.js";
import { storageSet } from "./storage.js";

function snapshot() {
  history.push(JSON.stringify(state));
  if (history.length > UNDO_DEPTH) history.shift();
}
// Whose action it is and the player's dice (engine/turns.js): what the mentor knows of them or, without it, what the
// player has said.
export function keepCount() {
  if (!state) return;
  if (mentorOn(state)) tellTurns(state);
  else engine.keepTurns(state);
}
// The page is built before the autosave is written, so a game that cannot be drawn never replaces the autosave.
export function commit() {
  let html;
  keepCount();
  if (state) {
    state.appVersion = engine.VERSION;
    html = gameHTML();
  }
  if (!storageSet(STORAGE_KEY.AUTOSAVE, JSON.stringify(state)))
    showStorageNotice();
  render(html);
}
// Every change to the game goes through here. `info` names the action for the debug log ({a:"answer", ...}).
// If the action or drawing its result throws, the game is put back as it was before it, the error is recorded and the
// error bar offers a debug log. The autosave is written back too, in case only wiring the page failed after it was saved.
export function act(fn, info) {
  snapshot();
  debug.begin(info || { action: "act" }, state);
  const logged = new Set(state?.log);
  const game = state;
  try {
    const before = game?.map ? engine.boardFacts(game) : null;
    const wasOver = game && engine.gameOver(game);
    fn();
    // the tracker and the mentor follow the board copy (engine/follow.js), as long as it is still the same game
    if (before && state === game) {
      engine.followMap(state, before);
      followCompany(state, before);
    }
    const over = game && state === game && engine.gameOver(state);
    if (over && !wasOver) engine.log(state, endingLine(over));
    setNews(
      (state?.log ?? []).filter((entry) => entry.news && !logged.has(entry)),
    );
    commit();
  } catch (error) {
    const brokenState = state;
    restoreState(JSON.parse(history.pop()));
    setNews([]);
    debug.error(
      error,
      { action: "actionFailed", rolledBack: true },
      brokenState,
    );
    storageSet(STORAGE_KEY.AUTOSAVE, JSON.stringify(state));
    render();
    showErrBar();
    return;
  }
  debug.finishAction(state);
}
export function undo() {
  if (!history.length) return;
  debug.begin({ action: "undo" }, state);
  restoreState(JSON.parse(history.pop()));
  setNews([]);
  debug.finishAction(state);
  commit();
}
