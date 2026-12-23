// What the rules let the player do on the map (engine/legal.js), the plays of both sides that the game remembers
// (engine/plays.js), the dice of a battle when the app rolls them (engine/battle-roll.js) and what the reader of plays
// sees on the board (engine/reader.js), in numbers and in words. Without a page.
import {
  casualtiesHTML,
  casualtyDraft,
  DICE_DEEDS,
  gameHTML,
  NO_CASUALTIES,
  OJO,
  OJO_UI,
  setCasualtyDraft,
  settleCasualtyDraft,
} from "./load.js";

const { SIDE } = OJO;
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
// A game with an empty map: Gondor and Sauron At War.
function board(armies = {}) {
  const state = OJO.newState({ tracker: true, dice: true });
  state.board.nations.gondor = "war";
  state.board.nations.sauron = 0;
  const map = (state.map = OJO.newMap());
  for (const id of Object.keys(map.armies)) delete map.armies[id];
  map.keeps = {};
  map.fellowship = "rivendell";
  for (const [id, nations] of Object.entries(armies))
    for (const [nation, counts] of Object.entries(nations))
      OJO.setArmy(map, id, nation, counts);
  return state;
}

// ---- What the rules let an army do

function checkMoves() {
  const state = board({
    osgiliath: { gondor: { regular: 3 } },
    southIthilien: { sauron: { regular: 2 } },
    pelargir: { gondor: { regular: 8 } },
    folde: { rohan: { regular: 1 } },
  });
  const { map } = state;
  const bar = (from, to) => {
    const { side, nations } = OJO.armyAt(map, from);
    return OJO.barTo(state, map, { side, nations }, to)?.why ?? null;
  };
  expectEq("a free region", bar("osgiliath", "westHarondor"), null);
  expectEq("the enemy's", bar("osgiliath", "southIthilien"), OJO.BAR.ENEMY);
  expectEq("no room", bar("osgiliath", "pelargir"), OJO.BAR.FULL);
  expectEq("a border, at peace", bar("folde", "druadanForest"), OJO.BAR.BORDER);
  state.board.nations.rohan = "war";
  expectEq("the same At War", bar("folde", "druadanForest"), null);
  state.board.nations.rohan = "passive";
  // an enemy shut in a Stronghold holds its region until somebody besieges it
  map.keeps.minasTirith = { gondor: { regular: 2 } };
  OJO.setArmy(map, "northIthilien", "sauron", { regular: 2 });
  const shadow = { side: SIDE.SHADOW, nations: { sauron: { regular: 1 } } };
  expectEq(
    "a garrison nobody besieges",
    OJO.barTo(state, map, shadow, "minasTirith")?.why,
    OJO.BAR.ENEMY,
  );
  OJO.setArmy(map, "minasTirith", "sauron", { regular: 2 });
  expectEq(
    "the besieger can be joined",
    OJO.barTo(state, map, shadow, "minasTirith"),
    null,
  );
}
function checkWhoCan() {
  const state = board({
    osgiliath: { gondor: { regular: 3 } },
    southIthilien: { sauron: { regular: 2 } },
    pelargir: { gondor: { regular: 1, leader: 1 } },
    edoras: { rohan: { regular: 1 } },
  });
  const { map } = state;
  const { CHARACTER } = OJO.FP_FACE;
  expectEq(
    "who can move with any die",
    OJO.moversOf(state, map, SIDE.FP).toSorted(),
    ["edoras", "osgiliath", "pelargir"],
  );
  expectEq(
    "with a Character die, whoever has a Leader",
    OJO.moversOf(state, map, SIDE.FP, CHARACTER),
    ["pelargir"],
  );
  expectEq("who can attack", OJO.attackersOf(state, map, SIDE.FP), [
    "osgiliath",
  ]);
  expectEq(
    "and with a Character die",
    OJO.attackersOf(state, map, SIDE.FP, CHARACTER),
    [],
  );
  OJO.setArmy(map, "westemnet", "isengard", { regular: 1 });
  expectEq(
    "a nation at peace attacks nobody",
    OJO.attacksOf(state, map, "edoras"),
    [],
  );
  expectEq("the Shadow can too", OJO.attackersOf(state, map, SIDE.SHADOW), [
    "southIthilien",
    ...(state.board.nations.isengard === 0 ? ["westemnet"] : []),
  ]);
}
function checkMusters() {
  const state = board({ osgiliath: { sauron: { regular: 1 } } });
  const { map } = state;
  const bar = (nation, id) => OJO.musterBar(state, map, nation, id);
  const { NO_MUSTER } = OJO;
  expectEq("a City of a nation At War", bar("gondor", "pelargir"), null);
  expectEq("another nation's", bar("gondor", "edoras"), NO_MUSTER.PLACE);
  expectEq("not a Settlement", bar("gondor", "anfalas"), NO_MUSTER.PLACE);
  expectEq("at peace", bar("rohan", "edoras"), NO_MUSTER.PEACE);
  map.control.pelargir = SIDE.SHADOW;
  expectEq("captured", bar("gondor", "pelargir"), NO_MUSTER.CAPTURED);
  map.keeps.minasTirith = { gondor: { regular: 1 } };
  OJO.setArmy(map, "minasTirith", "sauron", { regular: 1 });
  expectEq("besieged", bar("gondor", "minasTirith"), NO_MUSTER.BESIEGED);
  OJO.setArmy(map, "dolAmroth", "gondor", { regular: 10 });
  expectEq("full", bar("gondor", "dolAmroth"), NO_MUSTER.FULL);
  const places = () => OJO.recruitsAt(state, map, SIDE.FP).toSorted();
  expectEq("where Gondor may muster, a Leader too", places(), [
    "dolAmroth",
    "lamedon",
    "lossarnach",
  ]);
  map.reserve.gondor.leader = 0;
  expectEq("with no Leader left", places(), ["lamedon", "lossarnach"]);
}
// Which results pay for each action (rulebook, table of the Action dice).
function checkDice() {
  const { FP_FACE, FP_DEED } = OJO;
  const pays = (deed) =>
    Object.values(FP_FACE)
      .filter((face) => OJO.paysFor(face, deed))
      .toSorted();
  expectEq("moving the Fellowship", pays(FP_DEED.FELLOWSHIP), [
    FP_FACE.CHARACTER,
    FP_FACE.WEST,
  ]);
  expectEq("moving an army", pays(FP_DEED.MOVE), [
    FP_FACE.ARMY_MUSTER,
    FP_FACE.CHARACTER,
    FP_FACE.WEST,
  ]);
  expectEq("mustering", pays(FP_DEED.MUSTER), [
    FP_FACE.ARMY_MUSTER,
    FP_FACE.MUSTER,
    FP_FACE.WEST,
  ]);
  expectEq("a die nobody knows pays for all", OJO.paysFor(null, "move"), true);
}

