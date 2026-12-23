// The walker's public surface (window.OJO together with the engine).
export {
  PROMPT,
  YES_NO_PROMPTS,
  offersNotPossible,
  WALK_RESULT,
  phaseResult,
  phaseFromResult,
  STRATEGY_ROLL,
  strategyName,
} from "./prompt.js";
export {
  CARD_CRITERIA_NODES,
  jumpSpec,
  DIE_REQUIREMENT_NAME,
  dieWithArticle,
} from "./jumps-table.js";
export { askAgain, startWalk, run } from "./run.js";
export { abandonWalk } from "./core.js";
export { ACTION_DONE_ANSWERS, answer } from "./answers.js";
export {
  startPhase,
  startBattle,
  settledOnTable,
  stopBattle,
  afterWalk,
  goOn,
  nextTurn,
  phase5Page,
  phasePage,
} from "./phases.js";
export { normalizeText, findStart } from "./graph.js";
export { witchKingEntersPlay } from "./decisions/common.js";
export {
  hasPlan,
  mapDecides,
  mapUsable,
  noteArmyMoved,
  planFor,
  planSays,
} from "./map-plans.js";
export {
  ONE_FIGURE,
  answerAndCarryOut,
  carryOut,
  pressOnMap,
  siegeCard,
  surePlan,
} from "./carry-out.js";
export { FP_PROTECTION_CARDS } from "./forced.js";
