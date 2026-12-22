// The visitors from Claude Code (src/server/claude-sessions.ts). Runs against dist/ (npm run build) with a fake
// command and a fake ~/.claude in a scratch folder: no model is ever called and the real folder is never read.
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import util from "node:util";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const load = (f) => import(pathToFileURL(path.join(root, "dist/server", f)).href);
const { createVisitorReader, watchVisitors } = await load("claude-sessions.js");
const { Employee, officeSessions } = await load("employee.js");
const { initRuntime } = await load("runtime.js");
const { Translator } = await load("i18n.js");
initRuntime({ offices: [] }, new Translator(JSON.parse(fs.readFileSync(path.join(root, "locales/en.json"), "utf8"))));

const SECRET = "SEGREDO-MARCADO";
const logged = [];
const real = { log: console.log, warn: console.warn, error: console.error };
for (const k of Object.keys(real)) console[k] = (...a) => logged.push(util.format(...a));

const base = fs.mkdtempSync(path.join(os.tmpdir(), "po-visitors-"));
const claudeDir = path.join(base, "claude");
const outFile = path.join(base, "out.txt"), calls = path.join(base, "calls.txt");
const bin = path.join(base, "claude.mjs");
fs.writeFileSync(bin, `import fs from "node:fs";
fs.appendFileSync(${JSON.stringify(calls)}, process.argv.slice(2).join(" ") + "\\n");
const out = fs.readFileSync(${JSON.stringify(outFile)}, "utf8");
if (out === "crash") { console.error("${SECRET}"); process.exit(1); }
if (out === "hang") setTimeout(() => {}, 60000);
else setTimeout(() => process.stdout.write(out), 100);
`);
process.env.PIXEL_OFFICE_CLAUDE_BIN = bin;
process.env.PIXEL_OFFICE_CLAUDE_DIR = claudeDir;
const answers = (v) => fs.writeFileSync(outFile, typeof v === "string" ? v : JSON.stringify(v));
const callCount = () => (fs.existsSync(calls) ? fs.readFileSync(calls, "utf8").split("\n").filter(Boolean).length : 0);
const noSecret = (v) => assert.ok(!JSON.stringify(v).includes(SECRET), "conversation text leaked");

const started = Date.now() - 60 * 60_000;
const session = (sessionId, status, extra = {}) => ({ sessionId, status, pid: 1, kind: "interactive", cwd: `C:\\Users\\x\\${sessionId}-dir`, name: SECRET, description: SECRET, startedAt: started, waitingFor: SECRET, ...extra });
const agent = (sessionId, id, meta, { age = 0, log = true, logAge = age } = {}) => {
  const dir = path.join(claudeDir, "projects", "C--x", sessionId, "subagents");
  fs.mkdirSync(dir, { recursive: true });
  const write = (name, body, old) => {
    const file = path.join(dir, name), at = new Date(Date.now() - old);
    fs.writeFileSync(file, body);
    fs.utimesSync(file, at, at);
  };
  write(`${id}.meta.json`, typeof meta === "string" ? meta : JSON.stringify({ agentType: "dev-x", description: SECRET, prompt: SECRET, ...meta }), age);
  if (log) write(`${id}.jsonl`, SECRET, logAge);
};
const tree = () => fs.readdirSync(claudeDir, { recursive: true }).sort().map((f) => {
  const s = fs.statSync(path.join(claudeDir, f));
  return [f, s.mtimeMs, s.isFile() ? fs.readFileSync(path.join(claudeDir, f), "utf8") : ""];
});

// ---- no projects folder: sessions still show, no subagents ----
const read = createVisitorReader();
answers([session("busy1", "busy")]);
const first = await read();
noSecret(first);
assert.deepEqual(first, { reason: null, list: [{ id: "busy1", kind: "session", name: "busy1-dir", project: "busy1-dir", state: "working", since: 0 }] }); // first read: how long is unknown
assert.equal(fs.readFileSync(calls, "utf8").trim(), "agents --json");
answers([session("nodir", "idle", { cwd: undefined })]);
const [nodir] = (await read()).list;
assert.equal(nodir.name, "Claude Code"); // no folder: a neutral name
assert.equal(nodir.since, started); // appeared after the first read

