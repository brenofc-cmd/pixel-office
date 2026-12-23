// en and tr must have exactly the same keys. pt is partial (the server falls back to English): it may not have a key
// en lacks, every string keeps the same {variables}, and the keys under the required prefixes must all be there.
import fs from "node:fs";
import path from "node:path";
const dir = path.resolve(import.meta.dirname, "..", "locales");
const PARTIAL = new Set(["pt.json"]);
const REQUIRED = [
  "ui.objective", "ui.board", "ui.chat", "ui.costs", "ui.strip", "ui.inbox", "ui.toast", "ui.legend", "ui.settings", "ui.projects",
  "ui.control", "ui.report", "ui.hire", "ui.profile", "ui.perms", "ui.models", "ui.efforts", "ui.presets", "ui.welcome", "ui.meeting",
  "ui.activity", "ui.events", "ui.away", "ui.notify", "ui.themes", "server.objective", "server.report", "server.halt", "server.proof", "status",
  "ui.title", "ui.brand", "ui.hireButton", "ui.offlineBanner", "ui.closedBanner",
];
const flat = (o, p = "") => Object.entries(o).flatMap(([k, v]) => (v && typeof v === "object" && !Array.isArray(v) ? flat(v, `${p}${k}.`) : [[`${p}${k}`, v]]));
const load = (f) => new Map(flat(JSON.parse(fs.readFileSync(path.join(dir, f), "utf8"))));
const vars = (v) => [...new Set(JSON.stringify(v).match(/\{\w+\}/g) ?? [])].sort().join(" ");
const required = (k) => REQUIRED.some((p) => k === p || k.startsWith(`${p}.`));
const en = load("en.json");
let bad = 0;
const fail = (msg) => { console.error(msg); bad++; };
for (const f of fs.readdirSync(dir).filter((f) => f.endsWith(".json") && f !== "en.json")) {
  const other = load(f), partial = PARTIAL.has(f);
  for (const k of en.keys()) if (!other.has(k) && (!partial || required(k))) fail(`${f}: missing ${k}`);
  for (const [k, v] of other) {
    if (!en.has(k)) fail(`${f}: extra ${k}`);
    else if (partial && vars(v) !== vars(en.get(k))) fail(`${f}: variables of ${k} are "${vars(v)}", en has "${vars(en.get(k))}"`);
  }
}
if (bad) process.exit(1);
console.log("locales ok");
