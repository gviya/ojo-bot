// The phase driver: which page a phase walks, starting a phase or a battle round, what follows a finished walk, the
// next turn.
import * as engine from "../engine/index.js";
import { PHASE, PHASE_LABEL, STRATEGY, TRAIL } from "../engine/index.js";
import { abandonWalk, beginWalk, trail } from "./core.js";
import { normalizeText } from "./graph.js";
import { mapDecides, mapUsable } from "./map-plans.js";
import { PROMPT, WALK_RESULT, phaseFromResult } from "./prompt.js";
import { run, startWalk } from "./run.js";

export function phasePage(state) {
  return state.strategy === STRATEGY.MILITARY ? "M14" : "C14";
}
export function phase5Page(state) {
  return state.strategy === STRATEGY.MILITARY ? "M5" : "C5";
}
// Between two of the bot's actions the Free Peoples act and the board changes, so a card that was not playable may be
// playable now and the other way round: what the player answered about cards lasts for one action only. So do the dice
// rolled for the ties on the map (engine/choice.js).
function forgetLastAction(state) {
  state.playable = {};
  state.situational = {};
  if (state.map) state.map.ties = {};
}
export function startPhase(state, phase) {
  const page = phasePage(state);
  if (phase === PHASE.SETUP) {
    startWalk(state, "C14", "Inicio de la partida");
    return;
  }
  if (phase === PHASE.P1) {
    state.phase = PHASE.P1;
    if (mapUsable(state)) engine.reviewCampaign(state);
    startWalk(state, page, "Fase 1");
    return;
  }
  if (phase === PHASE.P2) {
    state.phase = PHASE.P2;
    if (state.strategy === STRATEGY.CORRUPTION)
      startWalk(state, "C14", "Fase 2");
    return;
  }
  if (phase === PHASE.P3) {
    state.phase = PHASE.P3;
    startWalk(state, page, "Fase 3");
    return;
  }
  if (phase === PHASE.P4) {
    state.phase = PHASE.P4;
    startWalk(state, page, "Fase 4");
    return;
  }
  if (phase === PHASE.P5) {
    state.phase = PHASE.P5;
    closeBattle(state);
    forgetLastAction(state);
    startWalk(state, phase5Page(state), "Fase 5");
  }
}
// The battle left on the map is over once the bot goes on to its next action or the turn ends, and so is the time to
// advance into a region the player has won (engine/consequences.js).
function closeBattle(state) {
  if (!mapUsable(state)) return;
  if (state.map.battle?.counted) engine.endBattle(state);
  engine.leaveAdvance(state);
}
// Nobody fights another round: whoever attacks stops, or the battle has been settled some other way (`why`, in words).
export function stopBattle(state, why) {
  const walk = state.walk;
  state.battleOpen = false;
  if (mapUsable(state)) engine.endBattle(state);
  if (walk?.done && walk.entry.page === "BA") {
    walk.result = WALK_RESULT.END;
    trail(state, { kind: TRAIL.END, text: why });
  }
  engine.log(state, why);
}
// The battle of an attack has been fought on the table, without the Battle page: the attack counts all the same
// (engine/consequences.js) and what it cost is the player's to note. The walk that ended in it remembers it.
export function settledOnTable(state) {
  if (mapUsable(state)) engine.countAttack(state);
  stopBattle(state, "La batalla se ha resuelto en la mesa.");
  if (state.walk?.done) state.walk.fought = true;
}
// A round starts with a prompt when something has to be settled first: the facts the bot's combat cards depend on, whether
// the player's army goes on fighting where it could leave, or which Elite the player swaps to go on with an assault. A
// battle the map answers for always does: the prompt says who fights and who stays out of it.
function settlesFirst(state, round) {
  if (state.settings.cards) return true;
  if (!mapUsable(state)) return false;
  const { map } = state;
  if (mapDecides(state) && engine.battleOf(map)) return true;
  return (
    engine.waysOut(map, round).length > 0 ||
    (round > 1 &&
      engine.foughtBattle(map)?.shadowAttacks === false &&
      engine.elitesToSwap(state, map).length > 0)
  );
}
// round: 1, or 2 for the next one, whichever it is. The battle on the map keeps the count.
export function startBattle(state, round) {
  let battleRound = round;
  if (mapUsable(state)) {
    const { battle } = state.map;
    if (round === 1) engine.leaveAdvance(state);
    if (battle) {
      battleRound = round === 1 ? 1 : (battle.round ?? 1) + 1;
      battle.round = battleRound;
    }
  }
  beginWalk(
    state,
    "BA",
    round === 1 ? "Batalla" : "Batalla (siguiente ronda)",
    { battleRound },
  );
  if (settlesFirst(state, round)) {
    state.walk.prompt = {
      type: PROMPT.BATTLE_FORM,
      round: battleRound,
      text: "Detalles de la batalla (sirven para decidir qué Cartas de Combate puede jugar el Ojo)",
    };
    return;
  }
  if (mapUsable(state)) engine.countAttack(state);
  run(state);
}
// The phase a walk's end point names ("Phase 5" → p5).
const PHASE_BY_LABEL = Object.fromEntries(
  Object.entries(PHASE_LABEL).map(([phase, label]) => [label, phase]),
);
// After a walk ends: remember whether a battle is still open, and move the phase on when the walk reached the next start point.
// finishedBefore is the walk that was already done when the action began: a phase that starts no walk (Phase 2 under
// the Military strategy) leaves it in place, and its end point must not be applied a second time.
export function afterWalk(state, finishedBefore = null) {
  const walk = state.walk;
  if (!walk?.done || walk === finishedBefore) return;
  const result = walk.result || "";
  if (walk.entry.page === "BA") {
    state.battleOpen = result === WALK_RESULT.BATTLE_NEXT;
    if (!state.battleOpen && mapUsable(state)) engine.endBattle(state);
  } else if (result !== "" && normalizeText(walk.entry.start) === "Fase 5") {
    // only the bot's next Phase 5 walk ends a battle: a walk from the Jump modal (a card's choice, rule 16) does not
    state.battleOpen = false;
    engine.botActed(state);
  }
  if (result === WALK_RESULT.STRATEGY) {
    state.phase = PHASE.P1;
  } else if (phaseFromResult(result)) {
    const phase = PHASE_BY_LABEL[phaseFromResult(result)];
    if (phase) state.phase = phase;
  }
}
// Phases 3 and 4 ask nothing of the player, and Phase 2 only what they do before the bot looks at its strategy: a walk
// of one of them that has ended goes on with the next, so one press takes the game to Phase 5. A walk of Phase 1 stops
// there: the player still has the Fellowship to see to.
const GOES_ON = { "Fase 2": PHASE.P3, "Fase 3": PHASE.P4 };
export function goOn(state) {
  let { walk } = state;
  while (
    walk?.done &&
    GOES_ON[normalizeText(walk.entry.start)] === state.phase
  ) {
    startPhase(state, state.phase);
    afterWalk(state, walk);
    walk = state.walk;
  }
}
export function nextTurn(state) {
  abandonWalk(state);
  state.turn++;
  state.phase = PHASE.P1;
  state.situational = {};
  state.playable = {};
  state.battle = null;
  state.battleOpen = false;
  closeBattle(state);
  if (state.map) state.map.battle = null; // the battle picked on the map (engine/battle-map.js) was this turn's
  state.ringUsedThisTurn = false;
  state.messengerUsedThisTurn = false;
  engine.log(state, "— Turno " + state.turn + " —");
}
