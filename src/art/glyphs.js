// The symbols of the components, drawn for this app in a 64 × 64 box: each takes the colour of its ink. They follow the
// shape of the game's own icons so that a player can match them, without copying the artwork.
const shape = (d, ink) => '<path d="' + d + '" fill="' + ink + '"/>';
const line = (d, ink, width = 4) =>
  '<path d="' +
  d +
  '" fill="none" stroke="' +
  ink +
  '" stroke-width="' +
  width +
  '" stroke-linecap="round" stroke-linejoin="round"/>';
const dot = (x, y, r, ink) =>
  '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + ink + '"/>';

// The Free Peoples' symbols: an upright sword, a swallow-tailed banner, a winged helm, the palantír, a runic stroke.
export const sword = (ink) =>
  shape("M32 6l4 8v27h-8V14zM18 41h28v5H18zM29.500 46h5v9h-5z", ink) +
  dot(32, 57, 3.5, ink);
export const banner = (ink) =>
  line("M18 8v49", ink, 3.5) +
  shape("M20 11c9-5 15 4 28 0l-5 10 7 10c-12 4-20-5-30 0z", ink) +
  dot(18, 7, 3, ink);
export const helm = (ink) =>
  shape(
    "M32 12c-9 0-14 7-14 16v20h8V34h4v18h4V34h4v14h8V28c0-9-5-16-14-16z",
    ink,
  ) +
  shape(
    "M17 30C9 27 6 18 8 8c4 7 8 9 12 11zM47 30c8-3 11-12 9-22-4 7-8 9-12 11z",
    ink,
  );
export const palantir = (ink) =>
  '<circle cx="32" cy="26" r="16" fill="none" stroke="' +
  ink +
  '" stroke-width="4"/>' +
  line("M24 22c3-5 8-6 12-4", ink, 3) +
  shape("M20 42h24l5 12H15z", ink);
export const rune = (ink) =>
  line("M24 9v47M24 18c9-1 12 2 19-7M24 33c9-1 12 2 19-7", ink, 5);

// The Shadow's: a jagged dagger, a torn pennant under a crown, a spiked helm, the palantír with the Eye, the Eye.
export const dagger = (ink) =>
  shape(
    "M32 5l5 9-2 4 4 4-3 4 3 5-2 8H27l-2-8 3-5-3-4 4-4-2-4zM17 40l15 3 15-3-4 7H21zM29.500 47h5v12h-5z",
    ink,
  );
export const pennant = (ink) =>
  shape("M15 18h34v22l-5-4-3 12-5-9-4 15-4-15-5 9-3-12-5 4z", ink) +
  shape("M18 15l-3-9 8 5 4-7 5 7 5-7 4 7 8-5-3 9z", ink);
export const spikedHelm = (ink) =>
  shape(
    "M32 4l4 12c8 1 12 7 12 15v19l-9 5V37l-5 3v17h-4V40l-5-3v18l-9-5V31c0-8 4-14 12-15z",
    ink,
  ) + shape("M14 30L5 14l12 8zM50 30l9-16-12 8z", ink);
export const eye = (ink, pupil) =>
  shape(
    "M4 32c9-14 18-18 28-18s19 4 28 18c-9 14-18 18-28 18S13 46 4 32z",
    ink,
  ) +
  '<circle cx="32" cy="32" r="13" fill="' +
  pupil.ring +
  '"/><path d="M32 18c4 8 4 20 0 28-4-8-4-20 0-28z" fill="' +
  pupil.slit +
  '"/>';
export const palantirEye = (ink) =>
  palantir(ink) +
  shape("M21 26c4-5 7-7 11-7s7 2 11 7c-4 5-7 7-11 7s-7-2-11-7z", ink);
// The One Ring, and an elven ring with its stone.
export const ring = (ink) =>
  '<circle cx="32" cy="33" r="15" fill="none" stroke="' +
  ink +
  '" stroke-width="6"/>';
export const gemRing = (ink, gem) =>
  '<circle cx="32" cy="37" r="14" fill="none" stroke="' +
  ink +
  '" stroke-width="5"/><path d="M32 9l9 9-9 10-9-10z" fill="' +
  gem +
  '" stroke="' +
  ink +
  '" stroke-width="2"/>';
