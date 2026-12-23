// The turn as the app keeps it: whose action it is and the dice each side has left, the card that says what comes next,
// the Fellowship and the bot's Hunt, and the tracker that follows the board copy. Built as text, without a page.
import {
  PHASE_ACTION,
  OJO,
  OJO_UI,
  REGIONS,
  gameHTML,
  nextStepHTML,
  turnAct,
} from "./load.js";

const { DIE_STATE, PHASE, SIDE, STRATEGY } = OJO;
let fails = 0;
const fail = (message) => {
  fails++;
  console.error("FAIL " + message);
};
const expectEq = (label, got, want) => {
  if (JSON.stringify(got) !== JSON.stringify(want))
    fail(
      label +
        ": expected " +
        JSON.stringify(want) +
        ", got " +
        JSON.stringify(got),
    );
};
const expectText = (label, text, part) => {
  if (!String(text).includes(part))
    fail(label + ": «" + part + "» is missing from «" + text + "»");
};
const expectNoText = (label, text, part) => {
  if (String(text).includes(part))
    fail(label + ": «" + part + "» should not be in «" + text + "»");
};
const die = (face, status = DIE_STATE.AVAIL) => ({
  kind: OJO.DIE_KIND.ACTION,
  face,
  status,
});
// A game in Phase 5 with the bot's dice given, everything on and no mentor.
function game({ dice = 3, hunt = 0, settings = {}, strategy } = {}) {
  const state = OJO.newState({
    dice: true,
    cards: false,
    tracker: true,
    mentor: "off",
    ...settings,
  });
  state.strategy = strategy ?? STRATEGY.CORRUPTION;
  state.phase = PHASE.P5;
  state.dice.pool = Array.from({ length: dice }, () => die("Army"));
  state.dice.hunt = hunt;
  OJO.keepTurns(state);
  return state;
}
// What the card shows and what its buttons do, for a game that is not on any page.
function onCard(state, work) {
  OJO_UI.setState(state);
  try {
    return work();
  } finally {
    OJO_UI.setState(null);
  }
}
const card = (state) => onCard(state, nextStepHTML);
const press = (state, deed, value) => onCard(state, () => turnAct(deed, value));
const phases = (html) =>
  [...html.matchAll(/data-phase="([^"]+)"/g)]
    .map(([, id]) => id)
    .filter((id) => id !== PHASE_ACTION.JUMP_TO);
const deeds = (html) =>
  [...html.matchAll(/data-turn="([^"]+)"/g)].map(([, id]) => id);
// Rolls of a die in a given order, whatever asks for them.
function withRolls(rolls, work) {
  const real = Math.random;
  const left = [...rolls];
  Math.random = () => {
    if (!left.length) fail("a die is rolled that nobody expected");
    return ((left.shift() ?? 1) - 0.5) / 6;
  };
  try {
    return work();
  } finally {
    Math.random = real;
    if (left.length) fail("dice not rolled: " + left.join(", "));
  }
}

// ---- The count of dice

