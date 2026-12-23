// Scripted scenarios for the behaviour fixes, each a named function listed in SCENARIOS. Exit 1 on any failure.
import { readFileSync } from "node:fs";
import * as fakeWindow from "./load.js";
import { game, seedRandom, settingsFromBits } from "./play.js";
const engine = fakeWindow.OJO,
  FLOW = fakeWindow.OJO_FLOW,
  NODE = fakeWindow.OJO_NODE,
  {
    DIE_STATE,
    PROMPT,
    STRATEGY,
    PHASE,
    CARD,
    DIE_REQUIREMENT,
    FP_STANCE,
    MINION_STATUS,
    WALK_RESULT,
    TRAIL,
  } = engine;
const RANDOM_PICK_TRIALS = 60; // enough draws to see both outcomes of a coin flip
let fails = 0,
  scenarioNumber = "";
const ok = (condition, message) => {
  const line = scenarioNumber + " " + message;
  if (!condition) {
    fails++;
    console.log("FAIL", line);
  } else console.log("ok  ", line);
};
const die = (face, status) => ({
  kind: engine.DIE_KIND.ACTION,
  face,
  status: status || DIE_STATE.AVAIL,
});
const factionDie = (face) => ({
  kind: engine.DIE_KIND.FACTION,
  face,
  status: DIE_STATE.AVAIL,
});
// The answer a scenario gives when none of its rules match: No to every question, an empty battle form, "None" (or
// else the first option) in a choice, "done" otherwise.
function defaultAnswer(prompt) {
  if (engine.YES_NO_PROMPTS.includes(prompt.type)) return false;
  if (prompt.type === PROMPT.CHOICE)
    return prompt.options.some((option) => option.value === "")
      ? ""
      : prompt.options[0].value;
  return prompt.type === PROMPT.BATTLE_FORM
    ? { nazLead: 0, figures: {} }
    : "done";
}
// A scenario's rules: [pattern, answer] answers every prompt whose text matches; byType(type, answer) answers every prompt of one type.
// An answer may be a function of the prompt.
const byType = (type, answer) => ({
  test: (prompt) => prompt.type === type,
  answer,
});
// No to every question whose text matches one of the patterns (for a strict walk, which answers nothing by default).
const answerNo = (...patterns) => patterns.map((pattern) => [pattern, false]);
function ruleAnswer(prompt, rules) {
  for (const rule of rules) {
    const [test, answer] = Array.isArray(rule)
      ? [
          (candidate) =>
            rule[0].test(
              [candidate.text || "", ...(candidate.items || [])].join(" "),
            ),
          rule[1],
        ]
      : [rule.test, rule.answer];
    if (test(prompt))
      return typeof answer === "function" ? answer(prompt) : answer;
  }
  return undefined;
}
const promptWhere = (state) =>
  state.walk ? " at " + state.walk.page + "." + state.walk.node : "";
// Answer prompts by the rules until the walk finishes; returns the prompts seen. A walk that is not done after
// maxPrompts fails the scenario. strict: a prompt no rule matches fails it too, so a rule whose node text has drifted
// cannot leave the walk to the default answers.
function driveWalk(state, rules, { strict = false, maxPrompts = 80 } = {}) {
  let guard = 0;
  const seen = [];
  while (state.walk && !state.walk.done && guard++ < maxPrompts) {
    const prompt = state.walk.prompt;
    seen.push(prompt);
    let answer = ruleAnswer(prompt, rules);
    if (answer === undefined) {
      if (strict)
        ok(
          false,
          "no rule answers the " +
            prompt?.type +
            " prompt “" +
            String(prompt?.text).slice(0, 60) +
            "”" +
            promptWhere(state),
        );
      answer = defaultAnswer(prompt);
    }
    engine.answer(state, answer);
  }
  if (!state.walk?.done)
    ok(
      false,
      "the walk is not done after " +
        seen.length +
        " prompts" +
        promptWhere(state),
    );
  return seen;
}
// A game at Phase 5 with the given settings and strategy; both hands start empty so a scenario deals exactly the cards it needs.
function phase5State(settings, strategy = STRATEGY.CORRUPTION) {
  const state = engine.newState(settings);
  state.strategy = strategy;
  state.phase = PHASE.P5;
  state.cards.hand = [];
  state.cards.factionHand = [];
  return state;
}
// Run fn with extra edges put at the front of a page's edge list, then put the list back.
function withTemporaryEdges(edges, extra, fn) {
  const saved = edges.slice();
  edges.unshift(...extra);
  try {
    fn();
  } finally {
    edges.length = 0;
    edges.push(...saved);
  }
}
const lastTrailText = (state) =>
  state.walk.trail[state.walk.trail.length - 1].text;
const lastLogText = (state) => state.log[state.log.length - 1].text;
const noUsableDie = (state) =>
  !state.dice.pool.some(
    (pooledDie) =>
      pooledDie.status === DIE_STATE.RESERVED ||
      pooledDie.status === DIE_STATE.AVAIL,
  );

