// How the drawn map writes a region's name: in short lines, so that it fits on the region's land (the Map window and
// scripts/draw-map.js, which looks for its place).
import { REGIONS } from "../ref/map.js";

// A region's name in short lines, one under the other.
const LINE = 13;
export function nameLines(id) {
  const lines = [];
  for (const word of REGIONS[id].name.split(" ")) {
    const last = lines[lines.length - 1];
    if (last && (last + " " + word).length <= LINE)
      lines[lines.length - 1] += " " + word;
    else lines.push(word);
  }
  // a lone short word ("del", "de") goes down with the next one
  for (let i = lines.length - 2; i >= 0; i--)
    if (lines[i].endsWith(" del") || lines[i].endsWith(" de")) {
      const cut = lines[i].lastIndexOf(" ");
      lines[i + 1] = lines[i].slice(cut + 1) + " " + lines[i + 1];
      lines[i] = lines[i].slice(0, cut);
    }
  return lines;
}
export const LABEL_SIZE = 7.5; // the names' font size, in map units (styles/map.css)
