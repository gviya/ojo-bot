// The start of a battle round. With the battle on the map: who fights, who stays out, where the player's army may go
// instead (ui/battle-panel.js), and the facts the bot's combat cards depend on, read from the map and folded for the player
// to correct. With no battle on the map, or with Warriors of Middle-earth, whose faction figures the map does not hold,
// those facts are the form. Also the die line of an action prompt.
import * as engine from "../game.js";
import { PROMPT, cardById } from "../game.js";
import {
  battlePickerHTML,
  swapHTML,
  waysOutHTML,
  whoFightsHTML,
} from "./battle-panel.js";
import { battleFactsHTML } from "./deeds.js";
import { escapeHTML, find } from "./dom.js";
import { battleDraft, setBattleDraft, state } from "./session.js";
import { checkboxRowHTML, numberRowHTML } from "./widgets.js";

// The player's unsubmitted answers outlive a re-render of the form, but not the battle form prompt itself.
export function settleBattleDraft() {
  if (state?.walk?.prompt?.type !== PROMPT.BATTLE_FORM) setBattleDraft(null);
}
// The Witch-king row shows unless the tracker says he is not in play.
const witchKingMayFight = () =>
  !state.settings.tracker || engine.minionInPlay(state, "witchKing");
// The bot may read the battle on the map now, as it does the rest of the board.
const readable = () => engine.mapUsable(state) && engine.battleOf(state.map);
const mapFacts = () =>
  readable() ? engine.battleFacts(state, state.map) : null;
function factRowsHTML(battle) {
  const checkbox = (id, label, checked) =>
    checkboxRowHTML("bf-" + id, label, checked);
  const nazgulLeadership = battle.nazLead || 0;
  let html =
    numberRowHTML(
      "bf-nazLead",
      "Liderazgo de los Nazgûl en la batalla" +
        (witchKingMayFight() ? " (el Rey Brujo cuenta 2)" : ""),
      nazgulLeadership,
      'data-bs="1"',
    ) +
    '<input type="hidden" id="bf-nazLead" value="' +
    nazgulLeadership +
    '">';
  if (witchKingMayFight())
    html += checkbox(
      "witchKing",
      "El Rey Brujo participa en la batalla",
      battle.witchKing,
    );
  html += checkbox(
    "shadowElite",
    "Hay una unidad de Élite de la Sombra en la batalla",
    battle.shadowElite,
  );
  html += checkbox(
    "seElite",
    "Hay una unidad de Élite de los Hombres del Sur y Hombres del Este en la batalla",
    battle.seElite,
  );
  html += checkbox(
    "isengardStronghold",
    "Hay una unidad de Isengard en la batalla y el defensor está en un Baluarte",
    battle.isengardStronghold,
  );
  html += checkbox(
    "defInFs",
    "El Ejército defensor está en la región de la Comunidad",
    battle.defInFs,
  );
  html += checkbox(
    "nearMoria",
    "El Ejército defensor está a dos regiones o menos de Moria",
    battle.nearMoria,
  );
  if (state.settings.wome) {
    const figures = battle.figures || {};
    html +=
      checkbox(
        "underSiege",
        "El Ejército de la Sombra está asediado",
        battle.underSiege,
      ) +
      checkbox(
        "attackingSiege",
        "El Ejército de la Sombra ataca en un asedio",
        battle.attackingSiege,
      ) +
      '<h3 class="full">Figuras de facción con el Ejército de la Sombra</h3>' +
      checkbox("f-corsairs", "Corsarios", figures.corsairs) +
      checkbox("f-dunlendings", "Dunlendinos", figures.dunlendings) +
      checkbox("f-spiders", "Arañas", figures.spiders);
  }
  return '<div class="bform tracker">' + html + "</div>" + battleFactsHTML();
}
const YOU_CHOOSE_FIRST =
  '<div class="help">Elige ahora tu Carta de Combate, o decide no jugar ninguna, y déjala boca abajo: tú eliges siempre antes que el Ojo (regla 14).</div>';
