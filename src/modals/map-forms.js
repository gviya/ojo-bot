// The Map window's forms: what the player notes in a region. An army moves (whole or in part) or attacks, troops fall or
// arrive, the figures are put right, a Settlement changes hands, the Fellowship or a Character is there. Each form is
// worked out from the game, the region and what has been picked so far (`draft`): its HTML, the words on its button and
// the change it makes. The window (map.js) keeps the draft and wires the controls; nothing here touches the page.
import { companionBack, mentorOn } from "../mentor/index.js";
import { REGIONS } from "../ref/map.js";
import * as engine from "../game.js";
import { MAP_FORM as FORM } from "../ui/constants.js";
import { escapeHTML as esc } from "../ui/dom.js";
import { checkboxRowHTML, numberRowHTML } from "../ui/index.js";
import {
  NATION_NAME,
  figuresText,
  joinList,
  kindName,
  nationsText,
  ofNation,
} from "../ui/map-words.js";

export const FORM_LABEL = {
  [FORM.MOVE]: "Mover",
  [FORM.ATTACK]: "Atacar",
  [FORM.LOSS]: "Quitar bajas",
  [FORM.MUSTER]: "Añadir tropas",
  [FORM.FIX]: "Corregir",
  [FORM.MORE]: "Control y Personajes",
};
// over the open form, with the region's name after it
const FORM_TITLE = {
  [FORM.MOVE]: "Mover desde ",
  [FORM.ATTACK]: "Atacar desde ",
  [FORM.LOSS]: "Quitar bajas en ",
  [FORM.MUSTER]: "Añadir tropas en ",
  [FORM.FIX]: "Corregir lo que hay en ",
  [FORM.MORE]: "Control y Personajes en ",
};
// under each button, what it is for
const FORM_HELP = {
  [FORM.MOVE]: "El Ejército entero o una parte",
  [FORM.ATTACK]: "Empezar una batalla",
  [FORM.LOSS]: "De una batalla o de una carta",
  [FORM.MUSTER]: "Reclutadas de los refuerzos",
  [FORM.FIX]: "Poner lo que hay en tu mesa",
  [FORM.MORE]: "Quién manda aquí y quién está",
};
// what to touch when the window opens on a form and no region is chosen yet
export const FORM_ASKS = {
  [FORM.MOVE]: "Toca en el mapa el Ejército que se mueve.",
  [FORM.ATTACK]: "Toca en el mapa el Ejército que ataca.",
  [FORM.LOSS]: "Toca en el mapa el Ejército que pierde figuras.",
  [FORM.MUSTER]: "Toca en el mapa la región adonde llegan las tropas.",
  [FORM.FIX]: "Toca en el mapa la región que quieres corregir.",
  [FORM.MORE]:
    "Toca en el mapa la región donde está la Comunidad o el Personaje.",
};
const { SIDE } = engine;
const name = (id) => engine.REGION_NAME(id);
const other = (side) => (side === SIDE.FP ? SIDE.SHADOW : SIDE.FP);
const isStronghold = (id) => REGIONS[id].site === "stronghold";
const byName = (a, b) => name(a).localeCompare(name(b), "es");
const neighbours = (id) => [...engine.neighboursOf(id)].sort(byName);

// ---- Which figures

// The figures of a region a form can work with: the army there, the Nazgûl on their own over an enemy army, and the same
// inside the Stronghold. `army` is false for the Nazgûl on their own.
export function groupsIn(map, id) {
  return [id, engine.keepOf(id)].flatMap((place) =>
    [engine.armyAt(map, place), engine.nazgulOver(map, place)]
      .filter(Boolean)
      .map((group, i) => ({
        ...group,
        key: place + "|" + group.side,
        place,
        inside: engine.isKeep(place),
        army: i === 0,
      })),
  );
}
const fighting = (groups) => groups.filter((group) => group.units > 0);
const pickGroup = (groups, draft) =>
  groups.find((group) => group.key === draft.group) ?? groups[0];
const groupName = (group) =>
  !group.units
    ? group.totals.nazgul
      ? "Los Nazgûl"
      : "Los Líderes"
    : group.inside
      ? "El Ejército del Baluarte"
      : "El Ejército de la región";
// the figures picked in the rows: {nation: {kind: n}}, and the Elites to reduce apart
function picked(draft, { reduce = false } = {}) {
  const out = {};
  for (const [key, n] of Object.entries(draft.n ?? {})) {
    const [nation, kind] = key.split(".");
    if (n > 0 && (kind === "reduce") === reduce) (out[nation] ??= {})[kind] = n;
  }
  return out;
}
const isEmpty = (nations) => !Object.keys(nations).length;
const total = (nations, kind) =>
  Object.values(nations).reduce((sum, counts) => sum + (counts[kind] ?? 0), 0);
const unitsOf = (nations) =>
  total(nations, "regular") + total(nations, "elite");
const along = (map, group) =>
  group.army ? engine.charactersWith(map, group.place) : [];
const charNames = (keys) =>
  joinList(keys.map((key) => engine.MAP_CHARACTERS[key].name));

// ---- Pieces of HTML

const hint = (text) => '<p class="mapHint">' + text + "</p>";
// A choice between a few things, one button each: [value, label].
function choiceHTML(label, key, options, chosen) {
  return (
    '<div class="mapChoice" role="group" aria-label="' +
    label +
    '"><span class="mapAskFor">' +
    label +
    "</span>" +
    options
      .map(
        ([value, words]) =>
          '<button type="button" class="btn small' +
          (value === chosen ? " primary" : "") +
          '" data-map-pick="' +
          key +
          '" data-id="' +
          value +
          '" aria-pressed="' +
          (value === chosen) +
          '">' +
          words +
          "</button>",
      )
      .join("") +
    "</div>"
  );
}
const groupHTML = (groups, group) =>
  groups.length < 2
    ? ""
    : choiceHTML(
        "¿Cuál?",
        "group",
        groups.map((each) => [
          each.key,
          groupName(each) + sideTag(each.side, each.units),
        ]),
        group.key,
      );