function reservedMusterDieIsUsedOrSpent() {
  const reservedAndHuntState = phase5State(
    { dice: true, cards: false, tracker: true, wome: false },
    STRATEGY.MILITARY,
  );
  reservedAndHuntState.board.nations.isengard = 0;
  reservedAndHuntState.dice.pool = [
    die("Muster", DIE_STATE.RESERVED),
    die("Eye", DIE_STATE.HUNT),
  ];
  reservedAndHuntState.minionReserved = true;
  engine.startPhase(reservedAndHuntState, PHASE.P5);
  driveWalk(reservedAndHuntState, [
    [/Voluntad del Oeste/, true],
    [/^Pasar/, "no"],
    [/acción/, "no"],
    byType(PROMPT.ACTION, "no"),
  ]);
  ok(
    noUsableDie(reservedAndHuntState) && reservedAndHuntState.walk.done,
    "set-aside die spent when Muster 2 finds no action (" +
      reservedAndHuntState.walk.result +
      ")",
  );
  const reservedOnlyState = phase5State(
    { dice: true, cards: false, tracker: true, wome: false },
    STRATEGY.MILITARY,
  );
  reservedOnlyState.board.nations.isengard = 0;
  reservedOnlyState.dice.pool = [die("Muster", DIE_STATE.RESERVED)];
  reservedOnlyState.minionReserved = true;
  engine.startPhase(reservedOnlyState, PHASE.P5);
  driveWalk(reservedOnlyState, [
    [/Voluntad del Oeste/, true],
    [/^Pasar/, "no"],
  ]);
  ok(
    reservedOnlyState.walk.result === WALK_RESULT.ACTION &&
      reservedOnlyState.dice.pool[0].status === DIE_STATE.USED &&
      reservedOnlyState.walk.trail.some(
        (entry) =>
          entry.kind === TRAIL.QUESTION &&
          /Voluntad del Oeste/.test(entry.text) &&
          entry.auto &&
          entry.answer === "No",
      ),
    "Will-of-the-West check auto-answered No for a die already set aside; minion mustered",
  );
  ok(
    reservedOnlyState.board.chars.saruman === MINION_STATUS.IN_PLAY,
    "(6.3) muster action updated the tracker (Saruman)",
  );
}
function twoReservedDiceBothUsed() {
  const twoReservedState = phase5State(
    { dice: true, cards: false, tracker: true, wome: false },
    STRATEGY.MILITARY,
  );
  twoReservedState.board.nations.isengard = 0;
  twoReservedState.dice.pool = [
    die("Muster", DIE_STATE.RESERVED),
    die("Army/Muster", DIE_STATE.RESERVED),
  ];
  twoReservedState.minionReserved = true;
  for (let i = 0; i < 3; i++) {
    engine.startPhase(twoReservedState, PHASE.P5);
    driveWalk(twoReservedState, [
      [/Voluntad del Oeste/, true],
      [/^Pasar/, "no"],
    ]);
  }
  ok(
    noUsableDie(twoReservedState),
    "two set-aside dice both consumed within three walks",
  );
}
// dice off: the cached "has a Muster die" answer is dropped when the die is set aside
function musterDieAskedAgainAfterReserve() {
  const diceOffState = phase5State(
    { dice: false, cards: false, tracker: true, wome: false },
    STRATEGY.MILITARY,
  );
  diceOffState.board.nations.isengard = 0;
  engine.startPhase(diceOffState, PHASE.P5);
  const seen = driveWalk(diceOffState, [
    [/¿Tiene el Ojo un dado de Alistar/, true],
    [/Voluntad del Oeste/, true],
    [/^Pasar/, "no"],
    [/amenaza\*.*reclutar/, false],
  ]);
  const asks = seen.filter(
    (prompt) =>
      prompt?.type === PROMPT.DIE_CHECK && /Alistar|Recluta/.test(prompt.text),
  ).length;
  ok(asks >= 2, "Muster die asked again after the reserve (" + asks + " asks)");
}
// Rule 34: the Army/Muster die held for "Attack using Army die" is the Muster die the Muster page sets aside for a
// minion; back on C5 the walk no longer holds it, so the move towards the target cannot spend it.
function reservedDieIsNotSpentAsArmyDie() {
  const rules = [
    [/^Un movimiento puede crear/, false],
    [/Voluntad del Oeste/, true],
    [/^Sombra \*bajo amenaza/, true],
    [
      /^Ejército \*móvil\* \*adyacente\* a (la \*amenaza|un \*objetivo)\*$/,
      true,
    ],
    [/^Atacar con un dado de Ejército$/, "no"],
    [/no está bajo asedio y es de una Nación En Guerra/, true],
    [/puede mover o atacar hacia su \*objetivo\* más cercano/, true],
    [/^¿Tiene el Ojo un dado de Personaje/, false],
    [/^¿Tiene el Ojo/, true],
  ];
  const diceOn = phase5State({
    dice: true,
    cards: false,
    tracker: true,
    wome: false,
  });
  diceOn.board.nations.isengard = 0;
  diceOn.dice.pool = [die("Army/Muster")];
  engine.startPhase(diceOn, PHASE.P5);
  driveWalk(diceOn, rules);
  ok(
    diceOn.dice.pool[0].status === DIE_STATE.RESERVED &&
      diceOn.minionReserved &&
      diceOn.walk.result !== WALK_RESULT.ACTION,
    "dice on: the die set aside for a minion is not spent as the Army die (" +
      diceOn.dice.pool[0].status +
      ", " +
      diceOn.walk.result +
      ")",
  );
  const diceOff = phase5State({
    dice: false,
    cards: false,
    tracker: true,
    wome: false,
  });
  diceOff.board.nations.isengard = 0;
  engine.startPhase(diceOff, PHASE.P5);
  const seen = driveWalk(diceOff, rules);
  const armyAsks = seen.filter(
    (prompt) =>
      prompt?.type === PROMPT.DIE_CHECK &&
      /un dado de Ejército/.test(prompt.text),
  ).length;
  ok(
    diceOff.minionReserved && armyAsks === 2,
    "dice off: after the Muster die is set aside, the Army die is asked about again (" +
      armyAsks +
      " asks)",
  );
  ok(
    diceOff.log.some((entry) =>
      /^El Ojo usó un dado de Ejército/.test(entry.text),
    ),
    "dice off: the log says “an Army die”",
  );
  // Dice on, and a page between C5 and the Muster page also holds the die (its frame is added by hand: today only C5
  // and M5 jump to the Muster boxes that set a die aside). The player turns dice off after the Muster page returns.
  const toggled = phase5State({
    dice: true,
    cards: false,
    tracker: true,
    wome: false,
  });
  toggled.board.nations.isengard = 0;
  toggled.dice.pool = [die("Army/Muster")];
  engine.startPhase(toggled, PHASE.P5);
  let guard = 0;
  while (
    !/Voluntad del Oeste/.test(toggled.walk.prompt?.text || "") &&
    guard++ < 40
  ) {
    const prompt = toggled.walk.prompt;
    engine.answer(toggled, ruleAnswer(prompt, rules) ?? defaultAnswer(prompt));
  }
  toggled.walk.stack.push({
    page: "AR",
    node: "jMuster3",
    die: DIE_REQUIREMENT.ARMY,
    dieIndex: 0,
    dieViaMessenger: false,
    dieUsed: false,
  });
  engine.answer(toggled, true);
  toggled.settings.dice = false;
  const toggledSeen = driveWalk(toggled, [
    [/^¿Tiene el Ojo un dado de Ejército/, false],
    ...rules,
  ]);
  ok(
    toggled.minionReserved &&
      toggledSeen.some((prompt) => /un dado de Ejército/.test(prompt?.text)) &&
      !toggled.log.some((entry) =>
        /^El Ojo usó un dado de Ejército/.test(entry.text),
      ),
    "dice turned off after the reserve: no page returned to still holds the die set aside",
  );
}
// dice on, tracker off: no ring without one in the minimal tracker; one ring used once
function ringUsedOnceOnlyWhenHeld() {
  const stateWithEventAndMusterDice = () => {
    const state = phase5State({
      dice: true,
      cards: false,
      tracker: false,
      wome: false,
    });
    state.dice.pool = [die("Event"), die("Muster")];
    return state;
  };
  const ringRules = [
    [/^Sombra \*bajo amenaza\*/, true],
    [/^Ejército \*móvil\* \*adyacente\* a la \*amenaza\*$/, true],
    ...answerNo(
      /^Ejército \*móvil\* \*adyacente\* a un \*objetivo\*/,
      /^La ruta de un Ejército \*móvil\* a su \*objetivo\* más cercano/,
      /^La \*amenaza\* asedia/,
      /^Puede mover hacia un \*expuesto\*/,
      /^Cartas de Personaje > 0 y se cumple ALGUNA condición/,
      /^Se cumplen las condiciones para reclutar un Servidor/,
      /^La Comunidad está en una región sin Nazgûl/,
      /^Un movimiento puede crear un Ejército \*móvil\*/,
      /^Un movimiento puede aumentar el \*valor\*/,
      /^Los Hombres del Sur y Hombres del Este no están En Guerra/,
      /^El Baluarte \*bajo amenaza\* es válido/,
      /^El Rey Brujo está en juego y no está en un/,
    ),
    [/^Pasar$/, "done"],
    [/^Atacar con un dado de Personaje$/, "done"],
  ];
  const noRingState = stateWithEventAndMusterDice();
  noRingState.board.rings = 0;
  engine.startPhase(noRingState, PHASE.P5);
  driveWalk(noRingState, ringRules, { strict: true });
  ok(
    !noRingState.ringUsedThisTurn &&
      !noRingState.log.some((entry) => /Anillo Élfico/.test(entry.text)),
    "no ring used when the Shadow holds none",
  );
  const oneRingState = stateWithEventAndMusterDice();
  oneRingState.board.rings = 1;
  engine.startPhase(oneRingState, PHASE.P5);
  driveWalk(oneRingState, ringRules, { strict: true });
  ok(
    oneRingState.ringUsedThisTurn &&
      oneRingState.board.rings === 0 &&
      oneRingState.dice.pool.some(
        (pooledDie) => pooledDie.face === "Character",
      ),
    "one ring used, count decremented",
  );
}
function militaryPhase5PlaysRevealedCardAndPalantirDraws() {
  const militaryState = phase5State(
    { dice: true, cards: true, tracker: true, wome: false },
    STRATEGY.MILITARY,
  );
  militaryState.cards.hand = ["sa017", "sa002"];
  militaryState.cards.decks.S = ["sa019"];
  militaryState.board.fs.revealed = true;
  militaryState.cards.table.push(CARD.PALANTIR);
  militaryState.board.chars.saruman = MINION_STATUS.IN_PLAY;
  militaryState.dice.pool = [die("Event"), die("Army")]; // no Character die → "Play card using event die"
  engine.startPhase(militaryState, PHASE.P5);
  const seen = driveWalk(militaryState, [byType(PROMPT.CONFIRM, true)]);
  const playCardPrompt = seen.find(
    (prompt) => prompt?.type === PROMPT.PLAY_CARD,
  );
  ok(
    playCardPrompt?.card === "sa017",
    "playcard prompt raised for Lure of the Ring",
  );
  ok(
    !militaryState.cards.hand.includes("sa017") &&
      militaryState.cards.discards.C.includes("sa017"),
    "card left the hand",
  );
  ok(
    militaryState.cards.hand.includes("sa019"),
    "Palantír drew a Strategy card after the Event die play",
  );
  ok(
    militaryState.dice.pool.find((pooledDie) => pooledDie.face === "Event")
      .status === DIE_STATE.USED,
    "Event die spent",
  );
}
function balrogOnTableOfferedAsDurinsBane() {
  const balrogState = phase5State(
    { dice: true, cards: true, tracker: true, wome: false },
    STRATEGY.MILITARY,
  );
  balrogState.cards.table = [CARD.BALROG];
  balrogState.cards.hand = ["sa002"];
  engine.startBattle(balrogState, 1);
  const seen = driveWalk(balrogState, [
    byType(PROMPT.BATTLE_FORM, { nazLead: 0, figures: {}, nearMoria: true }),
    byType(PROMPT.CONFIRM, true),
    [/se ha retirado/, false],
    [/^Ataca un Ejército de la Sombra$/, true],
    [/salida/, false],
    [/Rey Brujo/, false],
    [/asediando/, true],
  ]);
  const playCardPrompt = seen.find(
    (prompt) => prompt?.type === PROMPT.PLAY_CARD,
  );
  ok(
    playCardPrompt?.card === CARD.BALROG && playCardPrompt.combat,
    "Durin's Bane chosen from the table",
  );
  ok(
    !balrogState.cards.table.includes(CARD.BALROG) &&
      balrogState.cards.discards.C.includes(CARD.BALROG),
    "Balrog discarded from the table after combat use",
  );
}
// "Bring faction into play" and "Mustered Witch-king" update the tracker
function actionsUpdateTheTracker() {
  const corsairsState = phase5State({
    dice: true,
    cards: true,
    tracker: true,
    wome: true,
  });
  corsairsState.cards.factionHand = ["sa_Faction01"];
  corsairsState.dice.pool = [factionDie("Recruit")];
  corsairsState.walk = null;
  engine.startWalk(corsairsState, "FA", "Reclutar Facción", {
    die: DIE_REQUIREMENT.FACTION_RECRUIT,
  });
  driveWalk(corsairsState, [[/puede entrar en juego/, true]]);
  ok(
    corsairsState.board.factions.corsairs === true,
    'Corsairs ticked after "Bring faction into play"',
  );
  const witchKingState = phase5State({
    dice: true,
    cards: false,
    tracker: true,
    wome: false,
  });
  witchKingState.dice.pool = [die("Muster")];
  witchKingState.walk = null;
  engine.startWalk(
    witchKingState,
    "CH",
    "Personaje 3 / Reclutar al Rey Brujo",
    {
      die: DIE_REQUIREMENT.MUSTER,
    },
  );
  driveWalk(witchKingState, [[/Se ha reclutado al Rey Brujo/, true]]);
  ok(
    witchKingState.board.chars.witchKing === MINION_STATUS.IN_PLAY,
    'Witch-king in play after "Mustered Witch-king"',
  );
}
// A WoME game at Phase 5 whose Faction hand holds only `id`, after the FA page has played it; `setUp` runs first.
function playFactionCard(id, setUp = () => {}) {
  const state = phase5State({
    dice: true,
    cards: true,
    tracker: true,
    wome: true,
  });
  state.cards.factionHand = [id];
  state.dice.pool = [factionDie("Play/Draw")];
  setUp(state);
  state.walk = null;
  engine.startWalk(state, "FA", "Jugar Carta de Facción", {
    die: DIE_REQUIREMENT.FACTION_PLAY,
  });
  driveWalk(state, [byType(PROMPT.CONFIRM, true)]);
  return state;
}
// WoME rules: a Faction Event card played on a Faction not in play never brings it into play; a card that recruits
// "or adds to the starting setup" puts its figures on the Faction card.
function recruitCardKeepsFactionOutOfPlay() {
  const hillmen = playFactionCard("sa_Faction06");
  ok(
    hillmen.board.factions.dunlendings === false &&
      hillmen.cards.discards.F.includes("sa_Faction06") &&
      hillmen.log.some((entry) =>
        /la facción Dunlendinos no está en juego, así que las figuras reclutadas van a la carta de la facción Dunlendinos/.test(
          entry.text,
        ),
      ),
    "Wild Hillmen leaves the Dunlendings out of play and puts the figures on the Faction card",
  );
  const fleet = playFactionCard("sa_Faction01", (state) => {
    state.board.factions.corsairs = true;
  });
  ok(
    fleet.board.factions.corsairs === true &&
      fleet.cards.discards.F.includes("sa_Faction01") &&
      !fleet.log.some((entry) => /carta de (la )?facción/.test(entry.text)),
    "A Great Fleet with the Corsairs in play recruits on the board: no Faction-card note",
  );
}
function lidlessEyeMovesDiceNotItsOwn() {
  const lidlessEyeState = phase5State(
    { dice: true, cards: true, tracker: true, wome: false },
    STRATEGY.CORRUPTION,
  );
  lidlessEyeState.cards.hand = ["sa043"];
  lidlessEyeState.dice.pool = [
    die("Character"),
    die("Army"),
    die("Muster"),
    die("Event"),
    die("Character"),
  ];
  lidlessEyeState.walk = null;
  engine.startWalk(lidlessEyeState, "EV", "Evento", {
    die: DIE_REQUIREMENT.EVENT,
    dieIndex: 3,
  });
  driveWalk(lidlessEyeState, [byType(PROMPT.CONFIRM, true)]);
  const huntDice = lidlessEyeState.dice.pool.filter(
    (pooledDie) => pooledDie.status === DIE_STATE.HUNT,
  );
  const eventDie = lidlessEyeState.dice.pool[3];
  ok(
    huntDice.length === 3 &&
      lidlessEyeState.dice.hunt === 3 &&
      huntDice.every((pooledDie) => pooledDie.face === "Eye"),
    "three dice changed to Eye and placed in the Hunt box",
  );
  ok(
    eventDie.status === DIE_STATE.USED,
    "the Event die that played the card was spent, not changed",
  );
  ok(
    lidlessEyeState.dice.pool[1].status === DIE_STATE.HUNT &&
      lidlessEyeState.dice.pool[2].status === DIE_STATE.HUNT &&
      lidlessEyeState.dice.pool.filter(
        (pooledDie) =>
          pooledDie.face === "Character" &&
          pooledDie.status === DIE_STATE.AVAIL,
      ).length === 1,
    "both non-preferred dice taken, topped up with one preferred (Character) die",
  );
  const singleDieState = phase5State({
    dice: true,
    cards: true,
    tracker: true,
    wome: false,
  });
  singleDieState.cards.hand = ["sa043"];
  singleDieState.dice.pool = [die("Event")];
  singleDieState.walk = { dieIndex: 0 };
  ok(
    engine.precondition(singleDieState, "sa043") === false,
    "Lidless Eye unplayable when the only unused die is the one that would play it",
  );
  singleDieState.dice.pool.push(die("Army"));
  ok(
    engine.precondition(singleDieState, "sa043") === true,
    "…and playable once another unused die exists",
  );
}
// "Up to three": one non-preferred die does not cut the count to one (rule 29 orders the dice, it does not limit them).
function lidlessEyeTopsUpToThree() {
  const topUpState = phase5State(
    { dice: true, cards: true, tracker: true, wome: false },
    STRATEGY.CORRUPTION,
  );
  topUpState.dice.pool = [
    die("Character"),
    die("Character"),
    die("Character"),
    die("Army"),
  ];
  const chosen = engine.nonPreferredFirst(topUpState, topUpState.dice.pool, 3);
  ok(
    chosen.length === 3 && chosen[0].face === "Army",
    "[Character ×3, Army] gives three dice, the Army die first",
  );
  ok(
    engine.nonPreferredFirst(topUpState, topUpState.dice.pool, 1)[0].face ===
      "Army",
    "a count of one (the Elven Ring) still takes the non-preferred die",
  );
}
// The game minimum of 1 Hunt die (rulebook p.20) on the flowchart's 0-dice paths, asked of the player after turn 1.
function huntMinimumAskedOnZeroDicePaths() {
  const phase3State = (strategy, dice, turn = 2) => {
    const state = engine.newState({
      dice,
      cards: false,
      tracker: true,
      wome: false,
    });
    state.strategy = strategy;
    state.turn = turn;
    state.dice.pool = Array.from({ length: 7 }, () =>
      die(null, DIE_STATE.POOL),
    );
    engine.startPhase(state, PHASE.P3);
    return state;
  };
  const minimumQuestion = /un dado de la Casilla de Búsqueda/;
  const wasAsked = (prompts) =>
    prompts.some((prompt) => minimumQuestion.test(prompt.text));
  const rollsLogged = (state) =>
    state.log.filter((entry) =>
      /para la asignación de Búsqueda/.test(entry.text),
    ).length;
  const stepWhy = (state) =>
    state.walk.trail.find(
      (entry) => entry.kind === TRAIL.STEP && /^Tira un dado/.test(entry.text),
    )?.why;
  const stepPrompt = (prompts) =>
    prompts.find(
      (prompt) =>
        prompt.type === PROMPT.STEP &&
        /Casilla de Búsqueda/.test(prompt.text || ""),
    )?.text;
  for (const [answer, hunt] of [
    [true, 1],
    [false, 0],
  ]) {
    const militaryState = phase3State(STRATEGY.MILITARY, true);
    const asked = driveWalk(militaryState, [[minimumQuestion, answer]]);
    ok(
      wasAsked(asked) && militaryState.dice.hunt === hunt,
      "Military “Assign 0 dice”, answered " +
        (answer ? "Yes" : "No") +
        ": " +
        hunt +
        " in the Hunt Box",
    );
  }
  const firstTurnState = phase3State(STRATEGY.MILITARY, true, 1);
  ok(
    !wasAsked(driveWalk(firstTurnState, [[minimumQuestion, true]])) &&
      firstTurnState.dice.hunt === 0,
    "turn 1 has no previous turn: not asked, 0 in the Hunt Box",
  );
  const realRandom = Math.random;
  try {
    for (const [roll, answer, hunt, why] of [
      [
        0,
        true,
        1,
        "salió 1 → 1 en la Casilla de Búsqueda (el mínimo del juego)",
      ],
      [0, false, 0, "salió 1 → 0 en la Casilla de Búsqueda"],
      [0.9, false, 1, "salió 6 → 1 en la Casilla de Búsqueda"],
    ]) {
      Math.random = () => roll;
      const corruptionState = phase3State(STRATEGY.CORRUPTION, true);
      const asked = driveWalk(corruptionState, [[minimumQuestion, answer]]);
      ok(
        wasAsked(asked) === (roll === 0) &&
          corruptionState.dice.hunt === hunt &&
          rollsLogged(corruptionState) === 1 &&
          stepWhy(corruptionState) === why,
        "Corruption, dice on: " +
          why +
          (roll ? ", not asked" : "") +
          ", rolled once",
      );
    }
    // dice switched off while the question is open after the app's roll: the roll stands
    for (const [answer, text] of [
      [
        true,
        "Asigna 1 dado a la Casilla de Búsqueda (salió 1; el mínimo del juego).",
      ],
      [false, "Asigna 0 dados a la Casilla de Búsqueda (salió 1)."],
    ]) {
      Math.random = () => 0;
      const toggledState = phase3State(STRATEGY.CORRUPTION, true);
      const asked = driveWalk(toggledState, [
        {
          test: (prompt) => minimumQuestion.test(prompt.text),
          answer: () => {
            toggledState.settings.dice = false;
            return answer;
          },
        },
      ]);
      ok(
        stepPrompt(asked) === text && rollsLogged(toggledState) === 1,
        "dice switched off after the roll, answered " +
          (answer ? "Yes" : "No") +
          ": “" +
          text +
          "”, no second roll",
      );
    }
    // dice switched on while the question is open before the player's roll: the app rolls once
    Math.random = () => 0;
    const switchedOnState = phase3State(STRATEGY.CORRUPTION, false);
    const switchedOnPrompts = driveWalk(switchedOnState, [
      {
        test: (prompt) => minimumQuestion.test(prompt.text),
        answer: () => {
          switchedOnState.settings.dice = true;
          return false;
        },
      },
    ]);
    ok(
      wasAsked(switchedOnPrompts) &&
        rollsLogged(switchedOnState) === 1 &&
        stepWhy(switchedOnState) === "salió 1 → 0 en la Casilla de Búsqueda",
      "dice switched on after the question, answered No: one roll, 0 in the Hunt Box",
    );
  } finally {
    Math.random = realRandom;
  }
  for (const strategy of [STRATEGY.MILITARY, STRATEGY.CORRUPTION]) {
    const diceOffState = phase3State(strategy, false);
    const asked = driveWalk(diceOffState, [[minimumQuestion, true]]);
    ok(
      stepPrompt(asked) ===
        "Asigna 1 dado a la Casilla de Búsqueda (el mínimo del juego).",
      strategy + " with dice off, answered Yes: the player assigns 1 die",
    );
  }
}
function rule34CapsHuntAllocations() {
  const oneCompanionState = phase5State({
    dice: true,
    cards: false,
    tracker: true,
    wome: false,
  });
  oneCompanionState.board.fs.companions = 1;
  oneCompanionState.dice.pool = [
    die(null, DIE_STATE.POOL),
    die(null, DIE_STATE.POOL),
    die(null, DIE_STATE.POOL),
  ];
  ok(
    engine.assignHunt(oneCompanionState, 2) === 1 &&
      oneCompanionState.dice.hunt === 1,
    '"Assign 2 dice" capped at 1 for one Companion',
  );
  oneCompanionState.board.fs.companions = 0;
  ok(
    engine.huntCap(oneCompanionState) === 1,
    "cap is at least 1 with no Companions",
  );
}
function tableTriggersDiscardOrAsk() {
  const tableState = phase5State({
    dice: true,
    cards: true,
    tracker: true,
    wome: false,
  });
  tableState.cards.table = [
    CARD.WORMTONGUE,
    CARD.PALANTIR,
    CARD.THREATS_AND_PROMISES,
    CARD.FLOCKS_OF_CREBAIN,
  ];
  tableState.board.chars.saruman = MINION_STATUS.IN_PLAY;
  let asks = engine.tableTriggers(tableState, {
    key: "nations.rohan",
    from: FP_STANCE.PASSIVE,
    to: FP_STANCE.ACTIVE,
  });
  ok(
    !tableState.cards.table.includes(CARD.WORMTONGUE) &&
      asks.map((pending) => pending.card).join() === CARD.THREATS_AND_PROMISES,
    "Wormtongue discarded when Rohan activates; only Threats and Promises asks",
  );
  asks = engine.tableTriggers(tableState, {
    key: "nations.gondor",
    from: FP_STANCE.ACTIVE,
    to: FP_STANCE.WAR,
  });
  ok(
    tableState.cards.table.includes(CARD.THREATS_AND_PROMISES) &&
      asks.length === 1 &&
      asks[0].card === CARD.THREATS_AND_PROMISES,
    "Threats and Promises asked about on active→war",
  );
  engine.tableTriggers(tableState, {
    key: "chars.saruman",
    from: MINION_STATUS.IN_PLAY,
    to: MINION_STATUS.ELIMINATED,
  });
  ok(
    !tableState.cards.table.includes(CARD.PALANTIR),
    "Palantír discarded when Saruman is eliminated",
  );
  asks = engine.fellowshipDeclared(tableState);
  ok(
    asks.length === 1 && asks[0].card === CARD.FLOCKS_OF_CREBAIN,
    "Flocks of Crebain asked about when the Fellowship is declared",
  );
}
// RULES-05: a declaration or an enemy Army activates a passive Nation without an attack, so Threats and Promises asks
// on passive→active instead of discarding itself.
function threatsAndPromisesAsksOnActivation() {
  const tableState = phase5State({
    dice: true,
    cards: true,
    tracker: true,
    wome: false,
  });
  tableState.cards.table = [CARD.THREATS_AND_PROMISES];
  const asks = engine.tableTriggers(tableState, {
    key: "nations.elves",
    from: FP_STANCE.PASSIVE,
    to: FP_STANCE.ACTIVE,
  });
  ok(
    tableState.cards.table.includes(CARD.THREATS_AND_PROMISES) &&
      asks.length === 1 &&
      asks[0].card === CARD.THREATS_AND_PROMISES &&
      /declaración de la Comunidad/.test(asks[0].q),
    "Threats and Promises stays on the table and asks when a Nation goes from passive to active",
  );
}
// RULES-03: a declaration leaves the Progress counter Hidden, so Flocks of Crebain and Worn with Sorrow and Toil ask on
// the tracker's Declared button, with the figure in Rivendell (inFPSettlement already true), and not on Revealed.
function declaringTheFellowshipAsksAboutTableCards() {
  const declaredState = phase5State({
    dice: true,
    cards: true,
    tracker: true,
    wome: false,
  });
  declaredState.cards.table = [
    CARD.FLOCKS_OF_CREBAIN,
    CARD.WORN_WITH_SORROW,
    CARD.THREATS_AND_PROMISES,
  ];
  ok(
    engine.declarationMatters(declaredState),
    "the Declared button is offered with Flocks of Crebain on the table",
  );
  const logBefore = declaredState.log.length;
  const asks = engine.fellowshipDeclared(declaredState);
  ok(
    asks.map((pending) => pending.card).join() ===
      [CARD.FLOCKS_OF_CREBAIN, CARD.WORN_WITH_SORROW].join() &&
      asks.every((pending) =>
        /está invicta esa Ciudad o ese Baluarte/.test(pending.q),
      ) &&
      declaredState.cards.table.length === 3 &&
      !declaredState.board.fs.revealed,
    "the Declared button asks whether the City or Stronghold is unconquered for Flocks of Crebain and Worn with Sorrow and Toil, discards nothing and leaves the Fellowship hidden",
  );
  ok(
    declaredState.log.length === logBefore + 1 &&
      /^Se pulsó Declarada: .*Ciudad o un Baluarte de una Nación de los Pueblos Libres/.test(
        declaredState.log.at(-1).text,
      ) &&
      !/invicta/.test(declaredState.log.at(-1).text),
    "the log records the button press, not whether the City or Stronghold was unconquered",
  );
  declaredState.cards.table = [CARD.THREATS_AND_PROMISES];
  ok(
    !engine.declarationMatters(declaredState),
    "no Declared button without a card a declaration may discard",
  );
  declaredState.board.fs.revealed = true;
  ok(
    engine.tableTriggers(declaredState, {
      key: "fs.revealed",
      from: false,
      to: true,
    }).length === 0,
    "ticking Revealed asks about neither card",
  );
}
// rule 24: Call to Battle cards ignore initiative
function callToBattleCardsIgnoreInitiative() {
  const callToBattleState = phase5State({
    dice: true,
    cards: true,
    tracker: true,
    wome: true,
  });
  callToBattleState.board.factions.corsairs = true;
  const seen = new Set();
  for (let i = 0; i < RANDOM_PICK_TRIALS; i++) {
    const picked = engine.applyPriority(
      callToBattleState,
      ["sa_battle01", "sa_battle02"],
      NODE.extra(FLOW.BA.nodes.atkPri).items,
    );
    seen.add(picked.chosen);
  }
  ok(
    seen.size === 2,
    "two Corsairs Call to Battle cards chosen at random, not by initiative",
  );
  const picked = engine.applyPriority(
    callToBattleState,
    ["sa017", "sa002"],
    ["Orden ascendente de iniciativa en las cartas de Personaje"],
  );
  ok(
    ["sa017", "sa002"].includes(picked.chosen) &&
      picked.steps.length === 1 &&
      /Empate entre 2 cartas/.test(picked.steps[0]),
    '"on Character cards" ranks Character cards only; the Strategy card is kept alongside so the pick is a rule-3 tie',
  );
}
// battleOpen is reset each turn (7.4); the run guard ends a walk that never reaches a prompt (7.3)
// Between two combat rounds, a walk from the Jump modal (a card's choice, rule 16) leaves the battle open; the bot's
// next Phase 5 walk closes it.
function sideWalkKeepsTheBattleOpen() {
  const state = phase5State({
    dice: false,
    cards: false,
    tracker: false,
    wome: false,
  });
  state.battleOpen = true;
  engine.startWalk(state, "EV", "Descarte de Carta de Evento");
  driveWalk(state, []);
  engine.afterWalk(state);
  const sideWalk = state.walk.result,
    keptOpen = state.battleOpen;
  engine.startPhase(state, PHASE.P5);
  driveWalk(state, []);
  engine.afterWalk(state);
  ok(
    !!sideWalk && keptOpen && state.walk.done && !state.battleOpen,
    "a Jump-modal walk (" +
      sideWalk +
      ") keeps the battle open; the Phase 5 walk closes it",
  );
}
// A stand-in document just deep enough for ui/render.js and the modal framework to run in Node: every query finds a
// blank element (none finds an open #modal), and nothing ever takes focus.
function fakeElement() {
  return {
    dataset: {},
    style: {},
    classList: { add() {}, remove() {}, contains: () => false },
    setAttribute() {},
    removeAttribute() {},
    hasAttribute: () => false,
    addEventListener() {},
    appendChild() {},
    remove() {},
    focus() {},
    scrollIntoView() {},
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 0, height: 0 }),
    contains: () => false,
    closest: () => null,
    querySelector: () => fakeElement(),
    querySelectorAll: () => [],
  };
}
function withFakeDocument(fn) {
  const body = fakeElement();
  globalThis.document = {
    body,
    documentElement: fakeElement(),
    activeElement: body,
    createElement: fakeElement,
    querySelector: (selector) => (selector === "#modal" ? null : fakeElement()),
    querySelectorAll: () => [],
    getElementById: () => fakeElement(),
  };
  try {
    fn();
  } finally {
    delete globalThis.document;
    fakeWindow.OJO_UI.setState(null);
    fakeWindow.OJO_UI.setHistory([]);
  }
}
// A phase button that starts no walk (Phase 2 under the Military strategy) leaves the last walk in place: its end point
// is not applied again, so the phase stays the one pressed and a finished battle round does not reopen the battle.
function phaseWithoutAWalkKeepsThePhase() {
  const ui = fakeWindow.OJO_UI;
  const military = () =>
    phase5State(
      { dice: false, cards: false, tracker: false, wome: false },
      STRATEGY.MILITARY,
    );
  withFakeDocument(() => {
    const state = military();
    engine.startPhase(state, PHASE.P4);
    driveWalk(state, []);
    state.walk.result = engine.phaseResult("Fase 5");
    engine.afterWalk(state);
    const afterPhase4 = state.phase;
    ui.setState(state);
    fakeWindow.onPhase(PHASE.P2);
    const battle = military();
    engine.startBattle(battle, 1);
    driveWalk(battle, []);
    battle.walk.result = WALK_RESULT.BATTLE_NEXT;
    battle.battleOpen = false;
    ui.setState(battle);
    fakeWindow.onPhase(PHASE.P2);
    ok(
      afterPhase4 === PHASE.P5 &&
        state.phase === PHASE.P2 &&
        battle.phase === PHASE.P2 &&
        !battle.battleOpen,
      "Phase 2 under Military stays Phase 2 after a walk that ended at Phase 5 (" +
        state.phase +
        "), and a finished battle round stays closed (" +
        battle.battleOpen +
        ")",
    );
  });
}
// Opening the Jump modal changes nothing in the game, so it is not an Undo step.
function openingJumpAddsNoUndoStep() {
  const ui = fakeWindow.OJO_UI;
  withFakeDocument(() => {
    ui.setState(
      phase5State({ dice: false, cards: false, tracker: false, wome: false }),
    );
    ui.setHistory([]);
    fakeWindow.onPhase(fakeWindow.PHASE_ACTION.JUMP_TO);
    ok(
      ui.history.length === 0 && ui.modal?.name === ui.MODAL.JUMP,
      "the Jump modal opens with no Undo step (" +
        ui.history.length +
        " steps)",
    );
    fakeWindow.closeModal();
  });
}
// The battle form's unsubmitted answers survive a re-render and an Undo of the same game, and go when the game is
// replaced: by another game at a battle form, or by the New game screen and then a loaded game at a battle form.
function battleDraftSurvivesRendersNotANewGame() {
  const ui = fakeWindow.OJO_UI;
  const atBattleForm = () => {
    const state = phase5State({
      dice: false,
      cards: true,
      tracker: true,
      wome: false,
    });
    engine.startBattle(state, 1);
    return state;
  };
  const draft = {
    nazLead: 1,
    shadowElite: false,
    seElite: false,
    isengardStronghold: false,
    defInFs: false,
    nearMoria: true,
    figures: { corsairs: false, dunlendings: false, spiders: false },
    underSiege: false,
    attackingSiege: false,
  };
  const nearMoriaTicked = () =>
    /id="bf-nearMoria" [^>]*checked/.test(fakeWindow.gameHTML());
  withFakeDocument(() => {
    ui.setState(atBattleForm());
    ui.setHistory([]);
    fakeWindow.setBattleDraft(draft);
    ui.render();
    ui.act(() => {
      ui.state.board.rings++;
    });
    const afterRender = fakeWindow.battleDraft === draft && nearMoriaTicked();
    fakeWindow.undo();
    const afterUndo = fakeWindow.battleDraft === draft && nearMoriaTicked();
    ui.setState(atBattleForm());
    ui.render();
    const afterReplace = fakeWindow.battleDraft === null && !nearMoriaTicked();
    fakeWindow.setBattleDraft(draft);
    ui.setState(null);
    ui.render();
    ui.setState(atBattleForm());
    ui.render();
    const afterLoad = fakeWindow.battleDraft === null && !nearMoriaTicked();
    ok(
      afterRender && afterUndo && afterReplace && afterLoad,
      "the battle form draft survives a re-render (" +
        afterRender +
        ") and an Undo (" +
        afterUndo +
        "), and goes when another game replaces it (" +
        afterReplace +
        ") or is loaded from the New game screen (" +
        afterLoad +
        ")",
    );
  });
}
function battleOpenResetAndRunGuard() {
  const turnState = phase5State({
    dice: false,
    cards: false,
    tracker: false,
    wome: false,
  });
  turnState.battleOpen = true;
  engine.nextTurn(turnState);
  ok(turnState.battleOpen === false, "battleOpen cleared by nextTurn");
  const cycleState = phase5State({
    dice: true,
    cards: false,
    tracker: true,
    wome: false,
  });
  // an artificial cycle through a note box
  withTemporaryEdges(
    FLOW.C14.edges,
    [
      ["p4", "title"],
      ["title", "title"],
    ],
    () => engine.startPhase(cycleState, PHASE.P4),
  );
  ok(
    cycleState.walk?.done &&
      cycleState.walk.result === WALK_RESULT.NO_ACTION &&
      /no terminó/.test(lastTrailText(cycleState)),
    "run() ends a walk that never reaches a prompt instead of leaving it in limbo",
  );
}
// An older save (settings.walk, boolean Shadow nations, no rings, the fields since dropped) comes up to date; a
// current save passes through unchanged.
function migrateUpgradesOldSaves() {
  const oldSave = JSON.parse(
    JSON.stringify(
      engine.newState({ dice: true, cards: true, tracker: true, wome: false }),
    ),
  );
  delete oldSave.settings.tracker;
  oldSave.settings.walk = false;
  oldSave.board.nations.sauron = true;
  oldSave.board.nations.isengard = false;
  delete oldSave.board.nations.se;
  delete oldSave.board.rings;
  oldSave.board.chars.saruman = true;
  oldSave.board.chars.mouth = false;
  delete oldSave.board.chars.witchKing;
  oldSave.shownCard = "sa002";
  oldSave.lastAction = { action: "answer" };
  const migrated = engine.migrate(oldSave);
  ok(
    migrated.settings.tracker === false && !("walk" in migrated.settings),
    "settings.walk became settings.tracker",
  );
  ok(
    migrated.board.nations.sauron === 0 &&
      migrated.board.nations.isengard === engine.SHADOW_NATION_START.isengard &&
      migrated.board.nations.se === engine.SHADOW_NATION_START.se,
    "boolean Shadow nations became steps (true → at war, false or missing → the start)",
  );
  ok(
    migrated.board.rings === 0 &&
      !("shownCard" in migrated) &&
      !("lastAction" in migrated),
    "rings added, shownCard and lastAction dropped",
  );
  ok(
    migrated.board.chars.saruman === MINION_STATUS.IN_PLAY &&
      migrated.board.chars.mouth === MINION_STATUS.AVAILABLE &&
      migrated.board.chars.witchKing === MINION_STATUS.AVAILABLE,
    "boolean minions became statuses (true → in play, false or missing → available)",
  );
  const current = engine.newState({ dice: true });
  const before = JSON.stringify(current);
  ok(
    JSON.stringify(engine.migrate(current)) === before,
    "a current save is unchanged by migrate",
  );
}
// WoME setup: its Shadow Event cards replace Shelob's Lair, Corsairs of Umbar and Rage of the Dunlendings, so a new WoME
// game deals none of them (nor the WoME-rev versions), and a WoME game saved with them in its draw decks loses them
// there but keeps a copy already drawn: in hand, or in a discard pile, which is never reshuffled (rule 25). A base game
// keeps the base cards.
function womeDecksLeaveOutReplacedCards() {
  const gone = ["sa034", "sa028", "sa038", "sa028b2", "sa038b2"];
  const inPiles = (state) =>
    Object.values(state.cards.decks)
      .concat(Object.values(state.cards.discards))
      .flat();
  const fresh = engine.newState({ wome: true });
  ok(
    !inPiles(fresh).some((id) => gone.includes(id)),
    "a new WoME game deals none of the cards WoME replaces",
  );
  const base = engine.newState({ wome: false });
  ok(
    ["sa034", "sa028b2", "sa038b2"].every((id) => inPiles(base).includes(id)) &&
      !inPiles(base).some((id) => id === "sa028" || id === "sa038"),
    "a base game deals Shelob's Lair and the base Corsairs and Rage",
  );
  const old = structuredClone(fresh);
  old.cards.decks.C.push("sa034");
  old.cards.decks.S.push("sa028");
  old.cards.discards.S.push("sa038");
  old.cards.hand.push("sa028");
  const migrated = engine.migrate(old);
  ok(
    !Object.values(migrated.cards.decks)
      .flat()
      .some((id) => gone.includes(id)) &&
      migrated.cards.hand.includes("sa028") &&
      migrated.cards.discards.S.includes("sa038"),
    "migrate takes the replaced cards out of a WoME game's draw decks, not its hand or discards",
  );
  const again = JSON.stringify(migrated);
  ok(
    JSON.stringify(engine.migrate(migrated)) === again,
    "migrating the WoME decks twice changes nothing",
  );
  const baseBefore = JSON.stringify(base);
  ok(
    JSON.stringify(engine.migrate(base)) === baseBefore,
    "migrate leaves a base game's decks alone",
  );
}
// SEC-01: after migrate, a save is refused when a field the page writes into its HTML as it is, or uses as an index
// into the dice pool, the cards or the flowchart, holds anything but what the app writes there; numbers are clamped.
const XSS = "<img src=x onerror=alert(1)>";
const oldSave = (change = () => {}) => {
  const save = JSON.parse(OLD_ARMY_WALK);
  change(save);
  return save;
};
const refusedOnLoad = (save) => {
  try {
    engine.migrate(save);
    return false;
  } catch (error) {
    return /no es una partida guardada del Ojo/.test(error.message);
  }
};
const HOSTILE_FIELDS = {
  turn: (save) => (save.turn = XSS),
  phase: (save) => (save.phase = XSS),
  strategy: (save) => (save.strategy = XSS),
  "die kind": (save) => (save.dice.pool[0].kind = XSS),
  "die status": (save) => (save.dice.pool[0].status = XSS),
  "die face": (save) => (save.dice.pool[0].face = XSS),
  "tracker number": (save) => (save.board.rings = XSS),
  "log turn": (save) => (save.log[0].turn = XSS),
  "Nazgûl Leadership": (save) => (save.battle = { nazLead: XSS }),
  "card in hand": (save) => save.cards.hand.push(XSS),
  "card in a deck": (save) => save.cards.decks.C.push("__proto__"),
  "trail kind": (save) => (save.walk.trail[0].kind = XSS),
  "trail card": (save) => (save.walk.trail[0].card = XSS),
  "prompt kind": (save) => (save.walk.prompt.kind = XSS),
  "prompt card": (save) => (save.walk.prompt.card = XSS),
  "chosen card": (save) => (save.walk.chosen = XSS),
  "walk page": (save) => (save.walk.page = XSS),
  "walk node": (save) => (save.walk.node = "__proto__"),
  "walk without its entry": (save) => delete save.walk.entry,
  "entry page": (save) => (save.walk.entry.page = XSS),
  "return frame": (save) => (save.walk.stack[0].node = XSS),
  "die index": (save) => (save.walk.dieIndex = "__proto__"),
  "die index past the pool": (save) => (save.walk.dieIndex = 1),
  "return frame die index": (save) => (save.walk.stack[0].dieIndex = 5),
  "deck without its Faction pile": (save) => delete save.cards.decks.F,
  "discard pile that is not a list": (save) => (save.cards.discards.S = {}),
  "choice that writes another walk field": (save) =>
    (save.walk.prompt = {
      type: PROMPT.CHOICE,
      text: "x",
      set: "dieIndex",
      options: [{ value: "1", label: "x" }],
    }),
  "choice option that is not text": (save) =>
    (save.walk.prompt = {
      type: PROMPT.CHOICE,
      text: "x",
      set: "minionPick",
      options: [{ value: { toString: XSS }, label: "x" }],
    }),
  "roll option that is not text": (save) =>
    (save.walk.prompt = { type: PROMPT.ROLL, text: "x", options: [[XSS]] }),
  "box that looked at the cards": (save) =>
    (save.walk.candsFrom = { page: "EV", node: XSS, depth: 0 }),
  "node of a newer flowchart": (save) => {
    save.walk.flowRev = engine.FLOW_REV + 1;
    save.walk.node = "nodeOfTheNextRevision";
  },
};
function hostileSavesAreRefused() {
  const accepted = Object.entries(HOSTILE_FIELDS)
    .filter(([, change]) => !refusedOnLoad(oldSave(change)))
    .map(([field]) => field);
  ok(
    accepted.length === 0,
    "a save with markup or a bad index in any checked field is refused" +
      (accepted.length ? " (accepted: " + accepted.join(", ") + ")" : ""),
  );
  ok(!refusedOnLoad(oldSave()), "the older save itself loads");
  const clamped = engine.migrate(
    oldSave((save) => {
      save.turn = 3.7;
      save.board.rings = 9;
      save.board.fs.progress = -2;
      save.log[0].turn = Infinity;
      save.battle = { nazLead: 20 };
    }),
  );
  ok(
    clamped.turn === 3 &&
      clamped.board.rings === 3 &&
      clamped.board.fs.progress === 0 &&
      clamped.log[0].turn === engine.DEFAULT_STEP_LIMIT[1] &&
      clamped.battle.nazLead === engine.STEP_LIMITS.nazgul[1],
    "numbers are made whole and clamped to their range",
  );
}
// SEC-01: what the validator leaves alone is escaped where the page writes it (the phase and trail-kind fallbacks, a
// roll's options, a save slot's turn), and a prompt type or walk result that names an Object property draws nothing.
function hostileTextIsEscaped() {
  const ui = fakeWindow.OJO_UI;
  const game = engine.migrate(oldSave());
  game.phase = XSS;
  game.walk.trail.push({ kind: XSS, text: "x" });
  game.walk.prompt = { type: PROMPT.ROLL, text: "Roll", options: [XSS] };
  ui.setState(game);
  const pages = [fakeWindow.gameHTML()];
  game.walk.prompt = { type: "constructor", text: "x", body: XSS };
  pages.push(fakeWindow.gameHTML());
  Object.assign(game.walk, { prompt: null, done: true, result: "constructor" });
  game.walk.big = XSS;
  pages.push(fakeWindow.gameHTML());
  const store = {
    [ui.STORAGE_KEY.SLOTS]: JSON.stringify([{ turn: XSS, when: XSS }]),
  };
  globalThis.localStorage = { getItem: (key) => store[key] ?? null };
  pages.push(fakeWindow.modalRegistrations()[ui.MODAL.SAVE].content().body);
  delete globalThis.localStorage;
  ui.setState(null);
  ok(
    pages.every((html) => !html.includes("<img")),
    "markup in the phase, a trail kind, a roll option, a prompt type, a walk result or a slot's turn is not drawn",
  );
}
// A stand-in page for the scenarios that run act() or the save slots: every query finds one inert element.
function withFakePage(run) {
  const store = {};
  const element = {
    dataset: {},
    focus() {},
    remove() {},
    prepend() {},
    setAttribute() {},
    querySelector: () => null,
    querySelectorAll: () => [],
  };
  globalThis.localStorage = {
    getItem: (key) => store[key] ?? null,
    setItem: (key, value) => {
      store[key] = String(value);
    },
  };
  globalThis.document = {
    body: element,
    activeElement: null,
    querySelector: () => element,
    querySelectorAll: () => [],
    getElementById: () => element,
  };
  try {
    run(store);
  } finally {
    delete globalThis.document;
    delete globalThis.localStorage;
  }
}
// STATE-02: an action whose result cannot be drawn is rolled back before the autosave is written: the game, its Undo
// steps and the autosave stay as they were, and the error is recorded.
function unrenderableActionKeepsTheGame() {
  const ui = fakeWindow.OJO_UI,
    debug = fakeWindow.OJO_DEBUG;
  withFakePage((store) => {
    ui.setState(engine.newState({}));
    ui.setHistory([]);
    ui.act(() => (ui.state.turn = 2), { action: "test" });
    const saved = store[ui.STORAGE_KEY.AUTOSAVE],
      undoSteps = ui.history.length,
      errorsBefore = debug.errors.length;
    let escaped = null;
    try {
      ui.act(
        () => {
          ui.state.turn = 3;
          ui.state.walk = { page: "nowhere" };
        },
        { action: "test" },
      );
    } catch (error) {
      escaped = error;
    }
    ok(
      !escaped &&
        ui.state.turn === 2 &&
        ui.state.walk === null &&
        ui.history.length === undoSteps &&
        JSON.parse(saved).turn === 2 &&
        store[ui.STORAGE_KEY.AUTOSAVE] === saved &&
        debug.errors.length === errorsBefore + 1 &&
        debug.errors.at(-1).rolledBack,
      "a game that cannot be drawn is rolled back with its Undo steps, and the autosave keeps the game before it" +
        (escaped ? " (threw " + escaped.message + ")" : ""),
    );
    ui.setState(null);
    ui.setHistory([]);
  });
}
// STATE-03: named saves stored as anything but a list read as no saves, and saving into a slot starts a new list.
function corruptSlotsReadAsEmpty() {
  const ui = fakeWindow.OJO_UI;
  withFakePage((store) => {
    const empty = ["null", '{"0":{"turn":1}}', '"slots"', "{not json"].every(
      (text) => {
        store[ui.STORAGE_KEY.SLOTS] = text;
        return (
          Array.isArray(fakeWindow.slots()) && fakeWindow.slots().length === 0
        );
      },
    );
    store[ui.STORAGE_KEY.SLOTS] = "null";
    ui.setState(engine.newState({}));
    let saved;
    try {
      saved = fakeWindow.saveToSlot(0);
    } catch {
      saved = false;
    }
    ok(
      empty && saved && fakeWindow.slots()[0]?.turn === 1,
      "corrupt named saves read as none, and a save into a slot starts a new list",
    );
    ui.setState(null);
  });
}
// STATE-06: a stored debug log keeps only its object records, so a corrupt entry cannot block the export.
// A load that fails is closed by its error record (debug.error, as act's rollback does), so a later note gets a record
// of its own instead of joining the failed load.
function failedLoadClosesItsRecord() {
  const debug = fakeWindow.OJO_DEBUG;
  const state = engine.newState({});
  debug.begin({ action: "load", title: "¿Cargar esta partida?" }, state);
  const failed = debug.error(
    new Error("cannot be drawn"),
    { action: "loadFailed", rolledBack: true },
    state,
  );
  debug.note({ storageFailed: true }, state);
  const after = debug.actions.at(-1);
  ok(
    failed.during?.action === "load" &&
      after.action === "note" &&
      after.storageFailed &&
      !after.notes,
    "a failed load ends in its error record, and a later note is a record of its own",
  );
}
// A refused autosave inside an action is noted on that action's record, not recorded in its place.
function noteGoesOnTheOpenAction() {
  const debug = fakeWindow.OJO_DEBUG;
  const state = engine.newState({});
  debug.begin({ action: "probe", detail: 1 }, state);
  debug.note({ storageFailed: true }, state);
  debug.finishAction(state);
  const record = debug.actions.at(-1);
  debug.note({ storageFailed: true }, state);
  const alone = debug.actions.at(-1);
  ok(
    record.action === "probe" &&
      record.detail === 1 &&
      record.notes?.[0]?.storageFailed &&
      alone.action === "note" &&
      alone.storageFailed,
    "a note goes on the open action, or on a record of its own when none is open",
  );
}
function corruptDebugRecordsAreDropped() {
  const debug = fakeWindow.OJO_DEBUG;
  const stored = JSON.stringify({
    actions: [null, 5, "x", { action: "kept" }],
    errors: "not a list",
    walks: [[1], { page: "M5" }],
  });
  debug.restore({ get: () => stored, set() {} });
  const counts = [debug.actions, debug.errors, debug.walks].map(
    (list) => list.length,
  );
  let exported;
  try {
    exported = JSON.parse(debug.text({}));
  } catch {
    exported = null;
  }
  ok(
    counts.join() === "1,0,1" && exported?.actions.length === 1,
    "a stored debug log keeps its object records only and still exports (" +
      counts.join() +
      ")",
  );
  debug.reset();
  debug.restore(null);
}
// Rule 25: an empty Character or Strategy deck is not rebuilt; the Event page draws from the other one, and with both
// empty the draw is not possible. Phase 1 draws only what is there. A Faction Event deck is rebuilt from its discards
// (WoME rules): Servants of Sauron tops up a short Faction deck before it looks at three cards.
function emptyEventDecksFallBack() {
  const state = phase5State({
    dice: true,
    cards: true,
    tracker: true,
    wome: true,
  });
  const characterCards = state.cards.decks.C.slice(0, 3);
  state.cards.decks.C = [];
  state.cards.discards.C = characterCards.slice();
  ok(
    engine.drawCard(state, engine.DECK.CHARACTER) === null &&
      state.cards.hand.length === 0 &&
      state.cards.discards.C.length === 3 &&
      /mazo de Personaje está vacío/.test(lastLogText(state)),
    "an empty Character deck is not rebuilt from its discards",
  );
  const drawEvent2 = (setUp) => {
    const walkState = phase5State(
      { dice: true, cards: true, tracker: true, wome: false },
      STRATEGY.MILITARY,
    );
    setUp(walkState);
    walkState.dice.pool = [die("Event")];
    walkState.walk = null;
    engine.startWalk(walkState, "EV", "Evento 2", {
      die: DIE_REQUIREMENT.EVENT,
      dieIndex: 0,
    });
    return { state: walkState, seen: driveWalk(walkState, []) };
  };
  const fallback = drawEvent2((walkState) => {
    walkState.cards.decks.C = [];
  });
  ok(
    fallback.state.cards.hand.length === 1 &&
      engine.cardById[fallback.state.cards.hand[0]].deck ===
        engine.DECK.STRATEGY &&
      fallback.state.walk.result === WALK_RESULT.ACTION &&
      fallback.seen.some((prompt) =>
        /el mazo de Personaje está vacío: el Ojo robó una carta de Estrategia/.test(
          prompt?.text || "",
        ),
      ),
    '"Draw a Character Event card" draws a Strategy card when the Character deck is empty, and says so',
  );
  const bothEmpty = drawEvent2((walkState) => {
    walkState.cards.decks.C = [];
    walkState.cards.decks.S = [];
  });
  ok(
    bothEmpty.state.cards.hand.length === 0 &&
      bothEmpty.state.dice.pool[0].status === DIE_STATE.AVAIL &&
      bothEmpty.state.walk.trail.some((entry) =>
        /regla 25/.test(entry.why || ""),
      ),
    "with both Event decks empty the draw is not possible and the die is kept",
  );
  const phase1 = engine.newState({
    dice: true,
    cards: true,
    tracker: true,
    wome: false,
  });
  phase1.strategy = STRATEGY.CORRUPTION;
  phase1.cards.discards.S = phase1.cards.decks.S.splice(0, 3);
  phase1.cards.decks.S = [];
  engine.startPhase(phase1, PHASE.P1);
  driveWalk(phase1, []);
  ok(
    phase1.cards.hand.length === 1 &&
      engine.cardById[phase1.cards.hand[0]].deck === engine.DECK.CHARACTER,
    "Phase 1 draws one card when the Strategy deck is empty, and leaves its discards alone",
  );
  const servants = engine.CARDS.find(
    (card) => card.effect === engine.CARD_EFFECT.SERVANTS,
  );
  const factionCards = state.cards.decks.F.slice();
  state.cards.decks.F = factionCards.slice(0, 2);
  state.cards.discards.F = factionCards.slice(2);
  state.cards.factionHand = [];
  const entries = engine.resolveCardEffects(state, servants.id, {
    combat: false,
    die: null,
    palantirBefore: false,
  });
  ok(
    state.cards.factionHand.length === 1 &&
      state.cards.discards.F.length === 0 &&
      state.cards.decks.F.length === factionCards.length - 1 &&
      entries.some((entry) => /quedarse una de 3 cartas/.test(entry.text)),
    "Servants of Sauron topped the two-card Faction deck up from the discards and looked at three",
  );
  const faction = engine.newState({
    dice: true,
    cards: true,
    tracker: true,
    wome: true,
  });
  faction.cards.discards.F = faction.cards.decks.F.splice(0);
  const factionDiscards = faction.cards.discards.F.slice();
  const drawnFaction = engine.drawCard(faction, engine.DECK.FACTION);
  ok(
    factionDiscards.includes(drawnFaction) &&
      faction.cards.factionHand.length === 1 &&
      faction.cards.discards.F.length === 0 &&
      faction.cards.decks.F.length === factionDiscards.length - 1,
    "an empty Faction Event deck is rebuilt from its discards before the draw",
  );
  const palantir = engine.newState({
    dice: true,
    cards: true,
    tracker: true,
    wome: false,
  });
  palantir.strategy = STRATEGY.CORRUPTION;
  palantir.cards.decks.C = [];
  const played = engine.CARDS.find(
    (card) => card.deck === engine.DECK.CHARACTER,
  );
  const palantirEntries = engine.resolveCardEffects(palantir, played.id, {
    combat: false,
    die: DIE_REQUIREMENT.EVENT,
    palantirBefore: true,
  });
  ok(
    palantir.cards.hand.length === 1 &&
      engine.cardById[palantir.cards.hand[0]].deck === engine.DECK.STRATEGY &&
      palantirEntries.some((entry) =>
        /robó una carta de Estrategia/i.test(entry.text),
      ),
    "the Palantír draws from the Strategy deck when the Character deck is empty",
  );
}
// The draw step before "Above full hand" (EV.drawPrefT, FA.drawT) with nothing to draw keeps the die, as the draw action
// boxes do, rather than following its arrow to End; with cards off the step offers Not possible, which keeps it too.
// The step is reached directly through a temporary arrow from the page's start.
function drawStepWithNoCardKeepsTheDie() {
  const drawStep = (page, start, from, to, req, face, cards) => {
    const state = phase5State({ dice: true, cards, tracker: true, wome: true });
    state.cards.decks.C = [];
    state.cards.decks.S = [];
    state.cards.decks.F = [];
    state.cards.discards.F = [];
    state.dice.pool = [
      req === DIE_REQUIREMENT.EVENT ? die(face) : factionDie(face),
    ];
    state.walk = null;
    let seen = [];
    withTemporaryEdges(FLOW[page].edges, [[from, to]], () => {
      engine.startWalk(state, page, start, { die: req, dieIndex: 0 });
      seen = driveWalk(state, [byType(PROMPT.STEP, "no")]);
    });
    return { state, seen };
  };
  for (const [page, start, from, to, req, face] of [
    ["EV", "Evento", "start", "drawPrefT", DIE_REQUIREMENT.EVENT, "Event"],
    [
      "FA",
      "Robar Carta de Facción",
      "startDraw",
      "drawT",
      DIE_REQUIREMENT.FACTION_DRAW,
      "Wild",
    ],
  ]) {
    const cardsOn = drawStep(page, start, from, to, req, face, true);
    ok(
      cardsOn.state.dice.pool[0].status === DIE_STATE.AVAIL &&
        cardsOn.state.walk.done &&
        cardsOn.state.walk.result !== WALK_RESULT.ACTION,
      page +
        "." +
        to +
        ": with no card to draw the die is kept (" +
        cardsOn.state.dice.pool[0].status +
        ")",
    );
    const cardsOff = drawStep(page, start, from, to, req, face, false);
    const step = cardsOff.seen.find((prompt) => prompt?.node === to);
    ok(
      !!step &&
        engine.offersNotPossible(step, cardsOff.state.walk) &&
        /no es posible robar/.test(step.help) &&
        cardsOff.state.dice.pool[0].status === DIE_STATE.AVAIL &&
        cardsOff.state.walk.done,
      page +
        "." +
        to +
        ": with cards off the draw step explains and offers Not possible, which keeps the die (" +
        cardsOff.state.dice.pool[0].status +
        ")",
    );
  }
  // a prompt saved by version 61 carries only its type, text, node and help
  const saved = drawStep(
    "EV",
    "Evento",
    "start",
    "drawPrefT",
    DIE_REQUIREMENT.EVENT,
    "Event",
    false,
  );
  ok(
    engine.offersNotPossible(
      {
        type: PROMPT.STEP,
        text: "Robar una Carta de Evento *preferida*",
        node: "drawPrefT",
      },
      saved.state.walk,
    ),
    "a saved draw-step prompt with no flag still offers Not possible",
  );
}
// Servants of Sauron, played from the hand: the top-up of a short Faction deck leaves the played card in the discards,
// so it cannot draw itself; it joins the deck in the reshuffle after the draw.
function servantsOfSauronCannotDrawItself() {
  const servants = "sa_Faction18";
  const state = playFactionCard(servants, (setUp) => {
    setUp.cards.decks.F = ["sa_Faction03", "sa_Faction16"];
    setUp.cards.discards.F = [];
  });
  ok(
    state.cards.factionHand.length === 1 &&
      state.cards.factionHand[0] !== servants &&
      state.cards.decks.F.length === 2 &&
      state.cards.decks.F.includes(servants) &&
      state.cards.discards.F.length === 0 &&
      state.walk.trail.some((entry) =>
        /quedarse una de 2 cartas/.test(entry.text),
      ),
    "Servants of Sauron looks at the two cards of the deck, not at itself, and is reshuffled into the deck after",
  );
}
// WoME rules: the Faction Event deck is reshuffled from its discards as soon as it runs out, not at the next draw.
function factionDeckReshuffledWhenItRunsOut() {
  const state = engine.newState({
    dice: true,
    cards: true,
    tracker: true,
    wome: true,
  });
  state.cards.factionHand = [];
  state.cards.discards.F = state.cards.decks.F.splice(1);
  const discarded = state.cards.discards.F.length;
  engine.drawCard(state, engine.DECK.FACTION);
  ok(
    state.cards.factionHand.length === 1 &&
      state.cards.decks.F.length === discarded &&
      state.cards.discards.F.length === 0 &&
      /Barajó los descartes de evento de facción/.test(lastLogText(state)),
    "drawing the last Faction Event card reshuffles the discards into a new deck at once",
  );
}
// WoME rules: a Faction Event card that acts on its Faction's figures needs the Faction in play.
function factionCardsNeedTheirFaction() {
  const state = phase5State({
    dice: true,
    cards: true,
    tracker: true,
    wome: true,
  });
  state.board.fs.inFPSettlement = false;
  const playable = (ids) => ids.map((id) => engine.precondition(state, id));
  const cards = [
    "sa_Faction04",
    "sa_Faction08",
    "sa_Faction11",
    "sa_Faction12",
    "sa_Faction13",
  ];
  ok(
    playable(cards).every((met) => met === false),
    "Ships of Great Draught, Death to the Forgoil, The Craft of Shelob, Evil Things and Children of Ungoliant need their Faction",
  );
  state.board.factions.corsairs = true;
  state.board.factions.dunlendings = true;
  state.board.factions.spiders = true;
  ok(
    playable(cards).every((met) => met === true),
    "with their Factions in play they are playable",
  );
  state.board.fs.inFPSettlement = true;
  ok(
    playable(["sa_Faction11", "sa_Faction12", "sa_Faction13"]).join() ===
      "true,false,false",
    "Evil Things and Children of Ungoliant still need the Fellowship outside a Free Peoples Settlement",
  );
}
// WoME rules: a Faction Event card is an Event card, so the Palantír draws after an Event die plays one.
function palantirDrawsAfterAFactionCard() {
  const state = phase5State({
    dice: true,
    cards: true,
    tracker: true,
    wome: true,
  });
  state.cards.table = [CARD.PALANTIR];
  state.cards.factionHand = ["sa_Faction04"];
  engine.playCard(state, "sa_Faction04");
  const entries = engine.resolveCardEffects(state, "sa_Faction04", {
    combat: false,
    die: DIE_REQUIREMENT.EVENT,
    palantirBefore: true,
  });
  ok(
    state.cards.hand.length === 1 &&
      engine.cardById[state.cards.hand[0]].deck === engine.DECK.CHARACTER &&
      entries.some((entry) => /robó una carta de Personaje/i.test(entry.text)),
    "the Palantír draws a Character card after an Event die plays a Faction Event card",
  );
}
// The hand limit (six Event cards, Faction cards apart): a Faction Event card leaves the Event hand at six, so the Palantír
// draw makes seven and the bot discards one at once by the Event page's discard priority; a Character card played from
// six leaves the draw at six, with nothing to discard. Corruption: the Palantír draws a preferred Character card.
function palantirDrawAboveTheHandLimitDiscards() {
  const walkEventPage = (hand, factionHand, playable) => {
    const state = phase5State({
      dice: true,
      cards: true,
      tracker: true,
      wome: true,
    });
    const deal = (deck, count) => {
      const ids = state.cards.decks[deck]
        .filter((id) => engine.precondition(state, id) === false)
        .slice(0, count);
      state.cards.decks[deck] = state.cards.decks[deck].filter(
        (id) => !ids.includes(id),
      );
      return ids;
    };
    state.cards.hand = hand(deal, state);
    state.cards.factionHand = factionHand;
    state.cards.table = [CARD.PALANTIR];
    state.dice.pool = [die("Event")];
    state.walk = null;
    engine.startWalk(state, "EV", "Evento", {
      die: DIE_REQUIREMENT.EVENT,
      dieIndex: 0,
    });
    const seen = driveWalk(state, [
      byType(PROMPT.CONFIRM, (prompt) => prompt.card === playable),
    ]);
    return {
      state,
      played: seen.some(
        (prompt) =>
          prompt?.type === PROMPT.PLAY_CARD && prompt.card === playable,
      ),
      discards: state.log.filter((entry) =>
        /^Descartó .* — mano por encima del límite/.test(entry.text),
      ).length,
      result: lastTrailText(state),
    };
  };
  const faction = "sa_Faction01";
  let strategyCard;
  const full = walkEventPage(
    (deal) => {
      [strategyCard] = deal("S", 1);
      return deal("C", 5).concat(strategyCard);
    },
    [faction, "sa_Faction04", "sa_Faction08"],
    faction,
  );
  const title = engine.cardById[strategyCard].title;
  ok(
    full.played &&
      full.state.cards.hand.length === 6 &&
      !full.state.cards.hand.includes(strategyCard) &&
      full.state.cards.discards.S.includes(strategyCard) &&
      full.discards === 1 &&
      full.result ===
        "El Ojo juega «Una Gran Flota». Descartó «" +
          title +
          "» (mano por encima del límite).",
    "the Palantír's seventh Event card makes the bot discard the one non-preferred card, named in the result",
  );
  const characterCard = engine.CARDS.find(
    (card) => card.deck === engine.DECK.CHARACTER && !card.pre && !card.cond,
  ).id;
  const six = walkEventPage(
    (deal, state) => {
      state.cards.decks.C = state.cards.decks.C.filter(
        (id) => id !== characterCard,
      );
      return deal("S", 5).concat(characterCard);
    },
    ["sa_Faction04", "sa_Faction08", "sa_Faction11"],
    characterCard,
  );
  ok(
    six.played &&
      six.state.cards.hand.length === 6 &&
      six.discards === 0 &&
      !/Descartó/.test(six.result),
    "a Character card played from six: the Palantír tops the hand back to six and nothing is discarded",
  );
}
// The tracker's table triggers: Worn with Sorrow and Toil asks like Flocks of Crebain; Wormtongue leaves when Saruman does.
function wornWithSorrowAsksAndWormtongueOnSaruman() {
  const state = phase5State({
    dice: true,
    cards: true,
    tracker: true,
    wome: false,
  });
  state.cards.table = [CARD.WORN_WITH_SORROW, CARD.WORMTONGUE];
  state.board.chars.saruman = MINION_STATUS.IN_PLAY;
  const asks = engine.fellowshipDeclared(state);
  ok(
    asks.length === 1 &&
      asks[0].card === CARD.WORN_WITH_SORROW &&
      /Agotados por el Dolor y la Fatiga/.test(asks[0].q),
    "Worn with Sorrow and Toil asked about when the Fellowship is declared in a Free Peoples settlement",
  );
  engine.tableTriggers(state, {
    key: "chars.saruman",
    from: MINION_STATUS.IN_PLAY,
    to: MINION_STATUS.ELIMINATED,
  });
  ok(
    !state.cards.table.includes(CARD.WORMTONGUE) &&
      state.cards.discards.C.includes(CARD.WORMTONGUE),
    "Wormtongue discarded when Saruman is eliminated",
  );
}
// A Muster die brought back from "set aside for a minion" cannot be set aside again (rule 34): the grey box is skipped
// and the die, unused, is spent. The box is reached directly, since a walk that came from the reserve answers the
// Will of the West check No and never gets there by its arrows.
function reservedDieCannotBeReservedAgain() {
  const state = phase5State(
    { dice: true, cards: false, tracker: false, wome: false },
    STRATEGY.MILITARY,
  );
  state.dice.pool = [die("Muster")];
  state.walk = null;
  engine.startWalk(state, "MU", "Alistar 2", {
    die: DIE_REQUIREMENT.MUSTER,
    dieIndex: 0,
  });
  ok(
    state.walk.prompt?.type === PROMPT.YES_NO,
    "Muster 2 without the tracker asks about the minion",
  );
  state.walk.fromReserve = true;
  state.walk.reservedDieIndex = 0;
  state.walk.node = "saveDie";
  state.walk.prompt = null;
  engine.run(state);
  ok(
    state.walk.done &&
      state.walk.trail.some(
        (entry) =>
          entry.kind === TRAIL.SKIP &&
          /debe usarse ahora/.test(entry.why || ""),
      ),
    '"Save muster" skipped for a die that was already set aside',
  );
  ok(
    state.dice.pool[0].status === DIE_STATE.USED &&
      state.walk.result === WALK_RESULT.ACTION &&
      !state.minionReserved,
    "the die is spent rather than set aside again",
  );
}
// "Card allows choice of muster location" is answered from the chosen card when the app holds the cards.
function musterChoiceCardAutoAnswered() {
  const walkMuster3 = (cardId) => {
    const state = phase5State(
      { dice: true, cards: true, tracker: true, wome: false },
      STRATEGY.MILITARY,
    );
    state.cards.hand = [cardId];
    state.dice.pool = [die("Muster")];
    state.walk = null;
    engine.startWalk(state, "MU", "Alistar 3/Carta de Evento de Alistar", {
      die: DIE_REQUIREMENT.MUSTER,
      dieIndex: 0,
    });
    ok(
      state.walk.prompt?.type === PROMPT.CONFIRM &&
        state.walk.prompt.card === cardId,
      "the Muster card's playability is confirmed first (" + cardId + ")",
    );
    state.walk.chosen = cardId;
    engine.answer(state, true);
    return state.walk.trail.find(
      (entry) =>
        entry.kind === TRAIL.QUESTION &&
        /permite elegir dónde reclutar/.test(entry.text),
    );
  };
  const choice = walkMuster3("sa018"); // Many Kings to the Service of Mordor: any muster region
  ok(
    choice?.auto && choice.answer === "Sí" && /Muchos Reyes/.test(choice.why),
    "a card that lets the bot choose the muster region answers Yes with the card named",
  );
  const noChoice = walkMuster3("sa019"); // Monsters Roused: a fixed region
  ok(
    noChoice?.auto && noChoice.answer === "No",
    "a card with a fixed muster region answers No",
  );
}
// A Muster 2 walk with the tracker on and one Muster die, driven to its end with every question answered No.
function walkMuster2(setUp, settings = {}) {
  const state = phase5State(
    { dice: true, cards: false, tracker: true, wome: false, ...settings },
    STRATEGY.MILITARY,
  );
  setUp(state);
  state.dice.pool = [die("Muster")];
  state.walk = null;
  engine.startWalk(state, "MU", "Alistar 2", {
    die: DIE_REQUIREMENT.MUSTER,
    dieIndex: 0,
  });
  driveWalk(state, [[/^Pasar/, "no"]]);
  return state;
}
const trailQuestion = (state, pattern) =>
  state.walk.trail.find(
    (entry) => entry.kind === TRAIL.QUESTION && pattern.test(entry.text),
  );
