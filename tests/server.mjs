// Tiny static server for the tests and the demo (no dependencies). Serves the package root on 127.0.0.1.
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { DIST_ENTRIES } from "./helpers/dist-entries.mjs";

const root = resolve(fileURLToPath(new URL("..", import.meta.url)));
const types = {
  ".html": "text/html",
  ".js": "text/javascript",
  ".mjs": "text/javascript",
  ".json": "application/json",
  ".css": "text/css",
  ".jpg": "image/jpeg",
  ".svg": "image/svg+xml",
};
const port = Number(process.env.PORT) || 4173; // playwright.config.mjs passes the port it uses
// PPP_DIST=1 serves the built bundle in place of the source entry points (scripts/e2e-dist.mjs). A redirect,
// so the module's URL is the dist file's and its chunk imports resolve there.
/** @type {Record<string, string>} */
const DIST = process.env.PPP_DIST ? DIST_ENTRIES : {};

createServer(async (req, res) => {
  let path;
  try {
    path = normalize(decodeURIComponent(new URL(req.url, "http://x").pathname)).replace(/^([/\\])+/, "");
  } catch {
    res.writeHead(400); // a malformed escape gets an answer instead of crashing the server
    return res.end();
  }
  const to = DIST[path.replaceAll("\\", "/")];
  if (to) {
    res.writeHead(302, { location: "/" + to });
    return res.end();
  }
  let file = resolve(root, path || "tests/fixture.html");
  if (file !== root && !file.startsWith(root + sep)) {
    res.writeHead(400);
    return res.end();
  }
  if (file.endsWith(sep) || !extname(file)) file = join(file, "index.html");
  try {
    const body = await readFile(file);
    res.writeHead(200, { "content-type": types[extname(file)] || "application/octet-stream" });
    res.end(body);
  } catch {
    res.writeHead(404);
    res.end("not found");
  }
}).listen(port, "127.0.0.1", () => console.log("serving on http://localhost:" + port));
