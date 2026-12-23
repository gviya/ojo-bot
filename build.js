// Bundle the sources into the single-file page (index.html). The Spanish version is opened from disk, so the page
// carries its own <!doctype>, language, charset and viewport; a host that wraps it ignores them. esbuild follows the imports from src/main.js and the
// @imports from the stylesheet; the script is a plain IIFE, minified with function and class names kept so that stack
// traces in the debug log still name the function that threw.
import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import path from "node:path";
import { build } from "esbuild";

const ROOT = import.meta.dirname;
const OUT = path.join(ROOT, "index.html");
// The page uses the fonts the system already has (styles/tokens.css): it fetches nothing from another site.
const HEAD = `<!doctype html>
<html lang="es">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>El Ojo sin Párpado</title>
`;

// One bundle's text; esbuild reports its own errors and warnings.
async function bundle(entry, options) {
  const result = await build({
    entryPoints: [path.join(ROOT, entry)],
    bundle: true,
    write: false,
    charset: "utf8",
    logLevel: "warning",
    minify: true,
    ...options,
  });
  return result.outputFiles[0].text;
}
// The whole page: fonts, the stylesheet, the app root, then the script with the build time and commit defined into it.
async function buildPage(builtAt, commit) {
  const css = await bundle("src/styles/index.css");
  const js = await bundle("src/main.js", {
    format: "iife",
    keepNames: true,
    define: {
      OJO_BUILT: JSON.stringify(builtAt),
      OJO_COMMIT: JSON.stringify(commit),
    }, // shown in the debug log
  });
  return (
    HEAD +
    "<style>\n" +
    css +
    "</style>\n" +
    '<div class="wrap" id="app"></div>\n' +
    "<script>\n" +
    js +
    "</script>\n"
  );
}

// The short hash of HEAD, with "-dirty" when a tracked file differs from it or git cannot tell (untracked files are
// left out, as git describe --dirty does); null outside a git checkout of this project (a source tree unpacked inside
// another repository must not take that repository's commit) or without git.
function commitStamp() {
  const git = (...args) =>
    execFileSync("git", args, {
      cwd: ROOT,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
  let hash;
  try {
    if (
      path.resolve(git("rev-parse", "--show-toplevel")) !== path.resolve(ROOT)
    )
      return null;
    hash = git("rev-parse", "--short", "HEAD");
  } catch {
    return null;
  }
  try {
    const dirty = git(
      "--no-optional-locks",
      "status",
      "--porcelain",
      "--untracked-files=no",
    );
    return hash + (dirty ? "-dirty" : "");
  } catch {
    return hash + "-dirty";
  }
}

const builtAt = new Date().toISOString().slice(0, 16) + "Z"; // YYYY-MM-DDTHH:MMZ
const commit = commitStamp();
const page = await buildPage(builtAt, commit);
writeFileSync(OUT, page, "utf8");
console.log(
  "index.html:",
  Buffer.byteLength(page),
  "bytes, commit",
  commit ?? "unknown",
);
