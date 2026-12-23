// What the board copy says the bot does at each box that moves, places or musters its figures: PLANS joins a box to the
// engine's plan for it (engine/army-plan.js, battle-plan.js, card-plan.js, figure-plan.js, muster-plan.js) with the die in
// use. The walk skips a box the map is sure the bot cannot carry out (rule 36) and answers a list by its plan;
// walk/carry-out.js says the plan and puts it on the board. Imports only the engine, so the decisions and the screens may
// both use it.
import * as engine from "../engine/index.js";
import { DIE_REQUIREMENT, TRAIL, cardById } from "../engine/index.js";
import { PROMPT } from "./prompt.js";

// The board copy may be read: the option is on and the copy is kept up to date (not the start of an old save).
export const mapUsable = (state) =>
  state.settings.map !== engine.MAP_MODE.OFF &&
  !!state.map &&
  !state.map.fromStart;
// «Responder»: the map also answers for the player what it is sure of.
export const mapDecides = (state) =>
  mapUsable(state) && state.settings.map === engine.MAP_MODE.AUTO;

// ---- The die in use

// A Character die: only an army with a Leader or a Character, one move or one attack.
export const LED_DIE = { ...engine.ANY_DIE, led: true };
// What the die the walk holds lets an army do. On the Army page an Army die moves two armies (rule 9); in the second
// pass one move is left, for an army other than the one that moved. A card that moves armies (engine/card-plan.js) does it
// one by one, and only the first may attack instead.
function cardInUse({ card, done, moved }) {
  const { attacks, only } = engine.cardMarch(card);
  const known = moved.filter(Boolean);
  return {
    ...engine.ANY_DIE,
    led: !!only,
    attacks: attacks && !done,
    moved: known.length < done ? "unknown" : known,
    only,
  };
}
export function dieInUse({ walk }) {
  if (walk.page === "CH") return LED_DIE;
  if (walk.page !== "AR") return engine.ANY_DIE;
  if (walk.march) return cardInUse(walk.march);
  if (walk.die === DIE_REQUIREMENT.CHARACTER) return LED_DIE;
  if (walk.armyMoves)
    return {
      ...engine.ANY_DIE,
      attacks: false,
      moved: walk.armyMoved ? [walk.armyMoved] : "unknown",
    };
  return {
    ...engine.ANY_DIE,
    moves: walk.die === DIE_REQUIREMENT.ARMY ? 2 : 1,
  };
}
// The army that an Army die moves first, or a card moves: the region where it is now.
export function noteArmyMoved(state, to) {
  const walk = state.walk;
  if (walk?.page !== "AR" || walk.done) return;
  if (walk.march) walk.march.moved[walk.march.done] = to;
  else if (!walk.armyMoves) walk.armyMoved = to;
}

// ---- Answering a threat

// The boxes that lead to the "Move" of the threat column, and the move each one is about.
const THREAT_BOXES = {
  "AR.formMob": "form",
  "C5.createMob": "form",
  "M5.createMob": "form",
  "AR.incVal": "reinforce",
  "C5.incTroops": "reinforce",
  "M5.incTroops": "reinforce",
  "AR.towardsThreat": "towards",
  "C5.routeThreat": "towards",
  "M5.routeThreat": "towards",
};
// The last of them that was answered Yes.
function threatBox({ trail }) {
  const entry = trail.findLast(
    ({ kind, page, node, answer }) =>
      kind === TRAIL.QUESTION &&
      answer === "Sí" &&
      Object.hasOwn(THREAT_BOXES, page + "." + node),
  );
  return entry ? THREAT_BOXES[entry.page + "." + entry.node] : null;
}
function threatMove(state, map, die) {
  const box = threatBox(state.walk);
  return box
    ? engine.threatMovePlan(state, map, die, box)
    : { unsure: "no sabe qué casilla ha llevado a este paso" };
}
// Rule 10: a Nazgûl or a minion on its own raises the value of the garrison under threat only with a Character die.
// Whether one can: there is such a die, one of them is elsewhere and the garrison can use more Leadership (three-valued).
export function aloneMayReinforce(state, map) {
  const die = state.settings.dice
    ? !!engine.findDie(state, DIE_REQUIREMENT.CHARACTER)
    : (state.walk.dieAns?.[DIE_REQUIREMENT.CHARACTER] ?? null);
  const short = engine.threats(state, map).map(({ stronghold, threat }) => {
    const place = engine.garrisonPlace(map, stronghold);
    const elsewhere =
      engine.nazgulInPlay(map) > engine.nazgulIn(map, stronghold) ||
      ["witchKing", "mouth"].some(
        (key) => map.chars[key] && map.chars[key] !== stronghold,
      );
    return engine.all3([
      threat,
      elsewhere,
      place ? engine.shortOfLeadership(map, place) : false,
    ]);
  });
  return engine.all3([die, engine.any3(short)]);
}
function moveWithCharacterDie(state, map) {
  const plan = threatMove(state, map, LED_DIE);
  return plan.none &&
    threatBox(state.walk) === "reinforce" &&
    aloneMayReinforce(state, map) !== false
    ? {
        unsure:
          "un Nazgûl o un Servidor puede entrar solo en el Baluarte (regla 10)",
      }
    : plan;
}

