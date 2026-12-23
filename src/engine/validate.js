// The last step of migrate: a save is refused unless every field the page writes into its HTML as it is, or uses to
// index the dice pool, the cards or the flowchart, holds what the app itself writes there. Numbers are clamped.
import { FLOW, NODE_KIND } from "../flow/index.js";
import { isSiegeCard } from "./battle-map.js";
import { COMBAT_ROLL, MOST_ADDED } from "./battle-roll.js";
import { cardMarch } from "./card-plan.js";
import { HUNT_DICE_MAX } from "./hunt.js";
import { FRONTS } from "./campaign.js";
import { SARUMAN_LEADERSHIP } from "./sense.js";
import { TRACK_BOXES } from "./track.js";
import { PLAY, PLAYS_KEPT } from "./plays.js";
import { FP_FACE } from "./fp-dice.js";
import { FP_DICE, MAX_FP_DICE } from "./turns.js";
import { REGIONS } from "../ref/map.js";
import { cardById } from "./cards.js";
import {
  DECK,
  DEFAULT_STEP_LIMIT,
  DIE_KIND,
  DIE_REQUIREMENT,
  DIE_STATE,
  FACE,
  FP_NATIONS,
  PHASE,
  STEP_LIMITS,
  STRATEGY,
  TRAIL,
} from "./constants.js";
import {
  MAP_CHARACTERS,
  MAP_MODE,
  NATIONS,
  SIDE,
  UNIT_KINDS,
  isKeep,
  regionOf,
} from "./map.js";

const TURN_LIMIT = [1, DEFAULT_STEP_LIMIT[1]];
// The piles cards.decks and cards.discards must hold (the engine indexes all three).
const PILES = [DECK.CHARACTER, DECK.STRATEGY, DECK.FACTION];
// The walk fields a choice prompt's answer is written to (prompt.set; walk/priority.js promptChoice, the fields of
// walkChoiceState in walk/core.js). "choice" is PROMPT.CHOICE in walk/prompt.js.
const CHOICE_FIELDS = new Set(["nationChoice", "factionChoice", "minionPick"]);
const CHOICE_PROMPT = "choice";
const valuesOf = (values) => new Set(Object.values(values));
const LEVELS = new Set(["easy", "normal", "hard", "veryHard"]); // LEVEL in level.js
const MENTOR_LEVELS = new Set(["full", "tips", "off"]); // MENTOR in mentor/state.js
const FP_DICES = valuesOf(FP_DICE);
const PHASES = valuesOf(PHASE),
  STRATEGIES = valuesOf(STRATEGY),
  DIE_KINDS = valuesOf(DIE_KIND),
  DIE_STATES = valuesOf(DIE_STATE),
  FACES = valuesOf(FACE),
  DIE_REQUIREMENTS = valuesOf(DIE_REQUIREMENT),
  TRAIL_KINDS = valuesOf(TRAIL),
  NODE_KINDS = valuesOf(NODE_KIND);

function check(ok, field) {
  if (!ok)
    throw new Error("no es una partida guardada del Ojo (" + field + ")");
}
const isObject = (value) =>
  value !== null && typeof value === "object" && !Array.isArray(value);
const isCard = (id) => typeof id === "string" && Object.hasOwn(cardById, id);
const isPage = (page) => typeof page === "string" && Object.hasOwn(FLOW, page);
const isNode = (page, node) =>
  isPage(page) &&
  typeof node === "string" &&
  Object.hasOwn(FLOW[page].nodes, node);
const optional = (value, test) => value == null || test(value);
function integer(value, [min, max], field) {
  check(typeof value === "number" && !Number.isNaN(value), field);
  return Math.min(max, Math.max(min, Math.trunc(value)));
}
function checkCardList(list, field) {
  check(Array.isArray(list) && list.every(isCard), field);
}
// A pile of piles (the decks, the discards): the Character, Strategy and Faction piles, each one a list of card ids.
function checkCardPiles(piles, field) {
  check(isObject(piles), field);
  for (const key of PILES) checkCardList(piles[key], field + "." + key);
  for (const [key, list] of Object.entries(piles))
    checkCardList(list, field + "." + key);
}
function checkCards(cards) {
  check(isObject(cards), "cards");
  checkCardPiles(cards.decks, "cards.decks");
  checkCardPiles(cards.discards, "cards.discards");
  for (const key of ["hand", "factionHand", "table", "factionTable"])
    checkCardList(cards[key], "cards." + key);
}
function checkDice(dice) {
  check(isObject(dice) && Array.isArray(dice.pool), "dice");
  for (const die of dice.pool)
    check(
      isObject(die) &&
        DIE_KINDS.has(die.kind) &&
        DIE_STATES.has(die.status) &&
        optional(die.face, (face) => FACES.has(face)),
      "dice.pool",
    );
}
// The tracker numbers (STEP_LIMITS paths such as "fs.progress"), clamped to their range.
function checkBoard(board) {
  check(isObject(board.fs) && isObject(board.nations), "board");
  for (const [path, limits] of Object.entries(STEP_LIMITS)) {
    const keys = path.split(".");
    const key = keys.pop();
    const holder = keys.reduce((object, step) => object[step], board);
    holder[key] = integer(holder[key], limits, "board." + path);
  }
}
// The board (map.js): region ids, nations and figure kinds the app knows, and counts within reason.
const FIGURE_LIMIT = [0, 99];
// The table cards the player notes in the Map window: titles they type, so a length cap keeps them within reason.
const MAX_TABLE_CARDS = 20,
  MAX_CARD_TITLE = 80,
  MAX_TIES = 50; // dice the player rolled for the bot's ties this turn (engine/muster-plan.js)
