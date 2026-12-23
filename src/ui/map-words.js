// The words the parts of the Map window share: nations, figures and places. Pure.
import { UNIT_KINDS } from "../game.js";
import {
  FP_NATION_NAME,
  SHADOW_NATION_NAME,
  ofNation,
} from "../walk/nations.js";

export { ofNation };

export const NATION_NAME = { ...FP_NATION_NAME, ...SHADOW_NATION_NAME };
// A nation's box on the Political Track, by its steps above At War.
export const boxWords = (steps) =>
  steps === 0
    ? "En Guerra"
    : steps === 1
      ? "a 1 casilla de «En Guerra»"
      : "a " + steps + " casillas de «En Guerra»";
const KIND_NAME = {
  regular: ["Regular", "Regulares"],
  elite: ["Élite", "Élites"],
  leader: ["Líder", "Líderes"],
  nazgul: ["Nazgûl", "Nazgûl"],
};
export const kindName = (kind, n = 2) => KIND_NAME[kind][n === 1 ? 0 : 1];
export const joinList = (items) =>
  items.length < 2
    ? items.join("")
    : items.slice(0, -1).join(", ") + " y " + items[items.length - 1];
// {regular: 3, leader: 1} → "3 Regulares y 1 Líder"
export const figuresText = (counts) =>
  joinList(
    UNIT_KINDS.filter((kind) => (counts[kind] ?? 0) > 0).map(
      (kind) => counts[kind] + " " + kindName(kind, counts[kind]),
    ),
  );
// The figures of an army or of a part of one: "3 Regulares y 1 Líder de Gondor, 1 Regular de Rohan".
export const nationsText = (nations) =>
  Object.entries(nations)
    .map(([nation, counts]) => [figuresText(counts), ofNation(nation)])
    .filter(([figures]) => figures)
    .map((words) => words.join(" "))
    .join(", ");
export const unitsText = (n) => n + (n === 1 ? " unidad" : " unidades");