// ---- states, active and finished subagents ----
agent("busy1", "agent-live", {});
agent("busy1", "agent-done", { finished: true });
agent("busy1", "agent-stale", {}, { age: 11 * 60_000 });
agent("busy1", "agent-before", {}, { age: 2 * 60 * 60_000 });
agent("busy1", "agent-nolog", { agentType: "t".repeat(90), finished: false }, { log: false });
agent("busy1", "agent-oldmeta", {}, { age: 30 * 60_000, logAge: 0 });
agent("busy1", "agent-broken", `{"prompt": "${SECRET}"`);
agent("dead", "agent-orphan", {});
const before = tree();
answers([session("busy1", "busy"), session("wait1", "waiting"), session("idle1", "idle"), session("odd1", "??"), session("../x", "busy"), null]);
let snap = await read();
const by = (id) => snap.list.find((v) => v.id === id);
assert.deepEqual(snap.list.map((v) => [v.id, v.state]), [
  ["busy1", "working"], ["busy1/agent-live", "working"], ["busy1/agent-nolog", "working"], ["busy1/agent-oldmeta", "working"],
  ["idle1", "idle"], ["odd1", "idle"], ["wait1", "waiting"],
]);
const live = by("busy1/agent-live");
assert.deepEqual({ ...live, since: 0 }, { id: "busy1/agent-live", kind: "subagent", parentId: "busy1", name: "dev-x", project: "busy1-dir", state: "working", since: 0 });
assert.ok(Date.now() - live.since < 60_000);
assert.equal(by("busy1/agent-nolog").name.length, 40);
noSecret(snap);
assert.ok(!JSON.stringify(snap).includes("Users"), "full path leaked");
assert.deepEqual(tree(), before, "something was written in the Claude folder");

// ---- since: the last change of state seen ----
answers([session("busy1", "waiting"), session("wait1", "waiting")]);
const changedAt = Date.now();
snap = await read();
assert.ok(by("busy1").since >= changedAt);
assert.equal(by("wait1").since, started);

// ---- the office's own employees are not visitors, nor their subagents ----
Employee.prototype.handle.call({ cfg: { name: "Ana" } }, { type: "system", subtype: "init", session_id: "busy1", model: "m" }, "side");
assert.ok(officeSessions.has("busy1"));
assert.deepEqual((await read()).list.map((v) => v.id), ["wait1"]);
officeSessions.clear();

// ---- two reads never run at once ----
let n = callCount();
const [a, b] = await Promise.all([read(), read()]);
assert.equal(a, b);
assert.equal(callCount(), n + 1);

// ---- failures: empty list and a reason, nothing thrown ----
for (const [out, reason] of [[`{"x": "${SECRET}"`, "format"], [{ sessions: [] }, "format"], [[{ id: SECRET }], "format"], ["crash", "failed"], ["x".repeat(1024 * 1024 + 1), "failed"]]) {
  answers(out);
  const s = await read();
  assert.deepEqual(s, { list: [], reason });
}
answers("hang");
assert.deepEqual(await createVisitorReader({ timeoutMs: 500 })(), { list: [], reason: "failed" });
process.env.PIXEL_OFFICE_CLAUDE_BIN = path.join(base, "no-such-claude");
assert.deepEqual(await read(), { list: [], reason: "missing" });
process.env.PIXEL_OFFICE_CLAUDE_BIN = bin;

// ---- after a failure what was seen before is lost ----
agent("wait1", "agent-kept", {}, { age: 2 * 60_000 });
answers([session("wait1", "waiting")]);
snap = await read();
assert.equal(by("wait1").since, 0);
assert.ok(by("wait1/agent-kept").since > 0, "a subagent keeps the date of its meta file");
assert.equal((await read()).list[0].since, 0); // same state: still unknown
answers("crash");
await read();
answers([session("wait1", "busy")]);
assert.equal((await read()).list[0].since, 0);

// ---- the watcher: only with a screen open, only when changed, off reads nothing ----
const until = async (ok) => { for (let i = 0; i < 200 && !ok(); i++) await new Promise((r) => setTimeout(r, 25)); assert.ok(ok(), "timed out"); };
const sent = [];
let clients = false, on = true;
answers([session("idle1", "idle")]);
const w = watchVisitors({ hasClients: () => clients, enabled: () => on, send: (s) => sent.push(s), everyMs: 20 });
n = callCount();
w.poke();
await new Promise((r) => setTimeout(r, 300));
assert.equal(callCount(), n, "read with no screen open");
clients = true;
w.poke();
w.poke();
await until(() => callCount() >= n + 3);
assert.equal(sent.length, 1, "sent without a change");
assert.deepEqual(w.current(), sent[0]);
on = false;
await until(() => sent.length === 2);
assert.deepEqual(sent[1], { list: [], reason: "off" });
assert.deepEqual(w.current(), sent[1]);
n = callCount();
await new Promise((r) => setTimeout(r, 300));
assert.equal(callCount(), n, "read while off");
assert.equal(sent.length, 2);
on = true;
await until(() => sent.length === 3);
assert.equal(sent[2].list[0].since, 0, "what was seen before being off is lost");
answers([session("idle1", "idle"), session("new1", "busy")]);
await until(() => sent.length === 4);
assert.equal(sent[3].list[1].since, started);
clients = false;
await new Promise((r) => setTimeout(r, 500));
n = callCount();
await new Promise((r) => setTimeout(r, 300));
assert.equal(callCount(), n, "kept reading after the screens closed");
clients = true;
w.poke();
await until(() => sent.length === 5);
assert.deepEqual(sent[4].list.map((v) => v.since), [0, 0], "what was seen before the screens closed is lost");
w.stop();

noSecret(sent);
noSecret(logged);
Object.assign(console, real);
fs.rmSync(base, { recursive: true, force: true });
console.log("claude sessions: ok");