// ---- Mustering

// With a card, the card says how many figures and which. The last word of the page's two boxes about cards: a card the
// player refuses (walk/answers.js) takes the walk through them again.
const CARD_BOXES = new Set(["musterCard", "cardChoice"]);
export function musterByCard(walk) {
  const last = walk.trail.findLast(
    ({ page, node, answer }) => page === "MU" && CARD_BOXES.has(node) && answer,
  );
  return last?.node === "cardChoice" && last.answer === "Sí";
}
const muster = (node) => (state, map) => {
  const { walk } = state;
  const box = node ? engine.nextMusterBox(map, node) : engine.musterBoxOf(walk);
  if (!box) return null;
  if (!musterByCard(walk)) return engine.musterPlan(state, map, box);
  return walk.chosen ? engine.cardPlan(state, map, walk.chosen, box) : null;
};
// The card the bot is about to play: what it does on the map.
function playedCard(state, map) {
  const { prompt } = state.walk;
  return prompt?.type === PROMPT.PLAY_CARD && !prompt.combat
    ? engine.cardPlan(state, map, prompt.card)
    : null;
}
const witchKing = (state, map) => ({
  char: "witchKing",
  ...engine.witchKingPlan(state, map),
});
const mouth = (state, map) => ({
  char: "mouth",
  ...engine.mouthPlan(state, map),
});
// The minion the list has picked enters play: Saruman in Orthanc, the Witch-king by his own list and the Mouth of Sauron
// by the one of the Muster page.
function minion(state, map) {
  const pick = state.walk.minionPick;
  if (!pick) return null;
  if (pick === "Rey Brujo") return witchKing(state, map);
  if (pick === "Boca de Sauron")
    return { char: "mouth", from: null, ...engine.mouthEntryPlan(state, map) };
  return engine.controller(map, "orthanc") === engine.SIDE.SHADOW
    ? {
        char: "saruman",
        from: null,
        to: "orthanc",
        why: ["es la única región donde puede estar"],
      }
    : { unsure: "la Sombra ya no controla Orthanc" };
}

// ---- The battle

// The facts the bot chooses its Combat card by are the ones on the map: once the player has put them right, the map is not
// the table.
export function factsAsMapped(state, map) {
  const { battle } = state;
  return (
    !!battle &&
    Object.entries(engine.battleFacts(state, map)).every(([key, value]) =>
      key === "witchKing" ? !!battle[key] === value : battle[key] === value,
    )
  );
}
// The Combat cards by which the bot takes hits on its own army before the roll, with the most it may take.
const OWN_HITS = { "Asalto Implacable": 2 };
function combatCard(state, map) {
  const { prompt } = state.walk;
  if (prompt?.type !== PROMPT.PLAY_CARD || !prompt.combat) return null;
  const most = OWN_HITS[cardById[prompt.card].combatTitle];
  return most && engine.battleOf(map) && factsAsMapped(state, map)
    ? engine.ownHitsPlan(state, map, most)
    : null;
}
// "Downgrade an Elite to go on with the siege": whoever attacks does it, so in the player's own assault the step is theirs.
function downgrade(state, map) {
  const battle = engine.foughtBattle(map);
  return battle && !battle.shadowAttacks && engine.isKeep(battle.shadow)
    ? null
    : engine.downgradePlan(state, map);
}

// ---- The plan of each box

const led = (plan) => (state, map) => plan(state, map, LED_DIE);
const settlement = (whole) => (state, map, die) =>
  engine.settlementPlan(state, map, die, whole);