// The Mouth of Sauron follows his card: all Free Peoples nations At War, or the Fellowship on the Mordor track. Every
// Shadow nation at war is not enough, and the Mordor track is enough on its own.
function mouthOfSauronNeedsFreePeoplesAtWarOrMordor() {
  const state = phase5State({
    dice: true,
    cards: false,
    tracker: true,
    wome: false,
  });
  for (const nation of engine.SHADOW_NATIONS) state.board.nations[nation] = 0;
  state.board.chars.saruman = MINION_STATUS.IN_PLAY;
  state.board.chars.witchKing = MINION_STATUS.IN_PLAY;
  ok(
    engine.minionsAvailable(state).length === 0,
    "all Shadow nations at war does not offer the Mouth of Sauron",
  );
  state.board.fs.mordor = true;
  let minions = engine.minionsAvailable(state);
  ok(
    minions.length === 1 &&
      minions[0].key === "mouth" &&
      /Mordor/.test(minions[0].why),
    "the Fellowship on the Mordor track offers the Mouth of Sauron",
  );
  state.board.fs.mordor = false;
  for (const nation of engine.FP_NATIONS)
    state.board.nations[nation] = FP_STANCE.WAR;
  minions = engine.minionsAvailable(state);
  ok(
    minions.length === 1 &&
      minions[0].key === "mouth" &&
      /Pueblos Libres/.test(minions[0].why),
    "all Free Peoples nations at war offers the Mouth of Sauron",
  );
  state.board.nations.dwarves = FP_STANCE.ACTIVE;
  ok(
    engine.minionsAvailable(state).length === 0,
    "one Free Peoples nation short of war withholds him again",
  );
  const mordorWalk = walkMuster2((walkState) => {
    walkState.board.chars.saruman = MINION_STATUS.IN_PLAY;
    walkState.board.chars.witchKing = MINION_STATUS.IN_PLAY;
    walkState.board.fs.mordor = true;
  });
  const recruit = trailQuestion(mordorWalk, /Puede reclutar un Servidor/);
  ok(
    recruit?.auto &&
      recruit.answer === "Sí" &&
      mordorWalk.board.chars.mouth === MINION_STATUS.IN_PLAY,
    "a Muster 2 walk musters the Mouth of Sauron when the Fellowship is in Mordor",
  );
  const noMordorWalk = walkMuster2((walkState) => {
    for (const nation of engine.SHADOW_NATIONS)
      walkState.board.nations[nation] = 0;
    walkState.board.chars.saruman = MINION_STATUS.IN_PLAY;
    walkState.board.chars.witchKing = MINION_STATUS.IN_PLAY;
  });
  ok(
    trailQuestion(noMordorWalk, /Puede reclutar un Servidor/)?.answer ===
      "No" && noMordorWalk.board.chars.mouth === MINION_STATUS.AVAILABLE,
    "a Muster 2 walk does not muster him on Shadow nations at war alone",
  );
  state.board.chars.mouth = MINION_STATUS.ELIMINATED;
  ok(
    engine.diceCount(state) === engine.BASE_ACTION_DICE + 2,
    "an eliminated Mouth of Sauron adds no die",
  );
}
// An eliminated Character is removed from the game (rulebook): a minion set to eliminated is never offered again, the
// Will of the West check knows a minion was recruited, and the Palantír and Wormtongue leave the table with Saruman.
function eliminatedMinionIsNeverMusteredAgain() {
  const state = phase5State({
    dice: true,
    cards: false,
    tracker: true,
    wome: false,
  });
  state.board.nations.isengard = 0;
  state.board.chars.saruman = MINION_STATUS.ELIMINATED;
  ok(
    engine.minionsAvailable(state).length === 0,
    "an eliminated Saruman is not offered with Isengard at war",
  );
  const walk = walkMuster2((walkState) => {
    walkState.board.nations.isengard = 0;
    walkState.board.chars.saruman = MINION_STATUS.ELIMINATED;
  });
  ok(
    trailQuestion(walk, /Puede reclutar un Servidor/)?.answer === "No" &&
      walk.board.chars.saruman === MINION_STATUS.ELIMINATED,
    "a Muster 2 walk does not muster an eliminated Saruman",
  );
  const witchKingWalk = walkMuster2((walkState) => {
    walkState.board.nations.isengard = 0;
    walkState.board.nations.sauron = 0;
    walkState.board.nations.gondor = FP_STANCE.WAR;
    walkState.board.chars.saruman = MINION_STATUS.ELIMINATED;
  });
  const wotw = trailQuestion(witchKingWalk, /Voluntad del Oeste/);
  ok(
    wotw?.auto && wotw.answer === "No" && /eliminado/.test(wotw.why),
    "the Will of the West check answers No because a minion was recruited and eliminated",
  );
  ok(
    witchKingWalk.board.chars.witchKing === MINION_STATUS.IN_PLAY &&
      witchKingWalk.board.chars.saruman === MINION_STATUS.ELIMINATED,
    "the Witch King is mustered instead",
  );
  const noTracker = phase5State(
    { dice: true, cards: false, tracker: false, wome: false },
    STRATEGY.MILITARY,
  );
  noTracker.board.chars.saruman = MINION_STATUS.ELIMINATED;
  noTracker.dice.pool = [die("Muster")];
  noTracker.walk = null;
  engine.startWalk(noTracker, "MU", "Alistar 2", {
    die: DIE_REQUIREMENT.MUSTER,
    dieIndex: 0,
  });
  const seen = driveWalk(noTracker, [
    [/Puede reclutar un Servidor/, true],
    [/Voluntad del Oeste/, false],
  ]);
  const choice = seen.find((prompt) => prompt?.type === PROMPT.CHOICE);
  const labels = (choice?.options || []).map((option) => option.label);
  ok(
    choice &&
      /ni eliminado/.test(choice.text) &&
      !labels.some((label) => /Saruman/.test(label)) &&
      labels.some((label) =>
        /Boca de Sauron \(todas las Naciones de los Pueblos Libres En Guerra, o la Comunidad en el Marcador de Mordor\)/.test(
          label,
        ),
      ),
    "without the tracker the minion choice omits an eliminated Saruman and states the Mouth's condition",
  );
  const tableState = phase5State({
    dice: true,
    cards: true,
    tracker: true,
    wome: false,
  });
  tableState.cards.table = [CARD.WORMTONGUE, CARD.PALANTIR];
  tableState.board.chars.saruman = MINION_STATUS.IN_PLAY;
  engine.tableTriggers(tableState, {
    key: "chars.saruman",
    from: MINION_STATUS.IN_PLAY,
    to: MINION_STATUS.AVAILABLE,
  });
  ok(
    tableState.cards.table.includes(CARD.WORMTONGUE) &&
      tableState.cards.table.includes(CARD.PALANTIR),
    "setting Saruman back to available discards nothing",
  );
  engine.tableTriggers(tableState, {
    key: "chars.saruman",
    from: MINION_STATUS.AVAILABLE,
    to: MINION_STATUS.ELIMINATED,
  });
  ok(
    !tableState.cards.table.includes(CARD.WORMTONGUE) &&
      !tableState.cards.table.includes(CARD.PALANTIR),
    "setting Saruman to eliminated discards Wormtongue and the Palantír",
  );
}
// WALK-05: a choice takes one of its options only; any other answer is refused and the choice stays open.
function choiceAnswerMustBeAnOption() {
  const state = phase5State(
    { dice: true, cards: false, tracker: false, wome: false },
    STRATEGY.MILITARY,
  );
  state.dice.pool = [die("Muster")];
  state.walk = null;
  engine.startWalk(state, "MU", "Alistar 2", {
    die: DIE_REQUIREMENT.MUSTER,
    dieIndex: 0,
  });
  const rules = [
    [/Puede reclutar un Servidor/, true],
    [/Voluntad del Oeste/, false],
  ];
  for (let i = 0; i < 20 && state.walk.prompt?.type !== PROMPT.CHOICE; i++) {
    const prompt = state.walk.prompt;
    engine.answer(state, ruleAnswer(prompt, rules) ?? defaultAnswer(prompt));
  }
  const choice = state.walk.prompt;
  let refused = false;
  try {
    engine.answer(state, "Gollum");
  } catch {
    refused = true;
  }
  ok(
    choice?.type === PROMPT.CHOICE &&
      refused &&
      state.walk.prompt === choice &&
      state.walk.minionPick === null,
    "an answer that is not one of the choice's options is refused and the choice stays open",
  );
  const pick = choice.options[0].value;
  engine.answer(state, pick);
  ok(
    state.walk.minionPick === pick,
    "one of its options is taken (" + pick + ")",
  );
}
// "A Power too Great" / "The Power of Tom Bombadil" (rule 19): Not possible on a Phase 5 action asks whether such a
// card blocked it; if so, the bot pays one Action die (the action's own when it can), one Army Event card and one
// Character card (chosen by the Event page discard priority, rule 16), and that is its action. A Faction Army card
// does not count; when the bot cannot pay, the action is not possible and nothing is spent.
const FORCE_SETTINGS = { dice: true, cards: true, tracker: true, wome: true };
// A military Phase 5 walk stopped at "Attack using character die", holding the Character die (index 2).
function atBlockedAttack(hand, settings = FORCE_SETTINGS) {
  const state = phase5State(settings, STRATEGY.MILITARY);
  state.cards.hand = hand;
  state.dice.pool = [
    die("Army"),
    die("Army"),
    die("Character"),
    die("Muster"),
    { kind: engine.DIE_KIND.FACTION, face: "Faction", status: DIE_STATE.AVAIL },
  ];
  engine.startPhase(state, PHASE.P5);
  let guard = 0;
  while (
    !state.walk.done &&
    state.walk.prompt.type !== PROMPT.ACTION &&
    guard++ < 60
  ) {
    const prompt = state.walk.prompt;
    engine.answer(
      state,
      engine.YES_NO_PROMPTS.includes(prompt.type) ? true : "done",
    );
  }
  return state;
}
// Press Not possible; when the follow-up question comes, answer it. Returns whether it came.
function notPossibleThen(state, blockedAnswer) {
  engine.answer(state, "no");
  const asked = state.walk.prompt?.type === PROMPT.BLOCKED;
  if (asked) engine.answer(state, blockedAnswer);
  return asked;
}
const usedDice = (state) =>
  state.dice.pool.filter((pooled) => pooled.status === DIE_STATE.USED);