// ---- The plays the game remembers

const lastPlay = ({ map }) => map.plays.at(-1);
function checkRecord() {
  const state = board({
    osgiliath: { gondor: { regular: 3 } },
    southIthilien: { sauron: { regular: 5 } },
    baradDur: { sauron: { regular: 1 } },
  });
  const { map } = state;
  expectEq("nothing yet", map.plays, []);
  OJO.march(state, "osgiliath", "pelargir", {
    part: { gondor: { regular: 2 } },
  });
  expectEq("the part that moves", lastPlay(state), {
    turn: 1,
    side: SIDE.FP,
    what: "move",
    from: "osgiliath",
    to: "pelargir",
    units: 2,
  });
  OJO.noteBattle(map, { attacker: "southIthilien", defender: "osgiliath" });
  OJO.countAttack(state);
  expectEq(
    "an attack",
    [lastPlay(state).what, lastPlay(state).side, lastPlay(state).to],
    ["attack", SIDE.SHADOW, "osgiliath"],
  );
  const { length } = map.plays;
  OJO.setArmy(map, "minasTirith", "gondor", { regular: 1 });
  OJO.march(state, "minasTirith", "minasTirith:keep");
  expectEq("going into a Stronghold is no play", map.plays.length, length);
  // figures that arrive one by one in a region are one play
  for (let i = 0; i < 2; i++)
    OJO.notePlay(state, {
      side: SIDE.SHADOW,
      what: OJO.PLAY.MUSTER,
      to: "baradDur",
      units: 1,
    });
  expectEq(
    "two units mustered",
    [map.plays.length, lastPlay(state).units],
    [length + 1, 2],
  );
  for (let i = 0; i < 100; i++)
    OJO.notePlay(state, {
      side: SIDE.FP,
      what: OJO.PLAY.MOVE,
      from: "osgiliath",
      to: "pelargir",
      units: i,
    });
  expectEq("the last ones are kept", lastPlay(state).units, 99);
  if (map.plays.length >= 100) fail("the record grows without end");
}
function checkSaves() {
  const save = (change) => {
    const state = board({ osgiliath: { gondor: { regular: 3 } } });
    OJO.march(state, "osgiliath", "pelargir");
    change(state);
    try {
      return OJO.migrate(JSON.parse(JSON.stringify(state)));
    } catch (error) {
      return "refused: " + error.message;
    }
  };
  expectEq("the plays are saved", save(() => {}).map.plays.length, 1);
  expectEq(
    "a save from before has none",
    save(({ map }) => delete map.plays).map.plays,
    [],
  );
  for (const [what, change] of [
    ["a play nobody makes", (play) => (play.what = "fly")],
    ["a place that does not exist", (play) => (play.to = "<b>")],
    ["a side that does not play", (play) => (play.side = "elves")],
  ])
    if (!String(save(({ map }) => change(map.plays[0]))).startsWith("refused"))
      fail("a save is loaded with " + what);
}

