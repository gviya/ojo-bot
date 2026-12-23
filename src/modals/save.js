// The save modal: three named slots in this browser, download or copy a save, and the Load area (also on the New
// game screen).
import * as debug from "../debug.js";
import { MODAL } from "../ui/constants.js";
import { escapeHTML as esc } from "../ui/dom.js";
import * as ui from "../ui/index.js";
import { closeModal, renderModal } from "./framework.js";
import { copyText, downloadText, wireShare } from "./transfer.js";

const saveContent = () => ({
  title: "Guardar y cargar",
  body: saveHTML(),
  narrow: true,
});
// Save and load.
export function slots() {
  const slotList = ui.parseJSONOr(ui.storageGet(ui.STORAGE_KEY.SLOTS), []);
  return Array.isArray(slotList) ? slotList : [];
}
function saveHTML() {
  const slotList = slots();
  let html =
    '<div class="body"><p class="notice">La partida se guarda automáticamente en este navegador después de cada acción. Las partidas guardadas en ranuras también se quedan en este navegador. Para llevar una partida a otro dispositivo, descárgala o copia el código.</p>';
  html +=
    "<h3>Partidas guardadas</h3>" +
    [0, 1, 2]
      .map((i) => {
        const slot = slotList[i];
        return (
          '<div class="slot"><span class="t">Ranura ' +
          (i + 1) +
          (slot
            ? ": turno " + esc(slot.turn) + ", " + esc(slot.when)
            : ": vacía") +
          '</span><button class="btn small" data-save="' +
          i +
          '">Guardar aquí</button>' +
          (slot
            ? '<button class="btn small" data-load="' + i + '">Cargar</button>'
            : "") +
          "</div>"
        );
      })
      .join("");
  html +=
    '<h3>Transferir</h3><div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn" id="dlBtn">Descargar archivo de guardado</button><button type="button" class="btn" id="shareBtn" hidden>Compartir archivo de guardado</button><button class="btn" id="copyBtn">Copiar código de guardado</button></div><div id="dlNote" class="notice" role="status" aria-live="polite"></div>';
  html += "<h3>Cargar</h3>" + loadHTML() + "</div>";
  return html;
}
function loadHTML() {
  return '<p class="notice" style="margin:0 0 6px">Pega un código de guardado o elige un archivo de guardado.</p><label for="loadTxt" class="notice">Código de guardado</label><textarea id="loadTxt" placeholder="Pega aquí el código de guardado"></textarea><div style="display:flex;gap:8px;margin-top:8px;flex-wrap:wrap;align-items:center"><button class="btn" id="loadTxtBtn">Cargar desde el código</button><label class="btn filebtn">Archivo de guardado <input type="file" id="loadFile" accept=".json,.txt,application/json,text/plain"></label></div><div id="loadErr" class="notice" role="alert" style="color:var(--bad)"></div>';
}
// The New game screen's Load area, opened (its Load a saved game button, and after a load that failed there).
export function openLoadArea() {
  const area = ui.find("#loadArea");
  if (!area) return null;
  area.hidden = false;
  area.innerHTML = loadHTML();
  wireLoad(area);
  return area;
}
// Replace the game with a parsed save. A save that cannot be drawn throws (ui.commit builds the page before the
// autosave): the game in progress, its Undo steps and its battle form draft come back, are saved and drawn again (in
// case only wiring the page failed after the autosave was written), and so does the Load area it was loaded from: the
// save modal, or the New game screen's, so the reason has somewhere to show.
function replaceGame(save, title) {
  const previous = {
    state: ui.state,
    history: ui.history,
    battleDraft: ui.battleDraft,
  };
  debug.begin(
    { action: "load", title, turn: save.turn, version: save.appVersion },
    ui.state,
  );
  ui.setHistory([]);
  ui.setState(save);
  closeModal();
  try {
    ui.commit();
  } catch (error) {
    ui.restoreState(previous.state);
    ui.setHistory(previous.history);
    ui.setBattleDraft(previous.battleDraft);
    debug.error(error, { action: "loadFailed", rolledBack: true }, save);
    ui.storageSet(
      ui.STORAGE_KEY.AUTOSAVE,
      previous.state ? JSON.stringify(previous.state) : "",
    );
    ui.render();
    if (previous.state) ui.openModal(MODAL.SAVE);
    else openLoadArea()?.querySelector("#loadTxt")?.focus();
    throw error;
  }
  debug.finishAction(save);
}
function showLoadError(text) {
  const errorEl = ui.find("#loadErr");
  if (errorEl) errorEl.textContent = text;
}
// A save refused by loadJSON (not JSON, or migrate's checks: "no es una partida guardada de the bot (campo)"), and one that loaded but
// could not be drawn.
const refusedText = (error) =>
  error.message.startsWith("no es una partida guardada del Ojo")
    ? "Eso " + error.message + "."
    : "Eso no es una partida guardada del Ojo: " + error.message;
const notDrawnText = (error) =>
  "Esa partida se cargó pero no se pudo mostrar, así que no se ha usado: " +
  error.message;
