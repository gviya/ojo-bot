// What the mentor says now: the lesson of the moment, the ideas the game has just shown for the first time, and why
// the bot did what it did.
import {
  FP_NATIONS,
  FP_STANCE,
  MINIONS,
  PHASE,
  STRATEGY,
  TRAIL,
  minionInPlay,
  siegeAt,
} from "../engine/index.js";
import { BRIEF, CONCEPTS, LESSONS } from "../ref/lessons.js";
import { QUESTIONS } from "../ref/questions.js";
import { WALK_RESULT, mapUsable } from "../walk/index.js";
import { anyMinionSeen } from "./advice.js";
import { FIRST_GUIDE, gandalfMayReturn, needsGuide } from "./company.js";
import { inPhase5, openingLessons } from "./opening.js";
import { MENTOR, SIDE, mentorMemory } from "./state.js";

const CORRUPTION_HALFWAY = 6;
const SHADOW_VP_WORRY = 6;
const BATTLE = "battle";
// Whether a battle is on: a round being walked, or one that ended with the battle still open.
export const inBattle = (state) =>
  state.walk?.entry.page === "BA" &&
  (!state.walk.done || state.walk.result === WALK_RESULT.BATTLE_NEXT);
// What the mentor waits for in Phase 5 before the game goes on: the steps of the player's action, what the bot has done to
// be copied on the table (its action, or its attack's battle) or the player's dice. Null when it is somebody's turn.
export const WAITS = {
  TASK: "task",
  ACTION: "action",
  BATTLE: "battle",
  DICE: "dice",
};
export function waitsFor(state, memory = mentorMemory(state)) {
  const { walk } = state;
  // the player's own attack is walked during the guided action, so the action comes first
  if (memory.task) return WAITS.TASK;
  if (walk?.done && inPhase5(walk)) return WAITS.ACTION;
  if (walk?.done && walk.entry.page === "BA" && memory.side === SIDE.SHADOW)
    return WAITS.BATTLE;
  return memory.diceReady ? null : WAITS.DICE;
}
// Groups followed by something else of the mentor's: their lessons go as soon as they are finished.
const ENDS_WHEN_FINISHED = new Set([PHASE.P5, BATTLE]);
const lessonGroup = (state) => (inBattle(state) ? BATTLE : state.phase);
// The lesson to show: {key, group, index, count, lesson, full}; null when this moment has none (the actions of Phase 5
// after its first lessons). The full lessons of a group last for the turn they were finished in; the brief one follows.
export function currentLesson(state, memory) {
  const group = lessonGroup(state);
  const finished = memory.seen[group];
  const told = ENDS_WHEN_FINISHED.has(group) && finished !== undefined;
  const prepared = told ? null : openingLessons(state, group);
  const full =
    !!prepared ||
    (state.settings.mentor === MENTOR.FULL &&
      (finished === undefined ||
        (finished === state.turn && !ENDS_WHEN_FINISHED.has(group))));
  const lessons =
    prepared ||
    (full ? LESSONS[group] : [BRIEF[group]].filter((brief) => brief));
  if (!lessons?.length) return null;
  const key = group + "|" + state.turn + (full ? "" : "|brief");
  const index =
    memory.lesson.key === key
      ? Math.min(memory.lesson.index, lessons.length - 1)
      : 0;
  return {
    key,
    group,
    index,
    count: lessons.length,
    lesson: lessons[index],
    full,
    prepared: !!prepared,
  };
}
// When each idea of CONCEPTS applies, in the order they are told. The ones the app cannot see are told when the player
// says so (memory.tell): the first attack when it is chosen, and a siege when the app does not keep the map. The prepared
// opening tells its own siege.
const CONCEPT_WHEN = {
  attack: () => false,
  siege: (state) =>
    !state.mentor?.opening?.on &&
    mapUsable(state) &&
    Object.keys(state.map.keeps).some((id) => siegeAt(state.map, id)),
  lost: (state) => state.board.shadowVP > 0,
  taken: (state) => state.board.fpVP > 0,
  planCorruption: (state) => state.strategy === STRATEGY.CORRUPTION,
  planMilitary: (state) => state.strategy === STRATEGY.MILITARY,
  revealed: (state) => state.board.fs.revealed,
  mordor: (state) => state.board.fs.mordor,
  corruption: (state) => state.board.corruption >= CORRUPTION_HALFWAY,
  shadowVP: (state) => state.board.shadowVP >= SHADOW_VP_WORRY,
  fpWar: (state) =>
    FP_NATIONS.some((nation) => state.board.nations[nation] === FP_STANCE.WAR),
  minion: (state) => MINIONS.some((minion) => minionInPlay(state, minion)),
  newGuide: (state, memory) =>
    !state.board.fs.guideGollum &&
    (needsGuide(memory) || memory.guide !== FIRST_GUIDE),
  gandalfReady: (state, memory) =>
    !state.board.chars.gandalfWhite &&
    gandalfMayReturn(memory) &&
    anyMinionSeen(state),
  gandalfWhite: (state) => state.board.chars.gandalfWhite,
  aragorn: (state) => state.board.chars.aragorn,
  gollum: (state) => state.board.fs.guideGollum,
  tableCard: (state) => state.cards.table.length > 0,
  shadowRing: (state) => state.board.rings > 0,
};
// The idea the player has asked for, or the first one the game shows that they have not been told: {id, ...concept}, or
// null. Only the full mentor tells those, never over an open question or in the middle of an action.
export function newConcept(state, memory) {
  if (state.walk && !state.walk.done) return null;
  if (Object.hasOwn(CONCEPTS, memory.tell))
    return { id: memory.tell, ...CONCEPTS[memory.tell] };
  if (state.settings.mentor !== MENTOR.FULL || memory.task) return null;
  const id = Object.keys(CONCEPT_WHEN).find(
    (key) => memory.seen[key] === undefined && CONCEPT_WHEN[key](state, memory),
  );
  return id ? { id, ...CONCEPTS[id] } : null;
}
const REASONS_SHOWN = 2;
// What each page of the flowcharts is for, when no answered question explains the action better.
const PAGE_REASON = {
  CH: "Ha movido a sus personajes para acercarlos a la Comunidad o dar Liderazgo a sus Ejércitos.",
  AR: "Ha usado sus Ejércitos para acercarse a la plaza tuya más cercana o atacarla.",
  MU: "Ha reforzado a la Sombra: más tropas, un Servidor o una Nación más cerca de la guerra.",
  EV: "Ha usado un dado de Evento para robar o jugar una carta.",
  FA: "Ha usado el dado de facción de la expansión.",
};
// Why the bot acted as it did in a finished walk: the reasons behind the last questions answered Yes, the latest first.
export function botReasons(walk) {
  const reasons = [];
  for (const entry of walk.trail.toReversed()) {
    if (entry.kind !== TRAIL.QUESTION || entry.answer !== "Sí") continue;
    const why = Object.hasOwn(QUESTIONS, entry.text)
      ? QUESTIONS[entry.text].why
      : null;
    if (why && !reasons.includes(why)) reasons.push(why);
    if (reasons.length === REASONS_SHOWN) break;
  }
  if (!reasons.length && PAGE_REASON[walk.page])
    reasons.push(PAGE_REASON[walk.page]);
  return reasons;
}
