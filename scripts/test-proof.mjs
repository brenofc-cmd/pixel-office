// Proof of a task (src/server/proof.ts) and how an employee points at it (update_task).
// Runs against dist/ (npm run build), in scratch folders. No model, no network.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const load = (f) => import(pathToFileURL(path.join(root, "dist/server", f)).href);
const { verifyProof } = await load("proof.js");
const { Board } = await load("board.js");
const { officeToolDefs } = await load("office-tools.js");
const { initRuntime } = await load("runtime.js");

const locales = ["en", "tr"].map((c) => JSON.parse(fs.readFileSync(path.join(root, "locales", c + ".json"), "utf8")));
const lookup = (data, key) => key.split(".").reduce((o, k) => o?.[k], data);
initRuntime({}, { t: (key) => lookup(locales[0], key) ?? key, get: (key) => lookup(locales[0], key) });

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "po-proof-"));
const repo = path.join(tmp, "repo");
fs.mkdirSync(repo);
const who = { GIT_AUTHOR_NAME: "t", GIT_AUTHOR_EMAIL: "t@t", GIT_COMMITTER_NAME: "t", GIT_COMMITTER_EMAIL: "t@t" };
const gitAt = (cwd, env, ...a) => execFileSync("git", a, { cwd, encoding: "utf8", stdio: "pipe", env: { ...process.env, ...who, ...env } }).trim();
const git = (...a) => gitAt(repo, {}, ...a);
const commit = (cwd, name, env = {}) => { fs.writeFileSync(path.join(cwd, name), name); gitAt(cwd, env, "add", name); gitAt(cwd, env, "commit", "-qm", name); return gitAt(cwd, {}, "rev-parse", "HEAD"); };

git("init", "-q", "-b", "main");
const old = commit(repo, "old.txt", { GIT_COMMITTER_DATE: "2020-01-01T00:00:00Z" });
const created = Date.now() - 60_000;
const fresh = commit(repo, "new.txt");

const check = async (kind, ref, { cwd = repo, command, timeout, at = created } = {}) => {
  const r = await verifyProof({ created: at, proof: kind && { kind, ref, by: "ana", at: Date.now() } }, cwd, command, timeout);
  for (const data of locales) assert.equal(typeof lookup(data, r.reason), "string", "missing locale key " + r.reason);
  return [r.verified, r.reason.replace("server.proof.", "")];
};

assert.deepEqual(await check(undefined), [false, "missing"]);

// commit
assert.deepEqual(await check("commit", fresh), [true, "commitOk"]);
assert.deepEqual(await check("commit", fresh.slice(0, 7)), [true, "commitOk"]);
assert.deepEqual(await check("commit", "0123456789abcdef0123456789abcdef01234567"), [false, "commitMissing"], "made-up hash");
assert.deepEqual(await check("commit", "HEAD"), [false, "badHash"]);
assert.deepEqual(await check("commit", "--all"), [false, "badHash"]);
git("branch", "abcdef1");
assert.deepEqual(await check("commit", "abcdef1"), [false, "commitMissing"], "a branch named like a hash is not a commit hash");
assert.deepEqual(await check("commit", old), [false, "commitOld"]);
assert.deepEqual(await check("commit", fresh, { cwd: tmp }), [false, "commitMissing"], "not a repository");
// made in an employee's worktree, on its own branch: found from the main folder
const tree = path.join(tmp, "tree");
git("worktree", "add", "-q", "-b", "po/ana", tree);
const theirs = commit(tree, "theirs.txt");
assert.deepEqual(await check("commit", theirs), [true, "commitOk"]);
// left behind by a reset: the object exists, no ref reaches it
git("worktree", "remove", "--force", tree);
git("branch", "-qD", "po/ana");
assert.deepEqual(await check("commit", theirs), [false, "commitNoRef"]);