const MAP_MODES = valuesOf(MAP_MODE),
  SIDES = valuesOf(SIDE);
const isRegion = (id) => typeof id === "string" && Object.hasOwn(REGIONS, id);
function checkFigures(counts, field) {
  check(isObject(counts), field);
  for (const key of Object.keys(counts)) {
    check(UNIT_KINDS.includes(key), field + "." + key);
    counts[key] = integer(counts[key], FIGURE_LIMIT, field + "." + key);
  }
}
function checkNationPiles(piles, field) {
  check(isObject(piles), field);
  for (const [nation, counts] of Object.entries(piles)) {
    check(NATIONS.includes(nation), field + "." + nation);
    checkFigures(counts, field + "." + nation);
  }
}
const PLAY_KINDS = valuesOf(PLAY);
function checkPlays(plays, isPlace) {
  check(Array.isArray(plays) && plays.length <= PLAYS_KEPT, "map.plays");
  for (const play of plays) {
    check(
      isObject(play) &&
        SIDES.has(play.side) &&
        PLAY_KINDS.has(play.what) &&
        optional(play.from, isPlace) &&
        optional(play.to, isPlace),
      "map.plays",
    );
    play.turn = integer(play.turn, TURN_LIMIT, "map.plays");
    play.units = integer(play.units, FIGURE_LIMIT, "map.plays");
  }
}
function checkMap(map) {
  check(isObject(map) && isObject(map.armies), "map");
  for (const [id, army] of Object.entries(map.armies)) {
    check(isRegion(id), "map.armies");
    checkNationPiles(army, "map.armies." + id);
  }
  check(isObject(map.track), "map.track");
  for (const [nation, steps] of Object.entries(map.track))
    check(
      FP_NATIONS.includes(nation) &&
        Number.isInteger(steps) &&
        steps >= 0 &&
        steps <= TRACK_BOXES,
      "map.track",
    );
  check(
    isObject(map.ties) && Object.keys(map.ties).length <= MAX_TIES,
    "map.ties",
  );
  for (const [key, id] of Object.entries(map.ties))
    check(
      key.length <= MAX_CARD_TITLE * 8 &&
        (isRegion(id) || NATIONS.includes(id)),
      "map.ties",
    );
  const isPlace = (place) =>
    typeof place === "string" &&
    isRegion(regionOf(place)) &&
    (!isKeep(place) || REGIONS[regionOf(place)].site === "stronghold");
  check(
    map.battle === null ||
      (isObject(map.battle) &&
        isPlace(map.battle.attacker) &&
        isPlace(map.battle.defender)),
    "map.battle",
  );
  if (map.battle) {
    map.battle.counted = map.battle.counted === true;
    if (!(Number.isInteger(map.battle.round) && map.battle.round > 0))
      map.battle.round = 1;
    if (!SIDES.has(map.battle.by)) map.battle.by = null;
    if (typeof map.battle.out !== "string") delete map.battle.out;
    if (!isSiegeCard(map.battle.card)) delete map.battle.card;
  }
  check(
    map.advance === null ||
      (isObject(map.advance) &&
        isRegion(map.advance.from) &&
        isRegion(map.advance.to)),
    "map.advance",
  );
  checkPlays(map.plays, isPlace);
  check(isObject(map.tableCards), "map.tableCards");
  for (const side of [SIDE.FP, SIDE.SHADOW]) {
    const list = map.tableCards[side];
    check(
      Array.isArray(list) && list.length <= MAX_TABLE_CARDS,
      "map.tableCards",
    );
    for (const title of list)
      check(
        typeof title === "string" && title.length <= MAX_CARD_TITLE,
        "map.tableCards",
      );
  }
  check(isObject(map.keeps), "map.keeps");
  for (const [id, army] of Object.entries(map.keeps)) {
    check(isRegion(id) && REGIONS[id].site === "stronghold", "map.keeps");
    checkNationPiles(army, "map.keeps." + id);
  }
  checkNationPiles(map.reserve, "map.reserve");
  checkNationPiles(map.lost, "map.lost");
  check(isObject(map.control), "map.control");
  for (const [id, side] of Object.entries(map.control))
    check(isRegion(id) && SIDES.has(side), "map.control");
  check(optional(map.fellowship, isRegion), "map.fellowship");
  check(
    optional(map.sarumanLead, (lead) => SARUMAN_LEADERSHIP.includes(lead)),
    "map.sarumanLead",
  );
  check(isObject(map.chars), "map.chars");
  for (const [key, id] of Object.entries(map.chars))
    check(Object.hasOwn(MAP_CHARACTERS, key) && isRegion(id), "map.chars");
  if (!(Number.isInteger(map.declared) && map.declared > 0)) map.declared = 0;
  if (typeof map.passed !== "boolean" && !isRegion(map.passed))
    map.passed = null;
  map.fromStart = map.fromStart === true;
  check(
    optional(
      map.campaign,
      (plan) => isObject(plan) && Object.hasOwn(FRONTS, plan.front),
    ),
    "map.campaign",
  );
  if (map.campaign)
    map.campaign.since = integer(
      map.campaign.since,
      TURN_LIMIT,
      "map.campaign",
    );
  map.trackUnsure = map.trackUnsure === true;
}
// The order of play and the player's dice (turns.js), with the bot's last Hunt roll (fellowship.js).
const DIE_FACE = [1, 6];
const DIE_FACES = new Set([1, 2, 3, 4, 5, 6]);
const COMBAT_DICE_MAX = 5;
const EYE_LIMIT = [0, 20]; // an Eye in Mordor counts every die in the Hunt Box
function checkTurns(turns) {
  check(isObject(turns), "turns");
  turns.turn = integer(turns.turn, TURN_LIMIT, "turns.turn");
  check(SIDES.has(turns.side), "turns.side");
  for (const key of ["dice", "inHunt"])
    turns[key] = integer(turns[key], [0, MAX_FP_DICE], "turns." + key);
  if (turns.west !== null)
    turns.west = integer(turns.west, [0, MAX_FP_DICE], "turns.west");
  if (turns.faces !== null) {
    check(isObject(turns.faces), "turns.faces");
    turns.faces = Object.fromEntries(
      Object.values(FP_FACE).map((face) => [
        face,
        integer(turns.faces[face], [0, MAX_FP_DICE], "turns.faces"),
      ]),
    );
  }
  check(turns.die === null || turns.faces?.[turns.die] > 0, "turns.die");
  turns.exact = turns.exact === true;
  const { search } = turns;
  if (search === null) return;
  check(isObject(search), "turns.search");
  for (const key of ["rolls", "again"]) {
    check(
      Array.isArray(search[key]) && search[key].length <= HUNT_DICE_MAX,
      "turns.search",
    );
    search[key] = search[key].map((roll) =>
      integer(roll, DIE_FACE, "turns.search"),
    );
  }
  for (const key of ["target", "hits", "eye"])
    search[key] = integer(search[key], EYE_LIMIT, "turns.search." + key);
  for (const key of ["open", "byCard", "stepped"])
    search[key] = search[key] === true;
}
function checkLog(log) {
  check(Array.isArray(log), "log");
  for (const entry of log) {
    check(isObject(entry), "log");
    entry.turn = integer(entry.turn, TURN_LIMIT, "log.turn");
    if (entry.news !== undefined) entry.news = entry.news === true;
  }
}
const isPoolIndex = (index, pool) =>
  index == null ||
  (Number.isInteger(index) && index >= 0 && index < pool.length);
