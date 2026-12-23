// The difficulty levels: how the bot uses what it has. None of them touches the rules or the luck of the dice; Normal is
// the released the bot, to the letter. ref/levels.js has the words for the player.
import {
  allFPNationsAtWar,
  fpNationAtWar,
  minionEliminated,
  minionInPlay,
} from "./board.js";
import { cardById, cardFlags } from "./cards.js";
import { FP_STANCE, SHADOW_NATIONS, STRATEGY } from "./constants.js";
import { diceCount } from "./dice.js";
import { pick } from "./random.js";

export const LEVEL = {
  EASY: "easy",
  NORMAL: "normal",
  HARD: "hard",
  VERY_HARD: "veryHard",
};
// The prepared opening of the learning game (mentor/opening.js) is written for Normal.
export const levelOf = (state) =>
  state.mentor?.opening?.on ? LEVEL.NORMAL : state.settings.level;
export const isEasy = (state) => levelOf(state) === LEVEL.EASY;
const isSharp = (state) =>
  [LEVEL.HARD, LEVEL.VERY_HARD].includes(levelOf(state));
// What a Shadow Army adds to its value when it is compared to decide whether it is aggressive: a bolder the bot attacks
// a little sooner, a timid one wants a clear advantage.
const BOLDNESS = {
  [LEVEL.EASY]: -3,
  [LEVEL.NORMAL]: 0,
  [LEVEL.HARD]: 1,
  [LEVEL.VERY_HARD]: 2,
};
export const boldness = (state) => BOLDNESS[levelOf(state)];
// The Hunt allocation. The flowchart's number is kept on Normal; Easy places none (the rulebook's minimum still applies);
// the sharper levels add dice as the Fellowship goes: none or few before it sets out, more on its way, and more again
// when it is far along or already corrupted. Two things hold them back: the military strategy needs its dice for the
// Armies, and only part of the pool may go to the Hunt. Rule 41's maximum is applied later. On the Mordor Track the
// flowchart already places all the dice the rules allow.
const FAR_ALONG = 4,
  CORRUPTED = 5;
const STAGE = { START: 0, ON_THE_WAY: 1, PRESSED: 2 };
function huntStage(state) {
  const { fs, corruption } = state.board;
  if (fs.progress >= FAR_ALONG || corruption >= CORRUPTED) return STAGE.PRESSED;
  return fs.atStart && !fs.progress ? STAGE.START : STAGE.ON_THE_WAY;
}
// By strategy, the dice at each STAGE; `share` is the largest part of the Action dice that may go to the Hunt.
const SHARP_HUNT = {
  [LEVEL.HARD]: {
    [STRATEGY.CORRUPTION]: [1, 2, 3],
    [STRATEGY.MILITARY]: [0, 1, 2],
    share: 1 / 3,
  },
  [LEVEL.VERY_HARD]: {
    [STRATEGY.CORRUPTION]: [2, 3, 4],
    [STRATEGY.MILITARY]: [1, 2, 3],
    share: 1 / 2,
  },
};
export function huntAtLevel(state, count) {
  const level = levelOf(state);
  if (level === LEVEL.EASY) return 0;
  if (level === LEVEL.NORMAL) return count;
  const { share, ...byStrategy } = SHARP_HUNT[level];
  const wanted = (byStrategy[state.strategy] ?? [0, 0, 0])[huntStage(state)];
  return Math.max(
    count,
    Math.min(wanted, Math.floor(diceCount(state) * share)),
  );
}

// ---- How useful a card is, for the sharper levels
export const PURPOSE = {
  PLAY: "play",
  DISCARD: "discard",
  COMBAT: "combat", // as a Combat card: its Event is lost
};
// How far the Event of a card is from being playable: 0 when its condition holds, NEVER when it no longer can. The
// battles and sieges only the player sees count as one step more. Without the tracker only eliminated minions are known.
const NEVER = 9,
  FAR_OFF = 3;
const warSteps = (state, nation) => state.board.nations[nation] ?? 0;
const allWarSteps = (state) =>
  SHADOW_NATIONS.reduce((sum, nation) => sum + warSteps(state, nation), 0);
function minionSteps(state, minion, before) {
  if (minionEliminated(state, minion)) return NEVER;
  return minionInPlay(state, minion) ? 0 : 1 + before;
}
const sarumanSteps = (state) =>
  minionSteps(state, "saruman", warSteps(state, "isengard"));
