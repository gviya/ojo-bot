// The page entry point: the only module with side effects. window.OJO and window.OJOUI are for the devtools and the
// Playwright tests (test/smoke.js, test/shot.js).
import * as OJO from "./game.js";
import "./modals/index.js";
import * as ui from "./ui/index.js";

window.OJO = OJO;
window.OJOUI = ui;
document.addEventListener("DOMContentLoaded", ui.boot);
