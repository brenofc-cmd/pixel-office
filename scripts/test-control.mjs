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

// ---- an owner taking a delivery back does not reset the limit of calls to the project manager ----
{
  const load = (m) => import(pathToFileURL(path.join(root, "dist/server", m)).href);
  const { initRuntime } = await load("runtime.js"), { Translator, loadLocale } = await load("i18n.js");
  initRuntime({}, new Translator(loadLocale("en").data));
  const { Board } = await load("board.js"), { Objectives } = await load("objectives.js");
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "po-limit-"));
  const board = new Board(dir), objectives = new Objectives(dir);
  objectives.create("Limit", "");
  objectives.submitPlan(["a", "b"].map((n) => ({ title: n, detail: n, owner: "ana", doneWhen: n, after: [] })), ["ana"]);
  const [k] = objectives.approve(board, ["ana"], "pm", "Done when");
  board.on("status", (t, _prev, by) => objectives.taskChanged(t, by));
  const call = () => { let over; objectives.review(board, "pm", () => true, (_k, _still, o) => { over = o; }); return over; };
  board.updateTask(k.id, { status: "review" }, "ana");
  assert.equal(call()(true), false);
  for (const status of ["doing", "review", "todo", "review"]) board.updateTask(k.id, { status }, "ana");
  assert.equal(call()(true), true, "the second call without a decision leaves it to the boss");
  assert.equal(k.needsBoss, true);
}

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