function forcedDiscardPaysArmyCharacterAndActionDie() {
  const state = atBlockedAttack(["sa013", "sa014", "sa010", "sa008", "sa002"]);
  const actionDie = state.dice.pool[state.walk.dieIndex];
  ok(
    state.walk.prompt.type === PROMPT.ACTION && actionDie.face === "Character",
    "set-up: a Phase 5 attack prompt holding the Character die",
  );
  ok(
    notPossibleThen(state, "powerTooGreat"),
    "Not possible asks whether a Free Peoples card blocked the action",
  );
  ok(
    state.cards.hand.length === 3 &&
      state.cards.hand.includes("sa002") &&
      state.cards.hand.includes("sa010") &&
      ["sa013", "sa014"].filter((id) => state.cards.hand.includes(id))
        .length === 1,
    "one Army Event card and one Character card are discarded, by the Event page priority (the tile card stays)",
  );
  ok(
    actionDie.status === DIE_STATE.USED && usedDice(state).length === 1,
    "the blocked action's own die pays, and no other die is used",
  );
  ok(
    state.walk.done &&
      state.walk.result === WALK_RESULT.ACTION &&
      state.log.some((entry) =>
        entry.text.includes("El Ojo retira «Un Poder Demasiado Grande»"),
      ),
    "removing the card is the bot's action: the walk ends and the log names the card",
  );

  const answeredNo = atBlockedAttack(["sa013", "sa008"]);
  notPossibleThen(answeredNo, "no");
  ok(
    answeredNo.cards.hand.length === 2 && !usedDice(answeredNo).length,
    "answering No is the usual Not possible: nothing is paid",
  );
  const noCharacter = atBlockedAttack(["sa013"]);
  noCharacter.cards.factionHand = ["sa_Faction04"];
  notPossibleThen(noCharacter, "bombadil");
  ok(
    noCharacter.cards.hand.length === 1 &&
      !usedDice(noCharacter).length &&
      noCharacter.walk.trail.some((entry) =>
        String(entry.answer).includes("no puede pagar"),
      ),
    "The bot cannot pay (no Character card; a Faction Army card does not count): not possible, nothing spent",
  );
  for (const [why, spoil] of [
    [
      "the app does not hold the bot's cards",
      (s) => (s.settings.cards = false),
    ],
    ["its die already paid for a move", (s) => (s.walk.dieUsed = true)],
    ["it is a battle walk", (s) => (s.walk.entry.page = "BA")],
    [
      "it holds the Muster die set aside for a minion",
      (s) => (s.walk.fromReserve = true),
    ],
    ["it holds no die", (s) => (s.walk.die = null)],
  ]) {
    const notAsked = atBlockedAttack(["sa013", "sa008"]);
    spoil(notAsked);
    ok(
      !notPossibleThen(notAsked, "powerTooGreat") &&
        notAsked.cards.hand.length === 2,
      "no question when " + why,
    );
  }
  const factionDieAction = atBlockedAttack(["sa013", "sa008"]);
  factionDieAction.walk.dieIndex = 4;
  notPossibleThen(factionDieAction, "bombadil");
  ok(
    usedDice(factionDieAction).length === 1 &&
      usedDice(factionDieAction)[0].kind === engine.DIE_KIND.ACTION &&
      factionDieAction.dice.pool[4].status === DIE_STATE.AVAIL,
    "an action holding the Faction die is paid with an Action die; the Faction die stays free",
  );
  const ownDieMarkedUsed = atBlockedAttack(["sa013", "sa008"]);
  ownDieMarkedUsed.dice.pool[2].status = DIE_STATE.USED;
  notPossibleThen(ownDieMarkedUsed, "bombadil");
  ok(
    usedDice(ownDieMarkedUsed).length === 2 && ownDieMarkedUsed.walk.done,
    "an action die the player already marked used never pays; another Action die does",
  );
  const unclaimed = atBlockedAttack(["sa013", "sa008"]);
  unclaimed.walk.dieIndex = null;
  unclaimed.dice.pool.push(die("Character"));
  notPossibleThen(unclaimed, "bombadil");
  ok(
    usedDice(unclaimed).length === 1 &&
      usedDice(unclaimed)[0].face === "Character",
    "an action holding a requirement but no claimed die pays with a die matching it",
  );
  const factionWild = atBlockedAttack(["sa013", "sa008"]);
  factionWild.dice.pool = [
    { kind: engine.DIE_KIND.FACTION, face: "Wild", status: DIE_STATE.AVAIL },
    die("Muster"),
    die("Character"),
  ];
  factionWild.walk.dieIndex = null;
  // Character is preferred under Corruption: the non-preferred fallback would pay with the Muster die
  factionWild.strategy = STRATEGY.CORRUPTION;
  notPossibleThen(factionWild, "powerTooGreat");
  ok(
    factionWild.dice.pool[2].status === DIE_STATE.USED &&
      factionWild.dice.pool[0].status === DIE_STATE.AVAIL &&
      factionWild.dice.pool[1].status === DIE_STATE.AVAIL,
    "a matching Action die pays before a non-matching one, never the Faction Wild",
  );
  const noDie = atBlockedAttack(["sa013", "sa008"]);
  noDie.dice.pool.forEach((pooled) => {
    if (pooled.kind === engine.DIE_KIND.ACTION) pooled.status = DIE_STATE.USED;
  });
  noDie.walk.dieIndex = null;
  notPossibleThen(noDie, "powerTooGreat");
  ok(
    noDie.cards.hand.length === 2,
    "no unused Action die: the bot cannot pay and keeps its cards",
  );
  const diceOff = atBlockedAttack(["sa013", "sa008"], {
    ...FORCE_SETTINGS,
    dice: false,
  });
  ok(
    diceOff.walk.prompt?.type === PROMPT.ACTION &&
      notPossibleThen(diceOff, "powerTooGreat") &&
      diceOff.cards.hand.length === 0 &&
      diceOff.walk.done,
    "with dice off the cards are discarded and the walk ends; the player sets aside the die",
  );
}
// Draft flowchart: the Phases 1-4 discard list picks one card and "Discard one card" discards it, then the walk
// checks the hand again, so the hand comes down one card at a time.
function discardLoopDiscardsOneCardAtATime() {
  const state = engine.newState({
    dice: true,
    cards: true,
    tracker: true,
    wome: false,
  });
  state.strategy = STRATEGY.CORRUPTION;
  state.cards.hand = state.cards.decks[engine.DECK.CHARACTER]
    .splice(0, 5)
    .concat(state.cards.decks[engine.DECK.STRATEGY].splice(0, 2));
  engine.startPhase(state, PHASE.P1);
  driveWalk(state, []);
  const discards = state.walk.trail.filter(
    (entry) => entry.text === "Descartar una carta",
  );
  ok(
    state.cards.hand.length === 6 && discards.length === 3,
    "nine cards come down to six in three passes (" +
      discards.length +
      " discards, hand " +
      state.cards.hand.length +
      ")",
  );
}
// Draft flowchart: on the Army page an Army/Muster die tries "Muster 3" before the last-resort move; an Army die does not.
function armyMusterDieTriesMuster3First() {
  const walkArmy4 = (face) => {
    const state = phase5State(
      { dice: true, cards: false, tracker: true, wome: false },
      STRATEGY.MILITARY,
    );
    state.dice.pool = [die(face)];
    engine.startWalk(state, "AR", "Ejército 4", {
      die: DIE_REQUIREMENT.ARMY,
      dieIndex: 0,
    });
    driveWalk(state, []);
    return state.walk;
  };
  const armyMuster = walkArmy4("Army/Muster");
  ok(
    trailQuestion({ walk: armyMuster }, /Se usa un dado de Alistar\/Ejército/)
      ?.answer === "Sí" &&
      armyMuster.trail.some(
        (entry) => entry.kind === TRAIL.JUMP && entry.text === "Alistar 3",
      ) &&
      trailQuestion({ walk: armyMuster }, /^Un Ejército puede mover/),
    "an Army/Muster die walks Muster 3, then comes back to the last-resort move",
  );
  const withCard = phase5State(
    { dice: true, cards: true, tracker: true, wome: false },
    STRATEGY.MILITARY,
  );
  const musterCard = withCard.cards.decks[engine.DECK.STRATEGY].find(
    // a card without a board condition, whichever the shuffle puts first
    (id) => engine.cardById[id].type === "Muster" && !engine.cardById[id].pre,
  );
  withCard.cards.hand = [musterCard];
  withCard.dice.pool = [die("Army/Muster")];
  engine.startWalk(withCard, "AR", "Ejército 4", {
    die: DIE_REQUIREMENT.ARMY,
    dieIndex: 0,
  });
  const cardPrompts = driveWalk(withCard, [byType(PROMPT.CONFIRM, true)]);
  ok(
    cardPrompts.some(
      (prompt) =>
        prompt?.type === PROMPT.PLAY_CARD && prompt.card === musterCard,
    ) && withCard.dice.pool[0].status === DIE_STATE.USED,
    "Muster 3 with an Army/Muster die plays a Muster card (the die takes any Muster or Army action)",
  );
  const army = walkArmy4("Army");
  ok(
    trailQuestion({ walk: army }, /Se usa un dado de Alistar\/Ejército/)
      ?.answer === "No" &&
      !army.trail.some((entry) => entry.text === "Alistar 3"),
    "an Army die goes straight to the last-resort move",
  );
}
// Draft flowchart: a defender that retreated ends the battle; the bot goes to "Battle (advance)".
function retreatedDefenderSendsBotToAdvance() {
  const state = phase5State(
    { dice: true, cards: false, tracker: true, wome: false },
    STRATEGY.MILITARY,
  );
  engine.startBattle(state, 2);
  const seen = driveWalk(state, [[/se ha retirado/, true]]);
  ok(
    state.walk.trail.some(
      (entry) => entry.kind === TRAIL.JUMP && entry.text === "Batalla (avance)",
    ) &&
      seen.some(
        (prompt) =>
          prompt?.node === "anyCond" &&
          prompt.items?.includes("El enemigo se retiró a su Baluarte"),
      ),
    "the retreat question leads to the advance box, which lists the retreat into the Stronghold",
  );
}
// Draft flowchart: the second "Shadow Army attacking" (after casualties) takes the round's earlier answer.
function secondAttackingQuestionReusesTheRound() {
  const state = phase5State(
    { dice: true, cards: false, tracker: true, wome: false },
    STRATEGY.MILITARY,
  );
  engine.startBattle(state, 2);
  const seen = driveWalk(state, [[/^Ataca un Ejército de la Sombra$/, true]]);
  const asked = seen.filter(
    (prompt) => prompt?.text === "Ataca un Ejército de la Sombra",
  ).length;
  const second = state.walk.trail.filter(
    (entry) => entry.text === "Ataca un Ejército de la Sombra",
  )[1];
  ok(
    asked === 1 && second?.auto && second.answer === "Sí",
    "asked once; the second box answers Yes by itself",
  );
}
// Draft flowchart: with no die set aside, "Use Muster die set aside for minion" follows its arrow to
// "Discard unplayable die".
function noSetAsideDieFallsThroughToDiscard() {
  const state = phase5State(
    { dice: true, cards: false, tracker: true, wome: false },
    STRATEGY.MILITARY,
  );
  state.dice.pool = [die("Character")];
  engine.startWalk(state, "M5", "Fase 5");
  state.walk.node = "minionDie";
  state.walk.prompt = null;
  engine.run(state);
  ok(
    state.walk.result === WALK_RESULT.ACTION &&
      state.dice.pool[0].status === DIE_STATE.USED &&
      state.walk.trail.some(
        (entry) =>
          entry.kind === TRAIL.SKIP &&
          /no hay ningún dado de Alistar reservado/.test(entry.why),
      ),
    "the walk goes on to discard the unplayable die",
  );
}
// Draft flowchart: on the Event page a Character die plays any playable Character card, and "Draw a Character
// Event card" needs an Event die.
function eventPageChecksTheDie() {
  const event2 = phase5State(
    { dice: true, cards: true, tracker: true, wome: false },
    STRATEGY.MILITARY,
  );
  event2.dice.pool = [die("Character")];
  event2.walk = null;
  engine.startWalk(event2, "EV", "Evento 2", {
    die: DIE_REQUIREMENT.CHARACTER,
    dieIndex: 0,
  });
  driveWalk(event2, []);
  const less4 = trailQuestion(
    event2,
    /^Se usa un dado de Evento y tiene menos/,
  );
  ok(
    less4?.auto && less4.answer === "No" && /Personaje/.test(less4.why),
    "with a Character die, Event 2 does not draw a Character Event card",
  );
  const military = phase5State(
    { dice: true, cards: true, tracker: true, wome: false },
    STRATEGY.MILITARY,
  );
  const characterCard = military.cards.decks[engine.DECK.CHARACTER].find(
    (id) => !engine.cardById[id].pre,
  );
  military.cards.hand = [characterCard];
  military.dice.pool = [die("Character")];
  military.walk = null;
  engine.startWalk(military, "EV", "Evento", {
    die: DIE_REQUIREMENT.CHARACTER,
    dieIndex: 0,
  });
  const seen = driveWalk(military, [byType(PROMPT.CONFIRM, true)]);
  ok(
    seen.some(
      (prompt) =>
        prompt?.type === PROMPT.PLAY_CARD && prompt.card === characterCard,
    ),
    "a Military Character die plays a playable Character card that is not preferred",
  );
  // the Jump modal can start the page holding no die: the die boxes are then the player's to answer
  const noDie = phase5State(
    { dice: true, cards: true, tracker: true, wome: false },
    STRATEGY.MILITARY,
  );
  noDie.cards.hand = [characterCard];
  noDie.walk = null;
  engine.startWalk(noDie, "EV", "Evento");
  const asked = driveWalk(noDie, [byType(PROMPT.CONFIRM, true)]);
  ok(
    asked.some(
      (prompt) => prompt?.type === PROMPT.YES_NO && prompt.node === "charCard",
    ),
    "holding no die, the Character-card box is asked, not answered from the hand",
  );
}
// A walk saved on the released flowchart resumes on load on the new graph; a finished one and a current one are kept.
function savedWalkFromReleasedFlowchartResumes() {
  const state = phase5State(
    { dice: true, cards: false, tracker: true, wome: false },
    STRATEGY.MILITARY,
  );
  engine.startBattle(state, 2);
  state.battleOpen = true;
  const current = engine.migrate(JSON.parse(JSON.stringify(state)));
  ok(
    current.walk?.flowRev === engine.FLOW_REV && current.battleOpen,
    "a walk on this flowchart survives migrate",
  );
  const old = JSON.parse(JSON.stringify(state));
  delete old.walk.flowRev;
  delete old.walk.attacking;
  const resumed = engine.migrate(old);
  ok(
    resumed.walk?.node === "downgrade" &&
      resumed.walk.flowRev === engine.FLOW_REV &&
      resumed.walk.attacking === null &&
      resumed.battleOpen,
    "an unfinished walk from the released flowchart resumes where it stood, so nothing it did is done twice",
  );
  const redrawn = JSON.parse(JSON.stringify(state));
  delete redrawn.walk.flowRev;
  redrawn.walk.page = "C14";
  redrawn.walk.node = "disc14";
  redrawn.walk.prompt = {
    type: PROMPT.STEP,
    text: "Prioridad de descarte:",
    node: "disc14",
  };
  const moved = engine.migrate(redrawn).walk;
  ok(
    moved.node === "discOne14" && moved.prompt.node === "discOne14",
    "a walk paused at a step that became a priority list moves, with its open prompt, to the step drawn after it",
  );
  const reserved = JSON.parse(JSON.stringify(state));
  delete reserved.walk.flowRev;
  reserved.walk.stack = [
    {
      page: "M5",
      node: "minionDie",
      die: null,
      dieIndex: null,
      dieUsed: false,
    },
  ];
  reserved.walk.minionPick = "Witch King";
  reserved.walk.prompt = {
    type: PROMPT.YES_NO,
    text: "Se cumple ALGUNA condición:",
    items: ["a", "b"],
    any: true,
    options: [{ value: "Witch King", label: "Witch King" }],
  };
  const fixed = engine.migrate(reserved).walk;
  ok(
    fixed.stack.length === 0 &&
      fixed.minionPick === "Rey Brujo" &&
      fixed.prompt.conditions &&
      fixed.prompt.options[0].value === "Rey Brujo",
    "a resumed walk loses the set-aside die's return frame, and takes the new Witch-king spelling and list markup",
  );
  const finished = JSON.parse(JSON.stringify(state));
  delete finished.walk.flowRev;
  finished.walk.done = true;
  ok(
    engine.migrate(finished).walk?.done === true,
    "a finished walk from the released flowchart is kept",
  );
}
// test/fixtures/army-walk.json is a game in an older save format, saved part-way through the Army page,
// entered from M5's "Army" jump with an Army die: it resumes with the walk fields added since, and its Army die makes
// both moves (rule 9). It was made with the older code: dice on, cards off, Military, one Army die, startPhase(P5),
// then Yes to "Shadow under threat", No to "Mobile army adjacent", Yes to "Move can create" (the Character move is
// skipped and jArmyT enters AR), saved at AR.threatEx.
const OLD_ARMY_WALK = readFileSync(
  new URL("./fixtures/army-walk.json", import.meta.url),
  "utf8",
);
const V61_ARMY_RULES = [
  [/adyacente\* a la \*amenaza/, false],
  byType(PROMPT.YES_NO, true),
];
function toArmyMove(state) {
  for (
    let guard = 0;
    guard < 20 && state.walk.prompt && state.walk.prompt.type !== PROMPT.ACTION;
    guard++
  )
    engine.answer(state, ruleAnswer(state.walk.prompt, V61_ARMY_RULES));
  return state.walk.prompt;
}
function answerWithoutThrowing(state, value) {
  try {
    engine.answer(state, value);
    return true;
  } catch (error) {
    console.log("     threw:", error.message);
    return false;
  }
}
function version61ArmyWalkResumesAndEnds() {
  const saved = JSON.parse(OLD_ARMY_WALK);
  ok(
    saved.appVersion === 61 &&
      saved.walk.page === "AR" &&
      !("armyStart" in saved.walk) &&
      !("flowRev" in saved.walk),
    "the fixture is a version 61 walk on the Army page, without the fields added since",
  );
  const state = engine.migrate(JSON.parse(OLD_ARMY_WALK));
  const walk = state.walk;
  ok(
    walk.armyStart === "Ejército" &&
      walk.armyMoves === 0 &&
      walk.messengerAns === null &&
      walk.dieViaMessenger === false &&
      walk.stack.every((frame) => frame.dieViaMessenger === false) &&
      walk.flowRev === engine.FLOW_REV,
    "migrate gives the walk its Army start point (from the trail's Army jump) and the defaults of the newer fields",
  );
  const move = toArmyMove(state);
  const answered = move.armyMove && answerWithoutThrowing(state, "done");
  ok(
    answered && state.walk.armyMoves === 1 && !state.walk.done,
    "the first Army move of the resumed walk walks the Army page again for the second",
  );
  if (answered && !state.walk.done) {
    toArmyMove(state);
    engine.answer(state, "done");
  }
  ok(
    state.walk.done &&
      state.walk.result === WALK_RESULT.ACTION &&
      state.dice.pool[0].status === DIE_STATE.USED,
    "the resumed walk ends after the second move, with the Army die spent",
  );
  const back = engine.migrate(JSON.parse(OLD_ARMY_WALK));
  let returned = true;
  try {
    driveWalk(back, []);
  } catch (error) {
    console.log("     threw:", error.message);
    returned = false;
  }
  ok(
    returned && back.walk.done,
    "answered No throughout, the resumed walk returns to M5 through its saved frame and ends",
  );
  const lost = engine.migrate(JSON.parse(OLD_ARMY_WALK));
  const lostMove = toArmyMove(lost);
  lost.walk.armyStart = "Nowhere";
  ok(
    lostMove.armyMove &&
      answerWithoutThrowing(lost, "done") &&
      lost.walk.done &&
      lost.dice.pool[0].status === DIE_STATE.USED,
    "with an Army start point that does not exist, the move ends the walk and spends the die",
  );
  const fromArmy = JSON.parse(OLD_ARMY_WALK);
  fromArmy.walk.entry = { page: "AR", start: "Ejército 2" };
  fromArmy.walk.trail = fromArmy.walk.trail.filter(
    (entry) => entry.kind !== TRAIL.JUMP,
  );
  fromArmy.walk.stack = [];
  ok(
    engine.migrate(fromArmy).walk.armyStart === "Ejército 2",
    "a walk that began on the Army page takes its own start point",
  );
  const newer = JSON.parse(OLD_ARMY_WALK);
  newer.walk.flowRev = engine.FLOW_REV + 1;
  ok(
    engine.migrate(newer).walk.flowRev === engine.FLOW_REV + 1,
    "a walk from a newer flowchart keeps its revision",
  );
  const onMuster = JSON.parse(OLD_ARMY_WALK);
  onMuster.walk.stack.push({
    page: "AR",
    node: "jMuster3",
    die: null,
    dieIndex: null,
    dieUsed: false,
  });
  onMuster.walk.trail.push({
    kind: TRAIL.JUMP,
    text: "Alistar 3",
    page: "AR",
    node: "jMuster3",
  });
  onMuster.walk.page = "MU";
  onMuster.walk.node = "start3";
  const offArmy = JSON.parse(OLD_ARMY_WALK);
  offArmy.walk.page = "M5";
  offArmy.walk.node = "p5";
  offArmy.walk.stack = [];
  ok(
    engine.migrate(onMuster).walk.armyStart === "Ejército" &&
      engine.migrate(offArmy).walk.armyStart === null,
    "a walk on the Muster page that returns to the Army page takes its Army start point; one that does not, none",
  );
}
// test/fixtures/army-move.json is the same walk saved at the Army page's "Move" action (No to both
// "adjacent to threat" questions, Yes to the rest), whose prompt was drawn without the second-move flags.
function oldArmyMovePromptGetsBothMoves() {
  const state = engine.migrate(
    JSON.parse(
      readFileSync(
        new URL("./fixtures/army-move.json", import.meta.url),
        "utf8",
      ),
    ),
  );
  ok(
    state.walk.prompt.type === PROMPT.ACTION &&
      state.walk.prompt.armyMove === true &&
      !state.walk.prompt.moveOrAttack,
    "the saved Move prompt takes the flags that ask about the second Army move",
  );
  const first = answerWithoutThrowing(state, "done");
  ok(
    first && state.walk.armyMoves === 1 && !state.walk.done,
    "its first move walks the Army page again for the second",
  );
  if (first && !state.walk.done) {
    toArmyMove(state);
    engine.answer(state, "done");
  }
  ok(
    state.walk.done && state.dice.pool[0].status === DIE_STATE.USED,
    "the second move ends the walk with the Army die spent",
  );
}
// The walk of a current game at the point the fixture was saved, for the fields a migrated walk must have.
function currentArmyWalk() {
  const state = phase5State(
    { dice: true, cards: false, tracker: true, wome: false },
    STRATEGY.MILITARY,
  );
  state.dice.pool = [die("Army")];
  engine.startPhase(state, PHASE.P5);
  for (let guard = 0; guard < 20 && state.walk.page !== "AR"; guard++)
    engine.answer(
      state,
      /^Sombra \*bajo amenaza|^Un movimiento puede crear/.test(
        state.walk.prompt.text,
      ),
    );
  return state.walk;
}
// A field added to the walk or its stack frames without a migrate default fails here.
function migratedWalkHasEveryField() {
  const fresh = currentArmyWalk();
  const migrated = engine.migrate(JSON.parse(OLD_ARMY_WALK)).walk;
  const missing = (current, old) =>
    Object.keys(current).filter((key) => !(key in old));
  const walkGaps = missing(fresh, migrated);
  const frameGaps =
    fresh.page === "AR" && fresh.stack.length
      ? missing(fresh.stack[0], migrated.stack[0])
      : ["(no fresh frame)"];
  ok(
    walkGaps.length === 0 && frameGaps.length === 0,
    "the migrated older walk and its frame have every field a current one has" +
      (walkGaps.length + frameGaps.length
        ? " (missing: " + [...walkGaps, ...frameGaps].join(", ") + ")"
        : ""),
  );
}
// Every grey box that enters the Army page, as its trail entry reads, gives a migrated walk that box's start point.
function migratedArmyStartForEveryArmyJump() {
  const wrong = [];
  let boxes = 0;
  for (const [pageKey, page] of Object.entries(FLOW))
    for (const [nodeId, node] of Object.entries(page.nodes)) {
      if (NODE.kind(node) !== fakeWindow.OJO_NODE_KIND.JUMP) continue;
      const spec = engine.jumpSpec(NODE.text(node));
      if (spec?.page !== "AR") continue;
      boxes++;
      const save = JSON.parse(OLD_ARMY_WALK);
      save.walk.trail = [
        save.walk.trail[0],
        {
          kind: TRAIL.JUMP,
          text: engine.normalizeText(NODE.text(node)),
          page: pageKey,
          node: nodeId,
        },
      ];
      if (engine.migrate(save).walk.armyStart !== spec.start)
        wrong.push(pageKey + "." + nodeId);
    }
  ok(
    boxes > 0 && wrong.length === 0,
    "every Army jump's trail text migrates to its start point (" +
      boxes +
      " boxes" +
      (wrong.length ? "; wrong: " + wrong.join(", ") : "") +
      ")",
  );
}
// Draft flowchart: "Use Muster die set aside for minion" now comes before "Discard unplayable die". When Muster 2
// finds nothing for the die brought back, that die is spent (rule 34); "Discard unplayable die" does not pick another.
function reservedDieSpentBeforeDiscardingAnother() {
  // "Discard unplayable die" picks at random, so a wrong pick shows only in some walks: run enough of them
  let wrong = 0;
  for (let trial = 0; trial < RANDOM_PICK_TRIALS; trial++) {
    const state = phase5State(
      { dice: true, cards: false, tracker: true, wome: false },
      STRATEGY.MILITARY,
    );
    state.board.nations.isengard = 0;
    state.dice.pool = [die("Muster", DIE_STATE.RESERVED), die("Character")];
    state.minionReserved = true;
    engine.startPhase(state, PHASE.P5);
    driveWalk(state, [[/^Pasar/, "no"], byType(PROMPT.ACTION, "no")]);
    if (
      state.dice.pool[0].status !== DIE_STATE.USED ||
      state.dice.pool[1].status !== DIE_STATE.AVAIL ||
      state.minionReserved
    )
      wrong++;
  }
  ok(
    wrong === 0,
    "the set-aside Muster die is spent and the Character die is left, in every walk (" +
      wrong +
      " of " +
      RANDOM_PICK_TRIALS +
      " wrong)",
  );
}
// Dice off: the set-aside Muster die that finds no action in Muster 2 is spent too, so the walk is an action.
function reservedDieSpentWithDiceOff() {
  const state = phase5State(
    { dice: false, cards: false, tracker: true, wome: false },
    STRATEGY.MILITARY,
  );
  state.board.nations.isengard = 0;
  state.minionReserved = true;
  engine.startPhase(state, PHASE.P5);
  driveWalk(state, [[/^Pasar/, "no"], byType(PROMPT.ACTION, "no")]);
  ok(
    state.walk.result === WALK_RESULT.ACTION &&
      /aparta el dado de Alistar que había reservado para un Servidor/.test(
        lastLogText(state),
      ) &&
      state.log.some(
        (entry) =>
          entry.text ===
          "El Ojo usó un dado de Alistar — reservado para un Servidor, ninguna acción posible.",
      ),
    "the set-aside Muster die with no action is spent, and the walk is the bot's action",
  );
}
// The army value calculator counts a Captain of the West once: he adds a combat die, not a point of his own.
function captainOfTheWestCountsOnce() {
  const inputs = (extra) => ({
    reg: 3,
    elite: 0,
    lead: 1,
    cotw: 0,
    fort: false,
    strong: false,
    sortie: false,
    ...extra,
  });
  ok(
    fakeWindow.armyValue(inputs({})).value === 7 &&
      fakeWindow.armyValue(inputs({ cotw: 1 })).value === 8 &&
      fakeWindow.armyValue(inputs({ reg: 5, lead: 0, cotw: 1 })).value === 10,
    "3 Regulars and 1 Leadership: 7, 8 with a Captain; 5 Regulars and a Captain: 10 (combat dice capped at 5)",
  );
}
// The calculator says how the level counts a Shadow Army, and nothing at Normal, where Queller Bot's values stand.
function calculatorTellsTheLevel() {
  const { LEVEL } = engine;
  const note = (level) => {
    const state = engine.newState({ dice: true, cards: true, tracker: true });
    state.settings.level = level;
    return fakeWindow.levelAdjustment(7, state);
  };
  ok(
    note(LEVEL.NORMAL) === "" &&
      note(LEVEL.EASY).includes("cuéntalo como 4") &&
      note(LEVEL.HARD).includes("cuéntalo como 8"),
    "the calculator adds the level's boldness, and leaves Normal as it is",
  );
}
// Rules 43 and 46: a ring use stands only when the die it made is spent. Here the threat column's Character attack is
// not possible, so that ring comes back, and the Army attack's ring is the one used.
function ringReturnedWhenItsStepIsNotPossible() {
  const ringState = (dice) => {
    const state = phase5State({
      dice: true,
      cards: false,
      tracker: false,
      wome: false,
    });
    state.board.rings = 1;
    state.dice.pool = dice.map((face) => die(face));
    engine.startPhase(state, PHASE.P5);
    return state;
  };
  const attacked = ringState(["Event", "Event"]);
  driveWalk(attacked, [
    [/^Sombra \*bajo amenaza\*/, true],
    [/^Ejército \*móvil\* \*adyacente\* a la \*amenaza\*$/, true],
    [/Atacar con un dado de Personaje/, "no"],
    [/Atacar con un dado de Ejército/, "done"],
  ]);
  const faces = attacked.dice.pool.map((pooled) => pooled.face).sort();
  ok(
    attacked.walk.result === WALK_RESULT.ACTION &&
      attacked.board.rings === 0 &&
      attacked.ringUsedThisTurn &&
      faces.join() === "Army,Event" &&
      attacked.walk.trail.some((entry) =>
        /no usado para crear un dado de Personaje/.test(entry.text),
      ),
    "the Character die turns back and the ring makes the Army die instead (" +
      faces.join() +
      ")",
  );
  const nothing = ringState(["Event", "Event"]);
  driveWalk(nothing, [
    [/^Sombra \*bajo amenaza\*/, true],
    [/^Ejército \*móvil\* \*adyacente\* a la \*amenaza\*$/, true],
    [/^Pasar/, "no"],
    byType(PROMPT.ACTION, "no"),
  ]);
  ok(
    nothing.board.rings === 1 &&
      !nothing.ringUsedThisTurn &&
      nothing.dice.pool.every((pooled) => pooled.face === "Event"),
    "when no step is possible the ring is not used and every die keeps its face",
  );
}
// Rule 46: the minion box's ring does not make a Muster die to be set aside, and the Witch-king box's ring is used only
// if he can join or create a mobile Army.
function ringUsedOnlyWhereRule46Allows() {
  const trackedState = (setUp) => {
    const state = phase5State({
      dice: true,
      cards: false,
      tracker: true,
      wome: false,
    });
    state.board.rings = 1;
    state.dice.pool = [die("Event")];
    setUp(state);
    engine.startPhase(state, PHASE.P5);
    return state;
  };
  const minion = trackedState((state) => {
    state.board.nations.isengard = 0;
  });
  driveWalk(minion, [[/dado de Voluntad del Oeste/, true]]);
  ok(
    minion.board.rings === 1 &&
      minion.dice.pool[0].face === "Event" &&
      minion.dice.pool[0].status !== DIE_STATE.RESERVED &&
      minion.walk.trail.some((entry) => /reservaría el dado/.test(entry.text)),
    "no ring when the Muster page would set the die aside",
  );
  const witchKing = trackedState((state) => {
    state.board.chars.witchKing = MINION_STATUS.IN_PLAY;
  });
  driveWalk(witchKing, [
    [/^El Rey Brujo está en juego/, true],
    [/^El Rey Brujo no está en un/, false],
  ]);
  ok(
    witchKing.board.rings === 1 &&
      witchKing.dice.pool[0].face === "Event" &&
      witchKing.walk.trail.some((entry) =>
        /la regla 46 no lo permite/.test(entry.text),
      ),
    "no ring for the Witch-king when he cannot join or create a mobile Army",
  );
}
// Corruption's "Mordor win" box: without the tracker the bold question keeps "Fellowship on the Mordor Track"; with it,
// and the Fellowship not on the Mordor Track, only the target part is asked.
function mordorWinRingPartAsksWholeBoldCondition() {
  const boldPrompt = (tracker) => {
    const state = phase5State({
      dice: false,
      cards: false,
      tracker,
      wome: false,
    });
    engine.startPhase(state, PHASE.P5);
    const seen = driveWalk(state, [
      [/^Ejército \*móvil\* \*adyacente\* a un \*objetivo\*$/, true],
    ]);
    return seen.find((prompt) => /ganaría la partida/.test(prompt.text));
  };
  const untracked = boldPrompt(false);
  ok(
    untracked?.bold &&
      /Comunidad en el Marcador de Mordor/.test(untracked.text) &&
      /ganaría la partida/.test(untracked.text),
    "tracker off: the bold question asks about the Mordor Track and the target's win",
  );
  const tracked = boldPrompt(true);
  ok(
    tracked?.bold && tracked.text === "El *objetivo* ganaría la partida",
    "tracker on, Fellowship not on the Mordor Track: the bold question asks about the target only",
  );
}
// Dice off: a No to "Does the bot have … die?" goes on to offer the ring, and a ring for a step that was not possible
// tells the player to turn the die back.
function diceOffRingOfferedAndTurnedBack() {
  const state = phase5State({
    dice: false,
    cards: false,
    tracker: true,
    wome: false,
  });
  state.board.rings = 1;
  engine.startPhase(state, PHASE.P5);
  const seen = driveWalk(state, [
    [/^Sombra \*bajo amenaza\*/, true],
    [/^Ejército \*móvil\* \*adyacente\* a la \*amenaza\*$/, true],
    [/^¿Tiene el Ojo/, false],
    byType(PROMPT.RING, true),
    [/Atacar con un dado de Personaje/, "no"],
    [/Atacar con un dado de Ejército/, "done"],
  ]);
  const ringAsks = seen.filter((prompt) => prompt?.type === PROMPT.RING).length;
  ok(
    ringAsks === 2 &&
      state.board.rings === 0 &&
      state.log.some((line) => /devuelv[ae]s? el dado/.test(line.text)),
    "the ring is offered at the first die question, and turned back when the Character attack was not possible",
  );
}
// Rules 43 and 46, review cases: a ring die spent at an "End action" box keeps the ring used; a die a page found nothing
// for is given back even with dice rolled; the attack box asks rule 46's question before a Character die; and a die
// that has been used never turns back.
function ringSettledWhereTheDieGoes() {
  const ringState = (strategy, faces) => {
    const state = phase5State(
      { dice: true, cards: false, tracker: false, wome: false },
      strategy,
    );
    state.board.rings = 1;
    state.dice.pool = faces.map((face) => die(face));
    engine.startPhase(state, PHASE.P5);
    return state;
  };
  const witchKing = ringState(STRATEGY.CORRUPTION, ["Event", "Event"]);
  driveWalk(witchKing, [
    [/^El Rey Brujo está en juego/, true],
    [/^Nazgûl o Rey Brujo en juego$/, true],
    [/^El Rey Brujo no está en un/, true],
    [/^Se ha reclutado al Rey Brujo$/, true],
  ]);
  ok(
    witchKing.walk.result === WALK_RESULT.ACTION &&
      witchKing.board.rings === 0 &&
      witchKing.ringUsedThisTurn &&
      !witchKing.walk.trail.some((entry) => /no usado/.test(entry.text)),
    "the ring that made the Witch-king's Character die stands after “End action”",
  );
  const nothing = ringState(STRATEGY.CORRUPTION, ["Muster", "Muster"]);
  driveWalk(nothing, [
    [/^Cartas de Personaje > 0 y se cumple ALGUNA condición:/, true],
    [/^Pasar/, "no"],
    byType(PROMPT.ACTION, "no"),
  ]);
  // each ring die comes back before the walk leaves the bold box's steps (the walk later goes on to the rule 44 Elven
  // Ring search, which may use the ring again)
  const trailIndex = (pattern) =>
    nothing.walk.trail.findIndex((entry) => pattern.test(entry.text));
  const nextBox = trailIndex(
    /^La Comunidad está en una región sin Nazgûl a la que pueden mover/,
  );
  ok(
    trailIndex(/^Anillo Élfico no usado para crear un dado de Personaje/) >
      -1 &&
      trailIndex(/^Anillo Élfico no usado para crear un dado de Evento/) > -1 &&
      trailIndex(/^Anillo Élfico no usado para crear un dado de Evento/) <
        nextBox,
    "the Character die and then the Event die a page found nothing for are given back",
  );
  const attack = (hasNazgul) => {
    const state = ringState(STRATEGY.MILITARY, ["Event", "Event"]);
    const seen = driveWalk(state, [
      [
        /^Ejército \*móvil\* \*adyacente\* a un \*objetivo\* o a un Ejército/,
        true,
      ],
      [/^Se cumple ALGUNA condición:/, true],
      [/Contiene .*un Nazgûl o un Servidor/, hasNazgul],
      [/puede mover o atacar hacia su \*objetivo\* más cercano/, true],
      [/^Mover\/Atacar$/, "done"],
    ]);
    return { state, seen };
  };
  const withNazgul = attack(true),
    withoutNazgul = attack(false);
  const facesUsed = (state) =>
    state.dice.pool
      .filter((pooled) => pooled.status === DIE_STATE.USED)
      .map((pooled) => pooled.face);
  ok(
    withNazgul.seen.some((prompt) =>
      /Nazgûl o un Servidor/.test(prompt?.text || ""),
    ) &&
      facesUsed(withNazgul.state).join() === "Character" &&
      facesUsed(withoutNazgul.state).join() === "Army",
    "the attack box's ring makes a Character die only for an Army with a Nazgûl or a minion, otherwise an Army die",
  );
  // after Yes, the Character page finds nothing: rule 46 gives this Army a Character die, never an Army die
  const yesThenNothing = ringState(STRATEGY.MILITARY, ["Event", "Event"]);
  driveWalk(yesThenNothing, [
    [
      /^Ejército \*móvil\* \*adyacente\* a un \*objetivo\* o a un Ejército/,
      true,
    ],
    [/^Se cumple ALGUNA condición:/, true],
    [/Contiene .*un Nazgûl o un Servidor/, true],
    [/^Pasar/, "no"],
    byType(PROMPT.ACTION, "no"),
  ]);
  ok(
    !yesThenNothing.walk.trail.some((entry) =>
      /dado cambiado a Ejército/.test(entry.text),
    ),
    "after Yes, no ring makes an Army die for the Army 4 step",
  );
  const threatOnly = ringState(STRATEGY.CORRUPTION, ["Event", "Event"]);
  driveWalk(threatOnly, [
    [/^Sombra \*bajo amenaza\*/, true],
    [/^La \*amenaza\* asedia/, true],
    [/^Pasar/, "no"],
    byType(PROMPT.ACTION, "no"),
  ]);
  ok(
    !threatOnly.walk.trail.some(
      (entry) =>
        entry.kind === TRAIL.JUMP && /Personaje 3/.test(entry.text || ""),
    ),
    "the threat box's ring makes no die for “Character 3 / Muster Witch-king”, a step rule 46 does not list",
  );
  // the ring's Character die for "Move using Character die" is given back before the "Army" jump records the walk's
  // die, so the return from the Army page does not bring that die back as a Character die
  const givenBack = ringState(STRATEGY.CORRUPTION, ["Event", "Army"]);
  driveWalk(givenBack, [
    [/^Sombra \*bajo amenaza\*/, true],
    [/^Un movimiento puede aumentar el \*valor\*/, true],
    [/^Mover con un dado de Personaje$/, "no"],
    [/^La \*amenaza\* asedia/, true],
    [/^Pasar/, "no"],
    byType(PROMPT.ACTION, "no"),
  ]);
  ok(
    !givenBack.walk.trail.some(
      (entry) =>
        entry.kind === TRAIL.JUMP && /Personaje 3/.test(entry.text || ""),
    ),
    "a ring die given back does not come back with the return from the next page",
  );
  const marked = ringState(STRATEGY.CORRUPTION, ["Event", "Event"]);
  for (
    let guard = 0;
    guard < 10 && marked.walk.prompt?.type !== PROMPT.ACTION;
    guard++
  )
    engine.answer(marked, true);
  const ringDie = marked.dice.pool.find(
    (pooled) => pooled.face === "Character",
  );
  ringDie.status = DIE_STATE.USED;
  engine.abandonWalk(marked);
  ok(
    ringDie.face === "Character" && marked.board.rings === 0,
    "a ring die the player marked used does not turn back when the walk is dropped",
  );
}
// Rules 43 and 46, round 4: a ring die still held when the walk reaches the next bold box turns back there, so that box
// arms its own ring; and with dice off, a No to the ring offer for one of rule 46's two dice leaves the other.
function ringSettledAtTheNextBoldBox() {
  const held = phase5State(
    { dice: true, cards: false, tracker: false, wome: false },
    STRATEGY.MILITARY,
  );
  held.board.rings = 1;
  held.dice.pool = ["Muster", "Muster", "Muster"].map((face) => die(face));
  engine.startPhase(held, PHASE.P5);
  const seen = driveWalk(held, [
    [/^Cartas de Personaje > 0 y se cumple ALGUNA condición:/, true],
    [/^Tiene una carta de Personaje que usa el término/, true],
    [/^Jugar la carta con/, "no"],
    [
      /^Ejército \*móvil\* \*adyacente\* a un \*objetivo\* o a un Ejército/,
      true,
    ],
    [/^Se cumple ALGUNA condición:/, true],
    [/Contiene .*un Nazgûl o un Servidor/, true],
    [/puede mover o atacar hacia su \*objetivo\* más cercano/, true],
    [/^Mover\/Atacar$/, "done"],
  ]);
  const trailIndex = (pattern) =>
    held.walk.trail.findIndex((entry) => pattern.test(entry.text));
  ok(
    trailIndex(/^Anillo Élfico no usado para crear un dado de Evento/) > -1 &&
      trailIndex(/^Anillo Élfico no usado para crear un dado de Evento/) <
        trailIndex(/^Se cumple ALGUNA condición:/) &&
      seen.some((prompt) => /Nazgûl o un Servidor/.test(prompt?.text || "")),
    "the Event die a ring made for “Play card using Event die” turns back at the next bold box, which asks rule 46's question",
  );
  const declined = phase5State(
    { dice: false, cards: false, tracker: true, wome: false },
    STRATEGY.MILITARY,
  );
  declined.board.rings = 1;
  engine.startPhase(declined, PHASE.P5);
  const offers = driveWalk(declined, [
    [
      /^Ejército \*móvil\* \*adyacente\* a un \*objetivo\* o a un Ejército/,
      true,
    ],
    [/^Se cumple ALGUNA condición:/, true],
    [/^¿Tiene el Ojo/, false],
    byType(PROMPT.RING, false),
  ])
    .filter((prompt) => prompt?.type === PROMPT.RING)
    .map((prompt) => prompt.req);
  ok(
    declined.walk.done &&
      offers.includes(DIE_REQUIREMENT.CHARACTER) &&
      offers.includes(DIE_REQUIREMENT.ARMY),
    "dice off: after a No to the ring for a Character die, the attack box offers it for an Army die (" +
      offers.join() +
      ")",
  );
  // the rule 44 walk lets a ring make any die, but not one the player already turned the ring down for
  const search = phase5State(
    { dice: false, cards: false, tracker: false, wome: false },
    STRATEGY.MILITARY,
  );
  search.board.rings = 1;
  engine.startWalk(search, "M5", "Fase 5", { mode: "ringAny" });
  const searchOffers = driveWalk(search, [
    [
      /^Ejército \*móvil\* \*adyacente\* a un \*objetivo\* o a un Ejército/,
      true,
    ],
    [/^Se cumple ALGUNA condición:/, true],
    [/^¿Tiene el Ojo/, false],
    byType(PROMPT.RING, false),
  ])
    .filter((prompt) => prompt?.type === PROMPT.RING)
    .map((prompt) => prompt.req);
  ok(
    search.walk.done &&
      searchOffers.filter((req) => req === DIE_REQUIREMENT.CHARACTER).length ===
        1,
    "dice off, rule 44 walk: a No to the ring for a Character die is not asked again (" +
      searchOffers.join() +
      ")",
  );
}
// Round 6: a ring that changes the very die the walk still held (its step was not possible) does not hand that die back
// as its old type when the page it was changed for returns.
function ringChangedHeldDieIsNotRestored() {
  const state = phase5State(
    { dice: true, cards: false, tracker: false, wome: false },
    STRATEGY.MILITARY,
  );
  state.board.rings = 1;
  state.dice.pool = [die("Character")];
  engine.startPhase(state, PHASE.P5);
  driveWalk(state, [
    [/^Sombra \*bajo amenaza\*/, true],
    [/^Ejército \*móvil\* \*adyacente\* a la \*amenaza\*$/, false],
    [/^Un movimiento puede crear un Ejército \*móvil\*/, true],
    [/^Mover con un dado de Personaje$/, "no"],
    [/^La \*amenaza\* asedia/, true],
    byType(PROMPT.ACTION, "done"),
  ]);
  const pooled = state.dice.pool[0];
  ok(
    state.board.rings === 1 &&
      !state.ringUsedThisTurn &&
      pooled.face === "Character",
    "the ring's Army die turns back to Character, and the ring is not used (rings " +
      state.board.rings +
      ", die " +
      pooled.face +
      "/" +
      pooled.status +
      ")",
  );
  // without a ring, a page that claims the same pool die for another requirement hands it back on return
  const kept = phase5State({
    dice: true,
    cards: false,
    tracker: false,
    wome: false,
  });
  kept.dice.pool = [die("Army/Muster")];
  let heldAtSiege = null;
  engine.startPhase(kept, PHASE.P5);
  driveWalk(kept, [
    [/^Sombra \*bajo amenaza\*/, true],
    [/^Ejército \*móvil\* \*adyacente\* a la \*amenaza\*$/, true],
    [/^Atacar con un dado de Ejército$/, "no"],
    [/es válido para reclutar$/, true],
    [
      /^La \*amenaza\* asedia/,
      () => {
        heldAtSiege = { die: kept.walk.die, dieIndex: kept.walk.dieIndex };
        return false;
      },
    ],
  ]);
  ok(
    heldAtSiege?.die === DIE_REQUIREMENT.ARMY && heldAtSiege.dieIndex === 0,
    "the Army die the walk held is held again after the Muster page returns (" +
      JSON.stringify(heldAtSiege) +
      ")",
  );
}
// A walk saved with revision 2's ring state takes revision 3's.
function ringStateFromRevision2Migrates() {
  const state = phase5State({ dice: true });
  engine.startPhase(state, PHASE.P5);
  const old = JSON.parse(JSON.stringify(state));
  old.walk.flowRev = 2;
  old.walk.ringArmed = true;
  delete old.walk.ringDice;
  delete old.walk.ringPending;
  const walk = engine.migrate(old).walk;
  ok(
    walk.flowRev === engine.FLOW_REV &&
      walk.ringDice === "any" &&
      !("ringArmed" in walk) &&
      walk.ringPending === null,
    "ringArmed becomes ringDice, with no ring use pending",
  );
}
// Rule 31 and the WoME rules: a Wild result on the Faction die recruits, plays or draws for the Factions; it is no Army,
// Muster, Character or Event die.
function wildResultOnlyForFactionSteps() {
  const state = phase5State(
    { dice: true, cards: false, tracker: true, wome: true },
    STRATEGY.MILITARY,
  );
  state.dice.pool = [
    { kind: engine.DIE_KIND.FACTION, face: "Wild", status: DIE_STATE.AVAIL },
  ];
  const actionSteps = [
    DIE_REQUIREMENT.ARMY,
    DIE_REQUIREMENT.MUSTER,
    DIE_REQUIREMENT.CHARACTER,
    DIE_REQUIREMENT.EVENT,
    DIE_REQUIREMENT.CHAR_OR_MUSTER,
  ];
  const factionSteps = [
    DIE_REQUIREMENT.FACTION_RECRUIT,
    DIE_REQUIREMENT.FACTION_PLAY,
    DIE_REQUIREMENT.FACTION_DRAW,
  ];
  ok(
    actionSteps.every((req) => !engine.findDie(state, req)) &&
      factionSteps.every(
        (req) => engine.findDie(state, req) === state.dice.pool[0],
      ),
    "the Faction die's Wild result recruits, plays or draws for the Factions, and serves no Action step",
  );
  const diceOff = phase5State(
    { dice: false, cards: false, tracker: true, wome: true },
    STRATEGY.MILITARY,
  );
  engine.startPhase(diceOff, PHASE.P5);
  const factionQuestions = driveWalk(diceOff, [
    [/^Todas las facciones en juego/, true],
    byType(PROMPT.ACTION, "no"),
  ]).filter(
    (prompt) =>
      prompt?.type === PROMPT.DIE_CHECK && /facción/.test(prompt.text),
  );
  ok(
    factionQuestions.length > 0 &&
      factionQuestions.every((prompt) =>
        /cuenta un resultado Comodín del dado de facción/.test(prompt.text),
      ),
    "dice off: the question for a Faction die says a Wild result counts",
  );
}
// WoME p.8: an Elven Ring cannot change the Faction die, and an Action die cannot act on Faction figures, so a ring
// never makes a die for a Faction step, with dice on or off.
function ringMakesNoFactionDie() {
  const ringSearch = (dice) => {
    const state = phase5State(
      { dice, cards: false, tracker: dice, wome: true },
      STRATEGY.MILITARY,
    );
    state.board.rings = 1;
    if (dice) state.dice.pool = [die("Eye")];
    engine.startWalk(state, "M5", "Fase 5", { mode: "ringAny" });
    return state;
  };
  const factionFaces = new Set([
    "Wild",
    DIE_REQUIREMENT.FACTION_RECRUIT,
    DIE_REQUIREMENT.FACTION_PLAY,
    DIE_REQUIREMENT.FACTION_DRAW,
  ]);
  const diceOn = ringSearch(true);
  driveWalk(diceOn, [byType(PROMPT.ACTION, "no")]);
  ok(
    !diceOn.log.some((entry) => {
      const changed = /Anillo Élfico: [^.]*?dado de \S+ [^.]*?a (\S+)/.exec(
        entry.text,
      );
      return changed && factionFaces.has(changed[1]);
    }),
    "dice on: the rule 44 walk never changes a die for a Faction step",
  );
  const direct = ringSearch(true);
  ok(
    engine.ringChange(direct, DIE_REQUIREMENT.FACTION_RECRUIT) === null &&
      direct.board.rings === 1 &&
      direct.dice.pool[0].face === "Eye",
    "dice on: ringChange makes no Faction die and keeps the ring",
  );
  const diceOff = ringSearch(false);
  const factionOffers = driveWalk(diceOff, [
    byType(PROMPT.ACTION, "no"),
    byType(PROMPT.RING, false),
  ]).filter(
    (prompt) =>
      prompt?.type === PROMPT.RING && engine.isFactionRequirement(prompt.req),
  );
  ok(
    diceOff.walk.done && factionOffers.length === 0,
    "dice off: the rule 44 walk offers no ring for a Faction step",
  );
  // a save from before this fix may hold a ring offer for a Faction step: a Yes to it uses no ring
  const restored = ringSearch(false);
  driveWalk(restored, [
    byType(PROMPT.ACTION, "no"),
    {
      test: (prompt) =>
        prompt.type === PROMPT.DIE_CHECK &&
        prompt.req === DIE_REQUIREMENT.FACTION_PLAY,
      answer: (prompt) => {
        restored.walk.prompt = {
          type: PROMPT.RING,
          req: prompt.req,
          label: prompt.label,
          text: "Usa un Anillo Élfico",
        };
        return true;
      },
    },
  ]);
  ok(
    restored.walk.done &&
      restored.board.rings === 1 &&
      !restored.ringUsedThisTurn &&
      restored.log.some((entry) =>
        /no puede crear un dado de facción/.test(entry.text),
      ),
    "dice off: a Yes to a saved ring offer for a Faction step uses no ring",
  );
}
// Rule 30, Messenger of the Dark Tower: with the Mouth of Sauron in play and no Army or Army/Muster die, a Muster die
// acts as an Army die, once per turn; a step that turns out not possible does not use the ability.
function messengerMusterDieActsAsArmyOncePerTurn() {
  const state = phase5State(
    { dice: true, cards: false, tracker: true, wome: false },
    STRATEGY.MILITARY,
  );
  state.board.chars.mouth = MINION_STATUS.IN_PLAY;
  state.dice.pool = [die("Muster"), die("Muster")];
  const attackThreat = (attack) =>
    driveWalk(state, [
      [/^Sombra \*bajo amenaza\*/, true],
      [/^Ejército \*móvil\* \*adyacente\* a la \*amenaza\*$/, true],
      [/Atacar con un dado de Ejército/, attack],
      [/^Pasar/, "no"],
      byType(PROMPT.ACTION, "no"),
    ]);
  engine.startPhase(state, PHASE.P5);
  const firstTry = attackThreat("no");
  const offeredThenNotPossible =
    firstTry.some((prompt) =>
      /Atacar con un dado de Ejército/.test(prompt?.text || ""),
    ) && !state.messengerUsedThisTurn;
  // the first walk found no action and set a die aside (rule 39); the attack spends exactly one more
  const usedDice = () =>
    state.dice.pool.filter((pooled) => pooled.status === DIE_STATE.USED).length;
  const usedBefore = usedDice();
  engine.startPhase(state, PHASE.P5);
  attackThreat("done");
  const usedOnce = state.messengerUsedThisTurn && usedDice() === usedBefore + 1;
  engine.startPhase(state, PHASE.P5);
  const third = attackThreat("done");
  ok(
    offeredThenNotPossible &&
      usedOnce &&
      !third.some((prompt) =>
        /Atacar con un dado de Ejército/.test(prompt?.text || ""),
      ),
    "a Muster die attacks as an Army die once; Not possible does not use the ability; the second time it is not offered",
  );
  engine.nextTurn(state);
  ok(!state.messengerUsedThisTurn, "the next turn makes it available again");
  // the Army attack claims the Muster die through Messenger and is not possible; the Muster page then spends that die
  // as a Muster die, which uses no Messenger
  const musterAfter = phase5State(
    { dice: true, cards: false, tracker: true, wome: false },
    STRATEGY.MILITARY,
  );
  musterAfter.board.chars.mouth = MINION_STATUS.IN_PLAY;
  musterAfter.dice.pool = [die("Muster")];
  engine.startPhase(musterAfter, PHASE.P5);
  driveWalk(musterAfter, [
    [/^Sombra \*bajo amenaza\*/, true],
    [/^Ejército \*móvil\* \*adyacente\* a la \*amenaza\*$/, true],
    [/^Atacar con un dado de Ejército$/, "no"],
    [/es válido para reclutar$/, true],
    [/puede reclutar$/, true],
    byType(PROMPT.ACTION, "done"),
  ]);
  ok(
    musterAfter.dice.pool[0].status === DIE_STATE.USED &&
      !musterAfter.messengerUsedThisTurn,
    "a Muster die given up as an Army die and then spent as a Muster die uses no Messenger",
  );
  // dice off: after a No to the Army die, Messenger is its own question; a Yes and the attack use it for the turn
  const diceOff = phase5State(
    { dice: false, cards: false, tracker: true, wome: false },
    STRATEGY.MILITARY,
  );
  diceOff.board.chars.mouth = MINION_STATUS.IN_PLAY;
  const messengerAsks = (attack) => {
    engine.startPhase(diceOff, PHASE.P5);
    return driveWalk(diceOff, [
      [/^Sombra \*bajo amenaza\*/, true],
      [/^Ejército \*móvil\* \*adyacente\* a la \*amenaza\*$/, true],
      [
        /^¿Tiene el Ojo un dado de Alistar para usarlo como dado de Ejército/,
        true,
      ],
      [/^¿Tiene el Ojo/, false],
      [/^Atacar con un dado de Ejército$/, attack],
      [/^Pasar/, "no"],
      byType(PROMPT.ACTION, "no"),
    ]).filter((prompt) => prompt?.messenger).length;
  };
  const firstAsks = messengerAsks("done");
  const usedOff = diceOff.messengerUsedThisTurn;
  const secondAsks = messengerAsks("done");
  ok(
    firstAsks === 1 && usedOff && secondAsks === 0,
    "dice off: the Messenger question comes after a No to the Army die, and once used it is not asked again that turn",
  );
}
// Rule 9: an Army die moves two different Armies. After the first move the Army page is walked again from the same start
// point; the die is spent after the second move, or when the second walk finds none. An attack uses the whole die, and a
// Character die makes one move.
function armyDieMovesTwoArmies() {
  const armyWalk = (face, req, rules, start = "Ejército 4") => {
    const state = phase5State(
      { dice: true, cards: false, tracker: false, wome: false },
      STRATEGY.MILITARY,
    );
    state.dice.pool = [die(face)];
    engine.startWalk(state, "AR", start, { die: req, dieIndex: 0 });
    const seen = driveWalk(state, rules);
    const moveAsks = seen.filter((prompt) => prompt?.text === "Mover/Atacar");
    return { state, moveAsks };
  };
  const toMove = [
    /puede mover o atacar hacia su \*objetivo\* más cercano/,
    true,
  ];
  const twice = armyWalk("Army", DIE_REQUIREMENT.ARMY, [
    toMove,
    [/^Mover\/Atacar$/, "done"],
  ]);
  ok(
    twice.moveAsks.length === 2 &&
      twice.moveAsks[0].moveOrAttack &&
      twice.state.dice.pool[0].status === DIE_STATE.USED &&
      twice.state.walk.result === WALK_RESULT.ACTION &&
      twice.state.walk.trail.some((entry) =>
        /Segundo movimiento de Ejército: «Ejército 4»/.test(entry.text),
      ),
    "after the first move the Army page is walked again from “Army 4”; the die is spent after the second",
  );
  const attacked = armyWalk("Army", DIE_REQUIREMENT.ARMY, [
    toMove,
    [/^Mover\/Atacar$/, "attacked"],
  ]);
  ok(
    attacked.moveAsks.length === 1 &&
      attacked.state.dice.pool[0].status === DIE_STATE.USED,
    "an attack uses the whole die",
  );
  let firstWalk = true;
  const noSecond = armyWalk("Army", DIE_REQUIREMENT.ARMY, [
    {
      test: (prompt) =>
        /puede mover o atacar hacia su \*objetivo\* más cercano/.test(
          prompt.text,
        ),
      answer: () => {
        const answer = firstWalk;
        firstWalk = false;
        return answer;
      },
    },
    [/^Mover\/Atacar$/, "done"],
  ]);
  ok(
    noSecond.moveAsks.length === 1 &&
      noSecond.state.dice.pool[0].status === DIE_STATE.USED &&
      noSecond.state.walk.result === WALK_RESULT.ACTION &&
      /No es posible un segundo movimiento de Ejército/.test(
        lastLogText(noSecond.state),
      ),
    "when the second walk finds no move, the die is spent",
  );
  const character = armyWalk("Character", DIE_REQUIREMENT.CHARACTER, [
    toMove,
    [/^Mover\/Atacar$/, "done"],
  ]);
  ok(
    character.moveAsks.length === 1 && !character.moveAsks[0].moveOrAttack,
    "a Character die makes one move",
  );
  const second = armyWalk("Army", DIE_REQUIREMENT.ARMY, [
    toMove,
    [/^Mover\/Atacar$/, "done"],
  ]);
  ok(
    second.moveAsks.length === 2 &&
      second.moveAsks[0].armyMove &&
      !second.moveAsks[1].armyMove &&
      !second.moveAsks[1].moveOrAttack &&
      second.state.log.some((entry) =>
        /^El Ojo: Mover\/Atacar \(primer movimiento de Ejército\)\.$/.test(
          entry.text,
        ),
      ),
    "the second move offers neither another first move nor an attack, and the log names the first move",
  );
  const both = armyWalk("Army", DIE_REQUIREMENT.ARMY, [
    toMove,
    [/^Mover\/Atacar$/, "movedBoth"],
  ]);
  ok(
    both.moveAsks.length === 1 &&
      both.state.dice.pool[0].status === DIE_STATE.USED &&
      both.state.walk.result === WALK_RESULT.ACTION &&
      both.state.walk.trail.some(
        (entry) => entry.answer === "movió dos Ejércitos",
      ),
    "“Moved two Armies” uses the die without a second walk",
  );
  // the first walk moves; the second finds a threat with an adjacent mobile Army, and skips the attack
  let walkNumber = 0;
  const secondWalkActions = [];
  const noAttack = armyWalk(
    "Army",
    DIE_REQUIREMENT.ARMY,
    [
      {
        test: (prompt) => /^Existe una \*amenaza\*$/.test(prompt.text),
        answer: () => ++walkNumber > 1,
      },
      [/^Ejército \*móvil\* \*adyacente\* a la \*amenaza\*$/, true],
      {
        test: (prompt) => prompt.type === PROMPT.ACTION,
        answer: (prompt) => {
          if (walkNumber > 1) secondWalkActions.push(prompt.text);
          return walkNumber > 1 ? "no" : "done";
        },
      },
      toMove,
    ],
    "Ejército",
  );
  ok(
    walkNumber === 2 &&
      !secondWalkActions.includes("Atacar") &&
      noAttack.state.walk.trail.some(
        (entry) =>
          entry.kind === TRAIL.SKIP &&
          entry.text === "Atacar" &&
          /regla 9/.test(entry.why || ""),
      ),
    "on the second walk an Attack box is skipped: the die's second use is a move (" +
      secondWalkActions.join() +
      ")",
  );
  // after the first move the die has acted, so it cannot pay to remove a Free Peoples card (rule 19)
  const moved = phase5State(
    { dice: true, cards: false, tracker: false, wome: false },
    STRATEGY.MILITARY,
  );
  moved.dice.pool = [die("Army")];
  engine.startWalk(moved, "AR", "Ejército 4", {
    die: DIE_REQUIREMENT.ARMY,
    dieIndex: 0,
  });
  for (let guard = 0; guard < 20 && !moved.walk.armyMoves; guard++)
    engine.answer(
      moved,
      moved.walk.prompt.type === PROMPT.YES_NO ? true : "done",
    );

  ok(
    moved.walk.armyMoves === 1 && moved.walk.dieUsed === true,
    "the first Army move marks the die used, so a blocked second move cannot pay with it",
  );
}
// Rule 11: with no Army or Army/Muster die, the move towards an exposed target uses a Character die when the Army
// that moves contains a Nazgûl or a minion.
function exposedMoveFallsBackToCharacterDie() {
  const exposedWalk = (
    hasNazgul,
    settings = { dice: true },
    setUp = () => {},
  ) => {
    const state = phase5State(
      { cards: false, tracker: false, wome: false, ...settings },
      STRATEGY.MILITARY,
    );
    state.dice.pool = [die("Character")];
    setUp(state);
    engine.startPhase(state, PHASE.P5);
    const seen = driveWalk(
      state,
      [
        [/^Sombra \*bajo amenaza\*/, true],
        [/^Puede mover hacia un \*expuesto\*$/, true],
        [/Contiene .*un Nazgûl o un Servidor/, hasNazgul],
        // the threat moves are not for the Character die: this Yes must never be asked
        [/^Existe una \*amenaza\*$/, true],
        [/^Existe un \*objetivo\* \*expuesto\*$/, true],
        [/^¿Tiene el Ojo un dado de Ejército/, false],
        [/^¿Tiene el Ojo un dado de Personaje/, true],
        [/^Mover el Ejército más cercano hacia/, "done"],
        [/^Pasar/, "no"],
        byType(PROMPT.ACTION, "no"),
        ...answerNo(
          /^Ejército \*móvil\* \*adyacente\* a /,
          /^Ejército \*móvil\* con Liderazgo/,
          /^La ruta de un Ejército \*móvil\* a su \*objetivo\* más cercano/,
          /^Cartas de Estrategia de Alistar \*jugables\*/,
          /^La \*amenaza\* asedia/,
          /^Ejército \*agresivo\* contra/,
          /^Cartas de Personaje > 0 y se cumple ALGUNA condición/,
          /^Se cumplen las condiciones para reclutar un Servidor/,
          /^Tiene una carta \*preferida\* \*jugable\*/,
          /^Un movimiento puede crear un Ejército \*móvil\*/,
          /^Un movimiento puede aumentar el \*valor\*/,
          /^Nazgûl o Rey Brujo en juego/,
          /^Los Hombres del Sur y Hombres del Este no están En Guerra/,
          /^El Baluarte \*bajo amenaza\* es válido/,
          /^Se usa un dado de Personaje y tiene una carta de Personaje \*jugable\*/,
          /^El Rey Brujo está en juego y no está en un/,
        ),
      ],
      { strict: true },
    );
    return { state, seen };
  };
  const characterJump = (state) =>
    state.walk.trail.some(
      (entry) =>
        entry.kind === TRAIL.JUMP &&
        entry.text === "Ejército" &&
        entry.die === "Personaje",
    );
  const yes = exposedWalk(true);
  ok(
    yes.seen.some((prompt) =>
      /^Mover el Ejército más cercano hacia/.test(prompt?.text || ""),
    ) &&
      yes.state.dice.pool[0].status === DIE_STATE.USED &&
      yes.state.walk.result === WALK_RESULT.ACTION &&
      !yes.seen.some((prompt) =>
        /^Existe una \*amenaza\*$/.test(prompt?.text),
      ) &&
      yes.state.walk.trail.some(
        (entry) =>
          /^Existe una \*amenaza\*$/.test(entry.text) &&
          entry.answer === "No" &&
          /regla 11/.test(entry.why || ""),
      ),
    "with a Nazgûl or minion in the Army, the Character die makes the move towards exposed and none of the threat moves",
  );
  const no = exposedWalk(false);
  ok(
    !no.seen.some((prompt) =>
      /^Mover el Ejército más cercano hacia/.test(prompt?.text || ""),
    ) && !characterJump(no.state),
    "without one, the Character die is not taken for the move",
  );
  const diceOff = exposedWalk(true, { dice: false });
  ok(
    diceOff.seen.some((prompt) =>
      /^Mover el Ejército más cercano hacia/.test(prompt?.text || ""),
    ) &&
      characterJump(diceOff.state) &&
      diceOff.seen.some((prompt) =>
        /^¿Tiene el Ojo un dado de Personaje/.test(prompt?.text || ""),
      ),
    "dice off: after No to the Army die, the same question claims a Character die for the move",
  );
  const noNazgul = exposedWalk(true, { dice: true, tracker: true }, (state) => {
    state.board.nazgul = 0;
    for (const minion of ["witchKing", "mouth", "saruman"])
      state.board.chars[minion] = MINION_STATUS.AVAILABLE;
  });
  ok(
    !noNazgul.seen.some((prompt) =>
      /Contiene .*un Nazgûl o un Servidor/.test(prompt?.text || ""),
    ) && !characterJump(noNazgul.state),
    "with the tracker showing no Nazgûl and no minion in play, the question is not asked",
  );
}
// "Phase 5 (use an Elven Ring …)" restarts the walk from its entry, which comes from the saved game: an entry whose
// start point is not on the page skips the jump with a reason instead of throwing at every answer.
function ringJumpSkipsAStartPointThatIsGone() {
  const walkToTheRingJump = (start) => {
    const state = phase5State({
      dice: true,
      cards: false,
      tracker: false,
      wome: false,
    });
    state.dice.pool = [die("Event"), die("Muster")];
    state.board.rings = 1;
    engine.startPhase(state, PHASE.P5);
    state.walk.entry.start = start;
    let error = null;
    try {
      driveWalk(state, [
        [/^Pasar/, "no"],
        byType(PROMPT.ACTION, "no"),
        byType(PROMPT.STEP, "no"),
      ]);
    } catch (thrown) {
      error = thrown;
    }
    const ringJump = state.walk.trail.find((entry) =>
      /us(a|ar) un Anillo Élfico/.test(entry.text || ""),
    );
    return { state, error, ringJump };
  };
  const kept = walkToTheRingJump("Fase 5");
  const gone = walkToTheRingJump("Fase 9");
  ok(
    kept.state.walk.mode === "ringAny" &&
      !gone.error &&
      gone.state.walk.mode !== "ringAny" &&
      gone.state.walk.done &&
      gone.ringJump?.kind === TRAIL.SKIP &&
      /«Fase 9» no está en su página/.test(gone.ringJump.why),
    "the ring jump restarts from a known entry, and skips one whose start point is gone (" +
      (gone.error?.message || gone.ringJump?.why) +
      ")",
  );
}
// A start point that does not exist throws (so act() rolls the action back) and leaves the walk in progress alone,
// instead of logging and letting a battle round's prompt land on the previous walk.
function unknownStartPointThrows() {
  const state = phase5State({
    dice: false,
    cards: false,
    tracker: false,
    wome: false,
  });
  engine.startPhase(state, PHASE.P5);
  const walkBefore = state.walk;
  let error = null;
  try {
    engine.startWalk(state, "AR", "Ejército 9");
  } catch (thrown) {
    error = thrown;
  }
  ok(
    /No hay ningún punto de inicio «Ejército 9»/.test(error?.message) &&
      state.walk === walkBefore &&
      !walkBefore.done,
    "an unknown start point throws and keeps the walk in progress (" +
      error?.message +
      ")",
  );
}
// A walk started from the Jump modal with a die (no pool index) holds a matching pool die and spends it; with no
// matching die it holds none.
function jumpModalDieComesFromThePool() {
  const withDie = phase5State(
    { dice: true, cards: false, tracker: false, wome: false },
    STRATEGY.MILITARY,
  );
  withDie.dice.pool = [die("Event"), die("Army/Muster")];
  engine.startWalk(withDie, "AR", "Ejército", { die: DIE_REQUIREMENT.ARMY });
  const heldIndex = withDie.walk.dieIndex;
  driveWalk(withDie, [
    [/puede mover o atacar hacia su \*objetivo\* más cercano/, true],
  ]);
  ok(
    heldIndex === 1 &&
      withDie.walk.result === WALK_RESULT.ACTION &&
      withDie.dice.pool[1].status === DIE_STATE.USED &&
      withDie.dice.pool[0].status === DIE_STATE.AVAIL,
    "the Army die picked in the Jump modal is the pool's Army/Muster die, and the action spends it (" +
      withDie.dice.pool[1].status +
      ")",
  );
  const noMatch = phase5State(
    { dice: true, cards: false, tracker: false, wome: false },
    STRATEGY.MILITARY,
  );
  noMatch.dice.pool = [die("Event")];
  engine.startWalk(noMatch, "AR", "Ejército", { die: DIE_REQUIREMENT.ARMY });
  ok(
    noMatch.walk.die === null &&
      noMatch.walk.dieIndex === null &&
      noMatch.log.some((entry) =>
        /ningún dado de Ejército en la reserva: el recorrido empieza sin él/.test(
          entry.text,
        ),
      ),
    "with no matching die in the pool the walk starts without one, and the log says so",
  );
}
// A walk started from the Jump modal holds no die: "Using a Character die and …" asks only about the die and checks the
// cards from the hand, and "Muster 3" claims a Muster die from the pool instead of carrying a die it does not hold.
function walkWithoutADie() {
  const event = phase5State(
    { dice: true, cards: true, tracker: false, wome: false },
    STRATEGY.MILITARY,
  );
  engine.startWalk(event, "EV", "Evento", {});
  const asked = driveWalk(
    event,
    [
      [/^El Ojo usa un dado de Personaje$/, true],
      ...answerNo(/^Se usa un dado de Evento/),
    ],
    { strict: true },
  ).map((prompt) => prompt?.text || "");
  ok(
    asked.includes("El Ojo usa un dado de Personaje") &&
      !asked.some((text) =>
        /tiene una carta de Personaje \*jugable\*/.test(text),
      ) &&
      event.walk.trail.some(
        (entry) =>
          /^Se usa un dado de Personaje y tiene/.test(entry.text) &&
          entry.answer === "No",
      ),
    "the Event page asks only whether the bot uses a Character die, and answers the card part from the empty hand",
  );
  const army = phase5State(
    { dice: true, cards: false, tracker: false, wome: false },
    STRATEGY.MILITARY,
  );
  army.dice.pool = [die("Muster")];
  engine.startWalk(army, "AR", "Ejército", {});
  driveWalk(
    army,
    [
      [/^Se usa un dado de Alistar\/Ejército$/, true],
      [/^La Sombra puede reclutar$/, true],
      ...answerNo(
        /^Existe un \*objetivo\* \*expuesto\*/,
        /^Ejército \*móvil\* \*adyacente\* a un \*objetivo\*/,
        /^Un Ejército \*móvil\* puede mover o atacar hacia su \*objetivo\* más cercano/,
        /^Existe una \*amenaza\*/,
        /^Puede crear un \*objetivo\* \*expuesto\*/,
        /^Un Ejército puede entrar en la región de la Comunidad/,
        /^Un Ejército puede entrar en un Asentamiento de los Pueblos Libres/,
        /^Comunidad \*adyacente\* a un Asentamiento de la Sombra/,
        /^Menos de seis Nazgûl en juego/,
        /^Puede reclutar en una región que contiene un Ejército de la Sombra/,
        /^Dos Ejércitos de la Sombra pueden unirse/,
        /^Tiene una carta de Alistar \*jugable\*/,
      ),
      [/^Alistar$/, "done"],
      byType(PROMPT.PRIORITY, "ok"),
    ],
    { strict: true },
  );
  ok(
    army.walk.result === WALK_RESULT.ACTION &&
      army.dice.pool[0].status === DIE_STATE.USED,
    "“Muster 3” with no die held claims and spends the pool's Muster die (" +
      army.dice.pool[0].status +
      ")",
  );
}
// The scenarios, with the section of the change log each one guards.
// ---- Legality: what the rulebook allows, whatever the flowchart says (rule 1).
const cardOfType = (state, type) =>
  [
    ...state.cards.decks[engine.DECK.STRATEGY],
    ...state.cards.decks[engine.DECK.CHARACTER],
  ].find((id) => engine.cardById[id].type === type && !engine.cardById[id].pre);