const optionHTML = (value, words, chosen) =>
  '<option value="' +
  value +
  '"' +
  (value === chosen ? " selected" : "") +
  ">" +
  words +
  "</option>";
function selectHTML(id, label, key, options, after = "") {
  return (
    '<div class="mapField"><label for="' +
    id +
    '">' +
    label +
    '</label><select id="' +
    id +
    '" class="askctl" data-map-draft="' +
    key +
    '">' +
    options +
    "</select>" +
    after +
    "</div>"
  );
}
const nationSelectHTML = (chosen) =>
  selectHTML(
    "map-nation",
    "Nación",
    "nation",
    [
      ["Pueblos Libres", engine.FP_NATIONS],
      ["Sombra", engine.SHADOW_NATIONS],
    ]
      .map(
        ([side, nations]) =>
          '<optgroup label="' +
          side +
          '">' +
          nations
            .map((nation) => optionHTML(nation, NATION_NAME[nation], chosen))
            .join("") +
          "</optgroup>",
      )
      .join(""),
  );
// Whose army it is and its units, after a region's name: "tú 3", "the bot 5".
function sideTag(side, units) {
  return (
    ' <span class="mapTag ' +
    side +
    '">' +
    (side === SIDE.FP ? "tú" : "el Ojo") +
    (units ? " " + units : "") +
    "</span>"
  );
}
export function armyTag(map, id) {
  const army = engine.armyAt(map, id);
  return army ? sideTag(army.side, army.units) : "";
}
// One row per nation and kind of figure: [{nation, kind, max, label, note}].
function rowsHTML(form, draft, rows) {
  return (
    '<div class="tracker mapCounts">' +
    rows
      .map(({ nation, kind, max, label, note }) => {
        const key = nation + "." + kind;
        return numberRowHTML(
          "map-" + form + "-" + nation + "-" + kind,
          label + (note ? ' <span class="mapOf">(' + note + ")</span>" : ""),
          draft.n?.[key] ?? 0,
          'data-map-count="' + key + '" data-max="' + max + '"',
        );
      })
      .join("") +
    "</div>"
  );
}
const present = (group) =>
  Object.entries(group.nations).flatMap(([nation, counts], i, all) =>
    engine.UNIT_KINDS.filter((kind) => counts[kind] > 0).map((kind) => ({
      nation,
      kind,
      max: counts[kind],
      label: kindName(kind) + (all.length > 1 ? " " + ofNation(nation) : ""),
      note: "hay " + counts[kind],
    })),
  );
// boxes to tick, one under another
const boxesHTML = (boxes) =>
  boxes.length ? '<div class="tracker">' + boxes.join("") + "</div>" : "";
const allButtonHTML = (rows, words) =>
  '<p><button type="button" class="btn small" data-map-all="' +
  rows.map(({ nation, kind, max }) => nation + "." + kind + ":" + max).join() +
  '">' +
  words +
  "</button></p>";

// ---- Moving

// What moves: the whole group with its Characters, or the figures and Characters picked. An army leaves Saruman behind.
function movement(map, group, draft) {
  const chars = along(map, group).filter(engine.mayLeave);
  if (draft.how !== "part") return { nations: group.nations, chars };
  return {
    nations: picked(draft),
    chars: chars.filter((key) => draft["char." + key]),
  };
}
// Nazgûl and Characters on their own go further than the next region.
const flies = ({ nations, chars = [] }) =>
  !unitsOf(nations) &&
  !total(nations, "leader") &&
  (total(nations, "nazgul") > 0 || chars.length > 0);
const enemyAt = (map, group, to) =>
  engine.figuresOf(map, to, other(group.side))?.units > 0;