function checkCount() {
  const state = game();
  expectEq("the player's dice", OJO.turnsNow(state).dice, 4);
  state.board.chars.aragorn = true;
  state.board.chars.gandalfWhite = true;
  expectEq("a Character's die waits for the next turn", OJO.turnsNow(state), {
    ...OJO.turnsNow(state),
    dice: 4,
  });
  expectEq("with Aragorn and Gandalf the White", OJO.fpDiceCount(state), 6);
  for (const [fp, shadow, side, want] of [
    [2, 3, SIDE.FP, SIDE.FP],
    [2, 3, SIDE.SHADOW, SIDE.SHADOW],
    [0, 3, SIDE.FP, SIDE.SHADOW],
    [2, 0, SIDE.SHADOW, SIDE.FP],
    [0, 0, SIDE.FP, null],
  ])
    expectEq(
      "who acts with " + fp + " and " + shadow,
      OJO.whoActs(fp, shadow, side),
      want,
    );
  const reserved = game({ dice: 1 });
  reserved.dice.pool.push(die("Muster", DIE_STATE.RESERVED));
  reserved.dice.pool.push(die("Army", DIE_STATE.USED));
  expectEq("a die set aside still counts", OJO.botDice(reserved), 2);
  const onTheTable = game({ settings: { dice: false } });
  expectEq("no count when the dice are on the table", onTheTable.turns, null);
  expectEq("nor anybody to ask", OJO.mayPass(onTheTable, SIDE.SHADOW), null);
  const later = game();
  later.phase = PHASE.P6;
  expectEq("nor outside Phase 5", OJO.turnsNow(later), null);
  later.phase = PHASE.P5;
  later.turn++;
  expectEq("nor from the turn before", OJO.turnsNow(later), null);
  OJO.keepTurns(later);
  expectEq("a new turn counts afresh", OJO.turnsNow(later).turn, later.turn);
}
// The player's dice by their result: told or rolled by the app, the one they act with, and what it leaves.
function checkFaces() {
  const state = game();
  const turns = () => OJO.turnsNow(state);
  const { CHARACTER, EVENT, WEST } = OJO.FP_FACE;
  OJO.setFaces(state, { character: 2, event: 1, west: 1 });
  expectEq(
    "the count follows the results",
    [turns().dice, turns().west, turns().die],
    [4, 1, null],
  );
  expectText("the card asks which die", card(state), "¿Con qué dado actúas?");
  expectNoText("before the action is over", card(state), "Ya he actuado");
  press(state, "die", CHARACTER);
  expectEq("the die chosen", turns().die, CHARACTER);
  const html = card(state);
  expectText("what it is for", html, "Muevo la Comunidad");
  expectNoText("and what it is not", html, "Recluto");
  OJO.chooseDie(state, OJO.FP_FACE.MUSTER);
  expectEq("a die they do not have", turns().die, null);
  OJO.chooseDie(state, CHARACTER);
  OJO.fpActed(state);
  expectEq(
    "the action spends it",
    [turns().faces[CHARACTER], turns().dice, turns().die],
    [1, 3, null],
  );
  OJO.setFaces(state, { event: 2 });
  expectEq("with one result there is no choice", turns().die, EVENT);
  OJO.fpActed(state, { passed: true });
  expectEq("passing spends none", [turns().dice, turns().die], [2, EVENT]);
  OJO.fpActed(state);
  expectEq("and the next is chosen", [turns().dice, turns().die], [1, EVENT]);
  OJO.fpActed(state);
  expectEq("until there is none", [turns().dice, turns().die], [0, null]);
  // a die goes without a word: only the count is known
  OJO.setFaces(state, { character: 1, west: 2 });
  OJO.fpActed(state);
  expectEq("a die nobody named", [turns().faces, turns().dice], [null, 2]);
  OJO.setFaces(state, { [WEST]: 1 });
  OJO.setFpDice(state, 3);
  expectEq("the count put right by hand", turns().faces, null);
  // the app rolls them when the actions begin, and not with the mentor, which has its own
  const rolled = game({ settings: { fpDice: OJO.FP_DICE.ROLLED } });
  rolled.turns = null;
  withRolls([1, 3, 5, 6], () => OJO.keepTurns(rolled));
  expectEq("rolled by the app", OJO.turnsNow(rolled).faces, {
    character: 1,
    muster: 1,
    armyMuster: 0,
    event: 1,
    west: 1,
  });
  const noted = game({ settings: { fpDice: OJO.FP_DICE.NOTED } });
  expectText("told by the player", card(noted), "¿Qué te ha salido");
  const old = JSON.parse(JSON.stringify(noted));
  delete old.settings.fpDice;
  delete old.turns.faces;
  delete old.turns.die;
  const loaded = OJO.migrate(old);
  expectEq(
    "a save from before counts them",
    [loaded.settings.fpDice, loaded.turns.faces, loaded.turns.die],
    [OJO.FP_DICE.COUNT, null, null],
  );
  for (const [what, change] of [
    ["a result that no die has", ({ turns: t }) => (t.faces = { flag: 1 })],
    ["a setting nobody offers", ({ settings }) => (settings.fpDice = "all")],
    ["a die that is not one", ({ turns: t }) => (t.die = "<b>")],
  ]) {
    const bad = JSON.parse(JSON.stringify(noted));
    change(bad);
    const error = OJO.attempt(noted, () => OJO.migrate(bad));
    if (!error) fail("a save is loaded with " + what);
  }
}
function checkActing() {
  const state = game({ dice: 3 });
  expectEq("the player goes first", OJO.sideToAct(state), SIDE.FP);
  OJO.fpActed(state);
  expectEq(
    "an action costs a die and hands the turn over",
    [OJO.turnsNow(state).dice, OJO.sideToAct(state)],
    [3, SIDE.SHADOW],
  );
  expectEq(
    "The bot may not pass with as many",
    OJO.mayPass(state, "shadow"),
    false,
  );
  OJO.botActed(state);
  state.dice.pool[0].status = DIE_STATE.USED;
  expectEq("then the player again", OJO.sideToAct(state), SIDE.FP);
  expectEq("who may not pass with more", OJO.mayPass(state, SIDE.FP), false);
  OJO.setFpDice(state, 1);
  expectEq("but may with fewer", OJO.mayPass(state, SIDE.FP), true);
  OJO.fpActed(state, { passed: true });
  expectEq(
    "passing costs nothing",
    [OJO.turnsNow(state).dice, OJO.sideToAct(state)],
    [1, SIDE.SHADOW],
  );
  OJO.setFpDice(state, 99);
  expectEq("never more than six dice", OJO.turnsNow(state).dice, 6);
  OJO.setFpDice(state, -3);
  expectEq("nor fewer than none", OJO.turnsNow(state).dice, 0);
  expectEq("with none, the bot goes on", OJO.sideToAct(state), SIDE.SHADOW);
  expectEq("and no Will of the West is left", OJO.westLeft(state), 0);
}
// The bot reaches «Pasar» on its diagram: it passes when it may, goes on when it may not and asks without the count.
function checkBotPasses() {
  const atPass = (state) => {
    OJO.startWalk(state, "C5", "Fase 5");
    state.walk.node = "pass";
    state.walk.prompt = null;
    OJO.run(state);
    return state;
  };
  const fewer = atPass(game({ dice: 2 }));
  expectEq(
    "The bot passes with fewer dice",
    [fewer.walk.done, fewer.walk.result],
    [true, OJO.WALK_RESULT.PASS],
  );
  const more = atPass(game({ dice: 6 }));
  if (more.walk.prompt?.pass) fail("The bot is offered a pass it may not take");
  expectText(
    "why not",
    JSON.stringify(more.walk.trail),
    "no le quedan menos dados sin usar que a ti",
  );
  const unknown = atPass(game({ settings: { dice: false } }));
  expectEq("without the count it asks", unknown.walk.prompt?.pass, true);
}
// What the player has already told about their dice: no Will of the West left, and whether a die came back from the Hunt.
function checkMemory() {
  const state = game();
  expectEq("Wills of the West: not known", OJO.westLeft(state), null);
  OJO.noWestLeft(state);
  expectEq("none left", OJO.westLeft(state), 0);
  const next = (inHunt, exact) => {
    const last = game();
    Object.assign(OJO.turnsNow(last), { inHunt, exact });
    OJO.nextTurn(last);
    return OJO.tookHuntDieBack(last);
  };
  expectEq("the Fellowship moved last turn", next(1, false), true);
  expectEq("it was not said to move", next(0, false), null);
  expectEq("the mentor knows it did not", next(0, true), false);
}

