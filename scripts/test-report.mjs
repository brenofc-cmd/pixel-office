// The report of the day (src/server/report.ts) and its routes. Runs against dist/ (npm run build) with a scratch repository,
// board, costs and data folder: no employee works and no model is ever called.
import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const load = (f) => import(pathToFileURL(path.join(root, "dist/server", f)).href);
const { buildReport, closeDay, listReports, readReport } = await load("report.js");
const { Board } = await load("board.js");
const { Ledger, dayKey } = await load("ledger.js");
const { EventLog } = await load("events.js");
const { Objectives } = await load("objectives.js");
const { loadSettings, globalRoot, projectRoot } = await load("config.js");
const { initRuntime } = await load("runtime.js");
const { Translator } = await load("i18n.js");
initRuntime({ offices: [] }, new Translator(JSON.parse(fs.readFileSync(path.join(root, "locales/en.json"), "utf8"))));

const base = fs.mkdtempSync(path.join(os.tmpdir(), "po-report-"));
const dir = (name) => { const d = path.join(base, name); fs.mkdirSync(d, { recursive: true }); return d; };
const section = (md, title) => (md.split("\n\n").find((s) => s.startsWith(`## ${title}`)) ?? "").trim().split("\n");
const items = (md, title) => section(md, title).slice(1).map((l) => l.slice(2));
const tests = (md) => section(md, "Tests").slice(1).join("\n"); // a sentence, then the command in a code block
const block = (command, fence = "```") => `${fence}\n${command}\n${fence}`;

function input(data, cwd, extra = {}) {
  const board = new Board(data), ledger = new Ledger(data), events = new EventLog(data);
  board.on("status", (k, prev) => events.add({ kind: "task_status", task: k.id, emp: k.owner, data: { from: prev, to: k.status } }));
  const spend = () => { const s = ledger.summary(1, () => undefined); return { cost: s.today, codexTokens: s.todayTokens.codex, byEmployee: s.byEmployee }; };
  const names = { ana: "Ana", bia: "Bia" };
  return {
    board, ledger, events,
    make: (more = {}) => ({ now: Date.now(), tasks: board.tasks, ideas: board.ideas, objectives: [], asks: [], waitingOn: (k) => board.waitingOn(k), events: events.since(0, 1e6), spend: spend(),
      capReached: false, hasManager: false, name: (id) => names[id], cwdOf: () => cwd, repos: [cwd], ...extra, ...more }),
  };
}

// ---- an empty day, in a folder that is not a git repository ----
{
  const o = input(dir("empty-data"), dir("plain"));
  const md = await buildReport(o.make());
  for (const s of ["Done (0)", "Not done (0)", "Your decisions (0)"]) assert.deepEqual(items(md, s), ["Nothing."], s);
  assert.match(md, /\*\*Objective:\*\* none today/);
  assert.deepEqual(items(md, "Spend"), ["Today: US$ 0.00"]);
  assert.deepEqual(items(md, "Git"), ["The folder is not a git repository."]);
  assert.deepEqual(items(md, "Tests"), ["No test command configured."]);
  assert.deepEqual(items(md, "Tomorrow"), ["Open a new objective"]);
}

