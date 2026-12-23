// The sketch that scripts/draw-map.js makes the map from. Nothing here is measured on any map: it only says which regions
// touch each other and roughly where each one goes, and the script works out the shapes.
//  SHEET   the size of the drawing, in map units
//  AROUND  what lies around each region, clockwise. The regions are those of src/ref/map.js; ~sea, ~frame (the edge of the
//          sheet) and ~lake0, ~lake1, ~lake2 (Evendim, the Sea of Rhûn and the Sea of Núrnen) are not regions
//  EDGE    where the lines that reach the edge of the sheet end, as a point on it, by the two sides they part
//  ROUGHLY about where the middle of a region should go: a hint, not a place (and how firmly, 1 when it does not say)
//  SIZE    how big a region is compared to the others (1 when it is not here)
//  WOODED  the regions with a wood, and how much of the land it takes (0 to 1)
//  CRESTS  the mountains that do not part two regions: along the side that a region shares with another, or in its middle
export const SHEET = [1200, 830];
export const AROUND = {
  northEredLuin: "~frame evendim eredLuin forlindon ~sea",
  evendim:
    "~frame arnor northDowns ~lake0 northDowns buckland theShire towerHills eredLuin northEredLuin",
  arnor: "~frame angmar ettenmoors northDowns evendim",
  angmar: "~frame mountGram ettenmoors arnor",
  mountGram: "~frame mountGundabad ettenmoors angmar",
  mountGundabad:
    "~frame carrock eaglesEyrie rivendell trollshaws ettenmoors mountGram",
  carrock:
    "~frame northernMirkwood westernMirkwood oldForestRoad rhosgobel oldFord eaglesEyrie mountGundabad",
  northernMirkwood:
    "~frame witheredHeath woodlandRealm westernMirkwood carrock",
  witheredHeath: "~frame erebor dale woodlandRealm northernMirkwood",
  erebor: "~frame ironHills dale witheredHeath",
  ironHills: "~frame eastRhun valeOfTheCarnen dale erebor",
  ettenmoors:
    "mountGram mountGundabad trollshaws weatherHills northDowns arnor angmar",
  forlindon: "northEredLuin eredLuin greyHavens ~sea",
  eaglesEyrie: "carrock oldFord rivendell mountGundabad",
  trollshaws:
    "mountGundabad rivendell fordsOfBruinen hollin southDowns weatherHills ettenmoors",
  rivendell:
    "mountGundabad eaglesEyrie oldFord goblinsGate highPass fordsOfBruinen trollshaws",
  northDowns:
    "arnor ettenmoors weatherHills bree buckland evendim ~lake0 evendim",
  eredLuin: "northEredLuin evendim towerHills greyHavens forlindon",
  westernMirkwood: "northernMirkwood woodlandRealm oldForestRoad carrock",
  weatherHills: "ettenmoors trollshaws southDowns bree northDowns",
  bree: "weatherHills southDowns buckland northDowns",
  woodlandRealm:
    "witheredHeath dale oldForestRoad westernMirkwood northernMirkwood",
  oldFord:
    "carrock rhosgobel gladdenFields moria goblinsGate rivendell eaglesEyrie",
  goblinsGate: "oldFord moria highPass rivendell",
  buckland: "bree southDowns cardolan oldForest theShire evendim northDowns",
  dale: "erebor ironHills valeOfTheCarnen northRhovanion oldForestRoad woodlandRealm witheredHeath",
  eastRhun: "ironHills ~frame southRhun ~lake1 northRhun valeOfTheCarnen",
  valeOfTheCarnen:
    "eastRhun northRhun valeOfTheCelduin northRhovanion dale ironHills",
  towerHills: "evendim theShire southEredLuin harlindon greyHavens eredLuin",
  highPass: "goblinsGate moria fordsOfBruinen rivendell",
  oldForestRoad:
    "westernMirkwood woodlandRealm dale northRhovanion easternMirkwood narrowsOfTheForest rhosgobel carrock",
  fordsOfBruinen: "highPass moria hollin trollshaws rivendell",
  theShire: "buckland oldForest southEredLuin towerHills evendim",
  greyHavens: "eredLuin towerHills harlindon ~sea forlindon",
  southDowns:
    "weatherHills trollshaws hollin northDunland cardolan buckland bree",
  rhosgobel:
    "oldForestRoad narrowsOfTheForest northAnduinVale gladdenFields oldFord carrock",
  moria:
    "goblinsGate oldFord gladdenFields dimrillDale lorien northDunland hollin fordsOfBruinen highPass",
  gladdenFields: "oldFord rhosgobel northAnduinVale dimrillDale moria",
  oldForest: "buckland cardolan southEredLuin theShire",
  northRhovanion:
    "dale valeOfTheCarnen valeOfTheCelduin southRhovanion southernMirkwood easternMirkwood oldForestRoad",
  northRhun: "eastRhun ~lake1 northDorwinion valeOfTheCelduin valeOfTheCarnen",
  narrowsOfTheForest:
    "oldForestRoad easternMirkwood dolGuldur northAnduinVale rhosgobel",
  cardolan:
    "buckland southDowns northDunland tharbad minhiriath southEredLuin oldForest",
  easternMirkwood:
    "oldForestRoad northRhovanion southernMirkwood dolGuldur narrowsOfTheForest",
  valeOfTheCelduin:
    "valeOfTheCarnen northRhun northDorwinion southRhovanion northRhovanion",
  northAnduinVale:
    "rhosgobel narrowsOfTheForest dolGuldur southAnduinVale dimrillDale gladdenFields",
  southEredLuin:
    "theShire oldForest cardolan minhiriath ~sea harlindon towerHills",
  harlindon: "greyHavens towerHills southEredLuin ~sea",
  hollin: "fordsOfBruinen moria northDunland southDowns trollshaws",
  dimrillDale:
    "gladdenFields northAnduinVale southAnduinVale parthCelebrant lorien moria",
  northDorwinion:
    "northRhun ~lake1 southDorwinion southRhovanion valeOfTheCelduin",
  lorien: "dimrillDale parthCelebrant northDunland moria",
  dolGuldur:
    "narrowsOfTheForest easternMirkwood southernMirkwood easternBrownLands westernBrownLands southAnduinVale northAnduinVale",
  southRhovanion:
    "valeOfTheCelduin northDorwinion southDorwinion noMansLand easternBrownLands southernMirkwood northRhovanion",
  southernMirkwood:
    "easternMirkwood northRhovanion southRhovanion easternBrownLands dolGuldur",
  southAnduinVale:
    "northAnduinVale dolGuldur westernBrownLands parthCelebrant dimrillDale",
  minhiriath: "cardolan tharbad enedwaith ~sea southEredLuin",
  northDunland:
    "hollin moria lorien parthCelebrant fangorn southDunland tharbad cardolan southDowns",
  southRhun:
    "~frame gorgoroth baradDur ashMountains southDorwinion ~lake1 eastRhun",
  southDorwinion:
    "northDorwinion ~lake1 southRhun ashMountains noMansLand southRhovanion",
  tharbad: "northDunland southDunland enedwaith minhiriath cardolan",
  easternBrownLands:
    "southRhovanion noMansLand easternEmynMuil westernEmynMuil westernBrownLands dolGuldur southernMirkwood",
  parthCelebrant:
    "lorien dimrillDale southAnduinVale westernBrownLands eastemnet fangorn northDunland",
  noMansLand:
    "southDorwinion ashMountains dagorlad easternEmynMuil easternBrownLands southRhovanion",
  fangorn:
    "parthCelebrant eastemnet westemnet fordsOfIsen orthanc southDunland northDunland",
  westernBrownLands:
    "dolGuldur easternBrownLands westernEmynMuil eastemnet parthCelebrant southAnduinVale",
  southDunland: "fangorn orthanc gapOfRohan enedwaith tharbad northDunland",
  enedwaith: "tharbad southDunland gapOfRohan druwaithIaur ~sea minhiriath",
  eastemnet:
    "parthCelebrant westernBrownLands westernEmynMuil druadanForest folde westemnet fangorn",
  easternEmynMuil:
    "noMansLand dagorlad northIthilien deadMarshes westernEmynMuil easternBrownLands",
  orthanc: "fangorn fordsOfIsen gapOfRohan southDunland",
  westernEmynMuil:
    "easternBrownLands easternEmynMuil deadMarshes druadanForest eastemnet westernBrownLands",
  ashMountains:
    "southDorwinion southRhun baradDur morannon dagorlad noMansLand",
  westemnet: "eastemnet folde edoras erech helmsDeep fordsOfIsen fangorn",
  dagorlad: "noMansLand ashMountains morannon northIthilien easternEmynMuil",
  gapOfRohan: "orthanc fordsOfIsen druwaithIaur enedwaith southDunland",
  fordsOfIsen:
    "fangorn westemnet helmsDeep anfalas druwaithIaur gapOfRohan orthanc",
  northIthilien:
    "dagorlad morannon minasMorgul southIthilien osgiliath deadMarshes easternEmynMuil",
  deadMarshes:
    "northIthilien osgiliath druadanForest westernEmynMuil easternEmynMuil",
  druadanForest:
    "westernEmynMuil deadMarshes osgiliath minasTirith lamedon folde eastemnet",
  folde: "eastemnet druadanForest lamedon edoras westemnet",
  morannon:
    "dagorlad ashMountains baradDur gorgoroth minasMorgul northIthilien",
  gorgoroth: "~frame nurn ~lake2 nurn minasMorgul morannon baradDur southRhun",
  baradDur: "southRhun gorgoroth morannon ashMountains",
  helmsDeep: "westemnet erech anfalas fordsOfIsen",
  druwaithIaur: "fordsOfIsen anfalas andrast ~sea enedwaith gapOfRohan",
  edoras: "folde lamedon erech westemnet",
  osgiliath:
    "deadMarshes northIthilien southIthilien westHarondor pelargir lossarnach minasTirith druadanForest",
  erech: "westemnet edoras lamedon dolAmroth anfalas helmsDeep",
  anfalas: "helmsDeep erech dolAmroth ~sea andrast druwaithIaur fordsOfIsen",
  andrast: "anfalas ~sea druwaithIaur",
  minasTirith: "osgiliath lossarnach lamedon druadanForest",
  lamedon:
    "edoras folde druadanForest minasTirith lossarnach pelargir ~sea dolAmroth erech",
  minasMorgul: "morannon gorgoroth nurn southIthilien northIthilien",
  southIthilien:
    "northIthilien minasMorgul nurn eastHarondor westHarondor osgiliath",
  lossarnach: "minasTirith osgiliath pelargir lamedon",
  dolAmroth: "lamedon ~sea anfalas erech",
  nurn: "gorgoroth ~lake2 gorgoroth ~frame khand eastHarondor southIthilien minasMorgul",
  pelargir: "lossarnach osgiliath westHarondor ~sea lamedon",
  westHarondor:
    "southIthilien eastHarondor nearHarad umbar ~sea pelargir osgiliath",
  eastHarondor: "nurn nearHarad westHarondor southIthilien",
  khand: "~frame farHarad nearHarad nurn",
  nearHarad: "khand farHarad ~frame umbar westHarondor eastHarondor",
  farHarad: "khand ~frame nearHarad",
  umbar: "nearHarad ~frame ~sea westHarondor",
  "~sea":
    "northEredLuin forlindon greyHavens harlindon southEredLuin minhiriath enedwaith druwaithIaur andrast anfalas dolAmroth lamedon pelargir westHarondor umbar ~frame",
  "~lake0": "northDowns evendim",
  "~lake1": "eastRhun southRhun southDorwinion northDorwinion northRhun",
  "~lake2": "gorgoroth nurn",
};
export const EDGE = {
  "~sea northEredLuin": [262, 0],
  "northEredLuin evendim": [338, 0],
  "evendim arnor": [400, 0],
  "arnor angmar": [468, 0],
  "angmar mountGram": [545, 0],
  "mountGram mountGundabad": [622, 0],
  "mountGundabad carrock": [706, 0],
  "carrock northernMirkwood": [768, 0],
  "northernMirkwood witheredHeath": [842, 0],
  "witheredHeath erebor": [912, 0],
  "erebor ironHills": [990, 0],
  "ironHills eastRhun": [1200, 170],
  "eastRhun southRhun": [1200, 318],
  "southRhun gorgoroth": [1200, 470],
  "gorgoroth nurn": [1200, 612],
  "nurn khand": [1200, 690],
  "khand farHarad": [1200, 760],
  "farHarad nearHarad": [1040, 830],
  "nearHarad umbar": [935, 830],
  "umbar ~sea": [806, 830],
};
export const ROUGHLY = {
  lamedon: [690, 660, 3],
  folde: [715, 545, 2],
  druadanForest: [785, 540, 2],
  northEredLuin: [300, 70],
  forlindon: [185, 160, 3],
  greyHavens: [275, 235, 5],
  harlindon: [205, 325, 4],
  theShire: [375, 210],
  southEredLuin: [300, 335, 2],
  evendim: [370, 95],
  bree: [470, 165],
  angmar: [505, 40],
  weatherHills: [530, 190],
  rivendell: [610, 150],
  minhiriath: [345, 400, 2],
  tharbad: [465, 375],
  enedwaith: [400, 480, 2],
  moria: [615, 270],
  mountGundabad: [662, 45],
  carrock: [738, 85],
  orthanc: [560, 455],
  fangorn: [640, 400],
  lorien: [665, 320],
  hollin: [560, 270],
  gladdenFields: [700, 235],
  dolGuldur: [800, 325],
  woodlandRealm: [845, 130],
  erebor: [950, 65],
  ironHills: [1080, 85],
  northRhun: [1010, 235],
  eastRhun: [1130, 245],
  southRhun: [1100, 400],
  southRhovanion: [905, 310],
  druwaithIaur: [430, 540],
  andrast: [330, 655, 6],
  anfalas: [460, 660, 2],
  dolAmroth: [575, 725, 4],
  pelargir: [745, 720, 4],
  edoras: [640, 600, 3],
  eastemnet: [720, 440],
  minasTirith: [805, 610, 3],
  osgiliath: [860, 650, 1],
  deadMarshes: [835, 490],
  dagorlad: [945, 465],
  morannon: [945, 530],
  baradDur: [1050, 530],
  minasMorgul: [915, 595],
  gorgoroth: [1080, 600],
  nurn: [1040, 670],
  khand: [1080, 730],
  westHarondor: [835, 735, 1],
  eastHarondor: [880, 735],
  nearHarad: [955, 790],
  farHarad: [1040, 790],
  umbar: [870, 805, 6],
};
export const SIZE = {
  lamedon: 1.15,
  forlindon: 1.15,
  northEredLuin: 1.15,
  evendim: 1.25,
  enedwaith: 1.25,
  minhiriath: 1.15,
  andrast: 1.15,
  anfalas: 1.1,
  ironHills: 1.5,
  mountGundabad: 1.2,
  eastRhun: 1.3,
  southRhun: 1.4,
  gorgoroth: 1.75,
  nurn: 1.4,
  khand: 1.3,
  farHarad: 1.5,
  nearHarad: 1.15,
  fangorn: 1.2,
  eastemnet: 1.15,
  southRhovanion: 1.2,
  "~lake0": 0.12,
  "~lake1": 0.75,
  "~lake2": 0.45,
};
export const WOODED = {
  northernMirkwood: 1,
  westernMirkwood: 1,
  woodlandRealm: 0.8,
  narrowsOfTheForest: 1,
  easternMirkwood: 1,
  southernMirkwood: 1,
  dolGuldur: 0.75,
  oldForestRoad: 0.45,
  rhosgobel: 0.3,
  fangorn: 0.8,
  lorien: 0.6,
  oldForest: 0.75,
  trollshaws: 0.55,
  druadanForest: 0.5,
  northIthilien: 0.35,
  southIthilien: 0.3,
  bree: 0.2,
};
export const CRESTS = [
  ["northEredLuin", "eredLuin", 20],
  ["eredLuin", "forlindon", 14],
  ["southEredLuin", "harlindon", 14],
  ["witheredHeath", "~frame", 16],
  ["erebor", null, [-24, 6]],
  ["ironHills", "dale", 24],
];
// The island of Tolfalas, in the Bay of Belfalas.
export const ISLAND = [
  [702, 808],
  [710, 803],
  [720, 805],
  [727, 812],
  [722, 820],
  [711, 822],
  [703, 817],
];
