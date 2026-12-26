// Load extension scripts together, the way the extension's pages do.
const fs = require("node:fs"),
  path = require("node:path");
const root = path.join(__dirname, "../../extension");
const read = (n) => fs.readFileSync(path.join(root, n), "utf8");
const readers = fs
  .readdirSync(path.join(root, "readers"))
  .map((n) => "readers/" + n);
const core = [read("core.js"), ...readers.map(read)].join("\n");
const fixture = (n) =>
  JSON.parse(
    fs.readFileSync(path.join(__dirname, "../fixtures", n + ".json"), "utf8"),
  );
module.exports = { root, read, readers, core, fixture };
