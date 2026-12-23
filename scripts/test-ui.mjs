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

  // (the office has no favicon: the browser asks for one by itself)
  assert.deepEqual(b.errors.filter((e) => !e.includes("/favicon.ico")), [], "no errors in the console");
  console.log("test-ui: ok");
} finally {
  await b?.close();
  if (server && server.exitCode === null) {
    const gone = new Promise((r) => server.once("exit", r));
    await fetch(`${base}/api/shutdown`, { method: "POST" }).catch(() => {});
    await Promise.race([gone, sleep(5000)]);
    server.kill();
  }
  try { fs.rmSync(home, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 }); } catch {}
}