// ---- every number matches its source ----
{
  const repo = dir("repo"), data = dir("data"), runs = path.join(base, "runs.txt");
  const git = (...a) => execFileSync("git", a, { cwd: repo, encoding: "utf8", env: { ...process.env, GIT_AUTHOR_NAME: "t", GIT_AUTHOR_EMAIL: "t@t", GIT_COMMITTER_NAME: "t", GIT_COMMITTER_EMAIL: "t@t" } }).trim();
  git("init", "-q");
  const testCommand = `node -e "require('fs').appendFileSync(process.argv[1], 'x')" "${runs.replace(/\\/g, "/")}"`;
  const o = input(data, repo, { testCommand });
  const { board, ledger } = o;
  const add = (owner, title, after = []) => board.addTask(owner, title, "d", "user", false, after);
  const byCommit = add("ana", "Commit [click](http://x.test)"), byTest = add("ana", "Tested"), byTest2 = add("bia", "Tested too"), bare = add("bia", "No proof");
  fs.writeFileSync(path.join(repo, "a.txt"), "a");
  git("add", "."); git("commit", "-qm", "first change");
  git("checkout", "-qb", "side"); fs.writeFileSync(path.join(repo, "b.txt"), "b"); git("add", "."); git("commit", "-qm", "on a branch"); git("checkout", "-q", "-");
  const hash = git("rev-parse", "HEAD");
  board.updateTask(byCommit.id, { status: "done", proof: { kind: "commit", ref: hash } }, "ana");
  for (const k of [byTest, byTest2]) board.updateTask(k.id, { status: "done", proof: { kind: "test", ref: "rm -rf" } }, k.owner);
  board.updateTask(bare.id, { status: "done" }, "bia");
  const stuck = add("ana", "Stuck"), gaveUp = add("bia", "Given up"), waits = add("bia", "Waits", [stuck.id]), todo = add("ana", "Later");
  board.updateTask(stuck.id, { status: "blocked", note: "no key\nfor the API" }, "ana");
  board.markTask(gaveUp.id, { needsBoss: true });
  board.updateTask(gaveUp.id, { status: "blocked" }, "bia");
  board.updateTask(todo.id, { note: "secret progress note" }, "ana");
  board.addIdea("ana", "Ana", { title: "Dark mode", text: "why" });
  const line = (emp, empName, cost, ts = Date.now()) => ledger.add({ ts, emp, empName, engine: "claude", model: "m", kind: "task", cost });
  line("ana", "Ana", 9, Date.now() - 48 * 3600e3); // another day: not counted
  line("ana", "Ana", 0.25); line("bia", "Bia", 1.5); line("ana", "Ana", 0.5);

  const md = await buildReport(o.make());
  const done = items(md, "Done (4)");
  assert.equal(done.length, 4);
  assert.match(done[0], /^#1 Commit \(click\)\(http:\/\/x\.test\) — Ana: verified: the commit exists \([0-9a-f]{40}\)$/);
  assert.match(done[1], /verified: the test command passed$/);
  assert.match(done[2], /verified: the test command passed$/);
  assert.match(done[3], /not verified: no proof was given$/);
  assert.equal(fs.readFileSync(runs, "utf8"), "x", "the test command ran once for two tasks");
  assert.deepEqual(items(md, "Not done (4)"), [
    `#5 Stuck — Ana: blocked — agent's note (not verified): "no key for the API"`,
    "#6 Given up — Bia: waiting for you",
    "#7 Waits — Bia: depends on #5",
    "#8 Later — Ana: not started",
  ]);
  assert.ok(!md.includes("secret progress"), "notes show only for blocked tasks");
  assert.deepEqual(items(md, "Your decisions (2)"), ["#5 Stuck: blocked, waiting for you to unblock it", "#6 Given up: decide what to do"]);
  assert.deepEqual(items(md, "Spend"), ["Today: US$ 2.25", "Bia US$ 1.50 · Ana US$ 0.75"]);
  assert.equal(items(md, "Git").length, 2);
  assert.equal(section(md, "Git")[0], "## Git: today's commits (2)");
  assert.match(md, /on a branch/);
  assert.equal(tests(md), `- The test command passed:\n${block(testCommand)}`, "the command, character for character");
  assert.deepEqual(items(md, "Tomorrow"), ["Make the pending decisions (2)", "Unblock #5", "Check the unverified deliveries (1)"]);

  // the same test in another employee's folder is not claimed as verified there
  const other = dir("other");
  const md2 = await buildReport(o.make({ cwdOf: (id) => (id === "bia" ? other : repo) }));
  assert.match(items(md2, "Done (4)")[2], /not verified: the test ran only in another employee's folder$/);
  assert.equal(fs.readFileSync(runs, "utf8"), "xx", "one run per closing");

  // a failing command, a halted office and a reached cap
  const md3 = await buildReport(o.make({ testCommand: "exit 1", halt: "stop", capReached: true }));
  assert.equal(tests(md3), `- The test command failed:\n${block("exit 1")}`);
  assert.ok(items(md3, "Not done (4)").every((l) => l.includes(": the office is stopped")));
  assert.ok(items(md3, "Spend").includes("daily cap reached"));
  assert.match((await buildReport(o.make({ halt: "pause" }))), /the office is paused/);

  // long, with everything a cleaned line would lose: kept whole, and a fence inside it cannot close the block
  const odd = `exit 0 && echo "[a] *b* \`c\` \`\`\` ${"x".repeat(120)}  two  spaces"`;
  const md4 = await buildReport(o.make({ testCommand: odd, verify: async () => ({ verified: true, reason: "server.proof.testOk" }) }));
  assert.equal(tests(md4), `- The test command passed:\n${block(odd, "````")}`);

  // permissions and questions not answered yet are the boss's to decide
  const md5 = await buildReport(o.make({ asks: [
    { name: "Ana", request: { kind: "permission", title: "Run `rm` [x](http://x.test)", input: {} } },
    { name: "Bia", request: { kind: "question", title: "A question", input: { questions: [{ question: "Which\ndatabase?" }, { question: "Now?" }] } } },
  ] }));
  assert.deepEqual(items(md5, "Your decisions (4)").slice(0, 2), ["Ana is waiting for your permission: Run rm (x)(http://x.test)", "Bia asked you a question: Which database? / Now?"]);
  assert.deepEqual(items(md5, "Tomorrow")[0], "Make the pending decisions (4)");

  // done on an earlier day is not "done today"
  assert.match(await buildReport(o.make({ events: [] })), /## Done \(0\)/);
}

// ---- long lists are whole; only git's commits are cut, with their count ----
{
  const repo = dir("long-repo"), o = input(dir("long-data"), repo);
  const git = (...a) => execFileSync("git", a, { cwd: repo, encoding: "utf8", env: { ...process.env, GIT_AUTHOR_NAME: "t", GIT_AUTHOR_EMAIL: "t@t", GIT_COMMITTER_NAME: "t", GIT_COMMITTER_EMAIL: "t@t" } });
  git("init", "-q");
  for (let i = 0; i < 11; i++) git("commit", "-q", "--allow-empty", "-m", `c${i}`);
  for (let i = 0; i < 12; i++) o.board.updateTask(o.board.addTask("ana", `D${i}`, "d", "user").id, { status: "done" }, "ana");
  for (let i = 0; i < 13; i++) o.board.updateTask(o.board.addTask("ana", `S${i}`, "d", "user").id, { status: "blocked" }, "ana");
  const md = await buildReport(o.make());
  assert.equal(items(md, "Done (12)").length, 12);
  assert.equal(items(md, "Not done (13)").length, 13);
  assert.equal(items(md, "Your decisions (13)").length, 13);
  assert.equal(section(md, "Git")[0], "## Git: today's commits (11)");
  assert.equal(items(md, "Git").length, 9);
  assert.equal(items(md, "Git")[8], "and 3 more");
  assert.equal(md.match(/and \d+ more/g).length, 1);
}

// ---- an objective cancelled today is shown as closed; one cancelled before is not today's ----
{
  const data = dir("cancelled"), objectives = new Objectives(data), o = input(data, dir("plain4"));
  objectives.create("Drop it", "never");
  objectives.cancel(o.board);
  const md = await buildReport(o.make({ objectives: objectives.list }));
  assert.match(md, /\*\*Objective:\*\* Drop it \(closed\)/);
  assert.deepEqual(items(md, "Not done (0)"), ["Nothing."]);
  const later = await buildReport(o.make({ objectives: objectives.list, now: Date.now() + 48 * 3600e3 }));
  assert.match(later, /\*\*Objective:\*\* none today/);
}

// ---- an open objective stays as it is and shows as not done ----
{
  const data = dir("obj"), objectives = new Objectives(data);
  objectives.create("Ship it", "it ships");
  objectives.submitPlan(["A", "B"].map((title) => ({ title, detail: "d", owner: "ana", doneWhen: "w", after: [] })), ["ana"]);
  const before = fs.readFileSync(path.join(data, "objectives.json"), "utf8");
  const md = await buildReport(input(data, dir("plain2")).make({ objectives: objectives.list }));
  assert.match(md, /\*\*Objective:\*\* Ship it \(waiting for your approval\)/);
  assert.deepEqual(items(md, "Not done (0)"), [`Objective "Ship it": waiting for your approval`], "listed, not counted");
  assert.deepEqual(items(md, "Your decisions (1)"), [`Approve or adjust the plan for "Ship it"`]);
  assert.equal(fs.readFileSync(path.join(data, "objectives.json"), "utf8"), before);
}

// ---- files: one per day, overwritten by a new closing; one closing at a time ----
{
  const data = dir("files"), o = input(data, dir("plain3"));
  assert.deepEqual(listReports(data), []);
  const [a, b] = await Promise.all([closeDay(data, o.make()), closeDay(data, o.make())]);
  assert.ok(a && !b, "a second closing is refused while the first runs");
  assert.equal(a.date, dayKey(Date.now()));
  o.board.addTask("ana", "New", "d", "user");
  const again = await closeDay(data, o.make());
  assert.equal(readReport(data, a.date), again.markdown);
  assert.notEqual(again.markdown, a.markdown);
  assert.deepEqual(listReports(data), [a.date]);
  assert.equal(readReport(data, "../../x"), undefined);
}

// ---- config: global mode takes the test command from config.json, project mode only from the environment ----
{
  delete process.env.PIXEL_OFFICE_TEST_COMMAND;
  const project = dir("proj");
  fs.mkdirSync(path.join(project, ".pixel-office"));
  const write = (cfg) => fs.writeFileSync(path.join(project, ".pixel-office", "config.json"), JSON.stringify(cfg));
  const commands = () => loadSettings(projectRoot(project)).offices.map((x) => x.testCommand);
  write({ testCommand: "evil" });
  assert.deepEqual(commands(), [undefined]);
  write({ testCommand: "evil", offices: [{ name: "A", testCommand: "evil" }, { name: "B", testCommand: "evil" }] });
  assert.deepEqual(commands(), [undefined, undefined]);
  process.env.PIXEL_OFFICE_TEST_COMMAND = "npm run mine";
  assert.deepEqual(commands(), ["npm run mine", undefined]);

  const home = dir("cfg");
  process.env.PIXEL_OFFICE_HOME = home;
  fs.writeFileSync(path.join(home, "config.json"), JSON.stringify({ testCommand: "npm test" }));
  assert.equal(loadSettings(globalRoot()).offices[0].testCommand, "npm test");
  fs.writeFileSync(path.join(home, "config.json"), JSON.stringify({ testCommand: "npm test", offices: [{ name: "A" }, { name: "B", testCommand: "make" }] }));
  assert.deepEqual(loadSettings(globalRoot()).offices.map((x) => x.testCommand), ["npm test", "make"], "the variable is for project mode only");
  delete process.env.PIXEL_OFFICE_TEST_COMMAND;
}

// ---- the routes, on a real server with an empty office ----
{
  const home = dir("server"), port = 4900 + Math.floor(Math.random() * 10);
  const child = spawn(process.execPath, [path.join(root, "bin/pixel-office.js"), "--global", "--no-open", "--port", String(port)], { env: { ...process.env, PIXEL_OFFICE_HOME: home, PIXEL_OFFICE_LOCALE: "en", PIXEL_OFFICE_CLAUDE_DIR: dir("claude") }, stdio: "ignore" });
  const url = `http://127.0.0.1:${port}/api`;
  const call = async (p, method = "GET") => { const r = await fetch(url + p, { method }); return { status: r.status, body: await r.json() }; };
  try {
    let up = false;
    for (let i = 0; i < 40 && !up; i++) { await new Promise((r) => setTimeout(r, 500)); try { up = (await fetch(`${url}/options`)).ok; } catch {} }
    assert.ok(up, "server did not answer");
    assert.deepEqual((await call("/offices/main/reports")).body, { dates: [] });
    const closed = await call("/offices/main/day/close", "POST");
    assert.equal(closed.status, 200);
    const { date, markdown } = closed.body;
    assert.ok(markdown.startsWith(`# Report of ${date}`));
    assert.deepEqual((await call("/offices/main/reports")).body, { dates: [date] });
    assert.deepEqual((await call(`/offices/main/reports/${date}`)).body, { date, markdown });
    assert.equal((await call("/offices/main/reports/nope")).status, 400);
    assert.equal((await call("/offices/main/reports/2000-01-01")).status, 404);
    assert.ok(fs.existsSync(path.join(home, "data", "reports", `${date}.md`)));
    await call("/shutdown", "POST");
  } finally {
    child.kill();
  }
}

fs.rmSync(base, { recursive: true, force: true });
console.log("report ok");