// Walk the Event page with one die and these cards in hand; every card is playable but for the die.
function walkEventPage(face, types, strategy) {
  const state = phase5State(
    { dice: true, cards: true, tracker: true, wome: false },
    strategy,
  );
  state.cards.hand = types.map((type) => cardOfType(state, type));
  state.dice.pool = [die(face)];
  engine.startWalk(state, "EV", "Evento", { die: face, dieIndex: 0 });
  return driveWalk(state, [byType(PROMPT.CONFIRM, true)]);
}
const cardPlayed = (seen) =>
  engine.cardById[
    seen.find((prompt) => prompt?.type === PROMPT.PLAY_CARD)?.card
  ]?.type;
function aCardNeedsADieThatPlaysIt() {
  ok(
    cardPlayed(
      walkEventPage("Character", ["Army", "Character"], STRATEGY.MILITARY),
    ) === "Character",
    "a Character die plays the Character card, not the preferred Army card",
  );
  ok(
    cardPlayed(
      walkEventPage("Character", ["Army", "Muster"], STRATEGY.MILITARY),
    ) === undefined,
    "a Character die plays none of two Strategy cards",
  );
  ok(
    cardPlayed(walkEventPage("Event", ["Army"], STRATEGY.MILITARY)) === "Army",
    "an Event die plays any card",
  );
  const plays = (face, type, deck = "S") =>
    engine.facePlaysCard(face, { type, deck });
  ok(
    plays("Army/Muster", "Army") &&
      plays("Army/Muster", "Muster") &&
      !plays("Army/Muster", "Character") &&
      !plays("Army", "Muster") &&
      plays("Wild", "Army", "F") &&
      !plays("Wild", "Army") &&
      !plays("Eye", "Army"),
    "each die face plays the cards the rulebook gives it",
  );
}
// "Not playable" said about one die, or before a battle, must not last for the rest of the turn.
function cardChecksLastOneAction() {
  const state = phase5State(
    { dice: true, cards: true, tracker: true, wome: false },
    STRATEGY.CORRUPTION,
  );
  const card = cardOfType(state, "Character");
  state.cards.hand = [card];
  state.dice.pool = [die("Event"), die("Event")];
  state.playable = { [card]: false };
  state.situational = { nazNearFP: false };
  engine.startPhase(state, PHASE.P5);
  ok(
    state.playable[card] !== false && state.situational.nazNearFP === undefined,
    "The bot's next action asks about its cards again",
  );
}
function huntMaximumWithDiceOff() {
  const huntText = (tracker, companions) => {
    const state = engine.newState({
      dice: false,
      cards: false,
      tracker,
      wome: false,
    });
    state.turn = 2;
    state.strategy = STRATEGY.MILITARY;
    state.board.fs.companions = companions;
    engine.startWalk(state, "M14", "Fase 3");
    Object.assign(state.walk, { node: "hunt2", prompt: null });
    engine.run(state);
    return state.walk.prompt;
  };
  ok(
    /^Asigna 1 dado a la Casilla/.test(huntText(true, 0).text) &&
      /regla 41/.test(huntText(true, 0).text),
    "dice off, no Companions left: the app asks for 1 Hunt die, not 2",
  );
  ok(
    /^Asigna 2 dados a la Casilla de Búsqueda\.$/.test(huntText(true, 4).text),
    "dice off, 4 Companions: 2 Hunt dice",
  );
  const unknown = huntText(false, 7);
  ok(
    /^Asigna 2 dados/.test(unknown.text) && /regla 41/.test(unknown.help || ""),
    "dice off, no tracker: the prompt reminds the player of the maximum",
  );
}
function sorcererDrawsInTheFirstRound() {
  const handAfter = (witchKing, round) => {
    const state = phase5State(
      { dice: true, cards: true, tracker: true, wome: false },
      STRATEGY.MILITARY,
    );
    state.board.chars.witchKing = MINION_STATUS.IN_PLAY;
    const card = "sa019"; // a Strategy card whose combat half has no condition
    for (const pile of Object.values(state.cards.decks))
      if (pile.includes(card)) pile.splice(pile.indexOf(card), 1);
    state.cards.hand = [card];
    engine.startBattle(state, round);
    driveWalk(state, [
      byType(PROMPT.BATTLE_FORM, { nazLead: 0, figures: {}, witchKing }),
      byType(PROMPT.CONFIRM, true),
      [/^Asediado, o defiende/, true],
    ]);
    return state.cards.hand;
  };
  const drawn = handAfter(true, 1);
  ok(
    drawn.length === 1 && engine.cardById[drawn[0]].deck === "S",
    "Sorcerer: with the Witch-king defending, a Strategy card used in round 1 draws a Strategy card",
  );
  ok(
    handAfter(false, 1).length === 0 && handAfter(true, 2).length === 0,
    "no Sorcerer draw without the Witch-king, nor in a later round",
  );
}
function witchKingActivatesTheFreePeoples() {
  const muster = (wormtongue) => {
    const state = phase5State(
      { dice: true, cards: true, tracker: true, wome: false },
      STRATEGY.MILITARY,
    );
    if (wormtongue) state.cards.table = [CARD.WORMTONGUE];
    state.board.nations.isengard = 1;
    state.board.nations.sauron = 0;
    state.board.nations.gondor = FP_STANCE.WAR;
    state.dice.pool = [die("Muster")];
    engine.startWalk(state, "MU", "Alistar 2", {
      die: DIE_REQUIREMENT.MUSTER,
      dieIndex: 0,
    });
    driveWalk(state, [[/Recluta al Servidor: Rey Brujo/, "done"]]);
    return state.board;
  };
  const board = muster(false);
  ok(
    board.chars.witchKing === MINION_STATUS.IN_PLAY &&
      board.nations.rohan === FP_STANCE.ACTIVE &&
      board.nations.north === FP_STANCE.ACTIVE &&
      board.nations.dwarves === FP_STANCE.ACTIVE &&
      board.nations.gondor === FP_STANCE.WAR,
    "the Witch-king's muster activates every passive Free Peoples nation",
  );
  ok(
    muster(true).nations.rohan === FP_STANCE.PASSIVE,
    "Wormtongue on the table keeps Rohan passive",
  );
}
function lidlessEyeNeedsAnotherDie() {
  const state = phase5State({
    dice: true,
    cards: true,
    tracker: true,
    wome: false,
  });
  state.dice.pool = [die("Character")];
  const alone = engine.precondition(state, "sa043");
  state.dice.pool.push(die("Army"));
  ok(
    !alone && engine.precondition(state, "sa043"),
    "The Lidless Eye needs an unused die besides the one that plays it",
  );
}
function ringLogIsInSpanish() {
  const state = phase5State({
    dice: true,
    cards: false,
    tracker: true,
    wome: false,
  });
  state.board.rings = 1;
  state.dice.pool = [die("Muster")];
  engine.ringChange(state, DIE_REQUIREMENT.ARMY);
  ok(
    /cambió un dado de Alistar a Ejército/.test(lastLogText(state)),
    "the Elven Ring log names the faces in Spanish",
  );
}
function factionImprovementsNeedTheirFaction() {
  const state = phase5State({
    dice: true,
    cards: true,
    tracker: true,
    wome: true,
  });
  state.board.nations.isengard = 0;
  state.board.nations.sauron = 0;
  const both = () => [
    engine.precondition(state, "sa_Faction10"),
    engine.precondition(state, "sa_Faction14"),
  ];
  const before = both();
  state.board.factions.dunlendings = true;
  state.board.factions.spiders = true;
  ok(
    !before.some(Boolean) && both().every(Boolean),
    "the cards that improve Dunlendings and Spiders need that faction in play",
  );
}
// ---- The difficulty levels
// The dice in the Hunt Box after Phase 3 (the walk places them and rolls the rest; the Eyes rolled are not counted).
function huntDicePlaced({
  level,
  strategy,
  recovered,
  fs,
  corruption,
  atStart = false,
  minions = false,
}) {
  const state = engine.newState({ wome: false, level });
  state.turn = 3;
  state.strategy = strategy;
  state.board.fs.atStart = atStart;
  if (minions)
    for (const minion of ["saruman", "witchKing"])
      state.board.chars[minion] = MINION_STATUS.IN_PLAY;
  Object.assign(state.board.fs, fs);
  state.board.corruption = corruption || 0;
  engine.recoverDice(state);
  engine.startPhase(state, "p3");
  for (let guard = 0; guard < 20 && state.walk && !state.walk.done; guard++)
    engine.answer(
      state,
      /dado de la Casilla de Búsqueda/.test(state.walk.prompt.text || "")
        ? recovered
        : defaultAnswer(state.walk.prompt),
    );
  return state.log
    .map((entry) => /^Colocó (\d+) /.exec(entry.text))
    .filter(Boolean)
    .reduce((sum, match) => sum + +match[1], 0);
}
function levelsChangeTheHuntAllocation() {
  const { EASY, HARD, VERY_HARD } = engine.LEVEL;
  const { CORRUPTION, MILITARY } = STRATEGY;
  const placed = (level, strategy, rest) =>
    huntDicePlaced({ level, strategy, recovered: false, ...rest });
  for (const strategy of [CORRUPTION, MILITARY]) {
    ok(
      placed(EASY, strategy, { fs: { progress: 6 }, corruption: 6 }) === 0,
      "Easy places no Hunt dice when none are owed (" + strategy + ")",
    );
    ok(
      placed(EASY, strategy, { fs: { progress: 6 }, recovered: true }) === 1,
      "Easy still places the rulebook's minimum (" + strategy + ")",
    );
    ok(
      placed(VERY_HARD, strategy, { fs: { mordor: true, companions: 2 } }) <= 2,
      "no level passes the number of Companions (" + strategy + ")",
    );
  }
  const { NORMAL } = engine.LEVEL;
  // Normal places at most 1 die in these four, so the sharper levels always hunt harder than it once it is worth it
  const cases = [
    { atStart: true },
    { fs: { progress: 2 } },
    { fs: { progress: 4 } },
    { corruption: 7 },
  ];
  const row = (level, strategy) =>
    cases.map((rest) => placed(level, strategy, rest)).join();
  ok(
    [NORMAL, HARD, VERY_HARD]
      .map((level) => row(level, CORRUPTION).slice(2))
      .join(" ") === "1,1,1 2,2,2 3,3,3",
    "corruption: each level hunts with a die more than the one below",
  );
  ok(
    [NORMAL, HARD, VERY_HARD]
      .map((level) => row(level, MILITARY).slice(2))
      .join(" ") === "1,1,1 1,2,2 2,3,3",
    "military: Hard hunts more than Normal when the Fellowship is pressed",
  );
  ok(
    placed(HARD, CORRUPTION, { corruption: 7, minions: true }) === 3 &&
      placed(VERY_HARD, CORRUPTION, { corruption: 7, minions: true }) === 4,
    "with more Action dice the sharper levels can spare more for the Hunt",
  );
  ok(
    new Set(
      [NORMAL, HARD, VERY_HARD].map((level) =>
        placed(level, CORRUPTION, { fs: { mordor: true, companions: 5 } }),
      ),
    ).size === 1,
    "in Mordor the flowchart already places all the rules allow",
  );
}
function levelsChooseCards() {
  const hand = ["sa025", "sa016"];
  const discardAt = (level) => {
    const state = engine.newState({ wome: false, level });
    state.strategy = STRATEGY.MILITARY;
    state.board.chars.witchKing = MINION_STATUS.ELIMINATED;
    const doomed = engine.CARDS.find((card) => card.pre === "witchKing").id;
    return {
      doomed,
      picked: engine.applyPriority(
        state,
        [...hand, doomed],
        ["Orden descendente de iniciativa"],
        engine.PURPOSE.DISCARD,
      ),
    };
  };
  const hard = discardAt(engine.LEVEL.HARD);
  ok(
    hard.picked.chosen === hard.doomed,
    "Hard discards first the card it can never play again",
  );
  const easy = discardAt(engine.LEVEL.EASY);
  ok(
    easy.picked.steps.length === 1 && /al azar/.test(easy.picked.steps[0]),
    "Easy picks a card at random and says so",
  );
}
// Before the Initiative decides, the sharper levels look at how useful each card is; Normal goes by the list alone.
function sharperLevelsJudgeTheCards() {
  const { NORMAL, HARD, VERY_HARD } = engine.LEVEL;
  const { PLAY, DISCARD, COMBAT } = engine.PURPOSE;
  const choose = (level, ids, purpose, change) => {
    const state = engine.newState({ wome: false, level });
    state.strategy = STRATEGY.MILITARY;
    change?.(state);
    const order = purpose === DISCARD ? "descendente" : "ascendente";
    return engine.applyPriority(
      state,
      ids,
      ["Orden " + order + " de iniciativa"],
      purpose,
    );
  };
  const card = (pre, type) =>
    engine.CARDS.filter(
      (one) => one.set === "2E" && one.pre === pre && one.type === type,
    ).sort((a, b) => a.initiative - b.initiative);
  const ready = card("sauronAtWar", "Muster").at(-1).id,
    distant = card("allAtWar", "Muster")[0].id;
  const atWar = (state) => (state.board.nations.sauron = 0);
  for (const level of [HARD, VERY_HARD])
    ok(
      choose(level, [ready, distant], DISCARD, atWar).chosen === distant &&
        choose(level, [ready, distant], COMBAT, atWar).chosen === distant &&
        choose(level, [ready, distant], PLAY, atWar).chosen === ready,
      level + " keeps the card it can play and gives up the distant one",
    );
  ok(
    !choose(NORMAL, [ready, distant], DISCARD, atWar).steps.some((step) =>
      /sirve|falta/.test(step),
    ),
    "Normal goes by the list alone",
  );
  const [needsProgress] = engine.CARDS.filter(
    (one) => one.pre === "fsProgress1",
  );
  ok(
    choose(
      HARD,
      [needsProgress.id, distant],
      DISCARD,
      (state) => (state.board.fs.mordor = true),
    ).chosen === needsProgress.id,
    "in Mordor a card that needs the Progress counter is dead",
  );
}
function easyKeepsItsRings() {
  const state = engine.newState({ wome: false, level: engine.LEVEL.EASY });
  ok(engine.isEasy(state), "the level is read from the settings");
  state.mentor = { opening: { on: true } };
  ok(!engine.isEasy(state), "the prepared opening is always played on Normal");
  ok(
    ["easy", "normal", "hard", "veryHard"].every(
      (level) =>
        engine.boldness({ settings: { level } }) ===
        { easy: -3, normal: 0, hard: 1, veryHard: 2 }[level],
    ),
    "each level adds to the value what ref/levels.js tells the player",
  );
}
function oldSavesArePlayedOnNormal() {
  const state = engine.newState({ wome: false });
  delete state.settings.level;
  ok(
    engine.migrate(JSON.parse(JSON.stringify(state))).settings.level ===
      engine.LEVEL.NORMAL,
    "a save from before the levels goes on as Normal",
  );
}
function victoryFollowsTheRulebook() {
  const state = phase5State({
    dice: true,
    cards: true,
    tracker: true,
    wome: false,
  });
  const result = (shadowVP, fpVP, corruption) => {
    Object.assign(state.board, { shadowVP, fpVP, corruption });
    const won = engine.victory(state);
    return won ? won.winner + (won.now ? " now" : " end") : "none";
  };
  ok(
    [
      result(9, 3, 11),
      result(10, 4, 0),
      result(9, 4, 0),
      result(0, 4, 12),
    ].join() === "none,shadow end,fp end,shadow now",
    "victory: 10 Shadow VP, then 4 Free Peoples VP, at the end of the turn; 12 Corruption at once",
  );
  // the Ring in the Crack of Doom wins at once, before the Shadow's points, but not with 12 Corruption
  Object.assign(state.board.fs, { mordor: true, mordorStep: 4 });
  const onTheWay = result(10, 0, 11);
  state.board.fs.mordorStep = 5;
  ok(
    [onTheWay, result(10, 0, 11), result(0, 0, 12)].join() ===
      "shadow end,fp now,shadow now",
    "victory: the fifth step in Mordor destroys the Ring with less than 12 Corruption",
  );
  Object.assign(state.board.fs, { mordor: false, mordorStep: 0 });
  // when the game is over: the points only in Phase 6, the rest at any time, and never without the tracker
  const over = (phase, points) => {
    state.phase = phase;
    result(...points);
    return engine.gameOver(state)?.winner ?? "on";
  };
  ok(
    [
      over(PHASE.P5, [10, 0, 0]),
      over(PHASE.P6, [10, 0, 0]),
      over(PHASE.P6, [9, 4, 0]),
      over(PHASE.P6, [9, 3, 11]),
      over(PHASE.P5, [0, 0, 12]),
    ].join() === "on,shadow,fp,on,shadow",
    "game over: points in Phase 6, Corruption at any time",
  );
  state.settings.tracker = false;
  ok(engine.gameOver(state) === null, "game over: not without the tracker");
  state.settings.tracker = true;
  state.phase = PHASE.P5;
  Object.assign(state.board, { shadowVP: 0, fpVP: 0, corruption: 0 });
  const steps = JSON.parse(JSON.stringify(state));
  delete steps.board.fs.mordorStep;
  steps.mentor = { mordorStep: 3 };
  ok(
    engine.migrate(steps).board.fs.mordorStep === 3,
    "a save whose mentor counted the steps in Mordor keeps them",
  );
  const old = JSON.parse(JSON.stringify(state));
  delete old.board.fpVP;
  ok(
    engine.migrate(old).board.fpVP === 0,
    "a save from before the Free Peoples' VP were tracked loads with 0",
  );
}
// The map: with «Usar el mapa» on "suggest", a box the map can read shows its reading and still asks; on "auto" it is
// answered by itself; off, or with a board copy still at the start of an old save, nothing is read.
// The log records each step once: the strategy roll, and in random games no line repeats the one before it (the action
// with the die it used, then the action again, was two lines for one step).
function logRecordsEachStepOnce() {
  const state = engine.newState({ dice: false, cards: false });
  engine.startPhase(state, PHASE.SETUP);
  engine.answer(state, state.walk.prompt.options[0]);
  ok(
    state.log.filter((entry) => /usa la estrategia/.test(entry.text)).length ===
      1,
    "the strategy roll logs the strategy once",
  );
  const bare = (text) =>
    text
      .replace(/^El Ojo:?\s*/, "")
      .replace(/[«».]/g, "")
      .trim();
  const repeats = [];
  seedRandom(7);
  for (let bits = 0; bits < 16; bits++) {
    const log = game(settingsFromBits(bits), 0).log.map((entry) => entry.text);
    for (let i = 1; i < log.length; i++) {
      const [before, after] = [bare(log[i - 1]), bare(log[i])];
      if (
        log[i - 1] === log[i] ||
        (after.length > 8 && before.includes(after)) ||
        (before.length > 8 && after.includes(before))
      )
        repeats.push(log[i - 1] + " | " + log[i]);
    }
  }
  ok(
    repeats.length === 0,
    "no log line repeats the one before it in 16 random games" +
      (repeats.length ? " (e.g. " + repeats[0] + ")" : ""),
  );
}
function mapReadsTheThreatBox() {
  const atThreat = (mode, fromStart = false) => {
    const state = phase5State(
      { dice: true, cards: false, tracker: true, wome: false },
      STRATEGY.CORRUPTION,
    );
    state.settings.map = mode;
    state.map.fromStart = fromStart;
    state.dice.pool = [die("Army")];
    engine.startWalk(state, "C5", "Fase 5");
    state.walk.node = "threat";
    state.walk.prompt = null;
    engine.run(state);
    return state;
  };
  const suggest = atThreat(engine.MAP_MODE.SUGGEST);
  ok(
    suggest.walk.prompt?.type === PROMPT.YES_NO &&
      suggest.walk.prompt.map?.answer === false,
    "suggest: the question is asked with the map's No next to it",
  );
  const auto = atThreat(engine.MAP_MODE.AUTO);
  ok(
    auto.walk.trail.some(
      (entry) =>
        entry.kind === TRAIL.QUESTION &&
        entry.auto &&
        entry.answer === "No" &&
        /según el mapa/.test(entry.why),
    ),
    "auto: the box is answered No by the map",
  );
  const off = atThreat(engine.MAP_MODE.OFF);
  ok(
    off.walk.prompt?.type === PROMPT.YES_NO && !off.walk.prompt.map,
    "off: the question is asked with no reading",
  );
  const old = atThreat(engine.MAP_MODE.AUTO, true);
  ok(
    old.walk.prompt?.type === PROMPT.YES_NO && !old.walk.prompt.map,
    "an old save's board copy is not read",
  );
  // the board copy changes with a move
  const state = engine.newState();
  const before = JSON.stringify(state.map);
  engine.shift(state.map, "osgiliath", "northIthilien", "gondor", {
    regular: 1,
  });
  ok(JSON.stringify(state.map) !== before, "a move changes the board copy");
}
// The bot looks at its Character cards with a Character die, with these cards in its hand and a Shadow army with a Nazgûl
// next to the player's army in Minas Tirith.
function atCardCheck(mode, hand) {
  const state = phase5State(
    { dice: true, cards: true, tracker: true, wome: false },
    STRATEGY.CORRUPTION,
  );
  state.settings.map = mode;
  state.cards.hand = hand;
  engine.setArmy(state.map, "osgiliath", "gondor", {});
  engine.setArmy(state.map, "osgiliath", "sauron", { regular: 4, nazgul: 1 });
  state.dice.pool = [die("Character")];
  engine.startWalk(state, "C5", "Fase 5");
  state.walk.node = "playChar";
  state.walk.prompt = null;
  engine.run(state);
  return state;
}
const NEAR_NAZGUL = "sa008"; // Hechizos Espantosos: its condition is a question about the board
const TILE_CARD = "sa011"; // ¡Dánoslo!: no condition
const playsCard = ({ walk }, card) =>
  walk.prompt?.type === PROMPT.PLAY_CARD && walk.prompt.card === card;
