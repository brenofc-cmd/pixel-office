// The objective of the day (src/server/objectives.ts) and the office tools around it. Runs against dist/ (npm run build),
// in a scratch folder, with fake employees: no model is ever called.
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const load = (f) => import(pathToFileURL(path.join(root, "dist/server", f)).href);
const { Objectives, ObjectiveError, checkPlan } = await load("objectives.js");
const { Board } = await load("board.js");
const { initRuntime, t } = await load("runtime.js");
const { Translator } = await load("i18n.js");
const { officeToolDefs, OFFICE_TOOLS } = await load("office-tools.js");
initRuntime({ offices: [] }, new Translator(JSON.parse(fs.readFileSync(path.join(root, "locales/en.json"), "utf8"))));

const base = fs.mkdtempSync(path.join(os.tmpdir(), "po-objectives-"));
let dirs = 0;
const folder = () => { const d = path.join(base, String(++dirs)); fs.mkdirSync(d); return d; };
const refused = (code, fn) => assert.throws(fn, (e) => e instanceof ObjectiveError && e.code === code, `expected refusal "${code}"`);
const item = (title, owner, after = [], extra = {}) => ({ title, detail: `do ${title}`, owner, doneWhen: `${title} works`, after, ...extra });
const OWNERS = ["ana", "bia", "caio"];
const abc = () => [item("A", "ana"), item("B", "bia", [1]), item("C", "caio", [2])];

// An office without the server: the same reactions index.ts has to a task changing state.
function office(dir = folder()) {
  const board = new Board(dir), objectives = new Objectives(dir);
  const o = { dir, board, objectives, launched: [], cap: false };
  o.run = () => objectives.run(board,
    (k) => !o.cap && !board.tasks.some((x) => x.owner === k.owner && x.status === "doing"),
    (k) => { o.launched.push(k.title); board.updateTask(k.id, { status: "doing" }, "user"); });
  board.on("status", (k) => { if (k.objectiveId !== undefined) { objectives.settle(board); o.run(); } });
  o.task = (title) => board.tasks.find((k) => k.title === title);
  o.done = (title) => board.updateTask(o.task(title).id, { status: "done" }, o.task(title).owner);
  o.approve = () => { objectives.approve(board, OWNERS, "pm", "Done when"); o.run(); };
  o.planned = (items = abc()) => { objectives.create("Ship it", "it ships"); objectives.submitPlan(items, OWNERS); return o; };
  return o;
}

// ---- 002: a board from before objectives opens unchanged ----
{
  const dir = folder();
  const task = { id: 3, title: "old", detail: "d", owner: "ana", status: "todo", createdBy: "user", created: 1, updated: 1, notes: [] };
  const note = { id: 2, by: "user", byName: "Boss", title: "n", text: "x", tags: [], ts: 1 };
  const idea = { id: 4, by: "ana", byName: "Ana", title: "i", text: "y", tags: [], status: "new", ts: 1 };
  fs.writeFileSync(path.join(dir, "board.json"), JSON.stringify({ nextTask: 4, nextNote: 3, nextIdea: 5, tasks: [task], notes: [note], ideas: [idea] }));
  assert.deepEqual(new Board(dir).state(), { tasks: [task], notes: [note], ideas: [idea] });
  assert.equal(new Objectives(dir).current(), null);
}

// ---- 002: title, one open objective, status transitions, persistence ----
{
  const dir = folder(), s = new Objectives(dir);
  refused("titleRequired", () => s.create("   ", "x"));
  const x = s.create("First", "done");
  assert.equal(x.status, "rascunho");
  assert.deepEqual(x.plan, []);
  refused("alreadyOpen", () => s.create("Second", ""));
  refused("wrongStatus", () => s.move(x, "em_andamento"));
  refused("wrongStatus", () => s.move(x, "concluido"));
  assert.deepEqual(new Objectives(dir).list, s.list, "the same after reopening");
  s.move(x, "encerrado");
  refused("wrongStatus", () => s.move(x, "rascunho"));
  assert.equal(s.create("Second", "").id, x.id + 1);
}

// ---- 002: a corrupt file does not take the server down ----
{
  const dir = folder(), file = path.join(dir, "objectives.json");
  fs.writeFileSync(file, "{ not json");
  const s = new Objectives(dir);
  assert.equal(s.current(), null);
  assert.ok(fs.readdirSync(dir).some((f) => f.startsWith("objectives.json.corrupt-")), "the broken file is kept aside");
  s.create("A", "");
  s.adjust("again"); // a second save leaves a .bak
  fs.writeFileSync(file, "garbage");
  assert.equal(new Objectives(dir).open?.title, "A", "restored from the backup");
}