// ---- The card, phase by phase

function checkCardBeforeActions() {
  const at = (phase, more = {}) => {
    const state = game(more);
    state.phase = phase;
    return state;
  };
  expectEq("setup", phases(card(at(PHASE.SETUP))), [PHASE.SETUP]);
  expectNoText(
    "nothing else to ask yet",
    card(at(PHASE.SETUP)),
    PHASE_ACTION.JUMP_TO,
  );
  expectEq("Phase 1", phases(card(at(PHASE.P1))), [PHASE.P1]);
  const corruption = card(at(PHASE.P2));
  expectEq("Phase 2", phases(corruption), [PHASE.P2]);
  expectText("one press for three phases", corruption, "Fases 2, 3 y 4");
  expectEq(
    "Phase 2 with the Military strategy starts at Phase 3",
    phases(card(at(PHASE.P2, { strategy: STRATEGY.MILITARY }))),
    [PHASE.P3],
  );
  expectEq("Phase 4", phases(card(at(PHASE.P4))), [PHASE.P4]);
  const over = at(PHASE.P6);
  expectEq("Phase 6", phases(card(over)), [PHASE_ACTION.NEXT_TURN]);
  expectNoText("outside Mordor", card(over), "En Mordor");
  over.board.fs.mordor = true;
  expectText("in Mordor", card(over), "suma 1 de Corrupción");
}
// One press after the Fellowship: the bot looks at its strategy, sets its Hunt dice aside and rolls the others.
function checkOnePress() {
  const state = game({ settings: { cards: true } });
  state.phase = PHASE.P2;
  state.dice.pool = [];
  OJO.startPhase(state, PHASE.P1);
  OJO.afterWalk(state);
  expectEq("Phase 1 stops at the Fellowship", state.phase, PHASE.P2);
  OJO.goOn(state);
  expectEq("and does not go on by itself", state.phase, PHASE.P2);
  OJO.startPhase(state, PHASE.P2);
  OJO.afterWalk(state);
  OJO.goOn(state);
  while (state.walk?.prompt) {
    OJO.answer(state, false);
    OJO.afterWalk(state);
    OJO.goOn(state);
  }
  expectEq("one press reaches Phase 5", state.phase, PHASE.P5);
  if (!state.dice.pool.length) fail("The bot has not rolled its dice");
}
function checkCardOfActions() {
  const state = game({ dice: 3 });
  const mine = card(state);
  expectText("whose turn", mine, "Te toca a ti");
  expectEq("the player's turn", phases(mine), [
    PHASE_ACTION.BATTLE_1,
    PHASE.P5,
  ]);
  for (const deed of ["dice", "move"])
    if (!deeds(mine).includes(deed)) fail("the card has no «" + deed + "»");
  for (const label of [
    "Muevo un Ejército",
    "Ataco",
    "Recluto",
    "Avanzo una Nación",
  ])
    expectText("what the player may note", mine, label);
  expectNoText("no pass with more dice", mine, 'data-phase="pass"');
  press(state, "dice", "-1");
  press(state, "dice", "-1");
  expectEq("the count put right", OJO.turnsNow(state).dice, 2);
  expectText("a pass with fewer", card(state), 'data-phase="pass"');
  press(state, "done");
  const bot = card(state);
  expectText("the bot's turn", bot, "Le toca al Ojo");
  press(state, "mine");
  expectEq("the player says it is theirs", OJO.sideToAct(state), SIDE.FP);
  press(state, "done");
  const alone = card(state);
  expectEq("no dice left", OJO.turnsNow(state).dice, 0);
  expectText("The bot does the rest", alone, "el Ojo hace seguidas");
  press(state, "mine");
  expectEq("«me queda un dado»", OJO.turnsNow(state).dice, 1);
  for (const each of state.dice.pool) each.status = DIE_STATE.USED;
  const last = card(state);
  expectText("The bot has none", last, "Al Ojo no le quedan dados");
  expectEq("the player goes on alone", deeds(last).includes("done"), true);
  press(state, "done");
  expectText("nobody has any", card(state), "Se acabaron los dados");
  expectEq("and the turn ends", phases(card(state)).at(-1), PHASE.P6);
  const uncounted = game({ settings: { dice: false } });
  expectText("without the count", card(uncounted), "hasta que nadie tenga");
}
// With the map off or the tracker off the card offers only what it can note.
function checkCardWithoutTheMap() {
  const noMap = game({ settings: { map: OJO.MAP_MODE.OFF } });
  const html = card(noMap);
  expectNoText("no form of the map", html, "Muevo un Ejército");
  expectEq("the battle stays in sight", phases(html), [
    PHASE.P5,
    PHASE_ACTION.BATTLE_1,
  ]);
  const bare = game({
    settings: { map: OJO.MAP_MODE.OFF, tracker: false },
  });
  expectNoText("nothing to note", card(bare), "¿Qué has hecho?");
}
function checkCardOfBattles() {
  const state = game();
  state.settings.map = OJO.MAP_MODE.AUTO;
  OJO.setArmy(state.map, "osgiliath", "gondor", {});
  OJO.setArmy(state.map, "osgiliath", "sauron", { regular: 5 });
  OJO.noteBattle(state.map, {
    attacker: "osgiliath",
    defender: "minasTirith",
  });
  const noted = card(state);
  expectText("a battle noted", noted, "Hay una batalla");
  expectText("which one", noted, "El Ojo ataca Minas Tirith desde Osgiliath");
  expectEq("fought here or on the table", deeds(noted), ["fought"]);
  const open = JSON.parse(JSON.stringify(state));
  open.battleOpen = true;
  open.map.battle.counted = true;
  expectEq("a battle goes on", phases(card(open)), [
    PHASE_ACTION.BATTLE_2,
    PHASE_ACTION.BATTLE_END,
  ]);
  expectText("the bot attacks", card(open), "La batalla ha terminado");
  const { gondor } = state.board.nations;
  press(state, "fought");
  expectEq("fought on the table", state.map.battle, null);
  if (gondor === "passive" && state.board.nations.gondor === "passive")
    fail("Gondor has been attacked and stays passive");
  expectNoText("no battle left", card(state), "Hay una batalla");
  // The bot has attacked somewhere the app does not know
  const unknown = game();
  OJO.startWalk(unknown, "C5", "Fase 5");
  Object.assign(unknown.walk, {
    done: true,
    prompt: null,
    result: OJO.WALK_RESULT.ACTION,
    trail: [
      { kind: OJO.TRAIL.ACTION, page: "CH", node: "attack", text: "Ataca" },
    ],
  });
  expectText("the bot attacks", card(unknown), "El Ojo ataca");
  expectText("and the player picks where", card(unknown), 'id="qm-battle"');
}

