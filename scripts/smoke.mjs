// Starts the built server on a free port in a scratch home, checks the UI and API answer, then shuts it down.
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import WebSocket from "ws";
const home = process.env.PIXEL_OFFICE_HOME || fs.mkdtempSync(path.join(os.tmpdir(), "po-smoke-"));
let port = 4700 + Math.floor(Math.random() * 200);
if (port === 4747) port++; // the real office's: this script writes settings and shuts down whoever answers
// visitors: a fake `claude` command (it notes every call) and an empty Claude folder, never the real ones
const fake = fs.mkdtempSync(path.join(os.tmpdir(), "po-smoke-claude-"));
const calls = path.join(fake, "calls.txt");
const bin = path.join(fake, "claude.mjs");
fs.writeFileSync(bin, `import fs from "node:fs";
fs.appendFileSync(${JSON.stringify(calls)}, "x");
console.log(JSON.stringify([{ sessionId: "smoke-session", cwd: "/work/demo", name: "outside", status: "busy", startedAt: 1 }]));
`);
const callCount = () => (fs.existsSync(calls) ? fs.readFileSync(calls, "utf8").length : 0);
const start = () => spawn(process.execPath, [path.resolve(import.meta.dirname, "..", "bin", "pixel-office.js"), "--global", "--no-open", "--port", String(port)], { env: { ...process.env, PIXEL_OFFICE_HOME: home, PIXEL_OFFICE_SAMPLES: "1", PIXEL_OFFICE_CLAUDE_BIN: bin, PIXEL_OFFICE_CLAUDE_DIR: fake }, stdio: ["ignore", "pipe", "pipe"] });
let log = "";
const launch = () => {
  const c = start();
  c.stdout.on("data", (d) => { log += d; });
  c.stderr.on("data", (d) => { log += d; });
  return c;
};
let child = launch();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const answered = async () => {
  let ok = false;
  for (let i = 0; i < 40 && !ok; i++) { await sleep(500); try { ok = (await fetch(`http://127.0.0.1:${port}/api/options`)).ok; } catch {} }
  if (!ok) throw new Error("server did not answer\n" + log);
};
const shutdown = async () => {
  const r = await fetch(`http://127.0.0.1:${port}/api/shutdown`, { method: "POST" });
  if (!r.ok) throw new Error("shutdown failed");
  await sleep(1500);
  if (child.exitCode === null) throw new Error("server still running after shutdown");
};
const settings = async (body) => {
  const res = await fetch(`http://127.0.0.1:${port}/api/settings`, body ? { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify(body) } : {});
  return { status: res.status, body: await res.json() };
};
try {
  await answered();
  const opts = await (await fetch(`http://127.0.0.1:${port}/api/options`)).json();
  if (!opts.locale || !Array.isArray(opts.offices)) throw new Error("bad /api/options");
  const html = await (await fetch(`http://127.0.0.1:${port}/`)).text();
  if (!html.includes("<canvas")) throw new Error("index.html has no canvas");
  const emps = await (await fetch(`http://127.0.0.1:${port}/api/offices/${opts.offices[0].id}/employees`)).json();
  if (emps.length !== 3) throw new Error(`expected 3 sample employees, got ${emps.length}`);
  const older = await fetch(`http://127.0.0.1:${port}/api/offices/${opts.offices[0].id}/employees/${emps[0].id}/history?limit=5`);
  const olderBody = await older.json();
  if (!older.ok || !Array.isArray(olderBody.messages) || olderBody.more !== false) throw new Error("bad /history");
  if ((await fetch(`http://127.0.0.1:${port}/api/offices/${opts.offices[0].id}/employees/${emps[0].id}/history?limit=0`)).status !== 400) throw new Error("/history accepts limit=0");
  const docs = await (await fetch(`http://127.0.0.1:${port}/api/offices/${opts.offices[0].id}/readme`)).json();
  if (!Array.isArray(docs.files) || !("readme" in docs) || docs.files.some((f) => f.includes("/"))) throw new Error("bad /readme");
  // the objective of the day: only refusals that call no model (with a project manager present, creating one would call Claude)
  if (emps.some((e) => e.manager)) throw new Error("smoke needs an office without a project manager");
  const office = `http://127.0.0.1:${port}/api/offices/${opts.offices[0].id}`;
  for (const [route, body] of [["objective", { title: "Ship it", doneWhen: "" }], ["objective/approve", {}]]) {
    const res = await fetch(`${office}/${route}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    const { error } = await res.json();
    if (res.status !== 409 || !error || error.startsWith("server.")) throw new Error(`bad refusal of /${route}: ${res.status} ${error}`);
  }
  if ((await (await fetch(`${office}/board`)).json()).objective !== null) throw new Error("a refused objective was saved");
  // visitors: nothing runs without a screen; a screen gets the list; switched off, nothing is read
  await sleep(1000);
  if (callCount() !== 0) throw new Error("the claude command ran with no screen open");
  const open = async () => {
    const got = [];
    const ws = new WebSocket(`ws://127.0.0.1:${port}`);
    ws.on("message", (d) => { const m = JSON.parse(d); if (["init", "visitors", "owner"].includes(m.type)) got.push(m); });
    await new Promise((res, rej) => { ws.once("open", res); ws.once("error", rej); });
    return { ws, got };
  };
  const until = async (test, what) => { for (let i = 0; i < 50; i++) { if (test()) return; await sleep(100); } throw new Error(what); };
  const setVisitors = async (on) => {
    const res = await fetch(`http://127.0.0.1:${port}/api/settings`, { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ visitors: on }) });
    if (!res.ok || (await res.json()).visitors !== on) throw new Error("visitors setting not saved");
  };
  const screen = await open();
  await until(() => screen.got.some((m) => m.type === "visitors" && m.reason === null && m.list[0]?.id === "smoke-session"), "no visitors message");
  if (!screen.got[0].visitors || !Array.isArray(screen.got[0].visitors.list)) throw new Error("init has no visitors");
  await sleep(3500);
  if (callCount() < 2) throw new Error("visitors are not read again");
  if (screen.got.filter((m) => m.type === "visitors").length !== 1) throw new Error("unchanged visitors were sent again");
  await setVisitors(false);
  await until(() => screen.got.some((m) => m.type === "visitors" && m.reason === "off" && !m.list.length), "no 'off' message");
  await sleep(500);
  let before = callCount();
  await sleep(3500);
  if (callCount() !== before) throw new Error("visitors off, but the claude command still runs");
  const second = await open();
  await until(() => second.got.length, "no init");
  if (second.got[0].visitors.reason !== "off") throw new Error("init of a switched-off office is not 'off'");
  second.ws.close();
  await setVisitors(true);
  await until(() => screen.got.at(-1).list?.length === 1, "visitors did not come back");
  // the owner's name: refused when it is not one short line, sent to the screens when it changes, kept after a restart
  if (screen.got[0].owner !== "") throw new Error("init has no empty owner");
  for (const ownerName of ["a".repeat(41), "two\nlines", 5]) {
    const r = await settings({ ownerName });
    if (r.status !== 400 || !r.body.error || r.body.error.startsWith("server.")) throw new Error(`owner name accepted: ${JSON.stringify(ownerName)}`);
  }
  if ((await settings({ ownerName: " Zelia Example " })).body.ownerName !== "Zelia Example") throw new Error("owner name not saved");
  await until(() => screen.got.some((m) => m.type === "owner" && m.owner === "Zelia Example"), "no owner message");
  screen.ws.close();
  await sleep(500);
  before = callCount();
  await sleep(3500);
  if (callCount() !== before) throw new Error("the claude command runs after the last screen closed");
  await shutdown();
  child = launch();
  await answered();
  if ((await settings()).body.ownerName !== "Zelia Example") throw new Error("owner name lost on restart");
  if ((await settings({ ownerName: "" })).body.ownerName !== "") throw new Error("owner name not erased");
  await shutdown();
  console.log(`smoke ok (${emps.map((e) => e.name).join(", ")})`);
} catch (e) {
  console.error(e.message); child.kill(); process.exit(1);
}