// The cards of the bot that keep the player from using a Combat card in this round, as their texts say: the first round of
// the siege of a card (engine/battle-map.js), unless a Companion takes part, and «La Locura de Denethor» in Minas Tirith.
const DENETHOR = "sa007";
const title = (id) => "«" + cardById[id].title + "»";
function noCombatCard(map, round) {
  const { attacker, defender, card } = map.battle;
  if (
    [attacker, defender].some(
      (place) => engine.regionOf(place) === "minasTirith",
    ) &&
    engine.onTable(state, DENETHOR)
  )
    return title(DENETHOR) + " está en juego y la batalla es en Minas Tirith";
  return card && round === 1 && !engine.charactersWith(map, defender).length
    ? "es la primera ronda de " +
        title(card) +
        " y ningún Compañero participa en la batalla"
    : null;
}
function yourCardHTML(map, round) {
  const why = noCombatCard(map, round);
  return why
    ? '<div class="help">En esta ronda no puedes usar una Carta de Combate: ' +
        escapeHTML(why) +
        ".</div>"
    : YOU_CHOOSE_FIRST;
}
// Which of the rounds that bot's card gives the siege this one is.
const cardRoundHTML = (map, round) =>
  engine.roundByCard(map, round)
    ? '<div class="help">Con ' +
      escapeHTML(title(map.battle.card)) +
      " el asedio dura " +
      engine.cardRounds(map) +
      " Rondas de Combate: esta es la " +
      round +
      ".ª.</div>"
    : "";
export function battleFormHTML(prompt) {
  const { cards, wome } = state.settings;
  const fromMap = battleDraft ? null : mapFacts();
  const facts = battleDraft || fromMap || state.battle || {};
  if (!readable())
    return (
      '<p class="q">' +
      escapeHTML(prompt.text) +
      "</p>" +
      battlePickerHTML(state) +
      YOU_CHOOSE_FIRST +
      factRowsHTML(facts)
    );
  const { map } = state;
  return (
    '<p class="q">' +
    (prompt.round > 1 ? "Ronda " + prompt.round + ": " : "") +
    escapeHTML(engine.battleWords(map, map.battle)) +
    "</p>" +
    whoFightsHTML(state) +
    swapHTML(state, prompt.round, battleDraft ?? {}) +
    waysOutHTML(state, prompt.round, battleDraft ?? {}) +
    cardRoundHTML(map, prompt.round) +
    (cards ? yourCardHTML(map, prompt.round) : "") +
    '<details class="howto" data-key="facts"' +
    (wome ? " open" : "") +
    "><summary>" +
    (cards ? "Corregir los datos de la batalla" : "Es otra batalla") +
    "</summary>" +
    battlePickerHTML(state) +
    (cards
      ? '<p class="mapHint">El Ojo elige su Carta de Combate con estos datos, que ha leído en el mapa.</p>' +
        factRowsHTML(facts)
      : "") +
    "</details>"
  );
}
// The form's answers: the facts, as they are on the screen or, for one with no row of its own (those that only the
// expansion's cards look at), on the map; and for a battle on the map, `out` and `swap` (walk/answers.js). `row` finds the
// control of a row by its name.
export function readBattleForm(row = (id) => find("#bf-" + id)) {
  const known = mapFacts();
  const checked = (id) => row(id)?.checked ?? !!known?.[id];
  const chosen = Object.fromEntries(
    ["out", "swap"]
      .map((id) => [id, row(id)?.value])
      .filter(([, value]) => value),
  );
  const nazLead = row("nazLead");
  if (!nazLead) return { ...known, ...chosen };
  return {
    nazLead: +(nazLead.value || 0),
    witchKing: checked("witchKing"),
    shadowElite: checked("shadowElite"),
    seElite: checked("seElite"),
    isengardStronghold: checked("isengardStronghold"),
    defInFs: checked("defInFs"),
    nearMoria: checked("nearMoria"),
    figures: {
      corsairs: checked("f-corsairs"),
      dunlendings: checked("f-dunlendings"),
      spiders: checked("f-spiders"),
    },
    underSiege: checked("underSiege"),
    attackingSiege: checked("attackingSiege"),
    ...chosen,
  };
}
// Which die the walk's current action uses, for the action prompt's help line.
export function dieHelpText(walk) {
  if (state.settings.dice && walk.dieIndex != null)
    return (
      "Usa el dado de " +
      escapeHTML(engine.faceName(state.dice.pool[walk.dieIndex].face)) +
      "."
    );
  return walk.die
    ? "Usa " + escapeHTML(engine.dieWithArticle(walk.die)) + "."
    : "";
}