// Where what moves may go from here, besides the regions the Nazgûl fly to: its own Stronghold and the regions next to it,
// {to, words, bar}. `bar` is why the rules do not let it in with a die (engine/legal.js), or null.
function waysOut(state, group, move) {
  const { map } = state;
  const region = engine.regionOf(group.place);
  if (group.inside)
    return enemyAt(map, group, region)
      ? []
      : [{ to: region, words: "Salir a la región", bar: null }];
  const inside =
    isStronghold(region) && engine.controller(map, region) === group.side
      ? [
          {
            to: engine.keepOf(region),
            words: "Encerrarse en el Baluarte",
            bar: null,
          },
        ]
      : [];
  const barTo = (id) => {
    if (unitsOf(move.nations))
      return engine.barTo(
        state,
        map,
        { side: group.side, nations: move.nations },
        id,
      );
    return total(move.nations, "nazgul") && !engine.nazgulMayEnter(map, id)
      ? { why: WALLS }
      : null;
  };
  return [
    ...neighbours(region).map((id) => ({
      to: id,
      words: esc(name(id)) + armyTag(map, id),
      bar: barTo(id),
    })),
    ...inside,
  ];
}
const WALLS = "walls"; // the Nazgûl on their own before a Free Peoples Stronghold
const WHY_NOT = {
  [engine.BAR.ENEMY]: () => "hay un Ejército enemigo, así que sería un ataque",
  [engine.BAR.BORDER]: ({ nations }) =>
    "las unidades " +
    joinList(nations.map(ofNation)) +
    " no están En Guerra y no pueden entrar en la tierra de otra Nación (manual, pág. 27)",
  [engine.BAR.FULL]: ({ room }) =>
    room > 0
      ? "solo caben " + room + (room === 1 ? " unidad" : " unidades") + " más"
      : "ya hay " + engine.STACKING_LIMIT + " unidades",
  [WALLS]: () =>
    "los Nazgûl solos no entran en un Baluarte de los Pueblos Libres sin asediar",
};
// The regions next to it where it may not go, and why. After a battle, or by a card, it may go into some of them: the
// player can still pick them.
function barredHTML(ways, chosen) {
  const barred = ways.filter(({ bar }) => bar);
  if (!barred.length) return "";
  return (
    '<details class="mapNear"' +
    (barred.some(({ to }) => to === chosen) ? " open" : "") +
    "><summary>Adonde no puede ir con un dado (" +
    barred.length +
    ')</summary><ul class="mapBarred">' +
    barred
      .map(
        ({ to, words, bar }) =>
          "<li><b>" +
          words +
          "</b>: " +
          WHY_NOT[bar.why](bar) +
          "." +
          (bar.why === engine.BAR.BORDER
            ? ' <button type="button" class="btn small" data-map-pick="to" data-id="' +
              to +
              '" aria-pressed="' +
              (to === chosen) +
              '">Se retira allí, o va por una carta</button>'
            : "") +
          "</li>",
      )
      .join("") +
    "</ul></details>"
  );
}
function refuseMove(map, group, move, to) {
  const region = engine.regionOf(group.place);
  const there = engine.regionOf(to ?? group.place);
  if (isEmpty(move.nations) && !move.chars.length) return "Elige qué se mueve.";
  if (!to)
    return "Falta adónde va: toca la región en el mapa o pulsa una de las adyacentes.";
  if (there !== region && !flies(move)) {
    if (group.inside)
      return "Un Ejército dentro de un Baluarte tiene que salir antes a la región.";
    if (!engine.adjacent(region, there))
      return (
        name(there) +
        " no es adyacente a " +
        name(region) +
        ": un Ejército solo se mueve a una región adyacente."
      );
  }
  if (unitsOf(move.nations) && enemyAt(map, group, to))
    return (
      "En " +
      name(there) +
      " hay un Ejército enemigo: eso es un ataque. Usa «Atacar»."
    );
  if (
    flies(move) &&
    total(move.nations, "nazgul") &&
    !engine.nazgulMayEnter(map, there)
  )
    return "Los Nazgûl no pueden entrar solos en un Baluarte de los Pueblos Libres que la Sombra no asedia.";
  // going into its own Stronghold with nobody besieging it yet: what does not fit goes back to the reinforcements when the
  // enemy comes in (engine/consequences.js)
  const units =
    (engine.figuresOf(map, to, group.side)?.units ?? 0) + unitsOf(move.nations);
  return units > engine.STACKING_LIMIT
    ? "Pasaría del límite de apilamiento: " +
        engine.STACKING_LIMIT +
        " unidades por región."
    : "";
}
function partHTML(map, group, draft) {
  const chars = along(map, group).filter(engine.mayLeave);
  return (
    rowsHTML(FORM.MOVE, draft, present(group)) +
    boxesHTML(
      chars.map((key) =>
        checkboxRowHTML(
          "map-move-" + key,
          engine.MAP_CHARACTERS[key].name + " va también",
          !!draft["char." + key],
          'data-map-check="char.' + key + '"',
        ),
      ),
    )
  );
}
function moveHTML(state, id, draft) {
  const { map } = state;
  const groups = groupsIn(map, id);
  const group = pickGroup(groups, draft);
  const region = engine.regionOf(group.place);
  const move = movement(map, group, draft);
  const stays = along(map, group).filter((key) => !engine.mayLeave(key));
  const ways = waysOut(state, group, move);
  const near = new Set(ways.map(({ to }) => to));
  const open = ways.filter(({ bar }) => !bar);
  const whole = draft.how !== "part";
  const foe =
    draft.to && unitsOf(move.nations) && enemyAt(map, group, draft.to);
  return (
    groupHTML(groups, group) +
    choiceHTML(
      "¿Qué se mueve?",
      "how",
      [
        ["all", group.units ? "Todo el Ejército" : "Todas las figuras"],
        ["part", "Solo una parte"],
      ],
      draft.how ?? "all",
    ) +
    (draft.how === "part"
      ? partHTML(map, group, draft)
      : hint(
          "Van " +
            esc(nationsText(group.nations)) +
            (move.chars.length ? ", con " + charNames(move.chars) : "") +
            "." +
            (stays.length
              ? " " + charNames(stays) + " se queda: nunca sale de Orthanc."
              : ""),
        )) +
    (open.length
      ? choiceHTML(
          "¿Adónde va?",
          "to",
          open.map(({ to, words }) => [to, words]),
          draft.to,
        ) +
        (group.inside
          ? ""
          : hint("También puedes tocar en el mapa una de las marcadas."))
      : hint(
          group.inside
            ? "Está asediado: para salir tiene que atacar a quien lo asedia, con «Atacar»."
            : whole && unitsOf(group.nations) > 1
              ? "El Ejército entero no puede ir a ninguna región adyacente. Mira si puede una parte."
              : "No puede ir a ninguna región adyacente.",
        )) +
    barredHTML(ways, draft.to) +
    (flies(move)
      ? selectHTML(
          "map-to",
          "Más lejos",
          "to",
          optionHTML("", "Elige una región…", draft.to ?? "") +
            Object.keys(REGIONS)
              .filter((each) => each !== region && !near.has(each))
              .sort(byName)
              .map((each) => optionHTML(each, esc(name(each)), draft.to))
              .join(""),
        )
      : "") +
    (foe
      ? '<p class="mapHint">En ' +
        esc(name(draft.to)) +
        ' hay un Ejército enemigo: eso es un ataque. <button type="button" class="btn small" data-map-form="attack" data-to="' +
        draft.to +
        '">Atacar ' +
        esc(name(draft.to)) +
        "</button></p>"
      : "")
  );
}
function whereTo(group, to) {
  if (!to) return "";
  if (engine.regionOf(to) === engine.regionOf(group.place))
    return engine.isKeep(to) ? " al Baluarte" : " a la región";
  return " a " + name(to);
}
function moveWords({ map }, id, draft) {
  const group = pickGroup(groupsIn(map, id), draft);
  const move = movement(map, group, draft);
  if (draft.how !== "part")
    return (
      (group.units ? "Mover todo el Ejército" : "Mover todas las figuras") +
      whereTo(group, draft.to)
    );
  const figures =
    Object.keys(group.nations).length > 1
      ? nationsText(move.nations)
      : figuresText(Object.values(move.nations)[0] ?? {});
  const what = [figures, charNames(move.chars)].filter(Boolean).join(" con ");
  return "Mover " + (what ? what + whereTo(group, draft.to) : "una parte");
}
function runMove(state, id, draft) {
  const { map } = state;
  const group = pickGroup(groupsIn(map, id), draft);
  const move = movement(map, group, draft);
  const refusal = refuseMove(map, group, move, draft.to);
  if (refusal) return refusal;
  const units = unitsOf(move.nations) > 0;
  engine.march(state, group.place, draft.to, {
    part: move.nations,
    chars: move.chars,
  });
  if (group.side === SIDE.SHADOW) movedByHand(state, units ? draft.to : null);
  return "";
}