function checkTrail(trail) {
  check(Array.isArray(trail), "walk.trail");
  for (const entry of trail)
    check(
      isObject(entry) &&
        TRAIL_KINDS.has(entry.kind) &&
        optional(entry.card, isCard),
      "walk.trail",
    );
}
// A prompt's options: the strings of a roll, or {value, label} strings of a choice.
const isOption = (option) =>
  typeof option === "string" ||
  (isObject(option) &&
    typeof option.value === "string" &&
    typeof option.label === "string");
function checkPrompt(prompt) {
  if (prompt == null) return;
  const choice = prompt?.type === CHOICE_PROMPT;
  check(
    isObject(prompt) &&
      optional(prompt.kind, (kind) => NODE_KINDS.has(kind)) &&
      optional(prompt.card, isCard) &&
      (prompt.options === undefined ||
        (Array.isArray(prompt.options) && prompt.options.every(isOption))) &&
      (prompt.set === undefined || CHOICE_FIELDS.has(prompt.set)) &&
      (!choice ||
        (CHOICE_FIELDS.has(prompt.set) &&
          Array.isArray(prompt.options) &&
          prompt.options.every(isObject))),
    "walk.prompt",
  );
}
// The armies a card is moving (walk/answers.js).
const isMarch = ({ card, done, moved }) =>
  !!cardMarch(card) &&
  Number.isInteger(done) &&
  done >= 0 &&
  Array.isArray(moved) &&
  moved.every((region) => region === null || isRegion(region));
