// The game and its undo stack, the open modal ({name, arg}), the table card whose details are shown and the battle
// form's unsubmitted answers (the shape of state.battle, or null). Other modules read these as live bindings and
// change them through the setters (an imported binding cannot be assigned).
export let state = null;
export let history = [];
export let modal = null;
export let shownCard = null;
export let battleDraft = null;
// The casualties of a round as the player counts them (ui/battle-panel.js): the hits each side takes, how it takes them
// when there is something to choose, the die for the bot's ties, and its army when the battle is not on the map.
export const NO_CASUALTIES = Object.freeze({
  hits: { shadow: 0, fp: 0 },
  way: {},
  die: null,
  place: "",
});
export let casualtyDraft = NO_CASUALTIES;
// The player's Action dice while they tell the app what they rolled ({character: 2, …}), or null (ui/player-turn.js).
export let diceDraft = null;
// What the rules made follow from the last action, for the player to do on the table too (log entries, engine/log.js).
export let news = [];
export function setNews(entries) {
  news = entries;
}
// A different game (new, loaded, or none): the battle form's draft belonged to the old one.
export function setState(value) {
  state = value;
  battleDraft = null;
  casualtyDraft = NO_CASUALTIES;
  diceDraft = null;
  news = [];
}
// The same game as it was before an action (Undo, a rolled-back action): the battle form's draft is kept.
export function restoreState(value) {
  state = value;
}
export function setHistory(value) {
  history = value;
}
export function setModal(spec) {
  modal = spec;
}
export function setShownCard(id) {
  shownCard = id;
}
export function setBattleDraft(form) {
  battleDraft = form;
}
export function setDiceDraft(dice) {
  diceDraft = dice;
}
export function setCasualtyDraft(draft) {
  casualtyDraft = draft;
}
