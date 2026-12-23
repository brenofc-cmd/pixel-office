// Screen test in a real headless browser. Runs against dist/ (npm run build), with a scratch office and made-up data.
// No model is ever called: the only request that would start work (approve) is answered here and never reaches the server.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import fs from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { findBrowser, launch } from "./lib/browser.mjs";

if (!findBrowser()) {
  console.log("test-ui: SKIPPED, no Chrome or Edge found (PIXEL_OFFICE_BROWSER can point to one)");
  process.exit(0);
}

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const home = fs.mkdtempSync(path.join(os.tmpdir(), "po-ui-"));
const write = (file, text) => { const f = path.join(home, file); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, text); };

const items = ["One", "Two", "Three", "Four"].map((title, i) => ({ title, detail: `Made-up step ${title}`, owner: "ana", doneWhen: `${title} is there`, after: i ? [i] : [] }));
const objective = { id: 1, date: "2026-01-01", title: "Made-up objective", doneWhen: "never runs", status: "aguardando_aprovacao", plan: items, created: 1, updated: 1 };
write("config.json", JSON.stringify({ locale: "en", cwd: home, syncClaudeAgents: false }));
write("employees/pm/agent.md", "---\nname: Pm\nrole: Project manager\nmanager: true\n---\nTest only.\n");
write("employees/ana/agent.md", "---\nname: Ana\nrole: Developer\n---\nTest only.\n");
write("data/objectives.json", JSON.stringify({ next: 2, list: [objective] }));

const port = await new Promise((res) => { const s = net.createServer(); s.listen(Number(process.env.TEST_PORT) || 0, "127.0.0.1", () => { const { port } = s.address(); s.close(() => res(port)); }); });
const base = `http://127.0.0.1:${port}`;
const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^(CLAUDE|ANTHROPIC|PIXEL_OFFICE)/.test(k)));
// (a dead address and a false key, should anything ever try)
// the agents "outside the office": a fake `claude agents --json` printing a file this test rewrites, and an empty Claude folder
write("fake-claude.mjs", `import fs from "node:fs"; process.stdout.write(fs.readFileSync(${JSON.stringify(path.join(home, "agents.json"))}, "utf8"));`);
write("agents.json", "[]");
Object.assign(env, { PIXEL_OFFICE_CLAUDE_BIN: path.join(home, "fake-claude.mjs"), PIXEL_OFFICE_CLAUDE_DIR: path.join(home, "claude") });
Object.assign(env, { PIXEL_OFFICE_HOME: home, PIXEL_OFFICE_MODE: "global", PIXEL_OFFICE_SAMPLES: "0", PIXEL_OFFICE_SICKNESS: "0", HOST: "127.0.0.1", PORT: String(port), ANTHROPIC_BASE_URL: "http://127.0.0.1:9", ANTHROPIC_API_KEY: "invalid-no-spend" });