// ---- 003: plan validation ----
{
  const o = office();
  o.objectives.create("Ship it", "it ships");
  const bad = (code, items) => { refused(code, () => o.objectives.submitPlan(items, OWNERS)); assert.equal(o.objectives.open.status, "rascunho"); };
  bad("planSize", [item("A", "ana")]);
  bad("planSize", Array.from({ length: 7 }, (_, i) => item(`T${i}`, "ana")));
  bad("planOwner", [item("A", "ana"), item("B", "nobody")]);
  bad("planDoneWhen", [item("A", "ana"), item("B", "bia", [], { doneWhen: "  " })]);
  bad("planTitle", [item("A", "ana"), item(" ", "bia")]);
  bad("planDep", [item("A", "ana"), item("B", "bia", [3])]);
  bad("planDep", [item("A", "ana", [1]), item("B", "bia")]);
  bad("planCycle", [item("A", "ana", [2]), item("B", "bia", [1])]);
  assert.deepEqual(checkPlan([item("A", "ana", [2]), item("B", "bia")], OWNERS), [2, 1]);
  o.objectives.submitPlan(abc(), OWNERS);
  assert.equal(o.objectives.open.status, "aguardando_aprovacao");
  assert.deepEqual(o.board.tasks, [], "a plan puts nothing on the board");
  o.run();
  assert.deepEqual(o.launched, []);
  refused("noPlanWanted", () => o.objectives.submitPlan(abc(), OWNERS));
}

// ---- 004: a change of the plan goes back to draft ----
{
  const o = office().planned();
  refused("feedbackRequired", () => o.objectives.adjust("  "));
  assert.equal(o.objectives.adjust("smaller").status, "rascunho");
  assert.equal(o.objectives.open.feedback, "smaller");
  assert.equal(o.objectives.adjust("").status, "rascunho", "a draft can just be asked for again");
  refused("nothingToApprove", () => o.approve());
}

// ---- 004: A, then B, then C; approving twice does not duplicate ----
{
  const o = office().planned([item("C", "caio", [2]), item("A", "ana"), item("B", "bia", [2])].map((x) => (x.title === "C" ? { ...x, after: [3] } : x)));
  o.approve();
  assert.equal(o.board.tasks.length, 3);
  const id = o.objectives.open.id;
  assert.ok(o.board.tasks.every((k) => k.objectiveId === id && k.doneWhen && k.detail.includes("Done when: ")));
  assert.deepEqual([o.task("B").after, o.task("C").after], [[o.task("A").id], [o.task("B").id]]);
  assert.deepEqual(o.launched, ["A"]);
  refused("nothingToApprove", () => o.approve());
  assert.equal(o.board.tasks.length, 3);
  o.done("A");
  assert.deepEqual(o.launched, ["A", "B"]);
  o.done("B");
  assert.deepEqual(o.launched, ["A", "B", "C"]);
  o.done("C");
  assert.equal(o.objectives.current().status, "concluido");
  assert.equal(o.objectives.open, undefined);
}

// ---- 004: a busy owner takes one task at a time; an owner who left refuses the approval ----
{
  const o = office().planned([item("A", "ana"), item("B", "ana")]);
  o.approve();
  assert.deepEqual(o.launched, ["A"]);
  o.done("A");
  assert.deepEqual(o.launched, ["A", "B"]);
  const p = office().planned();
  refused("planOwner", () => p.objectives.approve(p.board, ["ana", "bia"], "pm", "Done when"));
  assert.equal(p.objectives.open.status, "aguardando_aprovacao");
  assert.deepEqual(p.board.tasks, []);
}

// ---- 004: past the cap nothing new begins; it goes on when the cap is raised ----
{
  const o = office().planned();
  o.cap = true;
  o.approve();
  assert.deepEqual(o.launched, []);
  o.cap = false;
  o.run();
  assert.deepEqual(o.launched, ["A"]);
  o.cap = true;
  o.done("A");
  assert.deepEqual(o.launched, ["A"]);
  o.cap = false;
  o.run();
  assert.deepEqual(o.launched, ["A", "B"]);
}

// ---- 004: cancel before and after approval ----
{
  const o = office().planned();
  o.objectives.cancel(o.board);
  o.run();
  assert.deepEqual(o.board.tasks, []);
  assert.equal(o.objectives.current(), null);
  refused("wrongStatus", () => o.objectives.cancel(o.board));

  const p = office().planned();
  p.approve();
  p.objectives.cancel(p.board);
  assert.ok(p.board.tasks.every((k) => !k.autoStart));
  p.done("A");
  assert.deepEqual(p.launched, ["A"], "nothing else begins by itself");
}

