// Page load: restore the debug log and the autosave, install the page-wide listeners, render (or fall back to the New
// game screen); the error bar shown after an error.
import * as debug from "../debug.js";
import { closeModal } from "../modals/index.js";
import { keepCount } from "./actions.js";
import { openModal } from "./ask.js";
import { MODAL, STORAGE_KEY } from "./constants.js";
import { escapeHTML } from "./dom.js";
import { render } from "./render.js";
import { modal, setHistory, setState, state } from "./session.js";
import { loadJSON, storageGet, storageSet } from "./storage.js";
import {
  hideTip,
  installGlossaryListeners,
  installTooltip,
} from "./tooltip.js";

// Page load: restore the debug log and the autosave, install the page-wide listeners, render (or fall back to the New game screen).
function restoreDebugLog() {
  debug.restore({
    get: () => storageGet(STORAGE_KEY.DEBUG),
    set: (text) => storageSet(STORAGE_KEY.DEBUG, text),
  });
}
// Errors nothing caught go to the debug log and raise the error bar.
function installErrorHandlers() {
  window.addEventListener("error", (event) => {
    debug.error(
      event.error || event.message,
      {
        action: "uncaught",
        src: event.filename ? String(event.filename).split("/").pop() : null,
        line: event.lineno,
        col: event.colno,
      },
      state,
    );
    showErrBar();
  });
  window.addEventListener("unhandledrejection", (event) => {
    debug.error(
      event.reason || "promesa rechazada sin gestionar",
      { action: "unhandledrejection" },
      state,
    );
    showErrBar();
  });
}
// The autosave as a game: {state, error, raw}; state is null when there is none or it cannot be parsed.
function loadAutosave() {
  const raw = storageGet(STORAGE_KEY.AUTOSAVE);
  if (!raw) return { state: null, error: null, raw };
  try {
    return { state: loadJSON(raw), error: null, raw };
  } catch (error) {
    return { state: null, error, raw };
  }
}
// Keep an autosave the app could not use under its own key, so a debug log can carry it, and record why.
function quarantineBrokenAutosave(raw, error, { action, note, state }) {
  storageSet(STORAGE_KEY.BROKEN_AUTOSAVE, raw);
  debug.error(
    error,
    { action, note: note + "; se conserva en " + STORAGE_KEY.BROKEN_AUTOSAVE },
    state,
  );
}
// The live region screen readers hear the latest log line through: created once, so it exists before it is filled
// (a region built into each render would be replaced in the same tick and go unannounced).
function installLiveRegion() {
  const live = document.createElement("div");
  live.id = "live";
  live.className = "sr";
  live.setAttribute("aria-live", "polite");
  live.setAttribute("aria-atomic", "true");
  document.body.appendChild(live);
}
// The debug log is written to storage lazily; make sure it is written before the page goes away.
function installDebugFlush() {
  window.addEventListener("pagehide", debug.flush);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") debug.flush();
  });
}
// Escape closes the tooltip first, then the open modal.
function installEscapeKey() {
  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;
    if (hideTip()) {
      event.stopPropagation();
      return;
    }
    if (modal) closeModal();
  });
}
// Render the restored game; if that throws, keep the save for the debug log and start at the New game screen.
function renderOrFallback(raw) {
  try {
    keepCount();
    render();
  } catch (error) {
    console.error(
      "El Ojo sin Párpado: no se pudo mostrar la partida guardada; se empieza en la pantalla Nueva partida.",
      error,
    );
    quarantineBrokenAutosave(raw || "", error, {
      action: "boot-render",
      note: "no se pudo mostrar la partida guardada",
      state,
    });
    setState(null);
    setHistory([]);
    render();
    showErrBar();
  }
}
export function boot() {
  restoreDebugLog();
  installErrorHandlers();
  const autosave = loadAutosave();
  setState(autosave.state);
  if (autosave.error)
    quarantineBrokenAutosave(autosave.raw, autosave.error, {
      action: "boot-load",
      note: "no se pudo leer el guardado automático",
    });
  debug.action(
    {
      action: "pageLoad",
      autosave: !!autosave.raw,
      restored: !!state,
      broken: !!storageGet(STORAGE_KEY.BROKEN_AUTOSAVE),
    },
    state,
  );
  document.documentElement.lang = "es";
  installTooltip();
  installLiveRegion();
  installGlossaryListeners();
  installEscapeKey();
  installDebugFlush();
  renderOrFallback(storageGet(STORAGE_KEY.AUTOSAVE));
}
// A bar above the app (role="alert"): #errbar for an error, #storebar for the storage notice. Created on first use.
function barElement(id) {
  let bar = document.getElementById(id);
  if (!bar) {
    bar = document.createElement("div");
    bar.id = id;
    bar.setAttribute("role", "alert");
    document.body.prepend(bar);
  }
  return bar;
}
const dismissButton = (barId) =>
  '<button type="button" class="btn small ghost" id="' +
  barId +
  'Close" aria-label="Cerrar este mensaje">Cerrar</button>';
// A bar above the app after an error: the game carries on (a failed action was rolled back) and a debug log is one tap away.
export function showErrBar() {
  const bar = barElement("errbar");
  const count = debug.errors.length,
    last = debug.errors[count - 1];
  bar.innerHTML =
    '<div class="wrap"><span class="msg"><b>Algo ha fallado en la aplicación:</b> ' +
    escapeHTML(last ? last.message : "se registró un error") +
    (last?.rolledBack
      ? ". Tu última acción se ha deshecho; la partida continúa."
      : ".") +
    " Exporta un registro de depuración y envíalo con una descripción de lo que estabas haciendo.</span>" +
    '<span class="eb"><button type="button" class="btn small" id="errbarLog">Exportar registro de depuración</button>' +
    dismissButton("errbar") +
    "</span></div>";
  document.getElementById("errbarLog").onclick = () => openModal(MODAL.DEBUG);
  document.getElementById("errbarClose").onclick = () => bar.remove();
}
// The first time in a page load that the browser refuses to store the game, a bar of its own says so (an error bar
// already shown stays); the debug log notes it on the action that was saving.
let storageNoticeShown = false;
export function showStorageNotice() {
  if (storageNoticeShown) return;
  storageNoticeShown = true;
  debug.note({ storageFailed: true }, state);
  const bar = barElement("storebar");
  bar.innerHTML =
    '<div class="wrap"><span class="msg"><b>Este navegador no está guardando la partida:</b> su almacenamiento está lleno o bloqueado, así que puede que la partida no esté aquí cuando vuelvas a abrir la página. Para conservarla, abre Guardar / Cargar y descarga el archivo de guardado o copia el código.</span><span class="eb">' +
    dismissButton("storebar") +
    "</span></div>";
  document.getElementById("storebarClose").onclick = () => bar.remove();
}