// ---- The Fellowship and the Hunt

function checkMoving() {
  const state = game({ hunt: 2 });
  state.board.fs.progress = 0;
  withRolls([6, 1], () => press(state, "move"));
  const { search, inHunt } = OJO.turnsNow(state);
  expectEq(
    "a step and the Hunt",
    [state.board.fs.progress, search.rolls, search.hits, search.target, inHunt],
    [1, [6, 1], 1, 6, 1],
  );
  const html = card(state);
  expectText("the roll", html, "La encuentra");
  expectText("a tile", html, "un Ojo hace 1");
  expectText("where it ends revealed", html, 'id="fs-reveal"');
  expectNoText("not moved twice", html, "Muevo la Comunidad");
  press(state, "byCard");
  expectEq("moved by a card", OJO.turnsNow(state).inHunt, 0);
  press(state, "byCard");
  expectEq("said once", OJO.turnsNow(state).inHunt, 0);
  press(state, "reveal", "trollshaws");
  expectEq(
    "revealed where the player says",
    [state.map.fellowship, state.board.fs.revealed, state.board.fs.progress],
    ["trollshaws", true, 0],
  );
  press(state, "done");
  expectEq("the roll is put away", OJO.turnsNow(state).search, null);
  press(state, "mine");
  expectText("hidden again first", card(state), "Oculto la Comunidad");
  let refused = "";
  try {
    press(state, "move");
  } catch (error) {
    refused = error.message;
  }
  expectText("it cannot move while revealed", refused, "ocultarla");
  press(state, "hide");
  expectEq("hidden", state.board.fs.revealed, false);
}
// The dice the bot rolls again: by itself where the map tells who hunts, one by one when only the player knows.
function checkRerolls() {
  const state = game({ hunt: 2 });
  state.map.fellowship = "moria"; // a Shadow Stronghold with an army
  withRolls([2, 3, 1, 6], () => press(state, "move"));
  expectEq(
    "two re-rolls in Moria",
    [OJO.turnsNow(state).search.again, OJO.turnsNow(state).search.hits],
    [[1, 6], 1],
  );
  const noMap = game({ hunt: 2, settings: { map: OJO.MAP_MODE.OFF } });
  withRolls([2, 6], () => press(noMap, "move"));
  expectText("the player asks for it", card(noMap), 'data-turn="again"');
  withRolls([5], () => press(noMap, "again"));
  expectEq("one more die", OJO.turnsNow(noMap).search.again, [5]);
  expectNoText("no failed die left", card(noMap), 'data-turn="again"');
  const second = game({ hunt: 1 });
  withRolls([1], () => press(second, "move"));
  expectText("nobody finds it", card(second), "No la encuentra");
  press(second, "done");
  OJO.botActed(second);
  withRolls([5], () => press(second, "move"));
  expectEq(
    "the second move is easier to find",
    [OJO.turnsNow(second).search.target, OJO.turnsNow(second).search.hits],
    [5, 1],
  );
  const empty = game({ hunt: 0 });
  press(empty, "move");
  expectText("nobody hunts", card(empty), "nadie busca a la Comunidad");
}
function checkCrebain() {
  const state = game({ hunt: 1 });
  state.cards.table = [OJO.CARD.FLOCKS_OF_CREBAIN];
  withRolls([5], () => press(state, "move"));
  expectEq(
    "the Crebain add 1 and leave the table",
    [OJO.turnsNow(state).search.hits, state.cards.table],
    [1, []],
  );
}
function checkDeclaring() {
  const state = game();
  state.phase = PHASE.P2;
  expectNoText("it has not moved", card(state), 'id="fs-declare"');
  state.board.fs.progress = 2;
  state.board.corruption = 3;
  state.board.nations.elves = "passive";
  expectText("where to", card(state), 'id="fs-declare"');
  const places = OJO.declarePlaces(state);
  for (const id of ["rivendell", "fordsOfBruinen", "highPass"])
    if (!places.includes(id)) fail(REGIONS[id].name + " is within reach");
  if (places.includes("lorien")) fail("Lórien is not within two regions");
  press(state, "declare", "rivendell");
  expectEq(
    "declared in Rivendell",
    [
      state.board.fs.progress,
      state.board.corruption,
      state.board.nations.elves,
      state.board.fs.revealed,
    ],
    [0, 2, "active", false],
  );
  expectNoText("only once a turn", card(state), 'id="fs-declare"');
  expectText("and it says so", card(state), "Ya la has declarado este turno");
  state.turn++;
  expectText("again in the next", card(state), 'id="fs-declare"');
  state.map.control.rivendell = SIDE.SHADOW;
  state.board.fs.progress = 1;
  press(state, "declare", "rivendell");
  expectEq("no rest in a lost Stronghold", state.board.corruption, 2);
}
function checkMordor() {
  const state = game({ hunt: 2 });
  state.phase = PHASE.P2;
  state.map.fellowship = "morannon";
  state.board.fs.revealed = true;
  expectText("at the gates", card(state), 'data-turn="mordor"');
  press(state, "mordor");
  expectEq(
    "in Mordor",
    [state.board.fs.mordor, state.board.fs.inStrongholdOrSea],
    [true, false],
  );
  expectText("nothing to declare", card(state), "no hay nada que declarar");
  state.phase = PHASE.P5;
  state.board.fs.revealed = false;
  OJO.turnsNow(state).inHunt = 1;
  press(state, "move");
  const html = card(state);
  expectText("a tile with no roll", html, "Un paso por Mordor");
  expectText("the Eye counts every die in the box", html, "un Ojo hace 3");
  expectText("where it stands", html, "paso 0 de 5");
  press(state, "step");
  expectEq("a step", state.board.fs.mordorStep, 1);
  const stepped = card(state);
  expectText("the step taken", stepped, "está en el paso 1 de 5");
  expectEq("one for each tile", stepped.includes('data-turn="step"'), false);
}
// Once somebody has won the page says so and nothing on it goes on with the game.
function checkEnding() {
  const page = (change) => {
    const state = game({ hunt: 2 });
    state.phase = PHASE.P5;
    change(state);
    OJO_UI.setState(state);
    return gameHTML();
  };
  const goesOn = /data-(phase|turn|ans|mentor)=/;
  const ends = [
    ["Corruption", ({ board }) => (board.corruption = 12), "La Sombra gana"],
    [
      "the Shadow's points",
      (state) => {
        state.board.shadowVP = 10;
        state.phase = PHASE.P6;
      },
      "La Sombra gana",
    ],
    [
      "the Free Peoples' points",
      (state) => {
        state.board.fpVP = 4;
        state.phase = PHASE.P6;
      },
      "Los Pueblos Libres ganan",
    ],
    [
      "the Ring",
      ({ board }) => Object.assign(board.fs, { mordor: true, mordorStep: 5 }),
      "ha destruido el Anillo",
    ],
  ];
  for (const [what, change, words] of ends) {
    const html = page(change);
    expectText(what + " ends the game", html, "La partida ha terminado");
    expectText(what + ": who wins", html, words);
    expectEq(what + ": nothing goes on", goesOn.test(html), false);
  }
  const html = page(({ board }) => (board.shadowVP = 10));
  expectText("points before Phase 6 only warn", html, "La Sombra ganaría");
  expectEq("and the game goes on", goesOn.test(html), true);
}

