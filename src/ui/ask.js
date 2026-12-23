// Opening a modal, asking the player a question in one, and the New game confirmation.
import * as debug from "../debug.js";
import { renderModal } from "../modals/index.js";
import { MODAL, STORAGE_KEY } from "./constants.js";
import { render } from "./render.js";
import { setHistory, setModal, setState, state } from "./session.js";
import { storageSet } from "./storage.js";

export function openModal(name, arg) {
  setModal({ name, arg });
  if (name !== MODAL.ASK) debug.action({ action: "modal", name }, state);
  renderModal();
}
export function ask(spec) {
  openModal(MODAL.ASK, spec);
}
export function askNewGame() {
  ask({
    title: "¿Empezar una partida nueva?",
    text: "La partida actual se sustituye y se borra su guardado automático. Las partidas guardadas en las ranuras se conservan.",
    buttons: [
      { v: "ok", label: "Empezar una partida nueva", primary: true },
      { v: "no", label: "Cancelar" },
    ],
    onPick: (choice) => {
      if (choice !== "ok") return;
      debug.begin({ action: "newGameScreen" }, state);
      setHistory([]);
      setState(null);
      setModal(null);
      storageSet(STORAGE_KEY.AUTOSAVE, "");
      debug.finishAction(null);
      render();
    },
  });
}