// ---- Attacking

const targetsOf = (map, group) =>
  engine
    .possibleBattles(map)
    .filter(({ attacker }) => attacker === group.place);
// the place the attack goes to: the one picked, or the only one there is
function attacked(map, group, draft) {
  const targets = targetsOf(map, group);
  return (
    targets.find(({ defender }) => defender === draft.to) ??
    (targets.length === 1 ? targets[0] : null)
  );
}
function targetName(map, { attacker, defender }) {
  const same = engine.regionOf(attacker) === engine.regionOf(defender);
  const words = !same
    ? esc(name(defender))
    : engine.isKeep(defender)
      ? "Asaltar el Baluarte"
      : "Salir contra quien lo asedia";
  return words + armyTag(map, defender);
}
function attackHTML(state, id, draft) {
  const { map } = state;
  const groups = fighting(groupsIn(map, id));
  const group = pickGroup(groups, draft);
  const targets = targetsOf(map, group);
  const able = engine.attacksOf(state, map, group.place).length > 0;
  const peace = Object.keys(group.nations).filter(
    (nation) =>
      engine.armyUnits(group.nations[nation]) > 0 &&
      engine.atWar(state, nation) === false,
  );
  return (
    groupHTML(groups, group) +
    (targets.length
      ? choiceHTML(
          "¿A quién ataca?",
          "to",
          targets.map((battle) => [battle.defender, targetName(map, battle)]),
          attacked(map, group, draft)?.defender,
        )
      : hint(
          "No tiene a quién atacar: no hay ningún Ejército enemigo en las regiones adyacentes.",
        )) +
    (peace.length
      ? hint(
          "Las unidades " +
            joinList(peace.map(ofNation)) +
            " no están En Guerra y no pueden atacar (manual, pág. 35)" +
            (able || !targets.length
              ? "."
              : ": este Ejército no puede empezar una batalla con un dado."),
        )
      : "") +
    (targets.length
      ? hint(
          group.side === SIDE.FP
            ? "La aplicación apunta la batalla y empieza la página «Batalla» del Ojo, que defiende."
            : "El Ojo decide sus ataques en la Fase 5. Úsalo solo si ataca por una carta de Evento.",
        )
      : "")
  );
}
function attackWords({ map }, id, draft) {
  const group = pickGroup(fighting(groupsIn(map, id)), draft);
  if (!targetsOf(map, group).length) return "";
  const battle = attacked(map, group, draft);
  if (!battle) return "Empezar la batalla";
  return engine.regionOf(battle.defender) === id
    ? "Empezar la batalla en " + name(id)
    : "Atacar " + name(battle.defender);
}
// Only checks it: the window starts the battle, as the «Batalla» button does (battleFor).
function runAttack(state, id, draft) {
  const group = pickGroup(fighting(groupsIn(state.map, id)), draft);
  if (state.walk && !state.walk.done)
    return "El Ojo está decidiendo: responde a su pregunta antes de empezar una batalla.";
  return attacked(state.map, group, draft)
    ? ""
    : "Elige a quién ataca: tócalo en el mapa o pulsa su región.";
}
// the battle to start, as the list of battles names it (walk/carry-out.js)
export function battleFor({ map }, id, draft) {
  const group = pickGroup(fighting(groupsIn(map, id)), draft);
  const { attacker, defender } = attacked(map, group, draft);
  return attacker + ">" + defender;
}

// ---- Losses