// The dice of a Combat round (battle-roll.js).
function checkRolled({ first, again, add }) {
  const sides = [SIDE.SHADOW, SIDE.FP];
  const areRolls = (rolls) =>
    isObject(rolls) &&
    sides.every(
      (side) =>
        Array.isArray(rolls[side]) &&
        rolls[side].length <= COMBAT_DICE_MAX &&
        rolls[side].every((roll) => DIE_FACES.has(roll)),
    );
  check(areRolls(first) && optional(again, areRolls), "walk.rolled");
  check(isObject(add), "walk.rolled");
  for (const which of Object.values(COMBAT_ROLL)) {
    check(isObject(add[which]), "walk.rolled");
    for (const side of sides)
      add[which][side] = integer(
        add[which][side],
        [-MOST_ADDED, MOST_ADDED],
        "walk.rolled",
      );
  }
}
// Where the walk stands, the pages it returns to, the dice it holds and the cards it is choosing among.
function checkWalk(walk, pool) {
  check(isObject(walk), "walk");
  check(
    isObject(walk.entry) &&
      isPage(walk.entry.page) &&
      typeof walk.entry.start === "string",
    "walk.entry",
  );
  check(isNode(walk.page, walk.node), "walk.node");
  check(Array.isArray(walk.stack ?? []), "walk.stack");
  for (const frame of walk.stack ?? [])
    check(
      isObject(frame) &&
        isNode(frame.page, frame.node) &&
        optional(frame.die, (die) => DIE_REQUIREMENTS.has(die)) &&
        isPoolIndex(frame.dieIndex, pool),
      "walk.stack",
    );
  check(
    optional(walk.die, (die) => DIE_REQUIREMENTS.has(die)) &&
      isPoolIndex(walk.dieIndex, pool) &&
      isPoolIndex(walk.reservedDieIndex, pool) &&
      optional(walk.ringPending, isObject) &&
      isPoolIndex(walk.ringPending?.dieIndex, pool),
    "walk.dieIndex",
  );
  checkTrail(walk.trail);
  checkPrompt(walk.prompt);
  for (const key of ["cands", "ctb", "discards"])
    if (walk[key] != null) checkCardList(walk[key], "walk." + key);
  check(optional(walk.chosen, isCard), "walk.chosen");
  check(
    optional(walk.candsFrom, ({ page, node }) => isNode(page, node)),
    "walk.candsFrom",
  );
  check(optional(walk.march, isMarch), "walk.march");
  if (walk.rolled != null) {
    check(isObject(walk.rolled), "walk.rolled");
    checkRolled(walk.rolled);
  }
}
export function validateSave(save) {
  check(
    isObject(save) && isObject(save.settings) && isObject(save.board),
    "settings",
  );
  check(LEVELS.has(save.settings.level), "settings.level");
  check(MENTOR_LEVELS.has(save.settings.mentor), "settings.mentor");
  check(MAP_MODES.has(save.settings.map), "settings.map");
  check(FP_DICES.has(save.settings.fpDice), "settings.fpDice");
  check(typeof save.settings.campaign === "boolean", "settings.campaign");
  save.turn = integer(save.turn, TURN_LIMIT, "turn");
  check(PHASES.has(save.phase), "phase");
  check(
    optional(save.strategy, (strategy) => STRATEGIES.has(strategy)),
    "strategy",
  );
  checkDice(save.dice);
  checkCards(save.cards);
  checkBoard(save.board);
  checkMap(save.map);
  if (save.turns !== null) checkTurns(save.turns);
  checkLog(save.log);
  if (save.battle != null) {
    check(isObject(save.battle), "battle");
    if (save.battle.nazLead !== undefined)
      save.battle.nazLead = integer(
        save.battle.nazLead,
        STEP_LIMITS.nazgul,
        "battle.nazLead",
      );
  }
  if (save.walk != null) checkWalk(save.walk, save.dice.pool);
  return save;
}
