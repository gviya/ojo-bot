// What the drawn map shows on the land of src/ref/map-shapes.js, in its map units.
//  RANGES     the mountain ranges of the game: two regions on either side may meet without being neighbours (a thick
//             toothed line parts them); test/map.js checks that no others do
//  LABEL_AT   a nudge [dx, dy] for the few names that would overlap another one
//  REALMS     big faint names over the land, and WATERS the names of the seas
//  RIVERS     the big rivers, from source to mouth, by the borders [a, b] that they mark: where a border has several
//             pieces, the river takes them all, or only the nearest ([a, b, 1])
export const RANGES = [
  [
    [
      "mountGundabad",
      "ettenmoors",
      "rivendell",
      "trollshaws",
      "fordsOfBruinen",
      "hollin",
      "moria",
      "northDunland",
      "southDunland",
      "orthanc",
      "highPass",
    ],
    [
      "carrock",
      "eaglesEyrie",
      "goblinsGate",
      "highPass",
      "oldFord",
      "gladdenFields",
      "dimrillDale",
      "lorien",
      "parthCelebrant",
      "fangorn",
      "moria",
    ],
  ],
  [
    [
      "druwaithIaur",
      "fordsOfIsen",
      "helmsDeep",
      "westemnet",
      "edoras",
      "folde",
      "druadanForest",
      "minasTirith",
      "orthanc",
    ],
    ["andrast", "anfalas", "erech", "lamedon", "lossarnach", "dolAmroth"],
  ],
  [
    ["morannon", "minasMorgul", "baradDur", "gorgoroth", "nurn"],
    [
      "dagorlad",
      "northIthilien",
      "southIthilien",
      "osgiliath",
      "ashMountains",
      "southRhun",
      "khand",
      "eastHarondor",
      "farHarad",
      "morannon",
      "minasMorgul",
      "baradDur",
      "gorgoroth",
      "nurn",
      "noMansLand",
      "southDorwinion",
    ],
  ],
  [
    ["mountGundabad", "mountGram", "angmar"],
    ["carrock", "rivendell", "trollshaws", "eaglesEyrie"],
  ],
  [["lamedon"], ["lossarnach"]],
  [["southDunland"], ["orthanc"]],
  [["harlindon"], ["towerHills"]],
];
export const LABEL_AT = {
  witheredHeath: [9, -13],
  erebor: [21, -5],
};
export const REALMS = [
  { at: [468, 346], name: "ERIADOR" },
  { at: [719, 482], name: "ROHAN" },
  { at: [528, 714], name: "GONDOR", turn: 12 },
  { at: [1018, 262], name: "RHOVANION", turn: 82 },
  { at: [1086, 610], name: "MORDOR" },
  { at: [928, 796], name: "HARAD" },
];
export const WATERS = [
  { at: [118, 470], name: "Belegaer" },
  { at: [500, 792], name: "Bahía de Belfalas" },
  { at: [1139, 331], name: "Rhûn" },
];
export const RIVERS = [
  {
    name: "Anduin",
    width: [1.1, 3.6],
    course: [
      ["carrock", "eaglesEyrie"],
      ["carrock", "oldFord"],
      ["oldFord", "rhosgobel"],
      ["gladdenFields", "rhosgobel"],
      ["gladdenFields", "northAnduinVale"],
      ["dimrillDale", "northAnduinVale"],
      ["dimrillDale", "southAnduinVale"],
      ["parthCelebrant", "southAnduinVale"],
      ["parthCelebrant", "westernBrownLands"],
      ["eastemnet", "westernBrownLands"],
      ["eastemnet", "westernEmynMuil"],
      ["druadanForest", "westernEmynMuil"],
      ["deadMarshes", "druadanForest"],
      ["druadanForest", "osgiliath"],
      ["minasTirith", "osgiliath"],
      ["lossarnach", "osgiliath"],
      ["osgiliath", "pelargir"],
      ["pelargir", "westHarondor"],
    ],
  },
  {
    name: "Silverlode",
    width: [0.6, 1.3],
    course: [
      ["dimrillDale", "lorien"],
      ["dimrillDale", "parthCelebrant"],
    ],
  },
  {
    name: "Limlight",
    width: [0.6, 1.3],
    course: [["eastemnet", "parthCelebrant"]],
  },
  {
    name: "Entwash",
    width: [0.7, 1.8],
    course: [
      ["eastemnet", "westemnet"],
      ["eastemnet", "folde"],
      ["druadanForest", "eastemnet"],
    ],
  },
  {
    name: "Mering Stream",
    width: [0.5, 1.1],
    course: [["druadanForest", "folde"]],
  },
  {
    name: "Isen",
    width: [0.8, 2.6],
    course: [
      ["fordsOfIsen", "orthanc"],
      ["fordsOfIsen", "gapOfRohan"],
      ["druwaithIaur", "gapOfRohan"],
      ["druwaithIaur", "enedwaith"],
    ],
  },
  {
    name: "Greyflood",
    width: [0.7, 2.8],
    course: [
      ["trollshaws", "weatherHills"],
      ["southDowns", "trollshaws"],
      ["hollin", "southDowns"],
      ["northDunland", "southDowns"],
      ["cardolan", "northDunland"],
      ["cardolan", "tharbad"],
      ["minhiriath", "tharbad"],
      ["enedwaith", "minhiriath"],
    ],
  },
  {
    name: "Bruinen",
    width: [0.6, 1.4],
    course: [
      ["fordsOfBruinen", "rivendell"],
      ["fordsOfBruinen", "trollshaws"],
      ["hollin", "trollshaws"],
    ],
  },
  {
    name: "Brandywine",
    width: [0.7, 2.4],
    course: [
      ["evendim", "northDowns", 1],
      ["buckland", "evendim"],
      ["buckland", "theShire"],
      ["oldForest", "theShire"],
      ["oldForest", "southEredLuin"],
      ["cardolan", "southEredLuin"],
      ["minhiriath", "southEredLuin"],
    ],
  },
  {
    name: "Celduin",
    width: [0.7, 2.4],
    course: [
      ["northRhovanion", "valeOfTheCarnen"],
      ["valeOfTheCarnen", "valeOfTheCelduin"],
      ["northRhun", "valeOfTheCelduin"],
      ["northDorwinion", "northRhun"],
    ],
  },
  {
    name: "Poros",
    width: [0.6, 1.6],
    course: [
      ["eastHarondor", "southIthilien"],
      ["southIthilien", "westHarondor"],
      ["osgiliath", "westHarondor"],
    ],
  },
  {
    name: "Harnen",
    width: [0.6, 1.8],
    course: [
      ["eastHarondor", "nearHarad"],
      ["nearHarad", "westHarondor"],
      ["umbar", "westHarondor"],
    ],
  },
];
