// The office from end to end without a model: the built server (npm run build) with scripts/lib/fake-claude.mjs as Claude.
// An objective is handed over, planned, approved, run in order and interrupted; a meeting is summarized; nothing is left running.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import fs from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import WebSocket from "ws";
import { FAKE_CLAUDE, fakePlan } from "./lib/fake-claude.mjs";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");

// ---- without the variable nothing changes ----
delete process.env.PIXEL_OFFICE_SDK_EXECUTABLE;
const { sdkOptions } = await import(pathToFileURL(path.join(root, "dist/server/sdk.js")).href);
assert.deepEqual(sdkOptions, {});

// a scratch home for everything: the office, the user folder, and a `claude agents` that lists the office's own sessions
const base = fs.mkdtempSync(path.join(os.tmpdir(), "po-control-"));
const events = path.join(base, "fake.jsonl");
const agents = path.join(base, "agents.mjs");
fs.writeFileSync(agents, `import fs from "node:fs";
const all = fs.existsSync(${JSON.stringify(events)}) ? fs.readFileSync(${JSON.stringify(events)}, "utf8").trim().split("\\n").map((l) => JSON.parse(l)) : [];
const ids = [...new Set(all.filter((e) => e.event === "start" && all.some((m) => m.pid === e.pid && m.event === "message")).map((e) => e.session)), "outside"];
console.log(JSON.stringify(ids.map((id) => ({ sessionId: id, cwd: "/work/demo", name: id, status: "busy", startedAt: 1 }))));
`);
const log = () => (fs.existsSync(events) ? fs.readFileSync(events, "utf8").trim().split("\n").map((l) => JSON.parse(l)) : []);

const free = (p) => new Promise((res) => { const s = net.createServer().once("error", () => res(false)).listen(p, "127.0.0.1", () => s.close(() => res(true))); });
let port;
for (let p = 4880; p <= 4889 && !port; p++) if (await free(p)) port = p;
assert.ok(port, "no free port between 4880 and 4889");

const server = spawn(process.execPath, [path.join(root, "bin/pixel-office.js"), "--global", "--no-open", "--port", String(port)], {
  stdio: ["ignore", "pipe", "pipe"],
  env: { ...process.env, HOME: base, USERPROFILE: base, PIXEL_OFFICE_HOME: path.join(base, "office"), PIXEL_OFFICE_SAMPLES: "1", PIXEL_OFFICE_SICK_CHANCE: "0",
    PIXEL_OFFICE_SDK_EXECUTABLE: FAKE_CLAUDE, PIXEL_OFFICE_FAKE_LOG: events, PIXEL_OFFICE_CLAUDE_BIN: agents, PIXEL_OFFICE_CLAUDE_DIR: base },
});
let out = "";
server.stdout.on("data", (d) => { out += d; });
server.stderr.on("data", (d) => { out += d; });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const until = async (test, what) => {
  for (let i = 0; i < 200; i++) { const r = await test(); if (r) return r; await sleep(100); }
  throw new Error(`timed out: ${what}`);
};
const url = `http://127.0.0.1:${port}`;
const call = async (method, route, body) => {
  const res = await fetch(url + route, { method, headers: { "content-type": "application/json" }, ...(body ? { body: JSON.stringify(body) } : {}) });
  assert.ok(res.ok, `${method} ${route}: ${res.status} ${await res.clone().text()}`);
  return res.json();
};

