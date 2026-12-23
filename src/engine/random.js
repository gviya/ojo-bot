// Randomness: the engine takes all of it from Math.random (the fuzz test replaces it with a seeded generator).

// Numbers to draw before the random ones: the prepared opening of the learning game sets its dice with them
// (mentor/opening.js). Empty in every other game, and emptied again after each change.
let loaded = [];
export const loadRolls = (numbers) => (loaded = numbers.slice());
export const randomBelow = (limit) =>
  loaded.length ? loaded.shift() : Math.floor(Math.random() * limit);
export const pick = (items) => items[randomBelow(items.length)];
export const shuffle = (items) => {
  items = items.slice();
  for (let i = items.length - 1; i > 0; i--) {
    const j = randomBelow(i + 1);
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
};
