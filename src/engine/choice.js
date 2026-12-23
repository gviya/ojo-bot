// How the bot chooses between options (rules 3, 37 and 38). A priority list is a sequence of filters: each line keeps the
// options that meet it, a line none meets is skipped, and a line that compares an amount keeps every option tied as the
// best. What is still tied after the list goes to a die: the roll is kept in the board copy for this turn
// (state.map.ties), so the same tie keeps its answer while the bot acts; walk/carry-out.js forgets it once it has acted.
import { SHADOW_NATION_WORDS } from "./constants.js";
import { log } from "./log.js";
import { pick } from "./random.js";

export const tieKey = (state, role, among) =>
  state.turn + ":" + role + ":" + [...among].sort().join(",");
// The option a tie comes down to: {id}, with rolled when a die picked it, or {tie: {role, among}} still to be rolled.
export function settle(state, role, among) {
  const ids = [...new Set(among)];
  if (ids.length === 1) return { id: ids[0] };
  const rolled = state.map.ties?.[tieKey(state, role, ids)];
  if (ids.includes(rolled)) return { id: rolled, rolled: true };
  return { tie: { role, among: ids } };
}
// What each die settles, in words.
const TIE_ROLES = {
  primaria: "la primaria",
  secundaria: "la secundaria",
  objetivo: "el objetivo más cercano",
  camino: "el camino",
  baluarte: "el Baluarte que defiende",
  amenaza: "el Ejército tuyo al que responde",
  ejercito: "el Ejército que actúa",
  blanco: "la plaza que ataca",
  destino: "la región adonde va",
  expuesto: "la plaza expuesta",
  retirada: "la región adonde se retira",
  elite: "la Nación de la Élite que reduce",
  reyBrujo: "el Ejército del Rey Brujo",
  boca: "el Ejército de Boca de Sauron",
  bocaEntra: "el Baluarte donde aparece Boca de Sauron",
  ruta: "la ruta más corta de la Comunidad",
};
const NAZGUL_ROLE = /^nazgul(\d+)$/;
export function tieRole(role) {
  const nazgul = NAZGUL_ROLE.exec(role);
  return nazgul ? "el " + nazgul[1] + ".º Nazgûl" : TIE_ROLES[role];
}
// Roll a tie (rule 3) and note it in the board copy and the log.
export function rollTie(state, { role, among }, regionName) {
  const nameOf = (id) => SHADOW_NATION_WORDS[id] ?? regionName(id);
  const choice = pick(among);
  (state.map.ties ??= {})[tieKey(state, role, among)] = choice;
  log(
    state,
    "Mapa: empate para " +
      tieRole(role) +
      " entre " +
      among.map(nameOf).join(", ") +
      "; el dado elige " +
      nameOf(choice) +
      " (regla 3).",
  );
  return choice;
}

const NOTHING_KNOWN = { lo: -Infinity, hi: Infinity };
const asRange = (value) => {
  if (value === null) return NOTHING_KNOWN;
  return typeof value === "object" ? value : { lo: value, hi: value };
};
// The options that surely are the best at an amount, and the others that may be.
function ranked(options, amount, compare) {
  const values = options.map((option) => {
    const { lo, hi } = asRange(amount(option));
    return compare === "least" ? { lo: -hi, hi: -lo } : { lo, hi };
  });
  const top = Math.max(...values.map((v) => v.lo));
  const sure = options.filter((option, i) =>
    values.every((v, j) => j === i || values[i].lo >= v.hi),
  );
  const open = options.filter(
    (option, i) => values[i].hi >= top && !sure.includes(option),
  );
  return { sure, open };
}
// The options that meet a yes/no test, and the ones the map cannot tell.
function met(options, test) {
  const values = options.map(test);
  return {
    sure: options.filter((option, i) => values[i]),
    open: options.filter((option, i) => values[i] === null),
  };
}
// Go through a list. A line is [words, test] with a yes/no test of an option (null: unknown), or [words, amount, "most"
// | "least"]. A list ranks the options whatever the others are, so one the map cannot settle at a line goes on with the
// ones that meet it, and only matters if it is still there at the end. Returns {kept}, adding to `why` the lines that
// decided; {unsure} with the line the map cannot settle; or, when what an option lacks is which of the targets equally
// near is its nearest one, {tie}: that die, from `tieOf(option)`.
export function filterList(options, lines, why, tieOf = () => null) {
  let kept = options;
  const doubts = new Map();
  const stop = (list, words) => {
    const tie = list.map(tieOf).find(Boolean);
    return tie ? { tie } : { unsure: "no sabe si " + words };
  };
  for (const [words, test, compare] of lines) {
    if (kept.length < 2) break;
    const { sure, open } = compare
      ? ranked(kept, test, compare)
      : met(kept, test);
    if (open.length && !sure.length) return stop(open, words);
    if (!sure.length) continue;
    for (const option of open)
      if (!doubts.has(option)) doubts.set(option, words);
    const next = kept.filter(
      (option) => sure.includes(option) || open.includes(option),
    );
    if (next.length < kept.length) why.push(words);
    kept = next;
  }
  const doubt = kept.find((option) => doubts.has(option));
  return doubt && options.length > 1
    ? stop([doubt], doubts.get(doubt))
    : { kept };
}
