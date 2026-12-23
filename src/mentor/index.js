// The mentor's public surface: the learning game's lessons, advice and guided actions (no DOM; ui/mentor.js draws it).
export { FP_FACE_NAME } from "../engine/fp-dice.js";
export {
  MENTOR,
  MORDOR_STEPS,
  SIDE,
  diceLeft,
  mentorMemory,
  mentorOn,
  tellTurns,
} from "./state.js";
export { OPTION, STAGE } from "./task.js";
export {
  CHANGES,
  COMPANIONS,
  PLACE,
  companyMatches,
  guideName,
  highestLevel,
  needsGuide,
  withFellowship,
} from "./company.js";
export { damageAdvice, huntChance, huntTarget } from "./hunt.js";
export {
  adviceFor,
  fellowshipAdvice,
  guideAdvice,
  ringAdvice,
  sideToAct,
} from "./advice.js";
export {
  openingEnd,
  openingHint,
  openingStep,
  prepareOpening,
  promptKey,
  scripted,
} from "./opening.js";
export {
  WAITS,
  currentLesson,
  inBattle,
  newConcept,
  botReasons,
  waitsFor,
} from "./story.js";
export { OUTCOMES } from "./outcome.js";
export { MENTOR_ACTIONS, mentorAct, ringDestroyed } from "./actions.js";
export { mapWatch } from "./map.js";
export { companionBack, followCompany, taskChoices } from "./on-map.js";
