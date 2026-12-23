// Table cards whose discard condition the board tracker can see, checked after every tracker change.
import {
  CARD,
  FP_NATIONS,
  FP_STANCE,
  FP_STANCE_RANK,
  MINION_STATUS,
} from "./constants.js";
import { cardById } from "./cards.js";
import { discardCard } from "./hand.js";
import { log } from "./log.js";

const FP_NATION_KEY = new RegExp(
  String.raw`^nations\.(${FP_NATIONS.join("|")})$`,
); // a tracker change key for a Free Peoples nation
// A declaration is an event, not a board field: the counter stays Hidden, so "Revealed" cannot stand in for it.
const FS_DECLARED = "fs.declared";
// Why a nation's marker moved, when the change comes from the map (engine/track.js): change.cause. The tracker's own
// changes have none.
export const TRACK_CAUSE = {
  ATTACK: "attack",
  ENTRY: "entry",
  CAPTURE: "capture",
  DECLARED: "declared",
  COMPANION: "companion",
  DIE: "die",
  HAND: "hand",
};
// Table cards whose discard condition the board tracker can see. `outcome(state, change)` returns {discard: reason} (discard now),
// {ask: question} (the player must decide) or null (nothing happens).
// Only "eliminated" counts: moving Saruman back to "available" is a correction and discards nothing.
const sarumanEliminated = (change) =>
  change.key === "chars.saruman" && change.to === MINION_STATUS.ELIMINATED
    ? { discard: "Saruman eliminado" }
    : null;
const TABLE_TRIGGERS = [
  {
    id: CARD.WORMTONGUE,
    outcome: (state, change) => {
      if (
        change.key === "nations.rohan" &&
        change.from === FP_STANCE.PASSIVE &&
        change.to !== FP_STANCE.PASSIVE
      )
        return { discard: "Rohan activada" };
      return sarumanEliminated(change);
    },
  },
  {
    id: CARD.PALANTIR,
    outcome: (state, change) => sarumanEliminated(change),
  },
  {
    id: CARD.THREATS_AND_PROMISES,
    outcome: (state, change) => {
      if (!FP_NATION_KEY.test(change.key)) return null;
      if (change.cause === TRACK_CAUSE.ATTACK)
        return change.advanced
          ? { discard: "una Nación ha avanzado por un ataque" }
          : null;
      if (change.cause && change.cause !== TRACK_CAUSE.HAND) return null;
      if (change.advanced)
        return {
          ask: "Amenazas y Promesas: ¿ha avanzado la Nación por un ataque o por la habilidad especial de un Compañero?",
        };
      if (FP_STANCE_RANK[change.to] <= FP_STANCE_RANK[change.from]) return null;
      if (change.from === FP_STANCE.PASSIVE)
        return {
          ask: "Amenazas y Promesas: ¿activó la Nación un ataque o la habilidad especial de un Compañero (y no una declaración de la Comunidad ni un Ejército enemigo que entró en ella)?",
        };
      return {
        ask: "Amenazas y Promesas: ¿entró en guerra la Nación debido a un ataque o a la habilidad especial de un Compañero (y no a un dado de Alistar)?",
      };
    },
  },
  ...[
    [CARD.FLOCKS_OF_CREBAIN, "Bandadas de Crebain"],
    [CARD.WORN_WITH_SORROW, "Agotados por el Dolor y la Fatiga"],
  ].map(([id, title]) => ({
    id,
    outcome: (state, change) => {
      if (change.key !== FS_DECLARED) return null;
      if (change.unconquered)
        return {
          discard:
            "la Comunidad se ha declarado en una Ciudad o un Baluarte invicto",
        };
      return {
        ask:
          title +
          ": ¿está invicta esa Ciudad o ese Baluarte (nunca capturado por la Sombra, o recuperado por los Pueblos Libres)?",
      };
    },
  })),
];
// A Shadow card on the table: one the app holds, or one the player has noted by its title in the Map window because
// the bot's cards are on the real table.
const notedAt = (state, id) =>
  state.map?.tableCards?.shadow.indexOf(cardById[id].title) ?? -1;
export const onTable = (state, id) =>
  state.cards.table.includes(id) || notedAt(state, id) >= 0;
export function leaveTable(state, id, why) {
  const at = notedAt(state, id);
  if (at < 0) return discardCard(state, id, why);
  state.map.tableCards.shadow.splice(at, 1);
  log(
    state,
    "Se retira de la mesa «" + cardById[id].title + "» — " + why + ".",
  );
}
// The table cards a declaration may discard: the tracker shows its Declared button only while one of them is in play.
export const declarationMatters = (state) =>
  TABLE_TRIGGERS.some(
    (trigger) =>
      onTable(state, trigger.id) &&
      trigger.outcome(state, { key: FS_DECLARED }),
  );
// The tracker's Declared button: logs what the player pressed and returns the table cards to ask about.
export function fellowshipDeclared(state) {
  log(
    state,
    "Se pulsó Declarada: la Comunidad fue declarada en una Ciudad o un Baluarte de una Nación de los Pueblos Libres.",
  );
  return tableTriggers(state, { key: FS_DECLARED, from: false, to: true });
}
// The Fellowship declared on the map, in a City or Stronghold the enemy does not hold: nothing to ask.
export const declaredUnconquered = (state) =>
  tableTriggers(state, {
    key: FS_DECLARED,
    from: false,
    to: true,
    unconquered: true,
  });
// After a tracker change {key, from, to}: discards the table cards whose condition is now met; returns the questions the app cannot answer itself.
export function tableTriggers(state, change) {
  const asks = [];
  for (const trigger of TABLE_TRIGGERS) {
    if (!onTable(state, trigger.id)) continue;
    const outcome = trigger.outcome(state, change);
    if (outcome?.discard) leaveTable(state, trigger.id, outcome.discard);
    else if (outcome?.ask) asks.push({ card: trigger.id, q: outcome.ask });
  }
  return asks;
}