let server, out = "";
const boot = () => {
  server = spawn(process.execPath, [path.join(root, "bin/pixel-office.js"), "--global", "--no-open", "--port", String(port)], {
  stdio: ["ignore", "pipe", "pipe"],
  env: { ...process.env, HOME: base, USERPROFILE: base, PIXEL_OFFICE_HOME: path.join(base, "office"), PIXEL_OFFICE_SAMPLES: "1", PIXEL_OFFICE_LOCALE: "en", PIXEL_OFFICE_SICK_CHANCE: "0", PIXEL_OFFICE_STUCK_CHECK_MS: "200", PIXEL_OFFICE_STUCK_MS: "400",
    PIXEL_OFFICE_SDK_EXECUTABLE: FAKE_CLAUDE, PIXEL_OFFICE_FAKE_LOG: events, PIXEL_OFFICE_CLAUDE_BIN: agents, PIXEL_OFFICE_CLAUDE_DIR: base },
  });
  server.stdout.on("data", (d) => { out += d; });
  server.stderr.on("data", (d) => { out += d; });
};
boot();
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

  // ---- pause, stop all, resume: nothing begins by itself (the server is restarted while halted, too) ----
  const messages = () => log().filter((e) => e.event === "message").length;
  const said = (text) => log().filter((e) => e.event === "message" && e.text.includes(text)).length;
  const team = () => call("GET", `${api}/employees`);
  const calm = async (what) => { await until(async () => (await team()).every((e) => e.status === "idle"), `somebody is still busy: ${what}`); };
  // nothing new reaches a model for a while (the stuck check runs several times meanwhile)
  const still = async (what) => { const n = messages(); await sleep(1200); assert.equal(messages(), n, `something began by itself: ${what}`); };
  const refused = async (route, body) => {
    const res = await fetch(url + api + route, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body ?? {}) });
    assert.equal(res.status, 409, `${route} while halted`);
    assert.match((await res.json()).error, /Resume the office first/);
  };
  const connect = async () => {
    ws = new WebSocket(`ws://127.0.0.1:${port}`);
    ws.on("message", (d) => { const m = JSON.parse(d); seen[m.type] = m; });
    await new Promise((res, rej) => { ws.once("open", res); ws.once("error", rej); });
  };
  const restart = async () => {
    ws.close();
    await call("POST", "/api/shutdown");
    await until(() => server.exitCode !== null, "server still running");
    boot();
    await until(() => fetch(`${url}/api/options`).then((r) => r.ok, () => false), "server did not come back");
    await connect();
  };
  const add = async (title, owner, directive, after = []) => call("POST", `${api}/board/tasks`, { owner: owner.id, title, detail: directive, after });
  const start = (k) => call("POST", `${api}/board/tasks/${k.id}/start`);
  const timedStop = async () => { const t0 = Date.now(); const b = await call("POST", `${api}/stop-all`); assert.ok(Date.now() - t0 < 5000, "stop all took too long"); assert.equal(b.halt, "stop"); };

  await call("PUT", `${api}/employees/${pm.id}`, { manager: true });
  await call("POST", `${api}/objective/cancel`);
  send({ type: "interrupt", id: pm.id }); // still on the check it was given before being relieved
  await calm("before the halts");

  // pause while tasks run: the running turn goes on, what waits for it does not begin
  const x = await add("X", ana, "fake:wait");
  const y = await add("Y", bia, "fake:wait", [x.id]);
  const z = await add("Z", ana, "fake:wait");
  await start(x); await start(y); await start(z);
  await until(() => begun(x) === 1, "X did not begin");
  assert.equal((await call("POST", `${api}/pause`)).halt, "pause");
  await refused(`/board/tasks/${z.id}/start`);
  await refused("/board/start-all", { owner: ana.id });
  await refused("/board/discover");
  await refused("/objective", { title: "No" });
  assert.equal((await tasks()).X.status, "doing", "pause leaves the running turn alone");
  send({ type: "send", id: bia.id, text: "hello while paused" });
  await until(() => said("hello while paused") === 1, "the chat must go on while paused");
  await call("PUT", `${api}/board/tasks/${x.id}`, { status: "done" });
  send({ type: "interrupt", id: ana.id }); // ends the fake's endless turn
  await calm("paused");
  await call("PUT", `${api}/board/mode`, { mode: "auto" });
  await still("paused, on its own");
  await call("PUT", `${api}/board/mode`, { mode: "manual" });
  assert.deepEqual([begun(y), begun(z)], [0, 0]);
  await call("POST", `${api}/resume`);
  await until(() => begun(y) === 1 && begun(z) === 1, "resume did not start what was approved");
  assert.equal((await board()).halt, undefined);

  // restart while paused, with tasks running
  await call("POST", `${api}/pause`);
  await restart();
  assert.equal((await board()).halt, "pause", "the pause survives a restart");
  assert.deepEqual([(await tasks()).Y.status, (await tasks()).Z.status], ["todo", "todo"]);
  await still("restarted paused");
  await call("POST", `${api}/resume`);

  // stop all while tasks run, one queued behind
  await start(y); await start(z);
  await until(() => begun(y) === 2 && begun(z) === 2, "Y and Z are not running");
  const w = await add("W", ana, "fake:wait");
  await start(w);
  send({ type: "send", id: bia.id, text: "queued before the stop" });
  await until(async () => (await team()).find((e) => e.id === bia.id).queued === 1, "the message is not queued");
  await timedStop();
  await calm("stopped");
  now = await tasks();
  for (const k of [now.Y, now.Z]) {
    assert.deepEqual([k.status, k.autoStart], ["todo", undefined]);
    assert.ok(k.session && /Stopped by the boss/.test(k.notes.at(-1).text), "session kept, noted as stopped");
  }
  await refused(`/board/tasks/${y.id}/start`);
  await still("stopped");
  assert.equal(said("queued before the stop"), 0);
  await restart();
  assert.equal((await board()).halt, "stop", "the stop survives a restart");
  await still("restarted stopped");
  assert.equal((await call("POST", `${api}/pause`)).halt, "stop", "a stopped office is not merely paused");
  send({ type: "send", id: ana.id, text: "only this now" });
  await until(() => said("only this now") === 1, "the boss's new message must be answered while stopped");
  await calm("after the boss's message");
  await still("stopped, after a chat turn");
  await call("POST", `${api}/resume`);
  await until(() => begun(w) === 1 && said("queued before the stop") === 1, "resume did not start the approved task and send the queued message");
  assert.deepEqual([(await tasks()).Y.status, (await tasks()).Z.status], ["todo", "todo"], "what was stopped waits for Start");
  await timedStop();
  await call("POST", `${api}/resume`);
  await calm("after the tasks");

  // stop all while the plan is being made
  await call("POST", `${api}/objective`, { title: "Plan me", doneWhen: "fake:wait" });
  await until(() => said("Plan me") === 1, "the planning did not begin");
  await timedStop();
  await calm("planning stopped");
  assert.equal((await board()).objective.status, "rascunho");
  await refused("/objective/adjust", {});
  await refused("/objective/approve");
  await call("POST", `${api}/resume`);
  await sleep(1000); // the manager may hear the news it has, but the plan is not asked for again by itself
  assert.equal(said("Plan me"), 1);
  await calm("after the resume");
  await call("POST", `${api}/objective/cancel`);

  // stop all (with a restart) and pause while the project manager checks a delivery
  await run("Reviewed", [item("Reviewed", ana, [], "fake:done", "fake:wait"), item("Later", bia, [1], "fake:done")]);
  await until(async () => checks((await tasks()).Reviewed ?? {}) === 1, "no check");
  const reviewed = (await tasks()).Reviewed;
  await timedStop();
  await calm("review stopped");
  assert.equal((await board()).objective.status, "pausado");
  await restart();
  await still("restarted during a stopped review");
  await call("POST", `${api}/resume`);
  await until(() => checks(reviewed) === 2, "the check was not asked again");
  await call("POST", `${api}/pause`);
  send({ type: "interrupt", id: pm.id });
  await calm("review paused");
  await still("paused after a check without a decision");
  await call("POST", `${api}/objective/resume`);
  await until(() => checks(reviewed) === 3, "/objective/resume resumes the office");
  assert.equal((await board()).halt, undefined);
  assert.equal(begun((await tasks()).Later), 0);
  await call("POST", `${api}/objective/cancel`);
  send({ type: "interrupt", id: pm.id });
  await calm("after the reviews");

  // stop all during a meeting that is closing: no summary
  send({ type: "meeting_close" });
  delete seen.meeting;
  send({ type: "meeting_start", topic: "Halt", ids: [ana.id, bia.id], interrupt: true });
  await until(() => seen.meeting?.meeting?.participants.every((p) => p.joined), "nobody joined");
  send({ type: "meeting_say", text: "stay: fake:wait" });
  await until(() => said("stay: fake:wait") === 2, "the question did not arrive");
  send({ type: "meeting_end", summary: true });
  await until(() => seen.meeting.meeting.closing, "not closing");
  await timedStop();
  await until(() => seen.meeting.meeting.endedAt && !seen.meeting.meeting.summarizing, "the meeting did not end");
  assert.equal(seen.meeting.meeting.summary, undefined);
  await calm("meeting stopped");
  await still("stopped meeting");
  await call("POST", `${api}/resume`);

  // handed back by the boss: the given-up task begins again, and its returns are counted from zero
  await run("Again", [item("Again", bia, [], "fake:done", "fake:return"), item("Rest", ana, [1], "fake:done")]);
  await becomes("Again", "blocked");
  const again = (await tasks()).Again;
  assert.equal(begun(again), 2);
  await calm("given up");
  await call("PUT", `${api}/board/tasks/${again.id}`, { status: "todo" });
  await until(async () => begun(again) === 4 && (await tasks()).Again.status === "blocked", "it did not begin again with two new chances");

  // ---- halted: messages between colleagues, a discovery round, and the daily cap ----
  const tool = (name, args) => `fake:tool=${Buffer.from(JSON.stringify({ name, args })).toString("base64")}`;
  const answers = (name) => log().filter((e) => e.event === "tool" && e.name === name);
  const mail = async (from, note) => {
    const n = answers("message_colleague").length;
    send({ type: "send", id: from.id, text: tool("message_colleague", { to: ana.name, message: note }) });
    await until(() => answers("message_colleague").length > n, `no answer to ${note}`);
    return answers("message_colleague").at(-1);
  };
  await calm("before the messages");
  await call("POST", `${api}/pause`);
  assert.equal((await mail(pm, "ceo-paused")).ok, true, "paused, the project manager may still write");
  await until(() => said("ceo-paused") === 1, "the message did not arrive"); // (the directive carries it encoded)
  await calm("paused mail");
  await timedStop();
  for (const [from, note] of [[pm, "ceo-stopped"], [bia, "peer-stopped"]]) {
    const r = await mail(from, note);
    assert.equal(r.ok, false);
    assert.match(r.text, /nothing was delivered/);
    assert.equal(said(note), 0, "it reached a model");
    await calm(note);
  }
  await call("POST", `${api}/resume`);
  await calm("mail resumed");

  // stop all with a discovery round whose call is still queued: the round is over
  await call("POST", `${api}/objective/cancel`).catch(() => {}); // (refused when it is already over)
  await calm("before the round");
  for (const k of (await board()).tasks) await call("PUT", `${api}/board/tasks/${k.id}`, { status: "done" });
  await calm("board closed");
  send({ type: "send", id: pm.id, text: "hold: fake:wait" });
  await until(() => said("hold: fake:wait") === 1, "the manager is not busy");
  await call("POST", `${api}/board/discover`);
  assert.equal((await board()).cycle.phase, "discovering");
  await timedStop();
  assert.equal((await board()).cycle.phase, "idle");
  await call("POST", `${api}/resume`);
  await calm("round stopped");

  // pause, restart, cap reached, resume: nothing begins until the cap allows it
  await call("PUT", `${api}/board/mode`, { mode: "auto" });
  await calm("auto");
  const dear = await add("Dear", ana, "fake:wait");
  await sleep(500);
  if ((await tasks()).Dear.status === "todo") await start(dear);
  await until(() => begun(dear) === 1, "Dear did not begin");
  await call("POST", `${api}/pause`);
  await restart();
  await call("PUT", `${api}/costs/cap`, { daily: 0.01 });
  await call("POST", `${api}/resume`);
  await sleep(1200);
  assert.deepEqual([(await tasks()).Dear.status, begun(dear)], ["todo", 1], "began past the cap");
  await restart();
  await sleep(1200);
  assert.equal(begun(dear), 1, "a restart began it past the cap");
  await call("PUT", `${api}/costs/cap`, { daily: 0 });
  await until(() => begun(dear) === 2, "it did not begin once the cap allowed it");
  await timedStop();
  await call("PUT", `${api}/board/mode`, { mode: "manual" });
  await call("POST", `${api}/resume`);
  await calm("after the cap");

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