// ---- The tracker follows the map

function checkFollowing() {
  const state = game();
  const change = (work) => {
    const before = OJO.boardFacts(state);
    work(state.map);
    OJO.followMap(state, before);
  };
  state.board.shadowVP = 4;
  change((map) => (map.control.minasTirith = SIDE.SHADOW));
  expectEq("a Stronghold is worth 2", state.board.shadowVP, 6);
  change((map) => (map.control.pelargir = SIDE.SHADOW));
  expectEq("a City is worth 1", state.board.shadowVP, 7);
  change((map) => delete map.control.pelargir);
  expectEq("and it can be taken back", state.board.shadowVP, 6);
  if (
    !state.log.some(({ text, news }) => news && /Puntos de Victoria/.test(text))
  )
    fail("the player is not told of the Victory Points");
  const { nazgul } = state.board;
  change((map) => OJO.setArmy(map, "minasMorgul", "sauron", { nazgul: 3 }));
  if (state.board.nazgul === nazgul)
    fail("the tracker does not count the Nazgûl on the map");
  change((map) => (map.fellowship = "lorien"));
  expectEq(
    "the Fellowship in Lórien",
    [
      state.board.fs.atStart,
      state.board.fs.inFPSettlement,
      state.board.fs.inStrongholdOrSea,
    ],
    [false, true, true],
  );
  change((map) => (map.fellowship = "moria"));
  expectEq(
    "and in Moria",
    [state.board.fs.inFPSettlement, state.board.fs.inStrongholdOrSea],
    [false, true],
  );
  // a number put right by hand stays as the player left it
  state.board.shadowVP = 9;
  change((map) => (map.fellowship = "dimrillDale"));
  expectEq("the tracker follows changes, not totals", state.board.shadowVP, 9);
}
function checkCompanions() {
  const state = game();
  state.board.fs.companions = 2;
  OJO.companionLeaves(state, "legolas");
  OJO.companionLeaves(state, "witchKing");
  expectEq("one has left", state.board.fs.companions, 1);
  OJO.companionLeaves(state, "gimli");
  expectEq(
    "Gollum guides a Fellowship with nobody else",
    [state.board.fs.companions, state.board.fs.guideGollum],
    [0, true],
  );
  OJO.companionReturns(state, "gimli");
  expectEq(
    "until somebody returns",
    [state.board.fs.companions, state.board.fs.guideGollum],
    [1, false],
  );
}

