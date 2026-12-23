// The turn sequence: [[phase, text], ...].
// Reference text from "Queller Bot for War of the Ring" v3.3, draft of 2026-10-15 (Quitch, CC BY-NC 4.0), translated
// into Spanish with the terms of the Devir edition and adapted. Data only; ui/ and modals/ render it.
// In any text, *term* marks a glossary term (rendered as a tooltip link) and "\n•" starts a bullet line.
export const TURN = [
  [
    "Fase 1",
    "Recupera los dados del Ojo. Roba una Carta de Evento de Personaje y una de Estrategia (y una carta de evento de facción con GTM). Recorre el diagrama de las Fases 1-4 desde «Fase 1».",
  ],
  [
    "Fase 2",
    "Declara tu Comunidad o cambia el Guía (reglas del juego). Estrategia de Corrupción: recorre desde «Fase 2».",
  ],
  [
    "Fase 3",
    "Recorre desde «Fase 3». El primer Sí da el total de dados para la Casilla de Búsqueda (regla 41).",
  ],
  [
    "Fase 4",
    "Tira los dados restantes del Ojo. Los Ojos van a la Casilla de Búsqueda. Recorre desde «Fase 4».",
  ],
  [
    "Fase 5",
    "Tú actúas primero. Cada vez que el Ojo pueda realizar una acción, recorre desde la elipse «Fase 5» de su estrategia actual. Alternad hasta que ningún bando tenga dados.",
  ],
  [
    "Batallas",
    "Recorre el diagrama Batalla desde «Batalla» en la primera Ronda de Combate y desde «Batalla (siguiente ronda)» en cada ronda posterior.",
  ],
  ["Fase 6", "Comprobación de Victoria."],
];