// ---- 004: a removed approval holds a task; deleting every task closes the objective ----
{
  const o = office().planned([item("A", "ana"), item("B", "bia")]);
  o.cap = true;
  o.approve();
  o.board.markTask(o.task("B").id, { autoStart: null });
  o.cap = false;
  o.run();
  assert.deepEqual(o.launched, ["A"]);
  for (const k of [...o.board.tasks]) o.board.deleteTask(k.id);
  o.objectives.settle(o.board);
  assert.equal(o.objectives.open, undefined);
  assert.equal(o.objectives.list.at(-1).status, "encerrado");
}

// ---- 004: a restart keeps a waiting plan, and pauses a running objective until the boss resumes ----
{
  const waiting = office().planned();
  const again = office(waiting.dir);
  assert.equal(again.objectives.open.status, "aguardando_aprovacao");
  assert.equal(again.objectives.open.plan.length, 3);
  again.approve();
  assert.deepEqual(again.launched, ["A"]);

  const r = office(again.dir);
  r.objectives.pauseAtStart(r.board, "restarted");
  r.run();
  assert.equal(r.objectives.open.status, "pausado");
  assert.equal(r.task("A").status, "todo");
  assert.equal(r.task("A").notes.at(-1).text, "restarted");
  assert.deepEqual(r.launched, []);
  r.objectives.resume(r.board);
  r.run();
  assert.equal(r.objectives.open.status, "em_andamento");
  assert.deepEqual(r.launched, ["A"]);
  refused("wrongStatus", () => r.objectives.resume(r.board));
}

// ---- 003: submit_plan, and the manager puts nothing in motion meanwhile ----
{
  const o = office(), sent = [], started = [];
  const emp = (id, name, manager = false) => ({ cfg: { id, name, role: "dev", manager }, status: "idle", note() {}, sendFromColleague: (_from, text) => { sent.push(text); return Promise.resolve(""); } });
  const pm = emp("pm", "Pat", true), ana = emp("ana", "Ana"), bia = emp("bia", "Bia");
  const colleagues = {
    list: () => [pm, ana, bia], board: () => o.board, launch: (k) => { started.push(k.id); return "started"; },
    planBlock: () => (o.objectives.planning ? t("server.objective.planFirst") : undefined),
    submitPlan: (items) => { o.objectives.submitPlan(items, ["ana", "bia"]); },
    discoveryBlock: () => undefined, autoMoveBlock: () => undefined, countDiscovery() {}, capBlock: () => undefined,
  };
  const use = (who, name, args) => officeToolDefs(who, colleagues).find((d) => d.name === name).handler(args, {});
  const fails = async (who, name, args, message) => { const r = await use(who, name, args); assert.equal(r.isError, true, name); if (message) assert.equal(r.content[0].text, message, name); };
  const tasks = [{ title: "A", detail: "d", owner: "Ana", done_when: "ok" }, { title: "B", detail: "d", owner: "bia", done_when: "ok", after: [1] }];
  assert.ok(OFFICE_TOOLS.includes("mcp__office__submit_plan"));

  o.objectives.create("Ship it", "it ships");
  await fails(ana, "submit_plan", { tasks }, t("server.board.managerOnly"));
  await fails(pm, "submit_plan", { tasks: tasks.slice(0, 1) }, t("server.objective.planSize", { min: 2, max: 6, n: 1 }));

  const existing = o.board.addTask("ana", "older", "d", "user");
  const idea = o.board.addIdea("ana", "Ana", { title: "An idea", text: "why" });
  const blocked = async () => {
    const no = t("server.objective.planFirst");
    await fails(pm, "assign_task", { to: "Ana", title: "x", detail: "d", start_now: true }, no);
    await fails(pm, "start_task", { ids: [existing.id] }, no);
    await fails(pm, "promote_idea", { id: idea.id, to: "Ana", start_now: true }, no);
    await fails(pm, "message_colleague", { to: "Ana", message: "start now" }, no);
    assert.equal(o.board.tasks.length, 1);
    assert.deepEqual([started, sent], [[], []]);
  };
  await blocked(); // while planning
  const ok = await use(pm, "submit_plan", { tasks });
  assert.equal(ok.isError, undefined);
  assert.deepEqual(o.objectives.open.plan.map((p) => [p.owner, p.after]), [["ana", []], ["bia", [1]]], "names become ids");
  await blocked(); // while waiting for approval
  assert.equal((await use(ana, "message_colleague", { to: "Bia", message: "hi" })).isError, undefined, "others are not held");
  o.objectives.cancel(o.board);
  assert.equal((await use(pm, "start_task", { ids: [existing.id] })).isError, undefined);
  assert.deepEqual(started, [existing.id]);
}

fs.rmSync(base, { recursive: true, force: true });
console.log("objectives ok");