// ---- Saved games

function checkSaves() {
  const save = (change) => {
    const state = game({ hunt: 1 });
    withRolls([6], () => press(state, "move"));
    change(state);
    try {
      return OJO.migrate(JSON.parse(JSON.stringify(state)));
    } catch (error) {
      return "refused: " + error.message;
    }
  };
  const good = save(() => {});
  expectEq("a good count is kept", good.turns.search.rolls, [6]);
  for (const [what, change] of [
    ["a side nobody plays", ({ turns }) => (turns.side = "elves")],
    ["dice that are not a number", ({ turns }) => (turns.dice = "<b>")],
    ["rolls that are not a list", ({ turns }) => (turns.search.rolls = "6")],
    ["a count that is not one", (state) => (state.turns = [1])],
  ])
    if (!String(save(change)).startsWith("refused"))
      fail("a save is loaded with " + what);
  const old = save((state) => {
    delete state.turns;
    delete state.map.declared;
  });
  expectEq(
    "an older save has no count yet",
    [old.turns, old.map.declared],
    [null, 0],
  );
}

checkCount();
checkFaces();
checkActing();
checkBotPasses();
checkMemory();
checkCardBeforeActions();
checkOnePress();
checkCardOfActions();
checkCardWithoutTheMap();
checkCardOfBattles();
checkMoving();
checkRerolls();
checkCrebain();
checkDeclaring();
checkMordor();
checkEnding();
checkFollowing();
checkCompanions();
checkSaves();
console.log(fails ? fails + " failure(s)" : "the turn and its card work");
process.exit(fails ? 1 : 0);