let server, b, log = "";
try {
  server = spawn(process.execPath, [path.join(root, "dist/server/index.js")], { env, cwd: home, stdio: ["ignore", "pipe", "pipe"] });
  for (const s of [server.stdout, server.stderr]) s.on("data", (d) => { log += d; });
  let up = false;
  for (let i = 0; i < 60 && !up && server.exitCode === null; i++) { await sleep(250); up = await fetch(`${base}/api/options`).then((r) => r.ok, () => false); }
  assert.ok(up, `the server did not start:\n${log}`);
  b = await launch();

  // ---- 011: a double click on Approve leaves "Open the day" open ----
  let approvals = 0;
  b.on("Fetch.requestPaused", ({ requestId }) => {
    approvals++;
    const body = Buffer.from(JSON.stringify({ objective: { ...objective, status: "em_andamento", updated: Date.now() } })).toString("base64");
    b.send("Fetch.fulfillRequest", { requestId, responseCode: 200, responseHeaders: [{ name: "content-type", value: "application/json" }], body }).catch(() => {});
  });
  await b.send("Fetch.enable", { patterns: [{ urlPattern: "*/objective/approve" }] });
  await b.goto(base);
  const isOpen = (id) => b.eval(`!document.getElementById("${id}").hidden`);
  await b.click("#btnObjective");
  const approve = await b.click('#objectiveBody [data-act="approve"]');
  // wait until the smaller card has left that spot to the backdrop, then finish the double click there
  await b.waitFor(`document.elementFromPoint(${approve.x}, ${approve.y})?.id === "objectiveModal"`, 10);
  await b.clickAt(approve, 2);
  await sleep(300);
  assert.ok(await isOpen("objectiveModal"), "the second click of a double click closed the window");
  assert.equal(approvals, 1, "approve is sent once");

  // ---- a single click on the backdrop still closes a window ----
  await b.clickAt({ x: 8, y: 400 });
  assert.ok(!(await isOpen("objectiveModal")), "a click on the backdrop closes the window");
  // ---- 024: whatever hides in a command is written out, and said ----
  const shown = (command) => b.eval(`(() => { const d = askDetail({ requestId: "t", toolName: "Bash", input: { command: ${JSON.stringify(command)} } }, "test"); return { text: d.querySelector(".ask-code").textContent, warned: !!d.querySelector(".ask-warn") }; })()`);
  const ch = String.fromCodePoint;
  assert.deepEqual(await shown(["a", ch(0xE0041), "b", ch(0xAD), "c", ch(0x3164), "d", ch(0xFE0F), "e", ch(0xA0), "f"].join("")),
    { text: "a⟨U+E0041⟩b⟨U+00AD⟩c⟨U+3164⟩d⟨U+FE0F⟩e⟨U+00A0⟩f", warned: true });
  const ordinary = `echo "ok ${ch(0x1F600)}"\n\tdone`;
  assert.deepEqual(await shown(ordinary), { text: ordinary, warned: false });

  // ---- 028: the projects floor ----
  const started = Date.now();
  const folder = (name, git) => { const dir = path.join(home, "folders", name); fs.mkdirSync(git ? path.join(dir, ".git") : dir, { recursive: true }); return dir; };
  const session = (id, name, dir, more = {}) => ({ pid: 1, sessionId: id, name, cwd: dir, kind: "interactive", startedAt: started - 60_000, status: "busy", ...more });
  const subagent = (id, n, description) => write(`claude/projects/p/${id}/subagents/agent-${n}.meta.json`, JSON.stringify({ agentType: "Explore", description }));
  const agents = (list) => write("agents.json", JSON.stringify(list));
  const rooms = (n) => b.waitFor(`document.querySelectorAll("[data-project]").length === ${n}`, 20);
  const floorOn = () => b.eval(`document.querySelector("[data-floor].on").dataset.floor`);
  // who overlaps whom, or sticks out of its room
  const clashes = () => b.eval(`(() => {
    const box = (e) => e.getBoundingClientRect(), all = (s) => [...document.querySelectorAll(s)];
    const over = (a, c) => a.left < c.right - 0.5 && c.left < a.right - 0.5 && a.top < c.bottom - 0.5 && c.top < a.bottom - 0.5;
    const inside = (a, c) => a.left >= c.left - 0.5 && a.right <= c.right + 0.5 && a.top >= c.top - 0.5 && a.bottom <= c.bottom + 0.5;
    const bad = [];
    const pairs = (list, what) => list.forEach((a, i) => list.slice(i + 1).forEach((c) => { if (over(box(a), box(c))) bad.push(what + ": " + a.textContent + " / " + c.textContent); }));
    pairs(all(".pf-room, .pf-owner"), "rooms");
    pairs(all(".pf-tag, .pf-more, .pf-plaque, .pf-board, .pf-nameplate, .pf-archive"), "tags");
    for (const r of all(".pf-room")) for (const e of r.querySelectorAll(".pf-tag, .pf-more, .pf-plaque")) if (!inside(box(e), box(r))) bad.push("outside its room: " + e.textContent);
    return bad;
  })()`);

  await b.send("Fetch.disable");
  assert.equal(await floorOn(), "office", "with no agent outside, the office is shown");
  const shared = folder("shared", false);
  const two = [
    session("s-one", "<img src=x onerror=alert(1)>", shared),
    session("s-two", "Second talk", shared, { status: "waiting", startedAt: started - 30_000 }),
    { sessionId: "s-old", name: "Old chore", cwd: shared, kind: "background", state: "blocked", startedAt: started - 1e7 }, // parked: no pid
  ];
  subagent("s-one", "a", "Made-up search");
  agents(two);
  await rooms(2);
  assert.equal(await floorOn(), "projects", "sessions bring up the projects floor");
  const seen = await b.eval(`[...document.querySelectorAll("[data-project]")].map((r) => ({ name: r.querySelector(".pf-name").textContent, leads: r.querySelectorAll(".pf-tag.lead").length, tags: [...r.querySelectorAll(".pf-tag")].map((x) => x.dataset.id), waiting: r.classList.contains("waiting") }))`);
  assert.deepEqual(seen.map((r) => r.name).sort(), ["<img src=x onerror=alert(1)>", "Second talk"], "same folder, two titles: two rooms, HTML as plain text");
  assert.equal(await b.eval(`document.querySelectorAll("#projectsFloor img").length`), 0);
  assert.ok(seen.every((r) => r.leads === 1), "one lead per room");
  assert.deepEqual(seen.find((r) => r.tags.includes("s-one")).tags, ["s-one", "s-one/agent-a"], "the subagent sits in its session's room");
  assert.deepEqual(seen.map((r) => r.waiting).sort(), [false, true]);
  assert.match(await b.text(".pf-archive"), /\(1\)/);
  await b.click(".pf-archive");
  const archived = await b.text(".pf-card");
  assert.match(archived, /stopped, no process open/);
  assert.doesNotMatch(archived, /needs you/, "a parked session raises no alarm");
  await b.click(".pf-close");
  assert.match(await b.eval(`document.title`), /^\S*1 /, "the parked session is not counted in the tab title");
  assert.deepEqual(await clashes(), [], "nothing overlaps with 2 projects");

  // ---- the tabs, and the choice is kept ----
  await b.click('[data-floor="office"]');
  assert.equal(await b.eval(`document.getElementById("projectsFloor").hidden && !!document.getElementById("office").offsetParent`), true);
  await b.goto(base);
  await b.waitFor(`document.querySelector('[data-floor="projects"] .ft-count')?.textContent === "2"`, 20);
  assert.equal(await floorOn(), "office", "the chosen floor survives a reload");
  await b.click('[data-floor="projects"]');
  await rooms(2);

  // ---- a project with only a background session: it is there, as a session, never as the lead ----
  agents([...two, { pid: 2, sessionId: "s-bg", name: "Night run", cwd: folder("night", false), kind: "background", state: "working", startedAt: started }]);
  await rooms(3);
  assert.deepEqual(await b.eval(`[...document.querySelector('.pf-tag[data-id="s-bg"]').closest("[data-project]").querySelectorAll(".pf-tag")].map((x) => [x.classList.contains("lead"), x.querySelector(".pf-who").textContent])`), [[false, "session · night"]]);

  // ---- the system notification names the folder, never the conversation's title ----
  // (a stand-in for the browser's Notification, and a page that says it is in the background)
  await b.eval(`(() => { window.sent = []; window.Notification = class { static permission = "granted"; constructor(title, o) { window.sent.push(title + " | " + o.body); } }; localStorage.setItem("po.notify", "1"); Object.defineProperty(document, "hidden", { configurable: true, get: () => true }); })()`);
  agents([...two, session("s-note", "Private matter", folder("notified", false), { status: "waiting" })]);
  await b.waitFor(`window.sent.length > 0`, 20);
  const notes = await b.eval(`window.sent.join()`);
  assert.match(notes, /Folder: notified/);
  assert.doesNotMatch(notes, /Private matter/);
  await b.eval(`localStorage.removeItem("po.notify")`);
  agents(two);
  await b.goto(base);
  await rooms(2);

  // ---- the guided tour points at the office, and stores no choice ----
  await b.click("#btnGuide");
  assert.equal(await floorOn(), "office");
  assert.equal(await b.eval(`localStorage.getItem("po.floor")`), "projects");
  await b.click("#btnGuide");
  await b.click('[data-floor="projects"]');

  // ---- hand-edited looks with missing or broken colours still draw ----
  assert.equal(await b.eval(`(() => { for (const look of [{ topStyle: "blazer" }, { top: 5, skin: null, hair: {} }]) for (const dir of ["down", "up", "left", "right"]) portraitOf({ look }, 2, true, dir); return "ok"; })()`), "ok");

  // ---- the furniture editor and the meeting happen in the office ----
  await b.click("#btnTools");
  await b.click("#btnLayout");
  await b.waitFor(`document.body.classList.contains("layout-editing")`, 10);
  assert.equal(await floorOn(), "office");
  await b.goto(base);
  await b.click('[data-floor="projects"]');
  await b.eval(`document.body.classList.add("meeting-open")`);
  await sleep(100);
  assert.equal(await floorOn(), "office");
  await b.eval(`document.body.classList.remove("meeting-open")`);
  await b.click('[data-floor="projects"]');

  // ---- 1, 5 and 12 projects at two widths: nothing overlaps ----
  const many = (n) => Array.from({ length: n }, (_, i) => session(`m-${i}`, `Made-up project number ${i + 1} with a long title`, folder(`m${i}`, false), { status: ["busy", "waiting", "idle"][i % 3] }));
  for (let j = 0; j < 14; j++) subagent("m-0", `x${j}`, `Made-up long task number ${j} that does not fit on one line`);
  for (const n of [1, 5, 12]) {
    agents(many(n));
    await rooms(n);
    for (const width of [1366, 1024]) {
      await b.send("Emulation.setDeviceMetricsOverride", { width, height: 768, deviceScaleFactor: 1, mobile: false });
      await sleep(600);
      assert.deepEqual(await clashes(), [], `nothing overlaps with ${n} projects at ${width}px`);
    }
  }
  assert.equal(await b.eval(`document.querySelectorAll('[data-project] .pf-more').length`), 1, "more than 12 agents in a room: +N");

  // (the office has no favicon: the browser asks for one by itself)
  assert.deepEqual(b.errors.filter((e) => !e.includes("/favicon.ico")), [], "no errors in the console");
  // ---- server gone: the floor freezes and the notice covers nothing (last: it stops the test's server) ----
  const frames = async () => { const seen = new Set(); for (let i = 0; i < 8; i++) { seen.add(await b.eval(`document.querySelector(".pf-scene > canvas").toDataURL()`)); await sleep(250); } return seen.size; };
  const covered = (scene) => b.eval(`(() => {
    const box = (s) => document.querySelector(s).getBoundingClientRect(), a = box(".offline-banner");
    return !a.height || [".floor-tabs", "${scene}"].some((s) => { const c = box(s); return a.left < c.right && c.left < a.right && a.top < c.bottom && c.top < a.bottom; });
  })()`);
  assert.ok((await frames()) > 1, "with the server, the floor moves");
  const before = b.errors.length;
  const gone = new Promise((r) => server.once("exit", r));
  server.kill();
  await gone;
  await b.waitFor(`document.body.classList.contains("offline")`, 20);
  await sleep(800);
  assert.equal(await frames(), 1, "without the server, the floor is still");
  assert.equal(await covered("#projectsFloor"), false, "the notice covers the tabs or the floor");
  await b.click('[data-floor="office"]');
  assert.equal(await covered("#office"), false, "the notice covers the tabs or the office");
  // the only new errors are the refused reconnections
  assert.deepEqual(b.errors.slice(before).filter((e) => !(e.includes(`127.0.0.1:${port}`) && /ERR_CONNECTION_(REFUSED|RESET)/.test(e))), [], "errors other than the lost connection");
  console.log("test-ui: ok");
} finally {
  await b?.close();
  if (server && server.exitCode === null && server.signalCode === null) {
    const gone = new Promise((r) => server.once("exit", r));
    await fetch(`${base}/api/shutdown`, { method: "POST" }).catch(() => {});
    await Promise.race([gone, sleep(5000)]);
    server.kill();
  }
  try { fs.rmSync(home, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 }); } catch {}
}