// What the map is sure of about a card: with «Responder» it settles the board question and the check, and the bot's hand
// stays hidden until it plays the card; with «Sugerir» it is shown next to each question.
function mapAnswersCardBoardQuestions() {
  const auto = atCardCheck(engine.MAP_MODE.AUTO, [NEAR_NAZGUL]);
  ok(
    playsCard(auto, NEAR_NAZGUL) && auto.walk.prompt.judged,
    "auto: the bot plays the card with no question about it",
  );
  const told = JSON.stringify([auto.walk.trail, auto.log, auto.situational]);
  ok(
    !told.includes("Hechizos Espantosos") && !told.includes("nazNearFP"),
    "auto: nothing tells the player of the card before it is played",
  );
  const suggest = atCardCheck(engine.MAP_MODE.SUGGEST, [NEAR_NAZGUL]);
  ok(
    suggest.walk.prompt?.type === PROMPT.SITUATIONAL &&
      suggest.walk.prompt.map?.answer === true,
    "suggest: the board question is asked with the map's Yes next to it",
  );
  engine.answer(suggest, true);
  ok(
    suggest.walk.prompt?.type === PROMPT.CONFIRM &&
      suggest.walk.prompt.map?.answer === true,
    "suggest: and so is the check of the card",
  );
  engine.answer(suggest, true);
  ok(
    playsCard(suggest, NEAR_NAZGUL) && !suggest.walk.prompt.judged,
    "suggest: a card the player has judged is played without asking again",
  );
}
// The player says that a card the app judged playable is not: the bot chooses again without it, and the die is not spent.
function playerRefusesACard() {
  const state = atCardCheck(engine.MAP_MODE.AUTO, [NEAR_NAZGUL, TILE_CARD]);
  const [first, second] = playsCard(state, NEAR_NAZGUL)
    ? [NEAR_NAZGUL, TILE_CARD]
    : [TILE_CARD, NEAR_NAZGUL];
  engine.answer(state, "no");
  ok(
    playsCard(state, second) &&
      state.playable[first] === false &&
      state.walk.trail.some(
        ({ kind, text }) =>
          kind === TRAIL.SKIP && text.includes(engine.cardById[first].title),
      ),
    "the card refused is left out and the other one is played",
  );
  ok(
    state.cards.hand.length === 2 &&
      state.dice.pool[0].status === DIE_STATE.AVAIL,
    "the refused card stays in the hand and the die is still there",
  );
  engine.answer(state, "no");
  ok(
    state.walk.prompt?.type !== PROMPT.PLAY_CARD,
    "with no card left the bot goes on with the flowchart",
  );
}
// The same with a combat card: refused, the bot looks for another one for the round, and the battle goes on without any.
function playerRefusesACombatCard() {
  const state = battleOnMap(
    {
      osgiliath: { sauron: { regular: 6, elite: 2, nazgul: 1 } },
      minasTirith: { gondor: { regular: 5, leader: 1 } },
    },
    FIELD,
    { cards: true },
  );
  state.cards.hand = ["sa013", "sa014", "sa015", "sa026", "sa038"]; // it plays one with more than four in its hand
  engine.startBattle(state, 1);
  answerOnMap(state, engine.battleFacts(state, state.map));
  const refused = [];
  while (state.walk.prompt?.type === PROMPT.PLAY_CARD && refused.length < 9) {
    const { card, combat, judged } = state.walk.prompt;
    refused.push(card + (combat && judged ? "" : "!"));
    answerOnMap(state, "no");
  }
  ok(
    refused.length === 5 && new Set(refused).size === 5,
    "each combat card the app judges by itself is proposed once (" +
      refused.join(", ") +
      ")",
  );
  ok(
    state.walk.page === "BA" &&
      state.walk.node === "removeCas" &&
      state.cards.hand.length === 5,
    "all refused, the round goes on without one",
  );
}
// A card that musters, on the Muster page and on the Event page: the region by the page's list, its figures put on the
// map by the app; refused, the die musters as usual.
function cardsMusterOnTheMap() {
  const atMuster = (hand, dieFace, page, start) => {
    const state = phase5State(
      { dice: true, cards: true, tracker: true, wome: false },
      STRATEGY.MILITARY,
    );
    state.settings.map = engine.MAP_MODE.AUTO;
    Object.assign(state.board.nations, { sauron: 0, isengard: 0, se: 0 });
    state.cards.hand = hand;
    state.dice.pool = [die(dieFace)];
    engine.startWalk(state, page, start, { die: dieFace, dieIndex: 0 });
    return state;
  };
  const units = (state, id) => engine.armyAt(state.map, id)?.units ?? 0;
  const event = atMuster(["sa026"], "Event", "EV", "Evento");
  const [dolGuldur, gundabad] = ["dolGuldur", "mountGundabad"].map((id) =>
    units(event, id),
  );
  ok(playsCard(event, "sa026"), "The bot plays the card that musters");
  answerOnMap(event, "done");
  ok(
    units(event, "dolGuldur") === dolGuldur + 3 &&
      units(event, "mountGundabad") === gundabad + 3 &&
      event.log.some(({ text }) => /Mapa: el Ojo recluta 3 /.test(text)),
    "its six Regulars are on the map, and the log says so",
  );
  const choice = atMuster(
    ["sa015"],
    "Muster",
    "MU",
    "Alistar 3/Carta de Evento de Alistar",
  );
  const plan = engine.planFor(
    choice,
    choice.walk.page + "." + choice.walk.node,
  );
  ok(
    playsCard(choice, "sa015") && plan?.figures?.length === 5,
    "with a Muster die, the list says where its five Regulars go",
  );
  engine.answer(choice, "no");
  const byDie = engine.planFor(
    choice,
    choice.walk.page + "." + choice.walk.node,
  );
  ok(
    choice.walk.prompt?.type === PROMPT.ACTION &&
      byDie?.figures?.length <= 2 &&
      !byDie.card,
    "refused, the die musters",
  );
}
// A battle on the map between the armies given, the bot choosing by the map (auto) or only told by it (suggest).
// The Army on its way to its target towards a threat is blocked by an enemy: the box says «Mover», the map attacks.
function moveTowardsThreatCanAttack() {
  const state = phase5State(
    { dice: true, cards: true, tracker: true, wome: false },
    STRATEGY.CORRUPTION,
  );
  state.settings.map = engine.MAP_MODE.AUTO;
  Object.assign(state.board.nations, {
    se: 0,
    gondor: "passive",
    elves: "war",
  });
  for (const id of Object.keys(state.map.armies)) state.map.armies[id] = {};
  const armies = [
    ["westHarondor", "se", { regular: 8, elite: 2 }],
    ["osgiliath", "gondor", { regular: 2 }],
    ["pelargir", "gondor", { regular: 1 }],
    ["dolAmroth", "gondor", { regular: 3 }],
    ["minasTirith", "gondor", { regular: 3, elite: 1, leader: 1 }],
    ["moria", "sauron", { regular: 1 }],
    ["umbar", "se", { regular: 2 }],
    ["minasMorgul", "sauron", { regular: 3 }],
    ["morannon", "sauron", { regular: 3 }],
    ["parthCelebrant", "elves", { regular: 1, elite: 2, leader: 1 }],
  ];
  for (const [id, nation, figures] of armies)
    engine.setArmy(state.map, id, nation, figures);
  state.dice.pool = [die("Army"), die("Army")];
  engine.startWalk(state, "AR", "Ejército", { die: "Army", dieIndex: 0 });
  const { page, node, prompt } = state.walk;
  const key = page + "." + node;
  ok(
    key === "AR.moveT" &&
      engine.planFor(state, key)?.attack?.to === "osgiliath",
    "the way towards the threat is an attack on the Army that blocks it",
  );
  ok(prompt.moveOrAttack === true, "the step offers «Atacó»");
  ok(
    fakeWindow.botMapHTML(state, key).includes("«Atacó»"),
    "the map names that button",
  );
  fakeWindow.giveAnswer(state, "attacked");
  ok(
    state.walk.done && state.dice.pool[0].status === DIE_STATE.USED,
    "the attack uses the whole die",
  );
  ok(state.map.battle?.defender === "osgiliath", "the battle is noted");
}
function battleOnMap(
  armies,
  battle,
  {
    mode = engine.MAP_MODE.AUTO,
    cards = false,
    strategy = STRATEGY.MILITARY,
    nations = {},
  } = {},
) {
  const state = phase5State(
    { dice: true, cards, tracker: true, wome: false },
    strategy,
  );
  state.settings.map = mode;
  Object.assign(state.board.nations, {
    sauron: 0,
    isengard: 0,
    gondor: FP_STANCE.WAR,
    rohan: FP_STANCE.WAR,
    ...nations,
  });
  const { map } = state;
  map.sarumanLead = 1;
  for (const id of Object.keys(map.armies)) delete map.armies[id];
  for (const [place, figures] of Object.entries(armies))
    for (const [nation, counts] of Object.entries(figures))
      engine.setArmy(map, place, nation, counts);
  engine.noteBattle(map, battle);
  return state;
}
// The player's answer to the open prompt, as the page gives it: the map first, then the walk and what follows it.
function answerOnMap(state, value, hits) {
  const ui = fakeWindow.OJO_UI;
  ui.setState(state);
  if (hits)
    fakeWindow.setCasualtyDraft({
      ...fakeWindow.NO_CASUALTIES,
      die: 0,
      ...hits,
    });
  fakeWindow.giveAnswer(state, value);
  ui.setState(null);
}
const hits = (shadow, fp, more = {}) => ({ hits: { shadow, fp }, ...more });
// The walk has ended with `result`, and `node` is the last box that decided something or acted.
const BOXES = new Set([TRAIL.QUESTION, TRAIL.ACTION]);
const endsWith = ({ walk }, node, result) =>
  walk.done &&
  walk.trail.findLast((entry) => BOXES.has(entry.kind))?.node === node &&
  walk.result === result;