// Has the attack on this army moved its nations on the Political Track already, or is it the one that attacks?
function attackKnown(map, group) {
  const battle = engine.battleOf(map) && map.battle;
  if (!battle) return false;
  return (
    battle.attacker === group.place ||
    (battle.defender === group.place && !!battle.counted)
  );
}
const lossesOf = (draft) => {
  const losses = picked(draft);
  for (const [nation, counts] of Object.entries(
    picked(draft, { reduce: true }),
  ))
    losses[nation] = { ...losses[nation], ...counts };
  return losses;
};
const wipedOut = (group, losses) => unitsOf(group.nations) === unitsOf(losses);
function lossHTML({ map }, id, draft) {
  const groups = groupsIn(map, id);
  const group = pickGroup(groups, draft);
  const rows = present(group);
  const units = rows.filter(({ kind }) => engine.armyUnits({ [kind]: 1 }));
  // an Elite may fall, or stay as a Regular
  const choices = rows.flatMap((row) =>
    row.kind === "elite"
      ? [
          row,
          {
            ...row,
            kind: "reduce",
            label: row.label + " cambiadas por Regulares",
            note: "",
          },
        ]
      : [row],
  );
  const chars = along(map, group);
  const fp = group.side === SIDE.FP;
  const fall = [
    group.totals.leader ? "sus Líderes" : "",
    group.totals.nazgul && !draft.byCard
      ? "sus Nazgûl (vuelven a los refuerzos)"
      : "",
    draft.byCard ? "" : charNames(chars),
  ].filter(Boolean);
  return (
    groupHTML(groups, group) +
    rowsHTML(FORM.LOSS, draft, choices) +
    (units.length ? allButtonHTML(units, "Cae el Ejército entero") : "") +
    boxesHTML(
      [
        group.units &&
          checkboxRowHTML(
            "map-loss-card",
            "Ha sido por una carta de Evento, no en una batalla",
            !!draft.byCard,
            'data-map-check="byCard"',
          ),
        group.units &&
          !draft.byCard &&
          !attackKnown(map, group) &&
          checkboxRowHTML(
            "map-loss-attacked",
            "Lo han atacado y aún no está apuntado: sus Naciones avanzan una casilla en el Marcador Político",
            !!draft.attacked,
            'data-map-check="attacked"',
          ),
      ].filter(Boolean),
    ) +
    hint(
      (fp
        ? "Tus bajas salen del juego. El Regular que sustituye a una Élite sale de tus bajas anteriores o, si no hay, de tus refuerzos."
        : "Las bajas de la Sombra vuelven a sus refuerzos.") +
        (group.units && fall.length && wipedOut(group, lossesOf(draft))
          ? " Al caer la última unidad caen también " + joinList(fall) + "."
          : ""),
    )
  );
}
function lossWords({ map }, id, draft) {
  const group = pickGroup(groupsIn(map, id), draft);
  const gone = picked(draft);
  const reduced = total(picked(draft, { reduce: true }), "reduce");
  return (
    [
      isEmpty(gone)
        ? ""
        : "Quitar " +
          (Object.keys(group.nations).length > 1
            ? nationsText(gone)
            : figuresText(Object.values(gone)[0])),
      reduced
        ? "cambiar " +
          reduced +
          (reduced === 1 ? " Élite por un Regular" : " Élites por Regulares")
        : "",
    ]
      .filter(Boolean)
      .join(" y ")
      .replace(/^c/, "C") || "Quitar las bajas"
  );
}
function runLoss(state, id, draft) {
  const { map } = state;
  const group = pickGroup(groupsIn(map, id), draft);
  const losses = lossesOf(draft);
  if (isEmpty(losses)) return "Elige qué pierde.";
  for (const [nation, { elite = 0, reduce = 0 }] of Object.entries(losses))
    if (elite + reduce > (group.nations[nation].elite ?? 0))
      return "No hay tantas Élites " + ofNation(nation) + ".";
  if (draft.attacked && !draft.byCard && !attackKnown(map, group))
    for (const nation of Object.keys(group.nations))
      if (engine.armyUnits(group.nations[nation]))
        engine.nationAttacked(state, nation, engine.regionOf(group.place));
  if (group.units)
    engine.takeLosses(state, group.place, losses, { inBattle: !draft.byCard });
  else
    for (const [nation, figures] of Object.entries(losses))
      engine.shift(
        map,
        group.place,
        engine.casualtyPlace(nation),
        nation,
        figures,
      );
  if (group.side === SIDE.SHADOW) movedByHand(state);
  return "";
}

// ---- Troops that arrive, and putting the figures right

// the nation picked, or the first there is to start with
const nationOf = (draft, candidates) =>
  engine.MAP_NATIONS.includes(draft.nation)
    ? draft.nation
    : candidates.find(Boolean);
const nationsAt = (map, place) =>
  Object.keys(engine.armyAt(map, place)?.nations ?? {});
const recruits = (map, id, draft) =>
  nationOf(draft, [REGIONS[id].nation, nationsAt(map, id)[0], "gondor"]);
const kindsOf = (nation) =>
  engine.UNIT_KINDS.filter((kind) =>
    kind === "leader"
      ? engine.sideOf(nation) === SIDE.FP
      : kind !== "nazgul" || nation === "sauron",
  );
// troops for a Stronghold under siege go inside
const arrivesAt = (map, id, nation) =>
  isStronghold(id) &&
  engine.figuresOf(map, id, other(engine.sideOf(nation)))?.units &&
  engine.armyAt(map, engine.keepOf(id))?.side === engine.sideOf(nation)
    ? engine.keepOf(id)
    : id;