let ws;
try {
  await until(() => fetch(`${url}/api/options`).then((r) => r.ok, () => false), "server did not answer");
  assert.match(out, /PIXEL_OFFICE_SDK_EXECUTABLE is set/);
  const office = (await call("GET", "/api/options")).offices[0].id;
  const api = `/api/offices/${office}`;
  const [pm, ana, bia] = await call("GET", `${api}/employees`);
  await call("PUT", `${api}/employees/${pm.id}`, { manager: true });

  const seen = {};
  ws = new WebSocket(`ws://127.0.0.1:${port}`);
  ws.on("message", (d) => { const m = JSON.parse(d); seen[m.type] = m; });
  await new Promise((res, rej) => { ws.once("open", res); ws.once("error", rej); });
  const send = (m) => ws.send(JSON.stringify({ office, ...m }));
  const board = () => call("GET", `${api}/board`);

  // ---- objective → plan → approval ----
  // the owner reads the detail first, the project manager's check reads "done when" first: one directive for each
  const item = (title, owner, after, directive, check = "fake:approve") => ({ title, detail: `${title}: ${directive}`, owner: owner.name, done_when: `${title} is there: ${check}`, after });
  const plan = [item("First", ana, [], "fake:done"), item("Second", bia, [1], "fake:done"), item("Long", ana, [2], "fake:wait")];
  await call("POST", `${api}/objective`, { title: "Ship it", doneWhen: fakePlan(plan) });
  const planned = await until(async () => { const o = (await board()).objective; return o?.status === "aguardando_aprovacao" && o; }, "no plan");
  assert.deepEqual(planned.plan.map((k) => [k.title, k.owner]), [["First", ana.id], ["Second", bia.id], ["Long", ana.id]]);
  assert.equal((await board()).tasks.length, 0, "nothing on the board before the approval");
  await call("POST", `${api}/objective/approve`);

  // ---- the tasks run in order; the long one stays busy ----
  const tasks = async () => Object.fromEntries((await board()).tasks.map((k) => [k.title, k]));
  await until(() => log().some((e) => e.event === "message" && e.text.includes("Long: fake:wait")), "the long task did not begin");
  let now = await tasks();
  assert.deepEqual([now.First.status, now.Second.status, now.Long.status], ["done", "done", "doing"]);
  const done = log().filter((e) => e.event === "tool" && e.name === "update_task");
  // each delivery is followed by the project manager's approval, and only then does the next one begin
  assert.deepEqual(done.map((e) => [e.args.id, e.ok]), [now.First.id, now.First.id, now.Second.id, now.Second.id].map((id) => [id, true]));

  // ---- Stop: the turn ends and the task goes back to "todo" ----
  send({ type: "interrupt", id: ana.id });
  await until(async () => (await tasks()).Long.status === "todo", "the interrupted task did not go back to todo");
  await until(async () => (await call("GET", `${api}/employees`)).find((e) => e.id === ana.id).status === "idle", "the owner is not free after Stop");
  assert.equal(log().filter((e) => e.event === "interrupt").length, 1);
  assert.ok((await call("GET", `${api}/employees`)).find((e) => e.id === ana.id).cost > 0, "the fake cost is counted");

  // ---- a meeting and its summary: no session of the office shows up as a visitor ----
  send({ type: "meeting_start", topic: "Wrap up", ids: [ana.id, bia.id], interrupt: true });
  await until(() => seen.meeting?.meeting?.participants.every((p) => p.joined), "not everybody joined the meeting");
  send({ type: "meeting_say", text: "How did it go?" });
  await until(() => seen.meeting.meeting.participants.length && log().filter((e) => e.event === "message" && e.text.includes("How did it go?")).length === 2, "the meeting question did not arrive");
  send({ type: "meeting_end", summary: true });
  await until(() => seen.meeting.meeting.endedAt && !seen.meeting.meeting.summarizing && seen.meeting.meeting.summary, "no meeting summary");
  assert.equal(seen.meeting.meeting.summary, "ok (fake)");
  const reads = () => seen.visitors?.list.map((v) => v.id).join();
  await until(() => reads() === "outside", `only the outside session is a visitor, got: ${reads()}`);

  // ---- the project manager's check: approves, sends back, gives up ----
  const run = async (title, items) => {
    if (["rascunho", "aguardando_aprovacao", "em_andamento", "pausado"].includes((await board()).objective?.status)) await call("POST", `${api}/objective/cancel`);
    await call("POST", `${api}/objective`, { title, doneWhen: fakePlan(items) });
    await until(async () => (await board()).objective?.status === "aguardando_aprovacao", `no plan: ${title}`);
    await call("POST", `${api}/objective/approve`);
  };
  const checks = (k) => log().filter((e) => e.event === "message" && e.text.includes(`#${k.id} "${k.title}" was delivered`)).length;
  const begun = (k) => log().filter((e) => e.event === "message" && e.text.includes(`Task #${k.id}: ${k.title}`)).length;
  const becomes = (title, status) => until(async () => (await tasks())[title]?.status === status, `${title} is not ${status}`);

  await run("Check", [item("Redo", ana, [], "fake:done", "fake:return-once"), item("Twice", bia, [1], "fake:done", "fake:return"), item("Held", ana, [2], "fake:done")]);
  await becomes("Twice", "blocked");
  now = await tasks();
  assert.deepEqual([now.Redo.status, now.Redo.returns, checks(now.Redo), begun(now.Redo)], ["done", 1, 2, 2], "sent back once, redone, approved");
  assert.deepEqual([now.Twice.returns, now.Twice.needsBoss, checks(now.Twice), begun(now.Twice)], [2, true, 2, 2], "sent back twice: the boss's");
  assert.deepEqual([now.Held.status, begun(now.Held)], ["todo", 0]);
  await call("PUT", `${api}/board/tasks/${now.Twice.id}`, { status: "done" });
  await becomes("Held", "done");
  assert.equal((await tasks()).Twice.needsBoss, undefined, "the boss moved it");

  await run("Silent", [item("Silent", ana, [], "fake:done", "fake:pass"), item("After", bia, [1], "fake:done")]);
  await becomes("Silent", "blocked");
  await sleep(1000); // room for a third call, which must not come
  now = await tasks();
  assert.deepEqual([now.Silent.needsBoss, now.Silent.returns, checks(now.Silent), now.After.status], [true, undefined, 2, "todo"]);

  await run("Orphan", [item("Orphan", ana, [], "fake:done", "fake:wait"), item("Never", bia, [1], "fake:done")]);
  await until(async () => checks((await tasks()).Orphan ?? {}) === 1, "the delivery was not handed to the project manager");
  await call("PUT", `${api}/employees/${pm.id}`, { manager: false });
  await becomes("Orphan", "blocked");
  assert.equal((await tasks()).Orphan.needsBoss, true, "no project manager: the boss's");

  // ---- nothing is left behind ----
  ws.close();
  await call("POST", "/api/shutdown");
  const alive = (pid) => { try { process.kill(pid, 0); return true; } catch { return false; } };
  await until(() => server.exitCode !== null, "server still running");
  const pids = [...new Set(log().map((e) => e.pid))];
  await until(() => !pids.some(alive), `fake processes left: ${pids.filter(alive)}`);
  console.log(`control ok (${pids.length} fake sessions, port ${port})`);
} catch (e) {
  console.error(e.stack ?? e.message);
  console.error(out);
  ws?.terminate();
  server.kill();
  process.exitCode = 1;
}
