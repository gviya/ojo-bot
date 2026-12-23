// The engine, the walker, the flowchart data, the cards, the reference text, the debug log and the UI's pure HTML
// builders (no DOM) under the names the tests use: the one place the tests reach into src/.
export * as OJO from "../src/game.js";
export {
  FLOW as OJO_FLOW,
  NODE as OJO_NODE,
  NODE_KIND as OJO_NODE_KIND,
  EDGE as OJO_EDGE,
} from "../src/flow/index.js";
export { CARDS as OJO_CARDS } from "../src/cards/index.js";
export * as OJO_DEBUG from "../src/debug.js";
export { GLOSSARY, GLOSSARY_ALIASES } from "../src/ref/glossary.js";
export { RULES } from "../src/ref/rules.js";
export { TURN } from "../src/ref/turn.js";
export { QUESTIONS } from "../src/ref/questions.js";
export { BATTLE_FACTS, DEEDS, LINE_MEANING, LISTS } from "../src/ref/deeds.js";
export { GUIDE } from "../src/ref/guide.js";
export {
  BORDERS,
  REGIONS,
  RESERVE,
  START,
  ZONES,
  neighbours,
} from "../src/ref/map.js";
export { RANGES, RIVERS } from "../src/ref/map-layout.js";
export { PLACES, SHEET } from "../src/ref/map-shapes.js";
export {
  insideRings,
  mapLines,
  meetings,
  onDrawnLand,
} from "../src/modals/map-chains.js";
export { shadowTableCards, tableCardsHTML } from "../src/modals/map-track.js";
export * as MAP_FORMS from "../src/modals/map-forms.js";
export { MAP_FORM } from "../src/ui/constants.js";
export { mapModal } from "../src/modals/map.js";
export { FP_TABLE_CARDS, mayBlock } from "../src/ref/fp-table-cards.js";
export { boardHTML, labelAt } from "../src/modals/map-board.js";
export { LABEL_SIZE, nameLines } from "../src/modals/map-names.js";
export { HELPERS } from "../src/ref/helpers.js";
export { BRIEF, CONCEPTS, LESSONS } from "../src/ref/lessons.js";
export { OPENING } from "../src/ref/opening.js";
export * as OJO_MENTOR from "../src/mentor/index.js";
export { mentorHTML } from "../src/ui/mentor.js";
export * as OJO_UI from "../src/ui/index.js";
export { giveAnswer, botMapHTML, sarumanHTML } from "../src/ui/bot-map.js";
export { casualtiesHTML, countedCasualties } from "../src/ui/battle-panel.js";
export { DICE_DEEDS } from "../src/ui/player-turn.js";
export {
  advanceHTML,
  battlePickerHTML,
  settleCasualtyDraft,
} from "../src/ui/battle-panel.js";
export {
  exposedArmyReading,
  mapReading,
  ringArmyReading,
  situationalReading,
} from "../src/walk/decisions/map-reading.js";
export { cardReading } from "../src/walk/decisions/card-reading.js";
// The panels and tables the render and unit tests build or check without a DOM.
export { gameHTML } from "../src/ui/render.js";
export { PROMPT_RENDERERS, promptHTML } from "../src/ui/prompts.js";
export {
  battleFormHTML,
  readBattleForm,
  dieHelpText,
  settleBattleDraft,
} from "../src/ui/battle-form.js";
export {
  NO_CASUALTIES,
  casualtyDraft,
  battleDraft,
  setBattleDraft,
  setCasualtyDraft,
} from "../src/ui/session.js";
export { lastKind, setupHTML } from "../src/ui/setup.js";
export { resultHTML, trailHTML } from "../src/ui/trail.js";
export { PHASE_ACTION, nextStepHTML, turnAct } from "../src/ui/next-step.js";
export { ASKED_STARTS } from "../src/ref/starts.js";
export {
  CARD_CHOICES,
  COMBAT_CHOICES,
  NO_CHOICE,
  NO_COMBAT_CHOICE,
} from "../src/ref/card-choices.js";
export {
  boardValue,
  fellowshipDeclared,
  trackerChange,
} from "../src/ui/tracker.js";
export { distancesFrom } from "../src/engine/map.js";
export { movesOf } from "../src/engine/legal.js";
export { DEFAULT_STEP_LIMIT, STEP_LIMITS } from "../src/engine/constants.js";
export {
  onAnswer,
  onPhase,
  onMapAnswers,
  onBotMap,
  onTurn,
  trackerValue,
} from "../src/ui/handlers.js";
export { undo } from "../src/ui/actions.js";
export { closeModal } from "../src/modals/framework.js";
export { modalRegistrations, svgPage } from "../src/modals/index.js";
export { armyValue, levelAdjustment } from "../src/modals/calc.js";
export { comparisonMet } from "../src/modals/helper.js";
export { route } from "../src/modals/flow/route.js";
export { NODE_STYLE, SVG_COLOUR } from "../src/modals/flow/svg.js";
export {
  detailsBefore,
  restoreDetails,
  scrollBefore,
  restoreScroll,
} from "../src/ui/render.js";
export { slots, saveToSlot } from "../src/modals/save.js";
export { downloadText, wireShare } from "../src/modals/transfer.js";
export { ART } from "../src/art/index.js";