function musterHTML(state, id, draft) {
  const { map } = state;
  const nation = recruits(map, id, draft);
  const reserve = map.reserve[nation] ?? {};
  const rows = kindsOf(nation)
    .filter((kind) => reserve[kind] > 0)
    .map((kind) => ({
      nation,
      kind,
      max: reserve[kind],
      label: kindName(kind),
      note: (reserve[kind] === 1 ? "queda " : "quedan ") + reserve[kind],
    }));
  return (
    nationSelectHTML(nation) +
    (rows.length
      ? rowsHTML(FORM.MUSTER, draft, rows)
      : hint("A esta Nación no le quedan refuerzos.")) +
    hint(
      (engine.isKeep(arrivesAt(map, id, nation))
        ? "El Baluarte está asediado: las figuras van dentro. "
        : "") + "Salen de los refuerzos de la Nación.",
    ) +
    hint(musterRule(state, nation, id))
  );
}
// Whether the nation may muster here with a die, and how many figures; or why not (engine/legal.js).
const NO_MUSTER_WORDS = {
  [engine.NO_MUSTER.PLACE]: (nation) =>
    "Con un dado, las tropas " +
    ofNation(nation) +
    " solo llegan a una Villa, una Ciudad o un Baluarte de su Nación",
  [engine.NO_MUSTER.PEACE]: (nation) =>
    "Con un dado no puedes reclutar tropas " +
    ofNation(nation) +
    ": su Nación no está En Guerra",
  [engine.NO_MUSTER.BESIEGED]: () =>
    "Con un dado no se recluta en un Baluarte asediado",
};
const NOT_EVEN_BY_CARD = {
  [engine.NO_MUSTER.CAPTURED]:
    "No se puede reclutar aquí: la plaza está en manos del enemigo.",
  [engine.NO_MUSTER.ENEMY]:
    "No se puede reclutar aquí: hay un Ejército enemigo.",
  [engine.NO_MUSTER.FULL]:
    "Ya hay " +
    engine.STACKING_LIMIT +
    " unidades: solo puede llegar un Líder.",
};
function musterRule(state, nation, id) {
  const bar = engine.musterBar(state, state.map, nation, id);
  if (!bar)
    return (
      "Con un dado puedes reclutar una Élite, o dos figuras entre Regulares y " +
      (engine.sideOf(nation) === SIDE.FP ? "Líderes" : "Nazgûl") +
      ", cada una en un Asentamiento distinto (manual, pág. 26)."
    );
  return (
    NOT_EVEN_BY_CARD[bar] ??
    NO_MUSTER_WORDS[bar](nation) +
      " (manual, pág. 26). Una carta de Evento puede permitirlo."
  );
}
function musterWords({ map }, id, draft) {
  const nation = recruits(map, id, draft);
  if (!Object.values(map.reserve[nation] ?? {}).some((n) => n > 0)) return "";
  const figures = figuresText(picked(draft)[nation] ?? {});
  return figures
    ? "Añadir " + figures + " " + ofNation(nation)
    : "Añadir las tropas";
}
function runMuster(state, id, draft) {
  const { map } = state;
  const nation = recruits(map, id, draft);
  const figures = picked(draft)[nation];
  if (!figures) return "Elige qué figuras llegan.";
  const side = engine.sideOf(nation);
  const place = arrivesAt(map, id, nation);
  if (engine.figuresOf(map, place, other(side))?.units)
    return "Hay un Ejército enemigo en esta región.";
  const limit = engine.isKeep(place)
    ? engine.BESIEGED_LIMIT
    : engine.STACKING_LIMIT;
  if (
    (engine.figuresOf(map, place, side)?.units ?? 0) +
      engine.armyUnits(figures) >
    limit
  )
    return "Pasaría del límite de apilamiento: " + limit + " unidades.";
  engine.shift(map, engine.MAP_PLACE.RESERVE, place, nation, figures);
  const units = engine.armyUnits(figures);
  if (units)
    engine.notePlay(state, {
      side,
      what: engine.PLAY.MUSTER,
      to: place,
      units,
    });
  if (side === SIDE.SHADOW) movedByHand(state);
  return "";
}
const placeToFix = (id, draft) =>
  isStronghold(id) && draft.at === "keep" ? engine.keepOf(id) : id;
// how many figures of a kind a nation has in the box
let box = null;
function piecesOf(nation, kind) {
  box ??= engine.newMap();
  return [box.reserve, ...Object.values(box.armies)].reduce(
    (sum, nations) => sum + (nations[nation]?.[kind] ?? 0),
    0,
  );
}
// the rows start with what the map has there
function fixCounts(map, id, draft) {
  const place = placeToFix(id, draft);
  const here = nationsAt(map, place);
  const own = REGIONS[id].nation;
  const nation = nationOf(draft, [
    here.includes(own) && own,
    here[0],
    own,
    "gondor",
  ]);
  if (draft.fixes !== place + "|" + nation) {
    const army = engine.figuresOf(map, place, engine.sideOf(nation));
    draft.fixes = place + "|" + nation;
    draft.n = Object.fromEntries(
      kindsOf(nation).map((kind) => [
        nation + "." + kind,
        army?.nations[nation]?.[kind] ?? 0,
      ]),
    );
  }
  return nation;
}
function fixHTML({ map }, id, draft) {
  const nation = fixCounts(map, id, draft);
  return (
    (isStronghold(id)
      ? choiceHTML(
          "¿Dónde?",
          "at",
          [
            ["field", "En la región"],
            ["keep", "Dentro del Baluarte"],
          ],
          draft.at ?? "field",
        )
      : "") +
    nationSelectHTML(nation) +
    rowsHTML(
      FORM.FIX,
      draft,
      kindsOf(nation).map((kind) => ({
        nation,
        kind,
        max: Math.max(piecesOf(nation, kind), draft.n[nation + "." + kind]),
        label: kindName(kind),
      })),
    ) +
    hint(
      "Pon las figuras que hay en tu mesa. Las que añades salen de los refuerzos y las que quitas vuelven a ellos.",
    )
  );
}
function fixWords({ map }, id, draft) {
  const nation = fixCounts(map, id, draft);
  const figures = figuresText(picked(draft)[nation] ?? {});
  return figures
    ? "Dejar " + figures + " " + ofNation(nation)
    : "Dejarlo sin figuras " + ofNation(nation);
}
function runFix(state, id, draft) {
  const { map } = state;
  const nation = fixCounts(map, id, draft);
  const place = placeToFix(id, draft);
  const figures = picked(draft)[nation] ?? {};
  const enemy = engine.figuresOf(map, place, other(engine.sideOf(nation)));
  if (enemy?.units && !flies({ nations: { [nation]: figures } }))
    return "Aquí hay un Ejército del otro bando: quítalo antes, eligiendo su Nación.";
  engine.setArmy(map, place, nation, figures);
  return "";
}

// ---- Who holds the region, the Fellowship and the Characters

const doButton = (what, words, attrs = "") =>
  '<button type="button" class="btn small" data-map-do="' +
  what +
  '"' +
  attrs +
  ">" +
  words +
  "</button>";
const isSettlement = ({ nation, site }) =>
  !!nation && !!site && site !== "fortification";
function controlWords(map, id) {
  const own = engine.sideOf(REGIONS[id].nation);
  const captured = !!map.control[id];
  return (captured ? own : other(own)) === SIDE.FP
    ? "Los Pueblos Libres " + (captured ? "la recuperan" : "la capturan")
    : "La Sombra " + (captured ? "la recupera" : "la captura");
}
// The Leadership on Saruman's card, which the app cannot tell (engine/sense.js).
const leadHTML = (map) =>
  '<span role="group" aria-label="Liderazgo en la carta de Saruman">Liderazgo en su carta: ' +
  engine.SARUMAN_LEADERSHIP.map(
    (n) =>
      '<button type="button" class="btn small' +
      (map.sarumanLead === n ? " primary" : "") +
      '" data-map-do="lead" data-id="' +
      n +
      '" aria-pressed="' +
      (map.sarumanLead === n) +
      '">' +
      n +
      "</button>",
  ).join(" ") +
  "</span>";
