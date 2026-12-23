// Card preconditions: the board facts a card's event half needs (`pre`) and the battle facts its combat half needs
// (`cpre`); a situational question is asked of the player once per the bot action.
import {
  allShadowNationsAtWar,
  minionInPlay,
  shadowNationAtWar,
} from "./board.js";
import { cardById } from "./cards.js";
import { DECK, DIE_KIND } from "./constants.js";
import { availableDice } from "./dice.js";

// Each returns true/false, or asks a situational question (answered once per the bot action) via situationalAnswer().
export const SITUATIONAL_QUESTIONS = {
  mtSiege: "¿Está Minas Tirith bajo asedio de un Ejército de la Sombra?",
  nazNearFP:
    "¿Hay un Ejército de la Sombra que contenga Nazgûl adyacente a un Ejército de los Pueblos Libres o en su misma región?",
  wkBesieging:
    "¿Está el Rey Brujo con un Ejército de la Sombra que asedia un Baluarte?",
  isenBesieging:
    "¿Hay un Ejército que contenga una unidad de Isengard asediando un Baluarte?",
  elvenStronghold: "¿Controla la Sombra al menos un Baluarte Élfico?",
  fpNotWar:
    "¿Está la Comunidad o un Compañero dentro de las fronteras de una Nación de los Pueblos Libres que no esté En Guerra?",
  siegeEngine: "¿Participa una Máquina de Asedio de la Sombra en esta batalla?",
};
function situationalAnswer(state, key) {
  const answer = state.situational[key];
  if (answer === undefined) return { key, q: SITUATIONAL_QUESTIONS[key] };
  return answer;
}
const PRECONDITIONS = {
  fsNotInFPSettlement: (state) => !state.board.fs.inFPSettlement,
  fsProgress1: (state) => state.board.fs.progress >= 1,
  fsRevealed: (state) => state.board.fs.revealed,
  saruman: (state) => minionInPlay(state, "saruman"),
  witchKing: (state) => minionInPlay(state, "witchKing"),
  aragorn: (state) => state.board.chars.aragorn,
  isengardAtWar: (state) => shadowNationAtWar(state, "isengard"),
  sauronAtWar: (state) => shadowNationAtWar(state, "sauron"),
  seAtWar: (state) => shadowNationAtWar(state, "se"),
  allAtWar: allShadowNationsAtWar,
  dunlendings: (state) => state.board.factions.dunlendings,
  corsairs: (state) => state.board.factions.corsairs,
  spiders: (state) => state.board.factions.spiders,
  spidersFsNotInFPSettlement: (state) =>
    state.board.factions.spiders && !state.board.fs.inFPSettlement,
  // the two cards that improve a faction's figures do nothing while that faction is out of play (rule 21)
  dunlendingsIsengardAtWar: (state) =>
    state.board.factions.dunlendings && shadowNationAtWar(state, "isengard"),
  spidersSauronAtWar: (state) =>
    state.board.factions.spiders && shadowNationAtWar(state, "sauron"),
  fpFaction: (state) => {
    const factions = state.board.factions;
    return factions.ents || factions.eagles || factions.deadmen;
  },
  mtSiege: (state) => situationalAnswer(state, "mtSiege"),
  nazNearFP: (state) => situationalAnswer(state, "nazNearFP"),
  elvenStronghold: (state) => situationalAnswer(state, "elvenStronghold"),
  fpNotWar: (state) => situationalAnswer(state, "fpNotWar"),
  wkBesieging: (state) =>
    minionInPlay(state, "witchKing")
      ? situationalAnswer(state, "wkBesieging")
      : false,
  isenBesieging: (state) =>
    minionInPlay(state, "saruman")
      ? situationalAnswer(state, "isenBesieging")
      : false,
  // The Lidless Eye has no effect without an unused die besides the one that plays it (rule 21): the die the walk holds,
  // or one still to be taken when it holds none. Only checkable when the app rolls the dice.
  unusedDice: (state) => {
    if (!state.settings.dice) return true;
    const held = state.walk?.dieIndex;
    const others = availableDice(state).filter(
      (die) =>
        die.kind === DIE_KIND.ACTION && state.dice.pool.indexOf(die) !== held,
    );
    return others.length > (held == null ? 1 : 0);
  },
};
export function precondition(state, cardId) {
  const key = cardById[cardId].pre;
  return key ? PRECONDITIONS[key](state) : true;
}
// combat-card precondition from the battle form
const COMBAT_PRECONDITIONS = {
  nazLead1: (state, battle) => (battle.nazLead ?? 0) >= 1,
  nazLead2: (state, battle) => (battle.nazLead ?? 0) >= 2,
  nazInBattle: (state, battle) => (battle.nazLead ?? 0) > 0,
  siegeEngine: (state) => situationalAnswer(state, "siegeEngine"),
  isengardStronghold: (state, battle) => !!battle.isengardStronghold,
  seElite: (state, battle) => !!battle.seElite,
  shadowElite: (state, battle) => !!battle.shadowElite,
  nearMoria: (state, battle) => !!battle.nearMoria,
  defInFs: (state, battle) => !!battle.defInFs,
  ctb: () => true,
  ctbNotBesieged: (state, battle) => !battle.underSiege,
  ctbAttackingSiege: (state, battle) => !!battle.attackingSiege,
};
export function combatPrecondition(state, card) {
  const battle = state.battle || {};
  if (card.deck === DECK.CALL_TO_BATTLE) {
    const factionKey = card.faction.toLowerCase();
    if (!state.board.factions[factionKey] || !battle.figures?.[factionKey])
      return false;
  }
  return card.cpre ? COMBAT_PRECONDITIONS[card.cpre](state, battle) : true;
}