// Parse a save and load it; what goes wrong is said in the Load area.
function loadText(text, title) {
  let save;
  try {
    save = ui.loadJSON(text);
  } catch (error) {
    showLoadError(refusedText(error));
    return;
  }
  try {
    loadGame(save, title);
  } catch (error) {
    showLoadError(notDrawnText(error));
  }
}
// Ask before replacing a game in progress; No returns to the save modal.
function confirmReplace(save, title) {
  ui.ask({
    title,
    text: "Se sustituirá la partida en curso.",
    buttons: [
      { v: "ok", label: "Cargar", primary: true },
      { v: "no", label: "Cancelar" },
    ],
    onPick: (choice) => {
      if (choice !== "ok") {
        ui.openModal(MODAL.SAVE);
        return;
      }
      try {
        replaceGame(save, title);
      } catch (error) {
        showLoadError(notDrawnText(error));
      }
    },
  });
}
function loadGame(save, title) {
  if (ui.state) confirmReplace(save, title);
  else replaceGame(save, title);
}
// Write the game into a slot; false when the browser would not store it (slots and saveToSlot are exported for the
// tests).
export function saveToSlot(index) {
  debug.action({ action: "saveSlot", slot: index }, ui.state);
  const slotList = slots();
  slotList[index] = {
    turn: ui.state.turn,
    when: new Date().toLocaleString(),
    data: JSON.stringify(ui.state),
  };
  if (ui.storageSet(ui.STORAGE_KEY.SLOTS, JSON.stringify(slotList)))
    return true;
  ui.showStorageNotice();
  return false;
}
// After the save modal is drawn again: say so when the slot was not stored.
function reportSlotSave(saved, index) {
  const note = ui.find("#dlNote");
  if (!saved && note)
    note.textContent =
      "No se ha guardado la ranura " +
      (index + 1) +
      ": el almacenamiento de este navegador está lleno o bloqueado.";
}
// Ask before overwriting an occupied slot (there is no undo for it); either answer returns to the save modal.
function confirmOverwrite(index, slot) {
  ui.ask({
    title: "¿Sobrescribir la ranura " + (index + 1) + "?",
    text:
      "La ranura " +
      (index + 1) +
      " contiene una partida del turno " +
      slot.turn +
      " (" +
      slot.when +
      "). La partida actual la sustituirá y no se podrá recuperar.",
    buttons: [
      { v: "ok", label: "Sobrescribir", primary: true },
      { v: "no", label: "Cancelar" },
    ],
    onPick: (choice) => {
      const saved = choice !== "ok" || saveToSlot(index);
      ui.openModal(MODAL.SAVE);
      reportSlotSave(saved, index);
    },
  });
}
function wireLoad(root) {
  const doLoad = (text) => loadText(text, "¿Cargar esta partida?");
  const loadBtn = root.querySelector("#loadTxtBtn");
  if (loadBtn)
    loadBtn.onclick = () => doLoad(root.querySelector("#loadTxt").value.trim());
  const fileInput = root.querySelector("#loadFile");
  if (fileInput)
    fileInput.onchange = () => {
      const file = fileInput.files[0];
      if (!file) return;
      file.text().then(doLoad);
    };
}
function wireSaveModal(modal, el) {
  ui.onClickEach(
    "[data-save]",
    (button) => {
      const index = +button.dataset.save;
      const slot = slots()[index];
      if (slot) confirmOverwrite(index, slot);
      else {
        const saved = saveToSlot(index);
        renderModal();
        reportSlotSave(saved, index);
      }
    },
    el,
  );
  ui.onClickEach(
    "[data-load]",
    (button) => {
      const slot = slots()[+button.dataset.load];
      if (slot)
        loadText(
          slot.data,
          "¿Cargar la ranura " + (+button.dataset.load + 1) + "?",
        );
    },
    el,
  );
  const saveFileName = () => "bot-turn" + ui.state.turn + ".json";
  const shareButton = el.querySelector("#shareBtn");
  wireShare(shareButton, {
    fileName: saveFileName,
    data: () => JSON.stringify(ui.state),
    noteEl: el.querySelector("#dlNote"),
    fallbackLabel: "«Copiar código de guardado»",
  });
  el.querySelector("#dlBtn").onclick = () =>
    void downloadText({
      fileName: saveFileName(),
      data: JSON.stringify(ui.state),
      noteEl: el.querySelector("#dlNote"),
      fallbackLabel: shareButton.hidden
        ? "«Copiar código de guardado»"
        : "«Compartir archivo de guardado» o «Copiar código de guardado»",
    });
  el.querySelector("#copyBtn").onclick = () =>
    copyText({
      data: JSON.stringify(ui.state),
      noteEl: el.querySelector("#dlNote"),
      label: "Código de guardado",
      textarea: el.querySelector("#loadTxt"),
    });
  wireLoad(el);
}

// What the modal framework needs to show this modal.
export const saveLoad = {
  content: saveContent,
  wire: wireSaveModal,
};