function charRowHTML(map, key) {
  const who = engine.MAP_CHARACTERS[key].name;
  const data = ' data-char="' + key + '"';
  return (
    '<li class="mapChar"><b>' +
    who +
    "</b> " +
    doButton(
      "charFalls",
      "Eliminado",
      data + ' aria-label="Eliminado: ' + who + '"',
    ) +
    " " +
    doButton(
      "dropChar",
      "Quitar del mapa",
      data + ' aria-label="Quitar del mapa: ' + who + '"',
    ) +
    (key === "saruman" ? " " + leadHTML(map) : "") +
    "</li>"
  );
}
function moreHTML(state, id, draft) {
  const { map } = state;
  const here = Object.keys(map.chars).filter((key) => map.chars[key] === id);
  const others = Object.keys(engine.MAP_CHARACTERS).filter(
    (key) => map.chars[key] !== id,
  );
  if (!others.includes(draft.char)) draft.char = others[0];
  return (
    '<p class="mapDo">' +
    (isSettlement(REGIONS[id])
      ? doButton("control", controlWords(map, id))
      : "") +
    fellowshipButtonsHTML(state, id) +
    (engine.wokenIn(state, id)
      ? " " +
        doButton("wake", "Activar la Nación " + ofNation(REGIONS[id].nation))
      : "") +
    "</p>" +
    (map.fellowship === id ? hint("La Comunidad está en esta región.") : "") +
    (engine.wokenIn(state, id)
      ? hint(
          "Una Nación pasiva se activa si un Compañero que pueda hacerlo termina aquí su movimiento, o si declaras aquí la Comunidad (manual, pág. 34).",
        )
      : "") +
    (here.length
      ? '<ul class="mapChars">' +
        here.map((key) => charRowHTML(map, key)).join("") +
        "</ul>"
      : "") +
    selectHTML(
      "map-char",
      "Llega un Personaje",
      "char",
      others
        .map((key) =>
          optionHTML(
            key,
            engine.MAP_CHARACTERS[key].name +
              (map.chars[key] ? " (en " + esc(name(map.chars[key])) + ")" : ""),
            draft.char,
          ),
        )
        .join(""),
      doButton("placeChar", "Ponerlo aquí"),
    )
  );
}
// The Fellowship's figure: declared or found here, when the rules let it get here now, or put right by hand. The mentor
// leads the player through the first two on its own card.
function fellowshipButtonsHTML(state, id) {
  const { fs } = state.board;
  const may = (phases, places) =>
    state.settings.tracker &&
    engine.mapUsable(state) &&
    !mentorOn(state) &&
    !fs.mordor &&
    !fs.revealed &&
    phases.includes(state.phase) &&
    places(state).includes(id);
  const { P2, P3, P5 } = engine.PHASE;
  return (
    (may([P2, P3], engine.declarePlaces) && engine.worthDeclaring(state)
      ? " " + doButton("declared", "Declaro aquí la Comunidad")
      : "") +
    (may([P5], engine.revealPlaces)
      ? " " + doButton("revealed", "Descubren aquí la Comunidad")
      : "") +
    (state.map.fellowship === id
      ? ""
      : " " + doButton("fellowship", "La Comunidad está aquí"))
  );
}
// Whom a Companion becomes: his old figure leaves the map when the new one comes.
const BECOMES = { aragorn: "strider", gandalfWhite: "gandalf" };
// A minion on the map is in play, and so says the tracker; the Witch-king's entry wakes the Free Peoples. A Companion has
// left the Fellowship (the mentor follows the figures by itself: followCompany in mentor/on-map.js).
function placeChar(state, id, { char }) {
  const { chars } = state.board;
  if (!engine.MAP_CHARACTERS[char]) return "Elige un Personaje.";
  if (!state.map.chars[char] && !mentorOn(state))
    engine.companionLeaves(state, char);
  delete state.map.chars[BECOMES[char]];
  state.map.chars[char] = id;
  state.playable = {};
  if (typeof chars[char] === "boolean") chars[char] = true;
  if (!engine.MINIONS.includes(char)) return "";
  const entered = chars[char] !== engine.MINION_STATUS.IN_PLAY;
  chars[char] = engine.MINION_STATUS.IN_PLAY;
  if (entered && char === "witchKing") engine.witchKingEntersPlay(state);
  movedByHand(state);
  return "";
}

// ---- What each button does