const witchKingSteps = (state) =>
  minionSteps(
    state,
    "witchKing",
    warSteps(state, "sauron") + (fpNationAtWar(state) ? 0 : 1),
  );
const oneMore = (steps) => (steps === NEVER ? NEVER : steps + 1);
const STEPS_TO = {
  saruman: sarumanSteps,
  isenBesieging: (state) => oneMore(sarumanSteps(state)),
  witchKing: witchKingSteps,
  wkBesieging: (state) => oneMore(witchKingSteps(state)),
  isengardAtWar: (state) => warSteps(state, "isengard"),
  sauronAtWar: (state) => warSteps(state, "sauron"),
  seAtWar: (state) => warSteps(state, "se"),
  allAtWar: allWarSteps,
  fsRevealed: (state) => (state.board.fs.revealed ? 0 : 1),
  fsNotInFPSettlement: (state) => (state.board.fs.inFPSettlement ? 1 : 0),
  // the counter no longer advances on the Mordor Track
  fsProgress1({ board: { fs } }) {
    if (fs.mordor) return NEVER;
    return fs.progress ? 0 : 1;
  },
  fpNotWar: (state) => (allFPNationsAtWar(state) ? NEVER : 1),
  mtSiege: ({ board }) => (board.nations.gondor === FP_STANCE.WAR ? 1 : 2),
  elvenStronghold: () => 2,
  nazNearFP: () => 1,
  aragorn: (state) => (state.board.chars.aragorn ? 0 : FAR_OFF),
};
const NEEDS_MINION = ["saruman", "witchKing"];
function stepsToPlay(state, id) {
  const { pre } = cardById[id];
  const known = state.settings.tracker || NEEDS_MINION.includes(pre);
  return known && Object.hasOwn(STEPS_TO, pre) ? STEPS_TO[pre](state) : 0;
}
const isDead = (state, id) => stepsToPlay(state, id) === NEVER;
// What an Event is worth to the bot now: what its strategy prefers, what hurts the Ring-bearers while it hunts them,
// what strikes a revealed Fellowship, and less the further it is from being playable.
function cardWorth(state, id) {
  const steps = stepsToPlay(state, id);
  if (steps === NEVER) return -NEVER;
  const flags = cardFlags(cardById[id], state);
  const { fs } = state.board;
  const hunting = state.strategy === STRATEGY.CORRUPTION || fs.mordor;
  return (
    (flags.preferred ? 2 : 0) +
    (hunting && (flags.tile || flags.corruption) ? 1 : 0) +
    (flags.revealed && fs.revealed ? 1 : 0) -
    Math.min(steps, FAR_OFF)
  );
}
const count = (ids) =>
  (ids.length === 1 ? " → queda " : " → quedan ") + ids.length;
// Before a priority list: Easy takes any candidate; the sharper levels discard first what they can never play.
export function candidatesAtLevel(state, ids, purpose) {
  if (ids.length < 2) return { ids, step: null };
  if (isEasy(state))
    return { ids: [pick(ids)], step: "Nivel Fácil: elegida al azar" };
  if (!isSharp(state) || purpose !== PURPOSE.DISCARD)
    return { ids, step: null };
  const dead = ids.filter((id) => isDead(state, id));
  return dead.length
    ? { ids: dead, step: "Cartas que ya no podrá jugar" + count(dead) }
    : { ids, step: null };
}
const JUDGED_BY = {
  [PURPOSE.PLAY]: "La que más le sirve ahora",
  [PURPOSE.DISCARD]: "La que menos le sirve",
  [PURPOSE.COMBAT]: "La que menos falta le hace como Evento",
};
// Where the list would go on to the Initiative (or to chance, if it has none): the sharper levels look first at how
// useful each card is, and play the best or give up the worst.
export function judgedAtLevel(state, ids, purpose) {
  if (!isSharp(state) || ids.length < 2) return { ids, step: null };
  const worth = ids.map((id) => cardWorth(state, id));
  const best =
    purpose === PURPOSE.PLAY ? Math.max(...worth) : Math.min(...worth);
  const kept = ids.filter((id, index) => worth[index] === best);
  return {
    ids: kept,
    step: kept.length < ids.length ? JUDGED_BY[purpose] + count(kept) : null,
  };
}
// The die set aside by "Discard unplayable die": the sharper levels keep the results their strategy prefers.
export const keepsPreferredDice = isSharp;