const stepsOf = ({ walk }) =>
  walk.trail.filter((entry) => entry.kind === TRAIL.STEP);
const FIELD = { attacker: "osgiliath", defender: "minasTirith" };
const ASSAULT = {
  attacker: "minasTirith",
  defender: engine.keepOf("minasTirith"),
};
// A round of a battle on the map: one prompt says who fights, the map settles the rear guard, who attacks and what the
// attacker does next, and what is left to the player is the casualties.
function mapPlaysARoundOfBattle() {
  const mixed = {
    osgiliath: { sauron: { regular: 6, elite: 2 }, isengard: { regular: 1 } },
    minasTirith: { gondor: { regular: 5 } },
  };
  const state = battleOnMap(mixed, FIELD, { nations: { isengard: 1 } });
  engine.startBattle(state, 1);
  ok(
    state.walk.prompt?.type === PROMPT.BATTLE_FORM && !state.map.battle.counted,
    "the round starts with the battle, and the attack does not count yet",
  );
  answerOnMap(state, {});
  ok(
    stepsOf(state).some(
      (entry) => entry.auto && /apartada al empezar/.test(entry.why),
    ),
    "the rear guard has been set aside in that prompt",
  );
  ok(state.map.battle.counted, "the attack counts once the round begins");
  let asked = 0;
  while (state.walk.node !== "removeCas" && asked++ < 5)
    answerOnMap(state, "done");
  ok(
    state.walk.node === "removeCas" && asked <= 3,
    "nothing about the board is asked before the casualties (" + asked + ")",
  );
  answerOnMap(state, "done", hits(1, 2));
  ok(
    endsWith(state, "aggrCont", WALK_RESULT.BATTLE_NEXT) &&
      state.map.battle?.round === 1,
    "The bot goes on while it is aggressive",
  );
  engine.startBattle(state, 2);
  ok(state.walk.battleRound === 2, "the next round is the second");
  answerOnMap(state, {});
  engine.stopBattle(state, "fin");
  engine.noteBattle(state.map, FIELD);
  engine.startBattle(state, 1);
  answerOnMap(state, {});
  engine.stopBattle(state, "fin");
  // nothing to set aside, and with the map only as a suggestion the step is still the player's
  const atWar = (mode) => {
    const round = battleOnMap(
      {
        osgiliath: { sauron: { regular: 4 } },
        lossarnach: { gondor: { regular: 2 } },
      },
      { attacker: "osgiliath", defender: "lossarnach" },
      { mode },
    );
    engine.startBattle(round, 1);
    if (round.walk.prompt.type === PROMPT.BATTLE_FORM) answerOnMap(round, {});
    return round;
  };
  ok(
    stepsOf(atWar(engine.MAP_MODE.AUTO)).some((entry) =>
      /nada que apartar/.test(entry.why),
    ),
    "no rear guard when every nation that attacks is At War",
  );
  ok(
    atWar(engine.MAP_MODE.SUGGEST).walk.node === "rearGuard",
    "suggest: the rear guard is still the player's step",
  );
}
// Before the first round the player's army may shut itself in, and from the second one on it may retreat too: the battle
// is over, and the bot advances if it has a reason to.
function playerLeavesTheBattle() {
  const armies = {
    osgiliath: { sauron: { regular: 7, elite: 2 } },
    minasTirith: { gondor: { regular: 6, elite: 1, leader: 1 } },
  };
  const keep = engine.keepOf("minasTirith");
  const shut = battleOnMap(armies, FIELD);
  engine.startBattle(shut, 1);
  answerOnMap(shut, { way: keep, out: "gondor.regular:1,gondor.elite:1" });
  ok(
    engine.armyAt(shut.map, keep)?.units === 7 &&
      shut.walk.node === "moveMax" &&
      shut.walk.prompt?.type === PROMPT.ACTION,
    "the army shuts itself in and the bot advances",
  );
  answerOnMap(shut, "done");
  const inside = engine.armyAt(shut.map, keep).totals;
  ok(
    engine.armyAt(shut.map, "minasTirith")?.side === engine.SIDE.SHADOW &&
      inside.regular === 5 &&
      inside.elite === 0,
    "the siege begins and the units the player chose go back to the reinforcements",
  );
  ok(
    endsWith(shut, "moveMax", WALK_RESULT.ACTION) && !shut.map.battle,
    "the battle is over",
  );
  const away = battleOnMap(armies, FIELD);
  engine.startBattle(away, 1);
  let refused = "";
  try {
    answerOnMap(away, { way: "lossarnach" });
  } catch (error) {
    refused = error.message;
  }
  ok(
    /no puede ir ahí/.test(refused),
    "there is no retreat before the first round",
  );
  const later = battleOnMap(armies, FIELD);
  later.map.battle.counted = true;
  engine.startBattle(later, 2);
  answerOnMap(later, { way: "lossarnach" });
  ok(
    engine.armyAt(later.map, "lossarnach")?.units === 7 &&
      later.walk.trail.some(
        (entry) => entry.node === "retreated" && entry.answer === "Sí",
      ),
    "the army retreats from the second round on",
  );
}
// An assault on a Stronghold lasts one round, and one more for each Elite swapped for a Regular (rulebook page 32): with
// none left it ends, whatever the Fellowship does, while a field battle goes on once the Fellowship is in Mordor.
function assaultNeedsAnElite() {
  const siege = (shadow, options) => {
    const state = battleOnMap(
      {
        minasTirith: { sauron: shadow },
        [engine.keepOf("minasTirith")]: { gondor: { regular: 2 } },
      },
      ASSAULT,
      options,
    );
    return state;
  };
  const round = (state, taken) => {
    engine.startBattle(state, state.map.battle.counted ? 2 : 1);
    answerOnMap(state, {});
    let guard = 0;
    while (state.walk.node !== "removeCas" && guard++ < 6)
      answerOnMap(state, "done");
    answerOnMap(state, "done", taken);
  };
  const state = siege({ regular: 5, elite: 1 });
  round(state, hits(0, 0));
  ok(
    state.walk.result === WALK_RESULT.BATTLE_NEXT,
    "with an Elite left the assault goes on",
  );
  round(state, hits(0, 0));
  ok(
    engine.armyAt(state.map, "minasTirith").totals.elite === 0 &&
      engine.armyAt(state.map, "minasTirith").totals.regular === 6,
    "the app swaps the Elite when the step is done",
  );
  ok(
    endsWith(state, "aggrCont", WALK_RESULT.END) && !state.map.battle,
    "with none left it ends",
  );
  const mordor = siege({ regular: 6 });
  mordor.board.fs.mordor = true;
  round(mordor, hits(0, 0));
  ok(
    endsWith(mordor, "aggrCont", WALK_RESULT.END),
    "the Fellowship in Mordor does not give it another round",
  );
  const field = battleOnMap(
    {
      osgiliath: { sauron: { regular: 2 } },
      minasTirith: { gondor: { regular: 5, elite: 3 } },
    },
    FIELD,
  );
  field.board.fs.mordor = true;
  round(field, hits(0, 0));
  ok(
    field.walk.result === WALK_RESULT.BATTLE_NEXT,
    "a field battle goes on with the Fellowship in Mordor",
  );
}
// «Grond, Martillo Infernal» and «Los Combatientes Uruk-hai»: the card gives the siege three rounds (rule 1), so the first
// three cost no Elite, whatever the strategy, and from the fourth on the bot needs one, as usual. An army that is no longer
// aggressive stops all the same.
function siegeCardGivesThreeRounds() {
  const siege = (shadow, { strategy = STRATEGY.CORRUPTION, fp = 2 } = {}) => {
    const state = battleOnMap(
      {
        minasTirith: { sauron: shadow },
        [ASSAULT.defender]: { gondor: { regular: fp } },
      },
      { ...ASSAULT, card: "sa012" },
      { strategy },
    );
    state.map.chars.witchKing = "minasTirith";
    return state;
  };
  const fight = (state, taken = hits(0, 0)) => {
    engine.startBattle(state, state.map.battle.counted ? 2 : 1);
    answerOnMap(state, {});
    let guard = 0;
    while (state.walk.node !== "removeCas" && guard++ < 6)
      answerOnMap(state, "done");
    answerOnMap(state, "done", taken);
    return state.walk.result;
  };
  const elites = (state) =>
    engine.armyAt(state.map, "minasTirith").totals.elite;
  for (const strategy of [STRATEGY.CORRUPTION, STRATEGY.MILITARY]) {
    const state = siege({ regular: 7, elite: 1, nazgul: 3 }, { strategy });
    const results = [fight(state), fight(state)];
    ok(
      results.every((result) => result === WALK_RESULT.BATTLE_NEXT) &&
        elites(state) === 1 &&
        state.walk.trail.some(
          ({ node, why }) => node === "downgrade" && /no hace falta/.test(why),
        ),
      strategy + ": three rounds with no Elite spent (" + results + ")",
    );
    ok(
      state.walk.trail.some(
        ({ node, why }) =>
          node === "fieldOrMil" &&
          (strategy === STRATEGY.MILITARY || /tres Rondas/.test(why)),
      ),
      strategy + ": and the trail says that it is the card's doing",
    );
    const third = fight(state);
    if (strategy === STRATEGY.CORRUPTION)
      ok(
        third === WALK_RESULT.END && elites(state) === 1,
        "corruption: after the third round it stops, as with no card",
      );
    else {
      ok(
        third === WALK_RESULT.BATTLE_NEXT && elites(state) === 1,
        "military: the third round costs nothing either",
      );
      fight(state);
      ok(elites(state) === 0, "and the fourth one costs the Elite");
    }
  }
  const spent = siege({ regular: 8, nazgul: 3 });
  fight(spent);
  fight(spent);
  ok(
    fight(spent) === WALK_RESULT.END && !spent.map.battle,
    "with no Elite the assault ends after the three rounds",
  );
  const weak = siege({ regular: 4 }, { fp: 5 });
  ok(
    fight(weak, hits(3, 0)) === WALK_RESULT.END,
    "a passive army stops before that",
  );
}
// The player assaults a Stronghold of the bot's: another round costs one of the player's Elites, chosen before the round,
// and the step about the bot's is not asked.
function playerSwapsAnEliteToGoOn() {
  const orthanc = engine.keepOf("orthanc");
  const state = battleOnMap(
    {
      orthanc: { rohan: { regular: 3, elite: 2 } },
      [orthanc]: { isengard: { regular: 3 } },
    },
    { attacker: "orthanc", defender: orthanc },
  );
  state.map.battle.counted = true;
  engine.startBattle(state, 2);
  answerOnMap(state, { swap: "rohan" });
  const { regular, elite } = engine.armyAt(state.map, "orthanc").totals;
  ok(regular === 4 && elite === 1, "the player's Elite becomes a Regular");
  ok(
    state.walk.node !== "downgrade" &&
      stepsOf(state).some((entry) => /ya has cambiado/.test(entry.why ?? "")),
    "the step does not ask again",
  );
  const forgets = battleOnMap(
    {
      orthanc: { rohan: { regular: 3, elite: 2 } },
      [orthanc]: { isengard: { regular: 3 } },
    },
    { attacker: "orthanc", defender: orthanc },
  );
  forgets.map.battle.counted = true;
  engine.startBattle(forgets, 2);
  answerOnMap(forgets, {});
  ok(
    forgets.walk.node === "downgrade",
    "with no Elite chosen the step reminds the player",
  );
}
// An army wiped out ends the battle: the bot advances into the region it has won, or the player is asked whether to go
// in. «Dejo de atacar» ends it too, and the walk says so.
function wipedOutArmyEndsTheBattle() {
  const last = (state) => {
    engine.startBattle(state, 1);
    answerOnMap(state, {});
    let guard = 0;
    while (state.walk.node !== "removeCas" && guard++ < 6)
      answerOnMap(state, "done");
  };
  const wins = battleOnMap(
    {
      osgiliath: { sauron: { regular: 6, elite: 1 } },
      minasTirith: { gondor: { regular: 1, leader: 1 } },
    },
    FIELD,
  );
  last(wins);
  answerOnMap(wins, "done", hits(0, 1));
  ok(
    wins.walk.node === "moveMax" && !engine.armyAt(wins.map, "minasTirith"),
    "The bot wins the region and advances",
  );
  answerOnMap(wins, "done");
  ok(
    engine.controller(wins.map, "minasTirith") === engine.SIDE.SHADOW &&
      !wins.map.battle &&
      !wins.map.advance,
    "it takes the Stronghold",
  );
  const mine = {
    osgiliath: { gondor: { regular: 5, elite: 1 } },
    southIthilien: { sauron: { regular: 1 } },
  };
  const attack = { attacker: "osgiliath", defender: "southIthilien" };
  const won = battleOnMap(mine, attack);
  last(won);
  answerOnMap(won, "done", hits(1, 0));
  ok(
    won.walk.result === WALK_RESULT.END &&
      /La batalla ha terminado: al Ojo no le quedan/.test(lastTrailText(won)) &&
      won.map.advance?.to === "southIthilien",
    "the player wins and may advance",
  );
  const again = (press) => {
    const copy = JSON.parse(JSON.stringify(won));
    const html = fakeWindow.advanceHTML(copy);
    press(copy);
    return { copy, html, after: fakeWindow.advanceHTML(copy) };
  };
  const at = (state) => engine.armyAt(state.map, "southIthilien")?.units ?? 0;
  const all = again((copy) => engine.pressOnMap(copy, { bot: "advance" }));
  ok(
    at(all.copy) === 6 && !all.copy.map.advance && all.after === "",
    "all the units that fought go in",
  );
  ok(
    /Has ganado en Ithilien del Sur/.test(all.html) &&
      /data-bot-map="advance"/.test(all.html) &&
      /data-region="osgiliath" data-form="move" data-to="southIthilien"/.test(
        all.html,
      ),
    "the panel offers to advance, whole or in part",
  );
  const some = again((copy) =>
    fakeWindow.MAP_FORMS.runForm(copy, "osgiliath", "move", {
      how: "part",
      to: "southIthilien",
      n: { "gondor.regular": 2 },
    }),
  );
  ok(
    at(some.copy) === 2 && !some.copy.map.advance && some.after === "",
    "some of them go in from the Map window, and it is not asked again",
  );
  const none = again((copy) => engine.pressOnMap(copy, { bot: "stay" }));
  ok(at(none.copy) === 0 && none.after === "", "or none of them does");
  const stops = battleOnMap(
    { ...mine, southIthilien: { sauron: { regular: 5 } } },
    attack,
  );
  last(stops);
  answerOnMap(stops, "done", hits(0, 0));
  ok(
    stops.walk.result === WALK_RESULT.BATTLE_NEXT && stops.battleOpen,
    "the player may go on attacking",
  );
  withFakeDocument(() => {
    fakeWindow.OJO_UI.setState(stops);
    fakeWindow.onPhase(fakeWindow.PHASE_ACTION.BATTLE_END);
  });
  ok(
    stops.walk.result === WALK_RESULT.END &&
      !stops.battleOpen &&
      !stops.map.battle &&
      /Dejas de atacar/.test(lastTrailText(stops)),
    "«Dejo de atacar» ends the battle",
  );
}
// The attack moves the Political Track once: when its first round begins, not when the walk is abandoned and begun again.
function attackCountsOnce() {
  const state = battleOnMap(
    {
      osgiliath: { sauron: { regular: 6 } },
      minasTirith: { gondor: { regular: 5 } },
    },
    FIELD,
    { nations: { gondor: FP_STANCE.PASSIVE } },
  );
  const steps = () => engine.trackSteps(state, "gondor");
  const before = steps();
  engine.startBattle(state, 1);
  ok(steps() === before, "nothing moves before the round begins");
  answerOnMap(state, {});
  const after = steps();
  ok(
    after === before - 1 && state.board.nations.gondor !== FP_STANCE.PASSIVE,
    "Gondor wakes up and advances one box",
  );
  engine.startBattle(state, 1);
  answerOnMap(state, {});
  ok(steps() === after, "a round begun again does not count twice");
}
// A battle fought on the table: the attack counts, the bot's walk no longer waits for it and the map asks for the losses.
function battleSettledOnTheTable() {
  const ui = fakeWindow.OJO_UI;
  const state = battleOnMap(
    {
      osgiliath: { sauron: { regular: 6 } },
      minasTirith: { gondor: { regular: 5 } },
    },
    FIELD,
    { nations: { gondor: FP_STANCE.PASSIVE } },
  );
  engine.startWalk(state, "M5", "Fase 5");
  Object.assign(state.walk, {
    done: true,
    prompt: null,
    result: WALK_RESULT.ACTION,
    trail: [
      { kind: TRAIL.ACTION, page: "AR", node: "attackT", text: "Atacar" },
    ],
  });
  withFakeDocument(() => {
    ui.setState(state);
    const title = () =>
      fakeWindow.nextStepHTML().match(/<h3 id="h-next">([^<]*)/)[1];
    const before = title();
    fakeWindow.onTurn("fought");
    ok(
      before === "Hay una batalla" &&
        title() === "Las acciones" &&
        !state.map.battle,
      "«Ya la he resuelto» closes the battle, and the card goes on",
    );
    ok(
      ui.modal?.name === ui.MODAL.MAP &&
        /el Ejército que pierde figuras/.test(
          fakeWindow.mapModal.content(ui.modal).body,
        ),
      "the Map window opens on what it has cost",
    );
    ok(
      state.board.nations.gondor !== FP_STANCE.PASSIVE,
      "the attack has woken Gondor up all the same",
    );
    fakeWindow.closeModal();
    fakeWindow.undo();
    ok(
      !!ui.state.map.battle && !ui.state.walk.fought,
      "Undo brings the battle back",
    );
  });
}

// ---- The turn, from the page's buttons

// Whose action it is follows the dice: the bot passes only when the rules let it, and goes on alone, or the player does,
// when the other side has none left.
function turnsFollowTheDice() {
  const ui = fakeWindow.OJO_UI;
  const { onPhase, onTurn, PHASE_ACTION } = fakeWindow;
  withFakeDocument(() => {
    const state = phase5State({
      dice: true,
      cards: false,
      tracker: true,
      wome: false,
      mentor: "off",
    });
    state.settings.map = engine.MAP_MODE.AUTO;
    state.dice.pool = [die("Event"), die("Event")];
    ui.setState(state);
    ui.commit();
    const turns = () => engine.turnsNow(ui.state);
    onPhase(PHASE.P5);
    ok(
      turns().dice === 3 &&
        /Dados que te quedan: 3/.test(JSON.stringify(state.log)),
      "«Ya he actuado» takes one of the player's dice",
    );
    let guard = 0;
    while (ui.state.walk?.prompt && guard++ < 60)
      fakeWindow.onAnswer(
        engine.YES_NO_PROMPTS.includes(ui.state.walk.prompt.type)
          ? "no"
          : "done",
      );
    ok(
      ui.state.walk.done && engine.sideToAct(ui.state) === engine.SIDE.FP,
      "after the bot's action it is the player's turn",
    );
    const offered = () => /data-phase="pass"/.test(fakeWindow.nextStepHTML());
    onTurn("dice", "-1");
    const withAsMany = offered();
    onTurn("dice", "-1");
    ok(
      turns().dice === 1 && !withAsMany && offered(),
      "«Paso» is offered only with fewer dice than el Ojo",
    );
    onPhase(PHASE_ACTION.PASS);
    ok(
      turns().dice === 1 && ui.state.log.some(({ text }) => text === "Pasas."),
      "and it costs no die",
    );
  });
}
// A battle of the player's on the map: «Atacar» in the Map window begins it, and it is still the player's action.
function playerAttacksFromTheMap() {
  const ui = fakeWindow.OJO_UI;
  const state = battleOnMap(
    {
      osgiliath: { gondor: { regular: 5, elite: 1 } },
      southIthilien: { sauron: { regular: 1 } },
    },
    { attacker: "osgiliath", defender: "southIthilien" },
  );
  state.map.battle = null;
  state.dice.pool = [die("Army")];
  withFakeDocument(() => {
    ui.setState(state);
    ui.commit();
    ui.startBattleOnMap("osgiliath>southIthilien");
    ok(
      ui.state.walk.page === "BA" &&
        ui.state.walk.prompt?.type === PROMPT.BATTLE_FORM &&
        engine.foughtBattle(ui.state.map)?.shadowAttacks === false,
      "the attack goes straight to its first round",
    );
    ok(
      ui.history.length === 1 && engine.sideToAct(ui.state) === engine.SIDE.FP,
      "in one step to undo, and it is still the player's action",
    );
  });
}

// ---- the bot and its map

