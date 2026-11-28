#!/usr/bin/env node
// Fill the board template for one project.
// Usage: node render-board.mjs --title "Acme QA Board" --subtitle "Acme Portal · feedback, fixes and tasks" --prefix ACME --out <file.html>
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const args = Object.fromEntries(
  process.argv.slice(2).reduce((acc, a, i, all) => {
    if (a.startsWith("--")) acc.push([a.slice(2), all[i + 1]]);
    return acc;
  }, [])
);
for (const k of ["title", "subtitle", "prefix", "out"]) {
  if (!args[k]) { console.error(`Missing --${k}`); process.exit(1); }
}
if (!/^[A-Z][A-Z0-9]{1,7}$/.test(args.prefix)) {
  console.error("--prefix must be 2-8 capital letters/digits starting with a letter, e.g. VMA");
  process.exit(1);
}
const esc = s => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const here = dirname(fileURLToPath(import.meta.url));
let html = readFileSync(join(here, "..", "assets", "board.html"), "utf8");
html = html
  .replaceAll("{{BOARD_TITLE}}", esc(args.title))
  .replaceAll("{{BOARD_SUBTITLE}}", esc(args.subtitle))
  .replaceAll("{{REF_PREFIX}}", args.prefix);
if (html.includes("{{")) { console.error("Unfilled placeholder left in template"); process.exit(1); }
mkdirSync(dirname(args.out), { recursive: true });
writeFileSync(args.out, html);
const ver = (html.match(/template-version=(\d+)/) || [])[1];
console.log(`Wrote ${args.out} (template-version ${ver})`);
