// The nations: the Shadow ones as the flowcharts name them, by tracker key and back.

const SHADOW_NATION_NAME = {
    sauron: "Sauron",
    isengard: "Isengard",
    se: "Hombres del Sur y Hombres del Este",
  },
  SHADOW_NATION_KEY = {
    Sauron: "sauron",
    Isengard: "isengard",
    "Hombres del Sur y Hombres del Este": "se",
  };

// The Free Peoples nations by tracker key, as the tracker labels them.
const FP_NATION_NAME = {
  gondor: "Gondor",
  rohan: "Rohan",
  north: "El Norte",
  dwarves: "Enanos",
  elves: "Elfos",
};

// The Shadow nations in the few words of a button or a line of the log.
const SHADOW_PEOPLE = {
  sauron: "Sauron",
  isengard: "Isengard",
  se: "Hombres del Sur y del Este",
};
const OF_NATION = {
  north: "del Norte",
  dwarves: "de los Enanos",
  elves: "de los Elfos",
  se: "de los Hombres del Sur y del Este",
};
const ofNation = (nation) =>
  OF_NATION[nation] ??
  "de " + (FP_NATION_NAME[nation] ?? SHADOW_NATION_NAME[nation]);

export {
  FP_NATION_NAME,
  SHADOW_NATION_KEY,
  SHADOW_NATION_NAME,
  SHADOW_PEOPLE,
  ofNation,
};
