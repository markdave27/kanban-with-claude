#!/usr/bin/env node
// Turn a simple task list into board documents plus an ArtifactData batch.
//
// Usage: node build-seed.mjs <tasks.json> <out-dir> [--start-ref N] [--summary "text"]
//
// tasks.json is an array of:
//   { "id": "kebab-id", "title": "...", "asA": "account admin", "description": "<I want to: the goal>",
//     "soThat": "<the benefit>", "guardrails": "- <limit>, because ...", "doneIf": "- <check>",
//     "url": "<link>", "status": "todo", "priority": "high" | null }
// Only title is required; guardrails, doneIf and url are optional (template v3).
// Cards are user stories: asA (who), description (shown as "I want to"), soThat (why).
// status: backlog | todo | ongoing | on_hold | pending | done | cancelled
//
// Writes <out-dir>/tasks/<id>.json, <out-dir>/meta/handoff.json and <out-dir>/batch.json.
// batch.json is the `writes` array for ONE ArtifactData "batch" call (entries use file_path,
// so the documents don't have to be pasted inline). Split it if it has more than 50 entries.
// Timestamps come from this machine's clock at run time, never a hand-typed guess:
// a timestamp in the future stops the board from flagging the user's next edits.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join, resolve } from "node:path";

const STATUSES = ["backlog", "todo", "ongoing", "on_hold", "pending", "done", "cancelled"];
const PRIOS = ["critical", "high", "medium", "low"];

const [, , src, outDir, ...rest] = process.argv;
if (!src || !outDir) { console.error("Usage: node build-seed.mjs <tasks.json> <out-dir> [--start-ref N] [--summary text]"); process.exit(1); }
const opt = k => { const i = rest.indexOf(k); return i >= 0 ? rest[i + 1] : undefined; };
let ref = Number(opt("--start-ref") || 1);
const summary = opt("--summary") || "Board created and filled by Claude.";

const tasks = JSON.parse(readFileSync(src, "utf8"));
const now = new Date().toISOString();
const order = {};
const out = resolve(outDir);
mkdirSync(join(out, "tasks"), { recursive: true });
mkdirSync(join(out, "meta"), { recursive: true });
const writes = [];
const seen = new Set();
for (const t of tasks) {
  if (!/^[a-z0-9][a-z0-9-]{0,80}$/.test(t.id || "")) throw new Error(`Bad id: ${t.id}`);
  if (seen.has(t.id)) throw new Error(`Duplicate id: ${t.id}`);
  seen.add(t.id);
  if (!STATUSES.includes(t.status)) throw new Error(`Bad status for ${t.id}: ${t.status}`);
  if (t.priority != null && !PRIOS.includes(t.priority)) throw new Error(`Bad priority for ${t.id}: ${t.priority}`);
  order[t.status] = (order[t.status] || 0) + 1000;
  const doc = {
    ref: ref++, title: t.title, asA: t.asA || "", description: t.description || "", soThat: t.soThat || "", guardrails: t.guardrails || "", doneIf: t.doneIf || "", url: t.url || "", status: t.status, priority: t.priority ?? null,
    order: order[t.status], createdAt: now, updatedAt: now, lastEditBy: "claude", syncedAt: now, drift: null,
    history: [{ at: now, from: null, to: t.status, by: "claude" }],
  };
  const f = join(out, "tasks", `${t.id}.json`);
  writeFileSync(f, JSON.stringify(doc, null, 2));
  writes.push({ op: "set", collection: "tasks", doc_id: t.id, file_path: f });
}
const mf = join(out, "meta", "handoff.json");
writeFileSync(mf, JSON.stringify({ checkedAt: now, summary }, null, 2));
writes.push({ op: "set", collection: "meta", doc_id: "handoff", file_path: mf });
writeFileSync(join(out, "batch.json"), JSON.stringify(writes, null, 2));
console.log(`${tasks.length} tasks, refs up to ${ref - 1}, ${writes.length} writes -> ${join(out, "batch.json")}`);
if (writes.length > 50) console.log("More than 50 writes: split batch.json into several batch calls.");
