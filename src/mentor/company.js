// Who is still with the Fellowship, who is on the map and who has fallen, and which Companion is the Guide: the tracker
// only has how many are left, and some of the mentor's advice depends on who they are.

export const PLACE = {
  WITH: "with", // with the Fellowship
  MAP: "map", // separated: the figure is on the map
  FALLEN: "fallen", // eliminated
  CHANGED: "changed", // now Gandalf the White, or Aragorn
};
const GUIDE_GOLLUM = "gollum";
const GANDALF = "gandalf",
  STRIDER = "strider";
export const FIRST_GUIDE = GANDALF;
// `level` is null when only the Character's card gives it. Only Gandalf and Strider start at the highest one, 3 (p. 37).
// `wakesAny`: the ones who may activate any nation (p. 34); the others' cards show which.
export const COMPANIONS = [
  { id: GANDALF, name: "Gandalf el Gris", level: 3, wakesAny: true },
  { id: STRIDER, name: "Trancos", level: 3, wakesAny: true },
  { id: "legolas", name: "Legolas", level: 2 },
  { id: "gimli", name: "Gimli", level: 2 },
  { id: "boromir", name: "Boromir", level: null },
  { id: "merry", name: "Meriadoc", level: 1, wakesAny: true },
  { id: "pippin", name: "Peregrin", level: null, wakesAny: true },
];
// Those whose card turns them into somebody else: the figure stays on the map under another name.
export const CHANGES = { [GANDALF]: "Gandalf el Blanco", [STRIDER]: "Aragorn" };
export const companionById = (id) =>
  COMPANIONS.find((companion) => companion.id === id);
export const newCompany = () =>
  Object.fromEntries(COMPANIONS.map(({ id }) => [id, PLACE.WITH]));

export const withFellowship = (memory) =>
  COMPANIONS.filter(({ id }) => memory.company[id] === PLACE.WITH);
export const onTheMap = (memory) =>
  COMPANIONS.filter(({ id }) =>
    [PLACE.MAP, PLACE.CHANGED].includes(memory.company[id]),
  );
export const gandalfMayReturn = (memory) =>
  [PLACE.MAP, PLACE.FALLEN].includes(memory.company[GANDALF]);
export const gandalfOnMap = (memory) => memory.company[GANDALF] === PLACE.MAP;
export const striderOnMap = (memory) => memory.company[STRIDER] === PLACE.MAP;
export const guideIsGandalf = (memory) => memory.guide === GANDALF;
export const guideIsStrider = (memory) => memory.guide === STRIDER;
// The highest level among `companions`: {level, unknown}, where `unknown` are those whose card has to be read because
// theirs could be higher (never when somebody has 3, the highest there is).
export function highestLevel(companions) {
  const known = companions.filter(({ level }) => level !== null);
  const level = Math.max(0, ...known.map((companion) => companion.level));
  const unknown =
    level === 3
      ? []
      : companions.filter((companion) => companion.level === null);
  return { level, unknown };
}
// Who may be the Guide: the highest level still in the Fellowship, and those who may share it.
export function guideCandidates(memory) {
  const left = withFellowship(memory);
  const { level, unknown } = highestLevel(left);
  return left.filter(
    (companion) => companion.level === level || unknown.includes(companion),
  );
}
// Whether the player has to say who the Guide is: the last one has left, and there is still somebody to take the place.
export const needsGuide = (memory) =>
  !memory.guide && withFellowship(memory).length > 0;
export const guideName = (memory) =>
  companionById(memory.guide)?.name ??
  (memory.guide === GUIDE_GOLLUM ? "Gollum" : "");
// Whether the tracker and the names agree: the player may have changed the number by hand, or by a card.
export const companyMatches = (state, memory) =>
  withFellowship(memory).length === state.board.fs.companions;
// The tracker follows the names. Without its Guide the Fellowship waits for a new one, and with nobody left it is Gollum.
function settle(state, memory) {
  const left = withFellowship(memory);
  state.board.fs.companions = left.length;
  state.board.fs.guideGollum = !left.length;
  if (!left.length) memory.guide = GUIDE_GOLLUM;
  else if (!left.some(({ id }) => id === memory.guide)) memory.guide = "";
}
// Some Companions leave the Fellowship, for the map or for good.
export function sendAway(state, memory, ids, place) {
  for (const id of ids) memory.company[id] = place;
  settle(state, memory);
}
// One had not left after all: his figure was on the map by mistake.
export function bringBack(state, memory, id) {
  if (!Object.hasOwn(memory.company, id)) return;
  memory.company[id] = PLACE.WITH;
  settle(state, memory);
}
// The card that asks where everybody is: one answer, and done.
export function placeCompanion(memory, value) {
  const [id, place] = value.split(".");
  if (!Object.hasOwn(memory.company, id)) return;
  if (!Object.values(PLACE).includes(place)) return;
  memory.company[id] = place;
  memory.askCompany = true;
}
export function companyPlaced(state, memory) {
  memory.askCompany = false;
  settle(state, memory);
}
export function chooseGuide(memory, id) {
  if (!guideCandidates(memory).some((companion) => companion.id === id)) return;
  memory.guide = id;
}
// A saved company brought back to what this module writes.
export function cleanCompany(saved) {
  const company = newCompany();
  for (const id in company)
    if (Object.values(PLACE).includes(saved?.[id])) company[id] = saved[id];
  return company;
}
export const cleanGuide = (saved) =>
  companionById(saved) || saved === GUIDE_GOLLUM || saved === ""
    ? saved
    : FIRST_GUIDE;