// ---- The dice of a battle

function battle() {
  const state = board({
    osgiliath: { gondor: { regular: 2, elite: 1, leader: 1 } },
    southIthilien: { sauron: { regular: 4, nazgul: 1 } },
  });
  OJO.noteBattle(state.map, {
    attacker: "southIthilien",
    defender: "osgiliath",
  });
  state.walk = OJO.newWalk?.() ?? {
    page: "BA",
    node: "rollDice",
    stack: [],
    trail: [],
    prompt: { type: "step" },
  };
  Object.assign(state.walk, { page: "BA", node: "rollDice", battleRound: 2 });
  return state;
}
function checkBattleRoll() {
  const state = battle();
  const press = (data) => OJO.pressOnMap(state, { bot: "roll", ...data });
  expectEq("nothing rolled", OJO.combatRolls(state), null);
  withRolls([1, 4, 5, 6, 2, 3, 5], () => press({ which: "first" }));
  const hits = () => {
    const { shadow, fp } = OJO.combatRolls(state);
    return [shadow.hits, fp.hits];
  };
  expectEq("the hits of each side", hits(), [2, 1]);
  // a card adds one to each die: the 4 hits, and the 1 never does
  OJO.pressOnMap(state, {
    bot: "add",
    which: "first",
    side: "shadow",
    d: "1",
  });
  expectEq("with a card that adds 1", hits(), [3, 1]);
  for (let i = 0; i < 9; i++)
    OJO.pressOnMap(state, {
      bot: "add",
      which: "first",
      side: "shadow",
      d: "1",
    });
  expectEq("a 1 is always a miss", hits(), [3, 1]);
  for (let i = 0; i < 9; i++)
    OJO.pressOnMap(state, {
      bot: "add",
      which: "first",
      side: "shadow",
      d: "-1",
    });
  expectEq("a 6 is always a hit", hits(), [1, 1]);
  for (let i = 0; i < 3; i++)
    OJO.pressOnMap(state, {
      bot: "add",
      which: "first",
      side: "shadow",
      d: "1",
    });
  // a Leader each: one of the misses is rolled again
  state.walk.node = "reroll";
  withRolls([6, 1], () => press({ which: "again" }));
  expectEq("with the re-roll", hits(), [3, 1]);
  const error = OJO.attempt(state, () => press({ which: "again" }));
  if (!error) fail("the re-roll is done twice");
  // the casualties start with the hits of the dice
  OJO_UI.setState(state);
  state.walk.node = "casualties";
  settleCasualtyDraft(state);
  expectEq("the hits are counted", casualtyDraft.hits, {
    shadow: 1,
    fp: 3,
  });
  // the panel shows the dice of both, what the card changes and how many hits they are
  expectWords(
    "the dice in the panel",
    casualtiesHTML(state),
    "Al repetir salen",
    "3 impactos.",
    "1 impacto.",
    "cambia los que repites",
  );
  if (casualtiesHTML(state).includes('data-bot-map="roll"'))
    fail("the dice can be rolled a third time");
  setCasualtyDraft(NO_CASUALTIES);
  const fresh = battle();
  OJO_UI.setState(fresh);
  if (!casualtiesHTML(fresh).includes('data-which="first"'))
    fail("the app does not offer to roll the dice");
  // nobody misses: there is nothing to roll again
  withRolls([6, 6, 6, 6, 6, 6, 6], () => OJO.rollCombat(fresh, "first"));
  if (casualtiesHTML(fresh).includes('data-bot-map="roll"'))
    fail("a re-roll with no misses");
  OJO_UI.setState(null);
  // the dice are saved with the walk
  const walked = battle();
  withRolls([1, 4, 5, 6, 2, 3, 5], () =>
    OJO.rollCombat(walked, OJO.COMBAT_ROLL.FIRST),
  );
  expectEq("the dice stay with the round", walked.walk.rolled.first, {
    shadow: [1, 4, 5, 6],
    fp: [2, 3, 5],
  });
}

