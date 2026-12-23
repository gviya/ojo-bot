// What a Shadow card leaves the bot to choose, in plain words, for what the app cannot settle by itself. Rule 16 sends the
// choice to a page of the diagrams (`list`: the one of its lists that decides, "PAGE.node"), and rule 17 says what to do
// when no page fits. `after` and `afterList`: the same for what the card does next. By card id; ui/prompts.js shows it with
// the card. Data only; test/check.js checks the cards and the lists.
const BY_STRATEGY =
  "lo que mejor le venga a su estrategia y, si no está claro, tira un dado (regla 17)";
const NAZGUL =
  "Los Nazgûl, y el Rey Brujo con ellos si está en juego, van adonde digan sus listas de la página Personaje (regla 16).";
const MERGE =
  "Qué Ejércitos se juntan lo dice la lista de la página Ejército para unir dos (regla 16).";
const MUSTER = "Dónde recluta lo dice la página Alistar (regla 16).";
const ARMIES = "lo dice la página Ejército (regla 16).";
const NAZGUL_LIST = "CH.nazPri";
const MERGE_LIST = "AR.mergePri";
const MOVE_LIST = "AR.movePri";
export const CARD_CHOICES = {
  // «Surge un Nuevo Poder»
  sa002: {
    say: "En Orthanc, mejor Élites que Regulares, si quedan en los refuerzos.",
  },
  // «Tiempo Cruel»
  sa005: {
    say: "La Comunidad va una región hacia atrás: a la que haga más fácil buscarla y más difícil avanzar. Entre dos iguales, tira un dado (regla 23).",
  },
  // «Hechizos Espantosos»
  sa008: {
    say: "Si puede elegir entre varios Ejércitos tuyos, decide la página Ejército, como si el suyo fuera *móvil* (regla 18).",
    list: "AR.atkPri",
  },
  // «Semiorcos y Hombres-trasgo»
  sa013: { say: MUSTER },
  // «Trolls de las Colinas»
  sa014: {
    say: "Qué unidades reemplaza lo dice «Prioridad de Ejército», en la página Alistar (regla 16).",
    list: "MU.armyPri",
  },
  // «Horda del Este»
  sa015: { say: MUSTER },
  // «Muchos Reyes al Servicio de Mordor»
  sa018: { say: MUSTER },
  // «La Búsqueda Nazgûl»
  sa022: { say: NAZGUL, list: NAZGUL_LIST },
  // «Olog-hai»
  sa023: { say: MUSTER },
  // «Los Fosos de Mordor»
  sa027: { say: MUSTER },
  // «La Furia de los Dunlendinos»
  sa028b2: {
    say: MUSTER,
    after:
      "Si además puede llevar allí unidades de las Tierras Brunas, " + ARMIES,
  },
  // «Las Sombras se Reúnen»
  sa032: { say: MERGE, list: MERGE_LIST },
  // «Sombras sobre las Montañas Nubladas»
  sa033: { say: MUSTER },
  // «Cuervo de la Tempestad»
  sa035: {
    say:
      "Si hay varias Naciones donde elegir, el Ojo escoge " +
      BY_STRATEGY +
      ". Tú eliges qué figura pierdes.",
  },
  // «El Capitán Negro al Mando»
  sa036: {
    say:
      "Entre reclutar dos Nazgûl y moverlos, el Ojo escoge " +
      BY_STRATEGY +
      ". Si los mueve, decide la lista de los Nazgûl de la página Personaje (regla 16).",
    list: NAZGUL_LIST,
    after: "Qué hace después el Ejército del Rey Brujo " + ARMIES,
    afterList: MOVE_LIST,
  },
  // «Corsarios de Umbar»
  sa038b2: {
    say: "A qué región costera va lo dice la lista de la página Ejército para mover o atacar (regla 16).",
    list: MOVE_LIST,
  },
  // «Los Combatientes Uruk-hai»
  sa040: {
    say: "Si puede asaltar más de un Baluarte, decide la lista de la página Ejército para atacar (regla 16).",
    list: "AR.atkPri",
  },
  // «El Ojo sin Párpado»: with the bot's dice in the app, the app changes them (engine/effects.js)
  sa043: {
    say: "Cambia primero los dados que no muestren un resultado *preferido* (regla 29). Si la aplicación lleva sus dados, los cambia ella al pulsar «Hecho».",
  },
  // «El Ataque Nazgûl»
  sa044: {
    say: NAZGUL,
    list: NAZGUL_LIST,
    after:
      "Si después puede descartar una carta tuya de la mesa o tirar para la Búsqueda, escoge " +
      BY_STRATEGY +
      ".",
  },
  // «Los Espectros del Anillo Están de Viaje»
  sa047: {
    say: NAZGUL,
    list: NAZGUL_LIST,
    after: "Qué hacen después sus Ejércitos " + ARMIES,
    afterList: MOVE_LIST,
  },
  // «La Sombra se Mueve»
  sa048: {
    after: "Qué Ejércitos se mueven, y adónde, " + ARMIES,
    afterList: MOVE_LIST,
  },
  // «La Sombra se Extiende»
  sa049: { say: MERGE, list: MERGE_LIST },
};
// The same for a Combat card, by its combat title, which the cards that are alike below the line share: how far the bot goes
// on its own army (rule 13), whom it picks (rule 17) and what «perder Liderazgo» is.
const WHILE_AGGRESSIVE =
  "El Ojo se hace un impacto detrás de otro mientras su Ejército siga siendo *agresivo* (regla 13).";
const LEAD_LOST =
  "Las figuras se quedan en la batalla: su Liderazgo no cuenta en esta ronda (manual, pág. 29).";
export const COMBAT_CHOICES = {
  "Asalto Implacable": WHILE_AGGRESSIVE,
  "Crueles como la Muerte": LEAD_LOST,
  Embestida:
    WHILE_AGGRESSIVE + " Súmalos a los que recibe al apuntar las bajas.",
  "Horror y Desesperación":
    "Cuánto Liderazgo pierde: " + BY_STRATEGY + ". " + LEAD_LOST,
  "Hálito Negro":
    "Si puede eliminar a más de una figura, el Ojo elige " + BY_STRATEGY + ".",
  "Palabras de Poder":
    "Si hay varios Compañeros en la batalla, el Ojo elige " + BY_STRATEGY + ".",
  "Son Terribles": LEAD_LOST,
};
export const NO_COMBAT_CHOICE = new Set([
  "Batalla Desesperada",
  "Brujería de Orthanc",
  "El Daño de Durin",
  "Gran Hueste",
  "Hedor Repelente",
  "Lucha Enconada",
  "Mûmakil",
  "Nube de Murciélagos",
  "Uno para el Señor Oscuro",
  "Venimos a Matar",
]);
// The cards that leave the bot nothing to choose: the player does what they say.
export const NO_CHOICE = new Set([
  "sa001b2",
  "sa003",
  "sa007",
  "sa009",
  "sa010",
  "sa011",
  "sa012",
  "sa016",
  "sa017",
  "sa019",
  "sa020",
  "sa021",
  "sa024",
  "sa025",
  "sa026",
  "sa029",
  "sa030",
  "sa034",
  "sa037",
  "sa039",
  "sa042",
  "sa045",
  "sa046",
  "sa050",
  "sa051",
  "sa052",
]);