// The bot's figures changed by hand while one of its steps, or a card, is open: the app does not put that on the map
// again (walk/carry-out.js), and the army that moved is the one this die or this card has moved (rule 9).
const ON_BOARD = new Set([
  engine.PROMPT.ACTION,
  engine.PROMPT.STEP,
  engine.PROMPT.PLAY_CARD,
]);
function movedByHand(state, to = null) {
  const prompt = state.walk?.prompt;
  if (!prompt || !ON_BOARD.has(prompt.type)) return;
  prompt.byHand = true;
  if (to && prompt.armyMove) engine.noteArmyMoved(state, to);
}
const FORMS = {
  [FORM.MOVE]: { html: moveHTML, words: moveWords, run: runMove },
  [FORM.ATTACK]: { html: attackHTML, words: attackWords, run: runAttack },
  [FORM.LOSS]: { html: lossHTML, words: lossWords, run: runLoss },
  [FORM.MUSTER]: { html: musterHTML, words: musterWords, run: runMuster },
  [FORM.FIX]: { html: fixHTML, words: fixWords, run: runFix },
  [FORM.MORE]: { html: moreHTML, words: () => "" },
};
// The other buttons: each changes the game and returns why it cannot ("" when it can), or the questions about the cards
// on the table it leaves (engine/triggers.js).
const DEEDS = {
  control(state, id) {
    const { nation } = REGIONS[id];
    const own = engine.sideOf(nation);
    const captured = !state.map.control[id];
    engine.setControl(state.map, id, captured ? other(own) : own);
    if (captured) engine.settlementCaptured(state, nation);
    return "";
  },
  fellowship(state, id) {
    engine.placeFellowship(state, id);
    return "";
  },
  declared(state, id) {
    engine.declareFellowship(state, id);
    return "";
  },
  revealed(state, id) {
    engine.revealFellowship(state, id);
    return "";
  },
  wake: (state, id) => engine.setActive(state, REGIONS[id].nation, true),
  placeChar,
  dropChar(state, id, draft, { char }) {
    delete state.map.chars[char];
    if (mentorOn(state)) companionBack(state, char);
    else engine.companionReturns(state, char);
    return "";
  },
  charFalls(state, id, draft, { char }) {
    engine.characterFalls(state, char);
    return "";
  },
  lead(state, id, draft, { id: lead }) {
    state.map.sarumanLead = Number(lead);
    return "";
  },
  confirmed(state) {
    state.map.fromStart = false;
    return "";
  },
};
// Which forms a region offers: the ones that need figures, only where there are some.
export function formsFor(map, id) {
  const groups = groupsIn(map, id);
  const needs = {
    [FORM.MOVE]: groups.length > 0,
    [FORM.ATTACK]: fighting(groups).length > 0,
    [FORM.LOSS]: groups.length > 0,
  };
  return Object.values(FORM).filter((form) => needs[form] !== false);
}
export const actsHTML = (map, id) =>
  '<h4 class="mapAsk">¿Qué ha cambiado aquí?</h4><div class="mapActs">' +
  formsFor(map, id)
    .map(
      (form) =>
        '<button type="button" class="btn mapAct" data-map-form="' +
        form +
        '"><b>' +
        FORM_LABEL[form] +
        "</b><span>" +
        FORM_HELP[form] +
        "</span></button>",
    )
    .join("") +
  "</div>";
export const formWords = (state, id, { form, draft }) =>
  FORMS[form].words(state, id, draft);
export function formHTML(state, id, { form, draft, error }) {
  const body = FORMS[form].html(state, id, draft);
  const words = FORMS[form].words(state, id, draft);
  return (
    '<div class="mapForm" role="group" aria-labelledby="map-form"><h4 class="mapAsk" id="map-form" tabindex="-1">' +
    FORM_TITLE[form] +
    esc(name(id)) +
    "</h4>" +
    body +
    (error ? '<p class="mapError" role="alert">' + esc(error) + "</p>" : "") +
    '<p class="mapSubmit">' +
    (words
      ? '<button type="button" class="btn primary" data-map-do="' +
        form +
        '">' +
        esc(words) +
        "</button>"
      : "") +
    '<button type="button" class="btn ghost" data-map-cancel>' +
    (form === FORM.MORE ? "Volver" : "Cancelar") +
    "</button></p></div>"
  );
}
// Make a form's change, or another button's, on `state`. Returns why it cannot be done (""), or a list of questions about
// cards on the table.
export const runForm = (state, id, name, draft, data = {}) =>
  FORMS[name]?.run
    ? FORMS[name].run(state, id, draft)
    : DEEDS[name](state, id, draft, data);
export const isForm = (name) => !!FORMS[name]?.run;

// ---- The board while a form is open

// Where the player may act now with a die of that result (null when the app does not know it): the regions of the armies
// that can move or attack, or those where troops can arrive.
const { FP } = SIDE;
const ABLE = {
  [FORM.MOVE]: (state, face) => engine.moversOf(state, state.map, FP, face),
  [FORM.ATTACK]: (state, face) =>
    engine.attackersOf(state, state.map, FP, face),
  [FORM.MUSTER]: (state) => engine.recruitsAt(state, state.map, FP),
};
export const ableAt = (state, form, face) =>
  [...new Set((ABLE[form]?.(state, face) ?? []).map(engine.regionOf))].sort(
    byName,
  );
// The regions the open form can pick on the board, and the one picked. `guide`: {face}, when the form is for the player's
// own action, marks where it can begin.
export function boardMarks(state, id, { form, draft }, guide = null) {
  const { map } = state;
  if (!id)
    return guide && form ? { near: ableAt(state, form, guide.face) } : {};
  if (!groupsIn(map, id).length) return {};
  if (form === FORM.MOVE) {
    const group = pickGroup(groupsIn(map, id), draft);
    return {
      near: waysOut(state, group, movement(map, group, draft))
        .filter(({ to, bar }) => !bar && engine.regionOf(to) !== id)
        .map(({ to }) => to),
      target: draft.to ? engine.regionOf(draft.to) : null,
    };
  }
  const groups = fighting(groupsIn(map, id));
  if (form !== FORM.ATTACK || !groups.length) return {};
  const group = pickGroup(groups, draft);
  const battle = attacked(map, group, draft);
  return {
    near: engine.attacksOf(state, map, group.place).map(engine.regionOf),
    target: battle ? engine.regionOf(battle.defender) : null,
  };
}
// A tap on a region while a form is open: {to} picks it, {error} says why it cannot be, {} leaves the form as it is (a
// tap on its own region), null opens the region tapped.
export function tapWith({ map }, id, { form, draft }, tapped) {
  if (!id || !groupsIn(map, id).length) return null;
  if (form !== FORM.MOVE && form !== FORM.ATTACK) return null;
  if (tapped === id) return {};
  if (form === FORM.MOVE) return { to: tapped };
  const group = pickGroup(fighting(groupsIn(map, id)), draft);
  const battle = targetsOf(map, group).find(
    ({ defender }) => engine.regionOf(defender) === tapped,
  );
  return battle
    ? { to: battle.defender }
    : {
        error:
          "Desde " +
          name(id) +
          " no puede atacar " +
          name(tapped) +
          ": no hay allí un Ejército enemigo a su alcance.",
      };
}