// ---- The reader of plays

const brief = (list) =>
  list.map(({ to, steps, from, gain, back, wins }) => [
    to,
    steps,
    from.map(({ region, units }) => region + " " + units).join(),
    gain - back,
    wins,
  ]);
function checkTakes() {
  const state = board({
    osgiliath: { sauron: { regular: 4 } },
    westHarondor: { sauron: { regular: 9 } },
    lossarnach: { sauron: { regular: 8 } },
  });
  const { map } = state;
  const kept = JSON.stringify(state);
  const takes = () => OJO.readPlays(state).shadow.takes;
  expectEq(
    "what one move takes, the worthier first, from the biggest army",
    brief(takes().filter(({ steps }) => steps === 1)),
    [
      ["minasTirith", 1, "lossarnach 8,osgiliath 4", 2, false],
      ["pelargir", 1, "westHarondor 9,lossarnach 8,osgiliath 4", 1, false],
    ],
  );
  if (!takes().some(({ steps }) => steps === 2))
    fail("nothing is taken with two moves");
  expectEq("reading changes nothing", JSON.stringify(state), kept);
  // a garrison, even shut in its Stronghold, is an attack and not a walk in
  OJO.setArmy(map, "minasTirith:keep", "gondor", { regular: 1 });
  OJO.setArmy(map, "pelargir", "gondor", { regular: 1 });
  expectEq(
    "a guarded place is not open",
    brief(takes().filter(({ steps }) => steps === 1)),
    [],
  );
  // the points it already has: the City gives the game
  OJO.setArmy(map, "pelargir", "gondor", {});
  state.board.shadowVP = 9;
  expectEq(
    "the last point",
    brief(takes().filter(({ steps }) => steps === 1)).map((take) => take[4]),
    [true],
  );
  // a nation at peace stays at home
  state.board.nations.sauron = 1;
  expectEq("at peace", takes(), []);
}
function checkFears() {
  const state = board({
    southIthilien: { sauron: { regular: 1 } },
    osgiliath: { gondor: { regular: 5, elite: 3 } },
    umbar: { southrons: { regular: 1 } },
  });
  state.board.nations.southrons = 0;
  const { map } = state;
  state.turn = 4;
  const attack = (side) => {
    const [first] = OJO.readPlays(state)[side].attacks;
    return [
      first.from,
      first.to,
      first.mine.dice,
      first.theirs.dice,
      first.strong,
    ];
  };
  expectEq("the player's attack", attack(SIDE.FP), [
    "osgiliath",
    "southIthilien",
    5,
    1,
    null,
  ]);
  expectEq("The bot's, too weak for rule 15", attack(SIDE.SHADOW), [
    "southIthilien",
    "osgiliath",
    1,
    5,
    false,
  ]);
  if (
    !OJO.readPlays(state).threats.some(
      ({ army, stronghold }) => army === "osgiliath" && stronghold === "umbar",
    )
  )
    fail("The bot does not fear for Umbar");
  // a march in two moves, told from where it began; an old one is forgotten
  const move = (turn, from, to) =>
    map.plays.push({
      turn,
      side: SIDE.FP,
      what: OJO.PLAY.MOVE,
      from,
      to,
      units: 8,
    });
  expectEq("nobody has moved", OJO.readPlays(state).headings, []);
  move(3, "minasTirith", "pelargir");
  move(4, "pelargir", "osgiliath");
  const [heading] = OJO.readPlays(state).headings;
  expectEq(
    "where the player goes",
    [heading?.from, heading?.to, heading?.distance],
    ["minasTirith", "osgiliath", 2],
  );
  state.turn = 9;
  expectEq("old moves", OJO.readPlays(state).headings, []);
}
const plain = (html) => html.replaceAll(/<[^>]+>/g, "");
const expectWords = (label, html, ...parts) => {
  for (const part of parts)
    if (!plain(html).includes(part))
      fail(label + ": «" + part + "» is missing in " + plain(html));
};
function checkWords() {
  const state = board({
    osgiliath: { sauron: { regular: 4 } },
    minasTirith: { sauron: { regular: 6 } },
    dolAmroth: { gondor: { regular: 2 } },
  });
  OJO.setArmy(state.map, "minasTirith:keep", "gondor", { regular: 2 });
  OJO_UI.setState(state);
  expectWords(
    "the report",
    OJO_UI.playsHTML(),
    "Lleva 0 de los 10 Puntos",
    "Pelargir desde Osgiliath (4 unidades). La Ciudad vale 1 Punto de Victoria.",
    "Minas Tirith (asalto al Baluarte): el Ojo tira 5 dados y tú 2.",
    "Minas Tirith (salida del Baluarte): tú tiras 2 dados y el Ojo 5.",
    "ninguno de tus Ejércitos amenaza",
  );
  state.board.shadowVP = 9;
  expectWords(
    "the point that wins",
    OJO_UI.playsHTML(),
    "Con ese punto ganaría la partida al acabar el turno.",
  );
  // where its strong armies go, what it fears and where the player goes; in short, on the card of the player's turn
  const mid = board({
    minasMorgul: { sauron: { regular: 6, elite: 3, nazgul: 3 } },
    osgiliath: { gondor: { regular: 5, elite: 3 } },
    umbar: { southrons: { regular: 1 } },
  });
  mid.board.nations.southrons = 0;
  mid.map.plays.push({
    turn: mid.turn,
    side: SIDE.FP,
    what: OJO.PLAY.MOVE,
    from: "minasTirith",
    to: "osgiliath",
    units: 8,
  });
  OJO_UI.setState(mid);
  expectWords(
    "the middle of a game",
    OJO_UI.playsHTML(),
    "Adónde van sus Ejércitos más fuertes",
    "Hacia Osgiliath: el de Minas Morgul.",
    "Por Umbar: tu Ejército de Osgiliath es más fuerte que su guarnición",
    "Tu Ejército ha ido de Minas Tirith a Osgiliath: parece que va hacia",
  );
  mid.phase = "p5";
  OJO.recoverDice(mid);
  OJO.rollRemaining(mid);
  OJO.keepTurns(mid);
  expectWords(
    "the card of the turn",
    gameHTML(),
    "Qué puede hacer el Ojo y qué teme",
    "Teme por Umbar",
  );
  // the player's dice, by the buttons of the card
  DICE_DEEDS.roll();
  expectEq("rolled by the app", mid.settings.fpDice, "rolled");
  const face = Object.keys(mid.turns.faces).find((f) => mid.turns.faces[f]);
  DICE_DEEDS.die(face);
  expectWords("the die in hand", gameHTML(), "¿Con qué dado actúas?");
  expectEq("the die chosen", mid.turns.die, face);
  DICE_DEEDS.faces();
  expectEq("told by the player", mid.settings.fpDice, "noted");
  DICE_DEEDS.count();
  expectEq("only counted", mid.turns.faces, null);
  const { dice } = mid.turns;
  DICE_DEEDS.dice(-1);
  expectEq("one less", mid.turns.dice, dice - 1);
  const empty = board();
  OJO_UI.setState(empty);
  expectWords("an empty map", OJO_UI.playsHTML(), "No tiene ninguna plaza");
  OJO_UI.setState(null);
}

checkMoves();
checkTakes();
checkFears();
checkWords();
checkWhoCan();
checkMusters();
checkDice();
checkRecord();
checkSaves();
checkBattleRoll();
if (fails) {
  console.error(fails + " failure(s)");
  process.exit(1);
}
console.log(
  "the plays, their reader, the legal moves and the dice of a battle work",
);
