// The Free Peoples Event cards that stay on the table, for the list in the Map window («Cartas en mesa»). The app has
// no Free Peoples card text: which cards stay in play and what each one is for come from Ares Games' «War of the Ring
// Strategy 101 – The Free Peoples Events», in our own words. «Bastón del Mago» and «La Última Batalla» are the titles
// Devir's manual prints (page 22); the others are proposed (see docs/mapa.md): the player's own card always
// rules.
//  en       the English title
//  title    the proposed Spanish title, what the list shows and stores
//  deck     «Personaje» or «Estrategia»
//  note     what it is for, in short
//  blocks   it keeps the Shadow from doing something, so rule 19 may make the bot try to remove it
export const FP_TABLE_CARDS = [
  {
    en: "Axe and Bow",
    title: "Hacha y Arco",
    deck: "Personaje",
    note: "Resta 1 a la Corrupción de una Loseta de Búsqueda robada. Úsala antes de que su Compañero se separe o sea eliminado.",
  },
  {
    en: "Horn of Gondor",
    title: "El Cuerno de Gondor",
    deck: "Personaje",
    note: "Resta 1 a la Corrupción de una Loseta de Búsqueda robada. Úsala antes de que su Compañero se separe o sea eliminado.",
  },
  {
    en: "Wizard's Staff",
    title: "Bastón del Mago",
    deck: "Personaje",
    note: "Evita que la Sombra robe una Loseta de Búsqueda cuando le tocaría. Úsala antes de que su Compañero se separe o sea eliminado.",
  },
  {
    en: "Mithril Coat and Sting",
    title: "La Cota de Mithril y Dardo",
    deck: "Personaje",
    note: "Cambia una Loseta de Búsqueda robada por otra.",
  },
  {
    en: "The Power of Tom Bombadil",
    title: "El Poder de Tom Bombadil",
    deck: "Estrategia",
    note: "Protege la Comarca de la Sombra. Para quitarla, la Sombra descarta una carta de Ejército y una de Personaje.",
    blocks: true,
  },
  {
    en: "A Power Too Great",
    title: "Un Poder Demasiado Grande",
    deck: "Estrategia",
    note: "Protege los Baluartes de los Altos Elfos (no el Reino del Bosque) de la Sombra. Para quitarla, la Sombra descarta una carta de Ejército y una de Personaje.",
    blocks: true,
  },
  {
    en: "The Last Battle",
    title: "La Última Batalla",
    deck: "Estrategia",
    note: "Con Aragorn y un Ejército en la Fortificación de Osgiliath. La Sombra intentará retirarla.",
  },
];

export const fpTableCard = (title) =>
  FP_TABLE_CARDS.find((card) => card.title === title);
// A card typed by its title is not known, so it may keep the bot from acting.
export const mayBlock = (title) =>
  fpTableCard(title)?.blocks ?? !fpTableCard(title);