const PLANS = {
  "AR.attackT": engine.threatAttackPlan,
  "C5.atkChar": led(engine.threatAttackPlan),
  "M5.atkChar": led(engine.threatAttackPlan),
  "C5.atkArmy": engine.threatAttackPlan,
  "M5.atkArmy": engine.threatAttackPlan,
  "AR.moveT": threatMove,
  "C5.moveChar": moveWithCharacterDie,
  "M5.moveChar": moveWithCharacterDie,
  "AR.moveExposed": engine.exposedPlan,
  "AR.atkPri": engine.targetAttackPlan,
  "AR.attackA": engine.targetAttackPlan,
  "AR.moveFs": engine.fellowshipPlan,
  "AR.move1": settlement(false),
  "AR.moveSet": settlement(true),
  "AR.mergePri": engine.mergePlan,
  "AR.moveM": engine.mergePlan,
  "AR.movePri": engine.towardsTargetPlan,
  "AR.moveAttack": engine.towardsTargetPlan,
  "AR.nonMobPri": engine.otherMovePlan,
  "AR.moveN": engine.otherMovePlan,
  "CH.attack": engine.characterAttackPlan,
  "CH.nazPri": engine.nazgulPlan,
  "CH.move": engine.nazgulPlan,
  "CH.wkPri": witchKing,
  "CH.moveMuster": witchKing,
  "CH.mosPri": mouth,
  "CH.moveToArmy": mouth,
  "MU.musterMinion": minion,
  "MU.armyPri": muster("armyPri"),
  "MU.settlePri": muster("settlePri"),
  "MU.pEliteReg1": muster("pEliteReg1"),
  "MU.pEliteReg2": muster("pEliteReg2"),
  "MU.pEliteReg3": muster("pEliteReg3"),
  "MU.pEliteNaz": muster("pEliteNaz"),
  "MU.pNazNaz": muster("pNazNaz"),
  "MU.pRegNaz": muster("pRegNaz"),
  "MU.musterE": muster(null),
  "MU.musterEnd": muster(null),
  "MU.musterCardA": playedCard,
  "EV.playA": playedCard,
  "EV.playB": playedCard,
  "EV.playC": playedCard,
  "EV.playD": playedCard,
  "EV.playChar": playedCard,
  "M5.playCharDie": playedCard,
  "M5.playEventDie": playedCard,
  "BA.playCard": combatCard,
  "BA.downgrade": downgrade,
  "BA.retreatIn": engine.shutInPlan,
  "BA.regionPri": engine.retreatPlan,
  "BA.retreat": engine.retreatPlan,
  "BA.moveMax": engine.advancePlan,
};
export const hasPlan = (key) => Object.hasOwn(PLANS, key);
// The plan of the box the walk stands at, or null for a box without one: {moves | attack | figures | upgrade | char | hits, why},
// {tie} still to be rolled, {unsure} or {none}. It changes nothing: the screens call it each time they are drawn.
export function planFor(state, key) {
  if (!hasPlan(key) || !state.walk || !mapUsable(state)) return null;
  if (!state.settings.tracker)
    return {
      unsure: "sin el Seguimiento no sabe qué Naciones están En Guerra",
    };
  return engine.reading(() => PLANS[key](state, state.map, dieInUse(state)));
}
// The same with its ties rolled (rule 3), for the walk with «Responder».
const MOST_ROLLS = 16;
export function settledPlan(state, key) {
  let plan = planFor(state, key);
  for (let i = 0; plan?.tie && i < MOST_ROLLS; i++) {
    engine.rollTie(state, plan.tie, engine.REGION_NAME);
    plan = planFor(state, key);
  }
  return plan;
}
// Rule 36, with «Responder»: why the bot cannot do what the box says, when the map is sure of it; else null.
export function mapRefuses(state, key) {
  const plan = mapDecides(state) ? settledPlan(state, key) : null;
  if (!plan?.none) return null;
  return (
    "según el mapa, " + (plan.needless ? "no hace falta: " : "") + plan.none
  );
}
// The same for the steps of the Character page, which also have nothing to do when the figures are already in their place.
export function mapStays(state, key) {
  const refused = mapRefuses(state, key);
  if (refused || !mapDecides(state)) return refused;
  const plan = planFor(state, key);
  if (plan?.board && !plan.moves.length)
    return "según el mapa, los Nazgûl ya están donde les toca";
  return plan?.char && plan.to && plan.from === plan.to
    ? "según el mapa, ya está donde le toca"
    : null;
}
// A plan in words, after «the bot».
export function planSays(plan) {
  if (plan.attack) return engine.armyPlanWords(plan);
  if (plan.card && !plan.moves) return engine.cardPlanWords(plan);
  if (plan.figures || plan.upgrade) return engine.planWords(plan);
  if (plan.char === "saruman") return "pone a Saruman en Orthanc";
  if (plan.char === "mouth") return engine.mouthWords(plan);
  if (plan.char) return engine.witchKingWords(plan);
  if (plan.board) return engine.nazgulWords(plan);
  if (plan.reduce) return engine.downgradeWords(plan);
  if (plan.hits) return engine.ownHitsWords(plan);
  if (plan.ends) return engine.battleMoveWords(plan);
  return engine.armyPlanWords(plan);
}