// With «Responder», a step the map rules out is left before a die or an Elven Ring is claimed for it; with «Sugerir» the
// player is asked as always.
function ruledOutBeforeADieIsClaimed() {
  const atAttack = (mode) => {
    const state = phase5State({
      dice: true,
      cards: false,
      tracker: true,
      wome: false,
    });
    state.settings.map = mode;
    state.dice.pool = [die("Character")];
    engine.startWalk(state, "C5", "Fase 5");
    state.walk.node = "atkChar";
    state.walk.prompt = null;
    engine.run(state);
    return state.walk.trail.find((entry) => entry.node === "atkChar");
  };
  const auto = atAttack(engine.MAP_MODE.AUTO);
  ok(
    auto?.kind === TRAIL.SKIP && /^según el mapa, /.test(auto.why),
    "auto: the attack nobody can make is skipped, and the trail says why",
  );
  ok(!atAttack(engine.MAP_MODE.SUGGEST), "suggest: the player answers for it");
}
// An Army die moves two armies (rule 9): the app moves the first on the map, and the second is another one.
function secondMoveIsAnotherArmy() {
  const state = phase5State(
    { dice: true, cards: false, tracker: true, wome: false },
    STRATEGY.MILITARY,
  );
  state.settings.map = engine.MAP_MODE.AUTO;
  Object.assign(state.board.nations, { sauron: 0, isengard: 0, se: 0 });
  state.dice.pool = [die("Army")];
  engine.startWalk(state, "AR", "Ejército 4", { die: "Army", dieIndex: 0 });
  const plan = () =>
    engine.planFor(state, state.walk.page + "." + state.walk.node);
  const [first] = plan().moves;
  answerOnMap(state, "done");
  ok(
    !engine.armyAt(state.map, first.entry.place) &&
      engine.armyAt(state.map, first.to)?.side === engine.SIDE.SHADOW,
    "the first army has moved on the map",
  );
  const [second] = plan().moves;
  ok(
    state.walk.armyMoves === 1 &&
      second.entry.place !== first.to &&
      second.entry.place !== first.entry.place,
    "the second move is for another army (" +
      second.entry.place +
      " after " +
      first.entry.place +
      ")",
  );
  answerOnMap(state, "done");
  ok(
    state.walk.done && state.dice.pool[0].status === DIE_STATE.USED,
    "and then the die is spent",
  );
}
// An army that has joined another one with the first move has moved: the second move is not for the two together (rule 9).
function joinedArmyDoesNotMoveOn() {
  const state = phase5State(
    { dice: true, cards: false, tracker: true, wome: false },
    STRATEGY.MILITARY,
  );
  state.settings.map = engine.MAP_MODE.AUTO;
  Object.assign(state.board.nations, { sauron: 0, isengard: 0, se: 0 });
  state.dice.pool = [die("Army")];
  engine.startWalk(state, "AR", "Ejército 3", { die: "Army", dieIndex: 0 });
  const plan = () =>
    engine.planFor(state, state.walk.page + "." + state.walk.node);
  ok(state.walk.node === "moveM", "the two armies of Dunland join first");
  const joined = plan().moves.map(({ to }) => to);
  answerOnMap(state, plan().moves.length > 1 ? "movedBoth" : "done");
  ok(
    state.walk.done ||
      plan()?.moves?.every(({ entry }) => !joined.includes(entry.region)),
    "the second move is not for the army that has joined",
  );
}
// Phase 3 of the Corruption strategy with the map: the box about the Strongholds on the Fellowship's way is the map's. Only
// when nobody knows how the figure got where it is does the app ask for that, and it remembers the answer until the
// figure moves.
function huntFollowsTheFellowship() {
  const PASSED = /desde que salió de Rivendel/;
  const phase3 = (region, progress, passed) => {
    const state = phase5State({
      dice: true,
      cards: false,
      tracker: true,
      wome: false,
    });
    state.settings.map = engine.MAP_MODE.AUTO;
    state.strategy = STRATEGY.CORRUPTION;
    state.board.chars.saruman = MINION_STATUS.IN_PLAY;
    Object.assign(state.map, { fellowship: region, passed });
    Object.assign(state.board.fs, {
      progress,
      atStart: region === "rivendell",
    });
    again(state);
    return state;
  };
  // eight dice: with seven there is always one in the Hunt Box (winOr7)
  const again = (state) => {
    engine.recoverDice(state);
    engine.startPhase(state, PHASE.P3);
  };
  const inHunt = (state) => state.dice.hunt;
  for (const [what, place, dice] of [
    ["Moria ahead", ["rivendell", 2, false], 2],
    ["Moria behind", ["lorien", 0, "moria"], 2],
    ["nothing near Lórien", ["lorien", 0, false], 1],
  ]) {
    const state = phase3(...place);
    ok(
      !state.walk.prompt && inHunt(state) === dice,
      what +
        ": " +
        dice +
        " dice, and nothing is asked (" +
        inHunt(state) +
        ")",
    );
  }
  for (const [answer, dice, passed] of [
    [true, 2, true],
    [false, 1, false],
  ]) {
    const state = phase3("lorien", 0, null);
    ok(
      PASSED.test(state.walk.prompt?.text ?? ""),
      "the way to Lórien is not known: only that is asked (" +
        state.walk.prompt?.text +
        ")",
    );
    engine.answer(state, answer);
    ok(
      inHunt(state) === dice && state.map.passed === passed,
      "the answer " + answer + " gives " + dice + " dice and is remembered",
    );
    again(state);
    ok(
      !state.walk.prompt && inHunt(state) === dice,
      "and it is not asked again the next turn",
    );
  }
  // the dice of the ways equally short: rule 3, with nothing asked
  const fork = phase3("dimrillDale", 0, false);
  ok(
    !fork.walk.prompt && [1, 2].includes(inHunt(fork)),
    "a fork on the way goes to a die",
  );
  // «Sugerir»: the player answers, with the reading next to the question
  const told = phase3("rivendell", 2, false);
  told.settings.map = engine.MAP_MODE.SUGGEST;
  again(told);
  while (told.walk.prompt && told.walk.node !== "route")
    engine.answer(told, false);
  ok(
    /Moria/.test(told.walk.prompt?.map?.why ?? ""),
    "as a suggestion, the map says why",
  );
}
// «Asalto Implacable»: the bot hits its own army as long as it stays aggressive (rule 13), before the roll.
function combatCardTakesItsHits() {
  const assault = (regular) => {
    const state = battleOnMap(
      {
        [ASSAULT.attacker]: { sauron: { regular } },
        [ASSAULT.defender]: { gondor: { regular: 2 } },
      },
      ASSAULT,
      { cards: true },
    );
    state.cards.hand = ["sa028"];
    engine.startBattle(state, 1);
    const waits = ({ prompt, node }) =>
      prompt && prompt.type !== PROMPT.PLAY_CARD && node !== "removeCas";
    for (let guard = 0; waits(state.walk) && guard < 6; guard++)
      answerOnMap(
        state,
        state.walk.prompt.type === PROMPT.BATTLE_FORM
          ? engine.battleFacts(state, state.map)
          : "done",
      );
    return state;
  };
  const planned = (state) =>
    engine.planFor(state, state.walk.page + "." + state.walk.node)?.hits;
  const units = (state) => engine.armyAt(state.map, ASSAULT.attacker).units;
  for (const [regular, hits] of [
    [10, 2],
    [4, 1],
  ]) {
    const state = assault(regular);
    ok(
      state.walk.prompt?.combat && planned(state) === hits,
      regular + " Regulars take " + hits + " (" + planned(state) + ")",
    );
    answerOnMap(state, "done");
    ok(
      units(state) === regular - hits,
      "and the app takes them off the map (" + units(state) + ")",
    );
    fakeWindow.OJO_UI.setState(state);
    const panel = fakeWindow.promptHTML(state.walk);
    fakeWindow.OJO_UI.setState(null);
    ok(
      panel.includes("Su Carta de Combate, «Asalto Implacable», le dice: «") &&
        panel.includes("Se ha hecho " + hits + ": suma " + hits + "."),
      "the casualties say what the card does to the roll",
    );
  }
  // with a unit less it would be passive, so the card is not played
  const even = assault(3);
  ok(
    even.walk.prompt?.type !== PROMPT.PLAY_CARD && units(even) === 3,
    "an army with nothing to spare does not play it (rule 13)",
  );
}
// The bot plays, from its hand, the card given with an Event die.
function playsFromHand(card, armies, chars = {}) {
  const state = phase5State(
    { dice: true, cards: true, tracker: true, wome: false },
    engine.cardById[card].type === "Character"
      ? STRATEGY.CORRUPTION
      : STRATEGY.MILITARY,
  );
  state.settings.map = engine.MAP_MODE.AUTO;
  Object.assign(state.board.nations, { sauron: 0, isengard: 0, se: 0 });
  state.map.sarumanLead = 1;
  if (armies) {
    for (const id of Object.keys(state.map.armies)) delete state.map.armies[id];
    for (const [place, figures] of Object.entries(armies))
      for (const [nation, counts] of Object.entries(figures))
        engine.setArmy(state.map, place, nation, counts);
  }
  for (const [key, region] of Object.entries(chars)) {
    state.map.chars[key] = region;
    state.board.chars[key] = engine.MINION_STATUS.IN_PLAY;
  }
  state.cards.hand = [card];
  state.dice.pool = [die("Event"), die("Army")];
  engine.startWalk(state, "EV", "Evento", { die: "Event", dieIndex: 0 });
  return state;
}
// The cards that move armies: once the card is played the walk goes on by the Army page (rule 16), an army each time and
// never the same one, and it spends no other die. An attack ends it, and is the battle to come.
function cardMovesItsArmies() {
  const planOf = (state) =>
    engine.planFor(state, state.walk.page + "." + state.walk.node);
  // the moves of a walk, answered as its button does
  const march = (state) => {
    const moves = [];
    for (let guard = 0; guard < 6 && !state.walk.done; guard++) {
      if (state.walk.prompt.type !== PROMPT.ACTION) {
        answerOnMap(state, "ok");
        continue;
      }
      const plan = planOf(state);
      moves.push(...(plan.moves ?? [plan.attack]).map(({ entry }) => entry));
      answerOnMap(state, plan.attack ? "attacked" : "done");
    }
    return moves.map(({ region }) => region);
  };
  const four = playsFromHand("sa048");
  ok(playsCard(four, "sa048"), "«La Sombra se Mueve» is played");
  answerOnMap(four, "done");
  ok(
    !four.walk.done &&
      four.walk.march.card === "sa048" &&
      !four.walk.prompt.moveOrAttack &&
      four.walk.prompt.text === "Mover",
    "and the Army page says which army moves, with no attack",
  );
  const moved = march(four);
  ok(
    four.walk.done &&
      four.walk.result === WALK_RESULT.ACTION &&
      moved.length === 4 &&
      !moved.some((region, i) =>
        four.walk.march.moved.slice(0, i).includes(region),
      ),
    "four different armies move (" + moved.join(", ") + ")",
  );
  ok(
    four.dice.pool.map(({ status }) => status).join() ===
      [DIE_STATE.USED, DIE_STATE.AVAIL].join(),
    "with the die that played the card, and no other",
  );
  const halfway = playsFromHand("sa048");
  answerOnMap(halfway, "done");
  answerOnMap(halfway, "done");
  const loaded = engine.migrate(JSON.parse(JSON.stringify(halfway)));
  ok(
    loaded.walk.march.done === 1 && march(loaded).length === 3,
    "a game saved halfway goes on where it was",
  );
  for (const broken of [
    { card: "sa019", done: 0, moved: [] },
    { card: "sa048", done: -1, moved: [] },
    { card: "sa048", done: 1, moved: ["nowhere"] },
  ]) {
    const save = JSON.parse(JSON.stringify(halfway));
    save.walk.march = broken;
    let refused = false;
    try {
      engine.migrate(save);
    } catch {
      refused = true;
    }
    ok(refused, "a save with a wrong march is refused: " + broken.moved);
  }
  // two armies with a Nazgûl, or an attack with one
  const wraiths = playsFromHand("sa047", {
    gorgoroth: { sauron: { regular: 8, elite: 2, nazgul: 4 } },
    dolGuldur: { sauron: { regular: 8, elite: 2, nazgul: 4 } },
    orthanc: { isengard: { regular: 9, elite: 1 } },
  });
  answerOnMap(wraiths, "done");
  const led = march(wraiths);
  ok(
    led.length === 2 &&
      !led.includes("orthanc") &&
      wraiths.walk.march.moved.every(
        (region) => engine.armyAt(wraiths.map, region).totals.nazgul > 0,
      ),
    "«Los Espectros del Anillo…» moves two armies with a Nazgûl (" + led + ")",
  );
  const attack = playsFromHand("sa047", {
    osgiliath: { sauron: { regular: 8, elite: 2, nazgul: 3 } },
    minasTirith: { gondor: { regular: 2 } },
  });
  answerOnMap(attack, "done");
  march(attack);
  ok(
    attack.walk.done &&
      attack.walk.march.done === 1 &&
      attack.map.battle?.attacker === "osgiliath",
    "an attack ends it, and the battle is noted",
  );
  // only the Witch-king's army
  const captain = playsFromHand("sa036", null, { witchKing: "minasMorgul" });
  answerOnMap(captain, "done");
  const his = march(captain);
  ok(
    his.join() === "minasMorgul" &&
      captain.map.chars.witchKing === captain.walk.march.moved[0],
    "«El Capitán Negro al Mando» moves the Witch-king's army, and him with it",
  );
  // the player settles the card when the map is only a suggestion
  const told = playsFromHand("sa048");
  told.settings.map = engine.MAP_MODE.SUGGEST;
  answerOnMap(told, "done");
  ok(told.walk.done && !told.walk.march, "suggest: the card is the player's");
}
// The cards that make a besieging army attack: the siege is the battle to come, and the card stays with it.
function siegeCardAttacks() {
  const state = playsFromHand(
    "sa012",
    {
      minasTirith: { sauron: { regular: 6, elite: 2, nazgul: 2 } },
      [ASSAULT.defender]: { gondor: { regular: 2 } },
    },
    { witchKing: "minasTirith" },
  );
  ok(playsCard(state, "sa012"), "«Grond, Martillo Infernal» is played");
  answerOnMap(state, "done");
  ok(
    state.walk.done &&
      state.map.battle?.defender === ASSAULT.defender &&
      state.map.battle.card === "sa012",
    "the assault is noted with its card",
  );
  fakeWindow.OJO_UI.setState(state);
  engine.pressOnMap(state, {
    bot: "battle",
    battle: ASSAULT.attacker + ">" + ASSAULT.defender,
  });
  fakeWindow.OJO_UI.setState(null);
  ok(
    state.map.battle.card === "sa012",
    "picking the battle again does not lose the card",
  );
}
// Only the besieger is next to a garrison under siege (rule 5): an army of the bot's in the region beside it, however
// strong, does not assault the Stronghold with a Character die. Its own besieger does.
function onlyTheBesiegerAssaults() {
  const from = (armies, witchKing) => {
    const state = phase5State(
      { dice: true, cards: false, tracker: true, wome: false },
      STRATEGY.MILITARY,
    );
    Object.assign(state.board.nations, { sauron: 0, gondor: "war" });
    state.map = engine.newMap();
    for (const id of Object.keys(state.map.armies)) delete state.map.armies[id];
    for (const [place, nations] of Object.entries(armies))
      for (const [nation, counts] of Object.entries(nations))
        engine.setArmy(state.map, place, nation, counts);
    state.map.chars.witchKing = witchKing;
    return engine
      .characterAttacks(state, state.map, { attacks: true, moved: [] })
      .filter(({ value }) => value !== false)
      .map(({ entry, at }) => entry.region + ">" + at);
  };
  const strong = { sauron: { regular: 6, elite: 4 } };
  const garrison = { gondor: { regular: 2 } };
  const weak = { sauron: { regular: 1 } };
  ok(
    !from(
      { minasTirith: weak, "minasTirith:keep": garrison, lossarnach: strong },
      "lossarnach",
    ).length,
    "an army next to a siege does not assault the Stronghold",
  );
  ok(
    from(
      { minasTirith: strong, "minasTirith:keep": garrison },
      "minasTirith",
    ).join() === "minasTirith>minasTirith:keep",
    "the besieger does",
  );
  ok(
    from({ minasTirith: garrison, lossarnach: strong }, "lossarnach").join() ===
      "lossarnach>minasTirith",
    "without a siege, the army next to it attacks",
  );
}
// What the player has already changed on the map during a step is not put there again, unless they ask for it.
function movesNotPutDownTwice() {
  const state = phase5State(
    { dice: true, cards: false, tracker: true, wome: false },
    STRATEGY.MILITARY,
  );
  state.settings.map = engine.MAP_MODE.AUTO;
  Object.assign(state.board.nations, { sauron: 0, isengard: 0, se: 0 });
  state.dice.pool = [die("Muster")];
  engine.startWalk(state, "AR", "Ejército 4", { die: "Muster", dieIndex: 0 });
  state.walk.prompt.byHand = true;
  const again = JSON.parse(JSON.stringify(state));
  const board = JSON.stringify(state.map.armies);
  answerOnMap(state, "done");
  ok(
    JSON.stringify(state.map.armies) === board,
    "the map stays as the player left it",
  );
  engine.pressOnMap(again, { bot: "auto" });
  answerOnMap(again, "done");
  ok(
    JSON.stringify(again.map.armies) !== board,
    "«Que lo apunte la aplicación» gives the step back to the app",
  );
}
// The Nazgûl are where the list wants them: there is nothing to move, and the die goes to an Event.
function nazgulInPlaceSpendNoDie() {
  const state = phase5State({
    dice: true,
    cards: false,
    tracker: true,
    wome: false,
  });
  state.settings.map = engine.MAP_MODE.AUTO;
  state.map.fellowship = "goblinsGate";
  state.dice.pool = [die("Character")];
  const atMove = () => {
    engine.startWalk(state, "CH", "Personaje 2", {
      die: "Character",
      dieIndex: 0,
    });
    Object.assign(state.walk, { page: "CH", node: "move", prompt: null });
    engine.run(state);
  };
  atMove();
  const ties = { ...state.map.ties };
  engine.carryOut(state, "CH.move", "done");
  state.map.ties = ties; // the same dice between equal places
  atMove();
  ok(
    state.walk.trail.some(
      ({ node, why }) => node === "move" && /ya están donde/.test(why ?? ""),
    ) && state.walk.page === "EV",
    "with every Nazgûl in place the bot looks for an Event",
  );
}
// A minion enters play on the map too: Saruman in Orthanc and the Witch-king where his list says.
function minionsEnterPlayOnTheMap() {
  const mustered = (setUp) => {
    const state = phase5State(
      { dice: true, cards: false, tracker: true, wome: false },
      STRATEGY.MILITARY,
    );
    state.settings.map = engine.MAP_MODE.AUTO;
    setUp(state);
    state.dice.pool = [die("Muster")];
    engine.startWalk(state, "MU", "Alistar 2", {
      die: DIE_REQUIREMENT.MUSTER,
      dieIndex: 0,
    });
    let guard = 0;
    while (state.walk.prompt && guard++ < 12)
      answerOnMap(state, defaultAnswer(state.walk.prompt));
    return state;
  };
  const saruman = mustered(({ board }) => (board.nations.isengard = 0));
  ok(
    saruman.map.chars.saruman === "orthanc" &&
      saruman.board.chars.saruman === MINION_STATUS.IN_PLAY,
    "Saruman enters play in Orthanc",
  );
  const witchKing = mustered(({ board }) => {
    Object.assign(board.nations, { sauron: 0, gondor: FP_STANCE.WAR });
    board.chars.saruman = MINION_STATUS.IN_PLAY;
  });
  ok(
    engine.armyAt(witchKing.map, witchKing.map.chars.witchKing)?.side ===
      engine.SIDE.SHADOW,
    "the Witch-king enters play with an army of the Shadow",
  );
}
// «El Rey Brujo ha sido reclutado»: the app knows by the step before, but not when he had already come by another die.
function witchKingMusteredOrNot() {
  const atPlacement = (setUp, answer) => {
    const state = phase5State({
      dice: true,
      cards: false,
      tracker: true,
      wome: false,
    });
    setUp?.(state.board);
    state.dice.pool = [die("Muster")];
    engine.startWalk(state, "CH", "Personaje 3 / Reclutar al Rey Brujo", {
      die: DIE_REQUIREMENT.MUSTER,
      dieIndex: 0,
    });
    let guard = 0;
    while (state.walk.prompt && state.walk.node !== "musteredWK" && guard++ < 8)
      engine.answer(state, answer);
    return state;
  };
  const asked = (state) =>
    state.walk.trail.find((entry) => entry.node === "musteredWK");
  const placed = atPlacement(null, "done");
  ok(
    asked(placed)?.auto &&
      asked(placed).answer === "Sí" &&
      placed.board.chars.witchKing === MINION_STATUS.IN_PLAY,
    "placed by this die, he enters play",
  );
  const refused = atPlacement(null, "no");
  ok(
    asked(refused)?.answer === "No" &&
      refused.board.chars.witchKing === MINION_STATUS.AVAILABLE,
    "not placed, he does not",
  );
  const before = atPlacement(
    (board) => (board.chars.witchKing = MINION_STATUS.IN_PLAY),
    "done",
  );
  ok(
    before.walk.node === "musteredWK" &&
      before.walk.prompt?.type === PROMPT.YES_NO,
    "already in play, the player says whether this die brought him",
  );
}
// The map changes while a question waits: it is asked again, and answered if the map can now, in one step to undo.
function questionAskedAgainAfterTheMap() {
  const ui = fakeWindow.OJO_UI;
  withFakeDocument(() => {
    const state = phase5State({
      dice: true,
      cards: false,
      tracker: true,
      wome: false,
    });
    state.settings.map = engine.MAP_MODE.OFF;
    state.dice.pool = [die("Army")];
    engine.startWalk(state, "C5", "Fase 5");
    ui.setState(state);
    ui.setHistory([]);
    ui.askAgain();
    ok(
      ui.history.length === 0 && state.walk.prompt?.type === PROMPT.YES_NO,
      "a question that stays the same leaves nothing to undo",
    );
    state.settings.map = engine.MAP_MODE.AUTO;
    ui.askAgain();
    ok(
      ui.history.length === 1 &&
        ui.state.walk.trail.some(({ why }) => /según el mapa/.test(why ?? "")),
      "the map answers what it could not before",
    );
  });
}
// «Sugerir» tells what the map says and still asks. «Que conteste siempre el mapa», beside it, turns «Responder» on and
// answers the question that was open, all in one step to undo; the prepared opening, with answers of its own, has no such
// button.
function theMapAnswersFromNowOn() {
  const ui = fakeWindow.OJO_UI;
  const LET = "Que conteste siempre el mapa";
  withFakeDocument(() => {
    const state = phase5State({
      dice: true,
      cards: false,
      tracker: true,
      wome: false,
    });
    state.settings.map = engine.MAP_MODE.SUGGEST;
    state.dice.pool = [die("Army")];
    engine.startWalk(state, "C5", "Fase 5");
    ui.setState(state);
    ui.setHistory([]);
    const { node } = state.walk;
    ok(
      state.walk.prompt?.map && fakeWindow.promptHTML(state.walk).includes(LET),
      "a question the map can answer offers to leave them to it",
    );
    state.mentor = { opening: { on: true } };
    ok(
      !fakeWindow.promptHTML(state.walk).includes(LET),
      "not in the prepared opening",
    );
    delete state.mentor;
    fakeWindow.onMapAnswers();
    const { settings, walk } = ui.state;
    ok(
      settings.map === engine.MAP_MODE.AUTO &&
        walk.trail.some((entry) => entry.node === node && entry.auto) &&
        !(walk.node === node && walk.prompt),
      "from then on the map answers, the open question included",
    );
    ok(ui.history.length === 1, "in one step to undo");
  });
}
// Saruman's Leadership is on his card: asked once, noted on the map and kept for the next games.
function sarumanLeadershipAskedOnce() {
  const ui = fakeWindow.OJO_UI;
  const stored = new Map();
  globalThis.localStorage = {
    getItem: (key) => stored.get(key) ?? null,
    setItem: (key, value) => stored.set(key, String(value)),
    removeItem: (key) => stored.delete(key),
  };
  try {
    withFakeDocument(() => {
      const state = phase5State({
        dice: true,
        cards: false,
        tracker: true,
        wome: false,
      });
      ok(
        fakeWindow.sarumanHTML(state) === "",
        "nothing is asked while he is not in play",
      );
      state.map.chars.saruman = "orthanc";
      ok(
        /Mira la carta de Saruman/.test(fakeWindow.sarumanHTML(state)),
        "once he is, the player reads it on his card",
      );
      ui.setState(state);
      fakeWindow.onBotMap({ bot: "saruman", lead: "2" });
      ok(
        ui.state.map.sarumanLead === 2 &&
          fakeWindow.sarumanHTML(ui.state) === "" &&
          JSON.stringify([...stored.values()]).includes("sarumanLead"),
        "and it is not asked again, in this game or the next",
      );
    });
  } finally {
    delete globalThis.localStorage;
  }
}
// The walk panel: the way to a question or an action is told folded under it (the details tag is whole),
// the card check shows its glossary word as a term, not as *jugable*, and the game log shows its text without markers.
function walkPanelMarkup() {
  const ui = fakeWindow.OJO_UI;
  withFakeDocument(() => {
    const state = phase5State({
      dice: true,
      cards: true,
      tracker: true,
      wome: false,
    });
    state.settings.map = engine.MAP_MODE.SUGGEST;
    state.cards.hand = [TILE_CARD];
    state.dice.pool = [die("Character")];
    engine.startWalk(state, "C5", "Fase 5");
    state.walk.node = "playChar";
    state.walk.prompt = null;
    engine.run(state);
    ui.setState(state);
    ok(
      state.walk.prompt?.type === PROMPT.CONFIRM &&
        /<details class="history" data-key="[^"]*"><summary>Cómo ha llegado el Ojo a esta pregunta/.test(
          fakeWindow.gameHTML(),
        ),
      "the trail of a walk still running is folded under the question",
    );
    const question = fakeWindow.promptHTML(state.walk);
    ok(
      question.includes('data-term="jugable"') &&
        !question.includes("*jugable*"),
      "the card check shows «jugable» as a glossary term",
    );
    driveWalk(state, []);
    ok(
      state.walk?.done &&
        /<details class="history" data-key="[^"]*\|done"><summary>Cómo lo ha decidido el Ojo/.test(
          fakeWindow.gameHTML(),
        ),
      "the trail of a finished walk is folded",
    );
    engine.log(state, "El Ojo: Mover el máximo *valor* a la región");
    const screen = fakeWindow.gameHTML();
    ok(
      screen.includes("Mover el máximo valor a la región") &&
        !screen.includes("*valor*"),
      "the game log shows its text without glossary markers",
    );
  });
}
const SCENARIOS = [
  ["siege", onlyTheBesiegerAssaults],
  ["log", logRecordsEachStepOnce],
  ["cardmap", mapAnswersCardBoardQuestions],
  ["cardno", playerRefusesACard],
  ["cardno", playerRefusesACombatCard],
  ["cardmuster", cardsMusterOnTheMap],
  ["battlemap", mapPlaysARoundOfBattle],
  ["threatattack", moveTowardsThreatCanAttack],
  ["battlemap", playerLeavesTheBattle],
  ["battlemap", assaultNeedsAnElite],
  ["battlemap", siegeCardGivesThreeRounds],
  ["battlemap", playerSwapsAnEliteToGoOn],
  ["battlemap", wipedOutArmyEndsTheBattle],
  ["battlemap", attackCountsOnce],
  ["battlemap", battleSettledOnTheTable],
  ["turn", turnsFollowTheDice],
  ["turn", playerAttacksFromTheMap],
  ["map", ruledOutBeforeADieIsClaimed],
  ["map", secondMoveIsAnotherArmy],
  ["map", joinedArmyDoesNotMoveOn],
  ["map", huntFollowsTheFellowship],
  ["battlemap", combatCardTakesItsHits],
  ["cardmarch", cardMovesItsArmies],
  ["cardmarch", siegeCardAttacks],
  ["map", movesNotPutDownTwice],
  ["map", nazgulInPlaceSpendNoDie],
  ["map", minionsEnterPlayOnTheMap],
  ["map", witchKingMusteredOrNot],
  ["map", questionAskedAgainAfterTheMap],
  ["map", theMapAnswersFromNowOn],
  ["map", sarumanLeadershipAskedOnce],
  ["markup", walkPanelMarkup],
  ["map", mapReadsTheThreatBox],
  ["levels", levelsChangeTheHuntAllocation],
  ["levels", levelsChooseCards],
  ["levels", sharperLevelsJudgeTheCards],
  ["levels", easyKeepsItsRings],
  ["levels", oldSavesArePlayedOnNormal],
  ["legal", aCardNeedsADieThatPlaysIt],
  ["legal", cardChecksLastOneAction],
  ["legal", huntMaximumWithDiceOff],
  ["legal", sorcererDrawsInTheFirstRound],
  ["legal", witchKingActivatesTheFreePeoples],
  ["legal", lidlessEyeNeedsAnotherDie],
  ["legal", ringLogIsInSpanish],
  ["legal", factionImprovementsNeedTheirFaction],
  ["legal", victoryFollowsTheRulebook],
  ["7.1", reservedMusterDieIsUsedOrSpent],
  ["7.1", twoReservedDiceBothUsed],
  ["7.2", musterDieAskedAgainAfterReserve],
  ["7.2", reservedDieIsNotSpentAsArmyDie],
  ["ring", ringUsedOnceOnlyWhenHeld],
  ["6.1", militaryPhase5PlaysRevealedCardAndPalantirDraws],
  ["6.2", balrogOnTableOfferedAsDurinsBane],
  ["6.3", actionsUpdateTheTracker],
  ["faction", recruitCardKeepsFactionOutOfPlay],
  ["6.4", lidlessEyeMovesDiceNotItsOwn],
  ["6.4", lidlessEyeTopsUpToThree],
  ["6.5", huntMinimumAskedOnZeroDicePaths],
  ["6.5", rule34CapsHuntAllocations],
  ["6.6", tableTriggersDiscardOrAsk],
  ["6.6", threatsAndPromisesAsksOnActivation],
  ["6.6", declaringTheFellowshipAsksAboutTableCards],
  ["6.7", callToBattleCardsIgnoreInitiative],
  ["7.3/7.4", battleOpenResetAndRunGuard],
  ["7.3/7.4", sideWalkKeepsTheBattleOpen],
  ["ui", phaseWithoutAWalkKeepsThePhase],
  ["ui", openingJumpAddsNoUndoStep],
  ["ui", battleDraftSurvivesRendersNotANewGame],
  ["migrate", migrateUpgradesOldSaves],
  ["migrate", womeDecksLeaveOutReplacedCards],
  ["save", hostileSavesAreRefused],
  ["save", hostileTextIsEscaped],
  ["save", unrenderableActionKeepsTheGame],
  ["save", corruptSlotsReadAsEmpty],
  ["save", corruptDebugRecordsAreDropped],
  ["save", noteGoesOnTheOpenAction],
  ["save", failedLoadClosesItsRecord],
  ["decks", emptyEventDecksFallBack],
  ["decks", drawStepWithNoCardKeepsTheDie],
  ["faction", servantsOfSauronCannotDrawItself],
  ["faction", factionDeckReshuffledWhenItRunsOut],
  ["faction", factionCardsNeedTheirFaction],
  ["faction", palantirDrawsAfterAFactionCard],
  ["faction", palantirDrawAboveTheHandLimitDiscards],
  ["dice", wildResultOnlyForFactionSteps],
  ["dice", ringMakesNoFactionDie],
  ["dice", messengerMusterDieActsAsArmyOncePerTurn],
  ["army", armyDieMovesTwoArmies],
  ["army", exposedMoveFallsBackToCharacterDie],
  ["6.6", wornWithSorrowAsksAndWormtongueOnSaruman],
  ["7.1", reservedDieCannotBeReservedAgain],
  ["muster", musterChoiceCardAutoAnswered],
  ["muster", mouthOfSauronNeedsFreePeoplesAtWarOrMordor],
  ["muster", eliminatedMinionIsNeverMusteredAgain],
  ["muster", choiceAnswerMustBeAnOption],
  ["fp", forcedDiscardPaysArmyCharacterAndActionDie],
  ["draft", discardLoopDiscardsOneCardAtATime],
  ["draft", armyMusterDieTriesMuster3First],
  ["draft", retreatedDefenderSendsBotToAdvance],
  ["draft", secondAttackingQuestionReusesTheRound],
  ["draft", noSetAsideDieFallsThroughToDiscard],
  ["draft", eventPageChecksTheDie],
  ["migrate", savedWalkFromReleasedFlowchartResumes],
  ["migrate", version61ArmyWalkResumesAndEnds],
  ["migrate", oldArmyMovePromptGetsBothMoves],
  ["migrate", migratedWalkHasEveryField],
  ["migrate", migratedArmyStartForEveryArmyJump],
  ["draft", reservedDieSpentBeforeDiscardingAnother],
  ["draft", reservedDieSpentWithDiceOff],
  ["calc", captainOfTheWestCountsOnce],
  ["calc-level", calculatorTellsTheLevel],
  ["rings", ringReturnedWhenItsStepIsNotPossible],
  ["rings", ringUsedOnlyWhereRule46Allows],
  ["rings", mordorWinRingPartAsksWholeBoldCondition],
  ["rings", diceOffRingOfferedAndTurnedBack],
  ["rings", ringSettledWhereTheDieGoes],
  ["rings", ringSettledAtTheNextBoldBox],
  ["rings", ringChangedHeldDieIsNotRestored],
  ["migrate", ringStateFromRevision2Migrates],
  ["draft", unknownStartPointThrows],
  ["draft", ringJumpSkipsAStartPointThatIsGone],
  ["draft", jumpModalDieComesFromThePool],
  ["draft", walkWithoutADie],
];
function main() {
  seedRandom(1);
  for (const [number, scenario] of SCENARIOS) {
    scenarioNumber = number;
    scenario();
  }
  console.log(fails ? fails + " failure(s)" : "all scenarios passed");
  process.exit(fails ? 1 : 0);
}
main();
