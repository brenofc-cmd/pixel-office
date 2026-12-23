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
process.env.PIXEL_OFFICE_HOME = path.join(base, "home"); // never the real office
const TASK = "TAREFA-MARCADA";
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
const session = (sessionId, status, extra = {}) => ({ sessionId, status, pid: 1, kind: "interactive", cwd: `C:\\Users\\x\\${sessionId}-dir`, name: `${sessionId}-dir-0a`, description: SECRET, startedAt: started, waitingFor: SECRET, ...extra });
const agent = (sessionId, id, meta, { age = 0, log = true, logAge = age } = {}) => {
  const dir = path.join(claudeDir, "projects", "C--x", sessionId, "subagents");
  fs.mkdirSync(dir, { recursive: true });
  const write = (name, body, old) => {
    const file = path.join(dir, name), at = new Date(Date.now() - old);
    fs.writeFileSync(file, body);
    fs.utimesSync(file, at, at);
  };
  write(`${id}.meta.json`, typeof meta === "string" ? meta : JSON.stringify({ agentType: "dev-x", prompt: SECRET, ...meta }), age);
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
assert.deepEqual(first, { reason: null, list: [{ id: "busy1", kind: "session", name: "busy1-dir", project: "busy1-dir", projectId: first.list[0]?.projectId, lead: true, state: "working", since: 0 }] }); // first read: how long is unknown
assert.equal(fs.readFileSync(calls, "utf8").trim(), "agents --json");
answers([session("nodir", "idle", { cwd: undefined })]);
const [nodir] = (await read()).list;
assert.equal(nodir.name, "Claude Code"); // no folder: a neutral name
assert.equal(nodir.since, started); // appeared after the first read

// ---- states, active and finished subagents ----
agent("busy1", "agent-live", {});
agent("busy1", "agent-done", { finished: true });
agent("busy1", "agent-stale", {}, { age: 61 * 60_000 });
agent("busy1", "agent-quiet", {}, { age: 50 * 60_000 }); // silent for long, but not finished
agent("busy1", "agent-before", {}, { age: 61 * 60_000, logAge: 2 * 60 * 60_000 });
agent("busy1", "agent-nolog", { agentType: "t".repeat(90), finished: false }, { log: false });
agent("busy1", "agent-oldmeta", {}, { age: 90 * 60_000, logAge: 0 });
agent("busy1", "agent-broken", `{"prompt": "${SECRET}"`);
agent("dead", "agent-orphan", {});
const before = tree();
answers([session("busy1", "busy"), session("wait1", "waiting"), session("idle1", "idle"), session("odd1", "??"), session("../x", "busy"), null]);
let snap = await read();
const by = (id) => snap.list.find((v) => v.id === id);
assert.deepEqual(snap.list.map((v) => [v.id, v.state]), [
  ["busy1", "working"], ["busy1/agent-live", "working"], ["busy1/agent-nolog", "working"], ["busy1/agent-oldmeta", "working"], ["busy1/agent-quiet", "working"],
  ["idle1", "idle"], ["odd1", "idle"], ["wait1", "waiting"],
]);
const live = by("busy1/agent-live");
assert.deepEqual({ ...live, since: 0 }, { id: "busy1/agent-live", kind: "subagent", parentId: "busy1", name: "dev-x", project: "busy1-dir", projectId: by("busy1").projectId, state: "working", since: 0 });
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

// ---- task: the name of a session and the description of a subagent, one short clean line ----
const tasks = createVisitorReader();
const long = `  ${TASK}\n\tsegunda\u0007linha\u2028\u202e ${"é".repeat(60)}${"\u{1F600}".repeat(40)}  `;
agent("busy1", "agent-task", { description: long });
agent("busy1", "agent-blank", { description: " \n " });
agent("busy1", "agent-number", { description: 7 });
answers([
  session("busy1", "busy", { name: "Revisar o relatório" }),
  session("auto1", "idle", { name: "Meu Projeto-F3", cwd: "C:\\x\\meu projeto" }),
  session("other1", "idle", { name: "outra-pasta-00" }),
  session("none1", "idle", { name: undefined }),
]);
const filesBefore = tree();
snap = await tasks();
assert.equal(by("busy1").task, "Revisar o relatório");
assert.equal(by("other1").task, "outra-pasta-00"); // only the folder's own name is the automatic one
for (const id of ["auto1", "none1", "busy1/agent-blank", "busy1/agent-number", "busy1/agent-live"]) assert.ok(!("task" in by(id)), id);
const { task } = by("busy1/agent-task");
assert.ok(task.startsWith(`${TASK} segunda linha é`), task);
assert.equal(Array.from(task).length, 80);
assert.ok(!/[\p{Cc}\p{Bidi_Control}\u2028\u2029]/u.test(task) && task.isWellFormed?.() !== false);
noSecret(snap); // waitingFor, description of a session and prompt stay out
assert.deepEqual(tree(), filesBefore, "something was written in the Claude folder");
const home = process.env.PIXEL_OFFICE_HOME;
for (const f of fs.existsSync(home) ? fs.readdirSync(home, { recursive: true }) : []) {
  const file = path.join(home, f);
  if (fs.statSync(file).isFile()) assert.ok(!fs.readFileSync(file, "utf8").includes(TASK), "task written to disk");
}
// only the task changed: it is a new list, with the same `since`
const taskSince = by("busy1").since;
answers([session("busy1", "busy", { name: "Outra tarefa" })]);
snap = await tasks();
assert.equal(by("busy1").task, "Outra tarefa");
assert.equal(by("busy1").since, taskSince);

// ---- projects: the repository, or the conversation ----
const work = path.join(base, "trabalho"), fakeHome = path.join(base, "casa");
const repo = path.join(work, "loja"), sub = path.join(repo, "src", "telas"), loose = path.join(work, "solta"), inHome = path.join(fakeHome, "rascunhos");
for (const d of [path.join(repo, ".git"), sub, loose, inHome, path.join(fakeHome, ".git")]) fs.mkdirSync(d, { recursive: true });
const realHome = { HOME: process.env.HOME, USERPROFILE: process.env.USERPROFILE };
process.env.HOME = process.env.USERPROFILE = fakeHome;
const at = (id, cwd, extra = {}) => session(id, "idle", { cwd, name: undefined, kind: "interactive", ...extra });
const projects = createVisitorReader();
agent("novo", "agent-helper", {});
agent("parado", "agent-ghost", {});
answers([
  at("velho", repo, { name: "Corrigir o carrinho", startedAt: started - 1000 }),
  at("novo", sub, { name: "Desenhar telas" }),
  at("solto1", loose, { name: "Pesquisar preços" }),
  at("solto2", loose, { name: "Pesquisar preços" }),
  at("solto3", loose, { name: "Escrever carta" }),
  at("semtit1", loose, { name: "solta-0a" }),
  at("semtit2", loose),
  at("casa1", inHome, { name: "Planilha" }),
  at("casa2", inHome, { name: "Receitas" }),
  at("casa3", fakeHome, { name: "Fotos" }),
  at("fundo", repo, { kind: "background", status: undefined, state: "blocked", startedAt: 1 }),
  at("rodando", loose, { name: "Gerar índice", kind: "background", status: undefined, state: "running" }),
  at("outro", loose, { name: "Outro índice", kind: "background", status: undefined, state: "done" }),
  at("comstatus", loose, { name: "Com status", kind: "background", status: "busy", state: "blocked" }),
  at("parado", repo, { kind: "background", pid: undefined, status: undefined, state: "working", startedAt: 1 }),
]);
snap = await projects();
assert.equal(by("velho").projectId, by("novo").projectId, "same repository, different titles");
assert.equal(by("fundo").projectId, by("velho").projectId);
for (const id of ["velho", "novo", "fundo"]) assert.equal(by(id).project, "loja");
assert.equal(by("novo").name, "telas"); // the session's name keeps its rule
assert.equal(by("novo/agent-helper").projectId, by("novo").projectId);
assert.equal(by("novo/agent-helper").project, "loja");
assert.ok(!("lead" in by("novo/agent-helper")));
assert.equal(by("solto1").projectId, by("solto2").projectId, "same folder and title");
const distinct = ["velho", "solto1", "solto3", "semtit1", "semtit2", "casa1", "casa2", "casa3"].map((id) => by(id).projectId);
assert.equal(new Set(distinct).size, distinct.length, "conversations outside a repository were put together");
assert.equal(by("solto3").project, "Escrever carta");
assert.equal(by("semtit1").project, "solta"); // no title: the folder
assert.equal(by("casa1").project, "Planilha"); // the home folder's .git does not count
// the oldest interactive session leads; a background one never does
assert.deepEqual(snap.list.filter((v) => v.lead).map((v) => v.id).sort(), ["casa1", "casa2", "casa3", "semtit1", "semtit2", "solto1", "solto3", "velho"]);
assert.deepEqual(["fundo", "rodando", "outro", "comstatus"].map((id) => [by(id).state, by(id).parked]), [["waiting", undefined], ["working", undefined], ["idle", undefined], ["working", undefined]]);
assert.deepEqual([by("parado").parked, by("parado").projectId, by("parado").lead, by("parado").state], [true, "", undefined, "working"]);
assert.ok(!by("parado/agent-ghost"), "a subagent of a session with no process");
for (const v of snap.list) assert.match(v.projectId, /^(p\d+)?$/);
noSecret(snap);
const sentText = JSON.stringify(snap);
for (const leak of [base, "trabalho", "cwd", "pid\"", "waitingFor"]) assert.ok(!sentText.includes(JSON.stringify(leak).slice(1, -1)), `${leak} leaked`);
// the leader leaves: another one takes over, in the same project
const loja = by("velho").projectId;
answers([at("novo", sub, { name: "Desenhar telas" }), at("igual-b", repo), at("igual-a", repo)]);
snap = await projects();
assert.equal(by("novo").projectId, loja);
assert.deepEqual(snap.list.filter((v) => v.lead).map((v) => v.id), ["igual-a"], "same startedAt: the id decides");
// renamed outside a repository: the same room, unless someone else is still in it
const titled = (names) => answers(names.map((name, i) => at(`ren${i + 1}`, loose, { name })));
const ids = async () => (await projects()).list.map((v) => v.projectId);
titled(["Nome antigo"]);
const [born] = await ids();
titled(["Nome novo"]);
assert.deepEqual(await ids(), [born], "a renamed conversation moved to another room");
titled(["Nome novo", "Nome antigo"]); // the old title is free again: it is somebody else's project
const [kept, other] = await ids();
assert.equal(kept, born);
assert.notEqual(other, born);
titled(["Dupla", "Dupla"]);
const [one, two] = await ids();
assert.equal(one, two, "same folder and title");
titled(["Dupla", "Sozinha"]);
const [stays, leaves] = await ids();
assert.equal(stays, one);
assert.notEqual(leaves, one, "one of two renamed: they separate");
titled(["Sozinha", "Sozinha"]);
assert.deepEqual(await ids(), [leaves, leaves], "renamed to the other's title: they join");
Object.assign(process.env, realHome);
for (const [k, v] of Object.entries(realHome)) if (v === undefined) delete process.env[k];

// ---- the owner's name: one line of up to 40 characters ----
const { ownerNameOf } = await load("config.js");
assert.equal(ownerNameOf("  Zélia Exemplo "), "Zélia Exemplo");
assert.equal(ownerNameOf("   "), "");
assert.equal(ownerNameOf("\u{1F600}".repeat(40)), "\u{1F600}".repeat(40));
for (const bad of ["a".repeat(41), "a\nb", "a\tb", "a\u0007", "a\u202eb", "a\u2028b", 7, null]) assert.equal(ownerNameOf(bad), undefined, JSON.stringify(bad));

// ---- the office's own employees are not visitors, nor their subagents ----
answers([session("busy1", "waiting"), session("wait1", "waiting")]);
Employee.prototype.handle.call({ cfg: { name: "Ana" } }, { type: "system", subtype: "init", session_id: "busy1", model: "m" }, "side");
assert.ok(officeSessions.has("busy1"));
assert.deepEqual((await read()).list.map((v) => v.id), ["wait1"]);
officeSessions.clear();

// ---- two reads never run at once ----
let n = callCount();
const [a, b] = await Promise.all([read(), read()]);
assert.equal(a, b);
assert.equal(callCount(), n + 1);

// ---- failures: the last list is kept; the third in a row empties it with the reason, nothing thrown ----
const nothingBefore = async (reason) => assert.deepEqual(await createVisitorReader({ timeoutMs: 500 })(), { list: [], reason });
for (const [out, reason] of [[`{"x": "${SECRET}"`, "format"], [{ sessions: [] }, "format"], [[{ id: SECRET }], "format"], ["crash", "failed"], ["x".repeat(1024 * 1024 + 1), "failed"], ["hang", "failed"]]) {
  answers(out);
  await nothingBefore(reason); // no list to keep: the reason shows at once
}
process.env.PIXEL_OFFICE_CLAUDE_BIN = path.join(base, "no-such-claude");
await nothingBefore("missing");
process.env.PIXEL_OFFICE_CLAUDE_BIN = bin;

agent("wait1", "agent-kept", {}, { age: 2 * 60_000 });
const flaky = createVisitorReader({ timeoutMs: 2000 });
answers([session("wait1", "waiting")]);
const good = await flaky();
assert.equal(good.list[0].since, 0);
assert.ok(good.list[1].since > 0, "a subagent keeps the date of its meta file");
for (const out of ["crash", "hang"]) {
  answers(out);
  assert.deepEqual(await flaky(), good);
}
answers([session("wait1", "busy")]); // a good read starts the count again, and what was seen is still known
snap = await flaky();
assert.ok(by("wait1").since > 0);
answers("crash");
assert.deepEqual(await flaky(), snap);
assert.deepEqual(await flaky(), snap);
assert.deepEqual(await flaky(), { list: [], reason: "failed" });
assert.deepEqual(await flaky(), { list: [], reason: "failed" });
answers([session("wait1", "busy")]);
assert.equal((await flaky()).list[0].since, 0, "what was seen before the list was emptied is lost");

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
assert.deepEqual(w.current(), { list: [], reason: null }, "the list is dropped with no screen open");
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
assert.ok(!JSON.stringify(logged).includes(TASK), "task logged");
Object.assign(console, real);
fs.rmSync(base, { recursive: true, force: true });
console.log("claude sessions: ok");