// file
const work = path.join(tmp, "work"), outside = path.join(tmp, "outside");
fs.mkdirSync(path.join(work, "sub"), { recursive: true });
fs.mkdirSync(outside);
fs.writeFileSync(path.join(work, "sub", "report.md"), "done");
fs.writeFileSync(path.join(work, "empty.md"), "");
fs.writeFileSync(path.join(work, "stale.md"), "x");
fs.utimesSync(path.join(work, "stale.md"), new Date(2020, 0, 1), new Date(2020, 0, 1));
fs.writeFileSync(path.join(outside, "secret.md"), "x");
fs.symlinkSync(outside, path.join(work, "link"), "junction"); // a junction needs no admin rights on Windows
const file = (ref) => check("file", ref, { cwd: work });
assert.deepEqual(await file("sub/report.md"), [true, "fileOk"]);
assert.deepEqual(await file(path.join(work, "sub", "report.md")), [true, "fileOk"]);
assert.deepEqual(await file("nope.md"), [false, "fileMissing"]);
assert.deepEqual(await file("sub"), [false, "fileMissing"], "a folder is not a file");
assert.deepEqual(await file("empty.md"), [false, "fileEmpty"]);
assert.deepEqual(await file("stale.md"), [false, "fileOld"]);
assert.deepEqual(await file("../outside/secret.md"), [false, "fileOutside"]);
assert.deepEqual(await file(path.join(outside, "secret.md")), [false, "fileOutside"]);
assert.deepEqual(await file("link/secret.md"), [false, "fileOutside"], "a link that leads out");

// test: the boss's command only
const test = (command, ref = "", timeout) => check("test", ref, { cwd: work, command, timeout });
assert.deepEqual(await test(undefined, "node -e \"process.exit(0)\""), [false, "noCommand"]);
assert.deepEqual(await test("  "), [false, "noCommand"]);
assert.deepEqual(await test("node -e \"process.exit(0)\"", "node -e \"require('fs').writeFileSync('agent.txt','')\""), [true, "testOk"]);
assert.ok(!fs.existsSync(path.join(work, "agent.txt")), "the agent's text is never run");
assert.deepEqual(await test("node -e \"process.exit(1)\""), [false, "testFailed"]);
fs.writeFileSync(path.join(work, "slow.js"), "setTimeout(() => require('fs').writeFileSync('late.txt', 'x'), 3000);");
assert.deepEqual(await test("node slow.js", "", 500), [false, "testTimeout"]);
await new Promise((r) => setTimeout(r, 3500));
assert.ok(!fs.existsSync(path.join(work, "late.txt")), "the whole process tree was stopped");

// update_task: the owner points at the proof, the office fills in who and when, the outcome is not stored
const board = new Board(path.join(tmp, "data"));
const person = (id, manager = false) => ({ cfg: { id, name: id, manager }, note() {} });
const ana = person("ana"), boss = person("max", true);
const colleagues = { list: () => [ana, boss], board: () => board, inObjective: () => false };
const update = (by, args) => officeToolDefs(by, colleagues).find((d) => d.name === "update_task").handler(args, {});
const task = board.addTask("ana", "t", "d", "user");
await update(ana, { id: task.id, status: "done", proof: { kind: "commit", ref: ` ${fresh} ` } });
assert.deepEqual({ ...task.proof, at: 0 }, { kind: "commit", ref: fresh, by: "ana", at: 0 });
assert.ok(task.proof.at >= task.created);
await update(boss, { id: task.id, status: "done", proof: { kind: "file", ref: "x" } });
assert.equal(task.proof.ref, fresh, "the manager does not replace the owner's proof");
await update(ana, { id: task.id, note: "n" });
assert.equal(task.proof.ref, fresh, "an update without proof keeps it");
await update(ana, { id: task.id, proof: { kind: "test" } });
assert.equal(task.proof.ref, "");
assert.deepEqual(new Board(path.join(tmp, "data")).tasks[0].proof, task.proof);
assert.ok(!("verified" in task.proof));

fs.rmSync(tmp, { recursive: true, force: true });
console.log("proof ok");
