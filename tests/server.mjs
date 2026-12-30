// The small web server behind the tests. It puts our files, Delta Green's and the imitation of
// Foundry at the same addresses that Foundry would use.
//
// Delta Green's system is not in this repository. It is downloaded once into tests/.cache/.
// To test against another version, change the number below.

import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join, normalize, sep } from "node:path";
import { fileURLToPath } from "node:url";
import * as sass from "sass";

const DELTA_GREEN_VERSION = "2.0.1";
const DELTA_GREEN_URL = "https://github.com/deltagreen-foundryvtt/delta-green-foundry-vtt-system.git";

const repo = fileURLToPath(new URL("..", import.meta.url));
const deltaGreen = join(repo, "tests", ".cache", `deltagreen-${DELTA_GREEN_VERSION}`);

if (!existsSync(join(deltaGreen, "system.json"))) {
  console.log(`Downloading Delta Green ${DELTA_GREEN_VERSION}...`);
  rmSync(deltaGreen, { recursive: true, force: true }); // What an interrupted download left behind.
  const version = ["--branch", `v${DELTA_GREEN_VERSION}`, "--depth", "1"];
  execFileSync("git", ["-c", "advice.detachedHead=false", "clone", "--quiet", ...version, DELTA_GREEN_URL, deltaGreen], { stdio: "inherit" });
}

// Delta Green writes its styles in Sass, which browsers can't read.
const compileStyles = (name) => sass.compile(join(deltaGreen, "scss", name), { logger: sass.Logger.silent }).css;

// Files that are made here instead of read from disk.
const professions = join(repo, "packs-source", "professions");
const madeFiles = {
  "/delta-green.css": compileStyles("deltagreen.scss"),
  "/delta-green-dialog.css": compileStyles("dg-dialog.scss"),
  "/professions.json": `[${readdirSync(professions).map((file) => readFileSync(join(professions, file), "utf8")).join()}]`,
};

// Where the start of an address is on disk.
const folders = {
  "/systems/deltagreen/": deltaGreen,
  "/modules/dg-form-104/": repo,
  "/packages/": join(repo, "node_modules"),
  "/": join(repo, "tests", "fake-foundry"),
};

const TYPES = {
  ".css": "text/css",
  ".hbs": "text/plain",
  ".html": "text/html",
  ".js": "text/javascript",
  ".json": "application/json",
  ".svg": "image/svg+xml",
  ".woff2": "font/woff2",
};

function findFile(path) {
  const start = Object.keys(folders).find((folder) => path.startsWith(folder));
  const file = normalize(join(folders[start], path.slice(start.length) || "index.html"));
  return file.startsWith(normalize(folders[start]).replace(/[\\/]$/, "") + sep) && existsSync(file) ? file : null;
}

createServer((request, response) => {
  const path = decodeURIComponent(new URL(request.url, "http://localhost").pathname);
  const type = TYPES[extname(path) || ".html"] ?? "application/octet-stream";
  try {
    const content = madeFiles[path] ?? readFileSync(findFile(path));
    response.writeHead(200, { "Content-Type": `${type}; charset=utf-8`, "Cache-Control": "no-store" }).end(content);
  } catch {
    response.writeHead(404).end();
  }
}).listen(Number(process.argv[2]), "localhost");
