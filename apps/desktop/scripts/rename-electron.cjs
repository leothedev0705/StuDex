const fs = require("fs");
const path = require("path");

const distDir = path.join(__dirname, "../dist-electron");
const filesToRename = ["main.js", "preload.js", "database.js"];

function safeRead(p) {
  return fs.existsSync(p) ? fs.readFileSync(p, "utf8") : null;
}

function safeWrite(p, s) {
  fs.writeFileSync(p, s, "utf8");
}

function rename(oldName, newName) {
  const oldPath = path.join(distDir, oldName);
  const newPath = path.join(distDir, newName);
  if (fs.existsSync(oldPath)) {
    fs.renameSync(oldPath, newPath);
    console.log(`Renamed ${oldName} to ${newName}`);
  }
}

function rewriteCjsImports(fileName) {
  const filePath = path.join(distDir, fileName);
  const src = safeRead(filePath);
  if (!src) return;

  // Rewrite only local relative requires/imports for renamed modules
  // ./database  -> ./database.cjs
  // ./preload   -> ./preload.cjs (just in case)
  let out = src;

  out = out.replace(
    /require\((["'])\.\/database\1\)/g,
    'require("./database.cjs")'
  );
  out = out.replace(
    /require\((["'])\.\/preload\1\)/g,
    'require("./preload.cjs")'
  );

  // Also cover ESM-style "from" just in case any output uses it
  out = out.replace(/from (["'])\.\/database\1/g, 'from "./database.cjs"');
  out = out.replace(/from (["'])\.\/preload\1/g, 'from "./preload.cjs"');

  if (out !== src) {
    safeWrite(filePath, out);
    console.log(`Patched imports in ${fileName}`);
  }
}

// 1) rename emitted .js -> .cjs
filesToRename.forEach((file) => rename(file, file.replace(".js", ".cjs")));

// 2) patch built files to reference .cjs
rewriteCjsImports("main.cjs");
rewriteCjsImports("preload.cjs");
