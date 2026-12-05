// Packages the extension before the tests, so they check exactly what is released
// (a script missing from the Makefile fails here). EXTENSION_DIR tests another folder.
const { execFileSync } = require("node:child_process");
const path = require("node:path");

module.exports = () => {
  if (process.env.EXTENSION_DIR) return;
  execFileSync("make", ["zip"], { cwd: path.join(__dirname, "../.."), stdio: ["ignore", "ignore", "inherit"] });
};
