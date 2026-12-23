// A small plan of the board with one zone lit, so that the player knows where to look. The proportions are the board's;
// the map itself is only hinted at.
const WIDTH = 190,
  HEIGHT = 94;
// [x, y, width, height] of each zone, with the board seen from the Free Peoples' side.
const ZONES = {
  decks: [4, 4, 34, 13],
  rings: [42, 4, 24, 13],
  fellowship: [112, 4, 48, 13],
  guide: [163, 4, 23, 13],
  strongholds: [4, 21, 15, 34],
  hunt: [4, 70, 30, 20],
  vp: [68, 81, 48, 9],
  political: [163, 22, 23, 32],
  mordor: [130, 56, 29, 15],
  shadowDecks: [146, 77, 40, 13],
};
const zoneHTML = ([x, y, width, height], lit) =>
  '<rect x="' +
  x +
  '" y="' +
  y +
  '" width="' +
  width +
  '" height="' +
  height +
  '" rx="2" fill="' +
  (lit ? "#d8342a" : "#ded3b4") +
  '" stroke="' +
  (lit ? "#1a1413" : "#8a7f5c") +
  '" stroke-width="' +
  (lit ? 2.5 : 1) +
  '"/>';
const board = (label, lit) => ({
  label,
  width: WIDTH,
  height: HEIGHT,
  body:
    '<rect x="1" y="1" width="188" height="92" rx="4" fill="#bdb47c" stroke="#4a3212" stroke-width="2"/>' +
    '<path d="M22 24c20 6 10 22 22 30s-4 14 2 22M82 20c-8 16 6 24 0 38s10 10 12 20" fill="none" stroke="#7a9bb3" stroke-width="2.500"/>' +
    '<path d="M50 24l5 8-4 9 6 9M126 50h36v24h-36z" fill="none" stroke="#1a1413" stroke-width="1.500"/>' +
    Object.entries(ZONES)
      .map(([zone, box]) => zoneHTML(box, zone === lit))
      .join(""),
});
export const BOARD = {
  boardDecks: board("Dónde: tus mazos", "decks"),
  boardRings: board("Dónde: tus Anillos Élficos", "rings"),
  boardFellowship: board("Dónde: Marcador de Comunidad", "fellowship"),
  boardGuide: board("Dónde: Casillas de Comunidad y de Guía", "guide"),
  boardStrongholds: board("Dónde: Casillas de Baluarte", "strongholds"),
  boardHunt: board("Dónde: Casilla de Búsqueda", "hunt"),
  boardVp: board("Dónde: Puntos de Victoria", "vp"),
  boardPolitical: board("Dónde: Marcador Político", "political"),
  boardMordor: board("Dónde: Marcador de Mordor", "mordor"),
};
