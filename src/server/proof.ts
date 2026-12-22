import { execFile, spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import type { Task } from "./board.js";

// The proof of a task. The employee only points at it (update_task); the office checks it, at every closing, and the result is
// never stored in the task. "verified" says what was checked ("the commit exists"), not that the task's goal was met.

export interface ProofResult { verified: boolean; reason: string } // reason: a translation key (server.proof.*)

const TEST_TIMEOUT_MS = 5 * 60_000;
const yes = (key: string): ProofResult => ({ verified: true, reason: `server.proof.${key}` });
const no = (key: string): ProofResult => ({ verified: false, reason: `server.proof.${key}` });

// stdout, or undefined on any failure (not a repository, unknown object, timeout)
const git = (cwd: string, args: string[]) => new Promise<string | undefined>((resolve) => {
  execFile("git", args, { cwd, timeout: 5000, encoding: "utf8", windowsHide: true }, (err, out) => resolve(err ? undefined : out.trim()));
});

async function checkCommit(ref: string, created: number, cwd: string): Promise<ProofResult> {
  if (!/^[0-9a-f]{7,40}$/.test(ref)) return no("badHash");
  const hash = await git(cwd, ["rev-parse", "--verify", "--quiet", `${ref}^{commit}`]);
  if (!hash?.startsWith(ref)) return no("commitMissing"); // a branch or tag that merely looks like a hash does not count
  if (!(await git(cwd, ["for-each-ref", "--count=1", `--contains=${hash}`, "--format=%(refname)"]))) return no("commitNoRef");
  const seconds = Number(await git(cwd, ["log", "-1", "--no-show-signature", "--format=%ct", hash]));
  // git keeps whole seconds, so the task's creation is cut to the same precision
  if (!(seconds >= Math.floor(created / 1000))) return no("commitOld");
  return yes("commitOk");
}

async function checkFile(ref: string, created: number, cwd: string): Promise<ProofResult> {
  let root: string, real: string, stat: fs.Stats;
  try {
    root = await fs.promises.realpath(cwd);
    real = await fs.promises.realpath(path.resolve(root, ref));
    stat = await fs.promises.stat(real);
  } catch { return no("fileMissing"); }
  const rel = path.relative(root, real); // real paths on both sides: a link that leads outside is outside
  if (rel === ".." || rel.startsWith(".." + path.sep) || path.isAbsolute(rel)) return no("fileOutside");
  if (!stat.isFile()) return no("fileMissing");
  if (!stat.size) return no("fileEmpty");
  if (stat.mtimeMs < created) return no("fileOld");
  return yes("fileOk");
}

// Runs the owner's command in a shell. Past the limit the whole process tree is killed, not only the shell.
function runTest(command: string, cwd: string, timeoutMs: number): Promise<ProofResult> {
  return new Promise((resolve) => {
    const win = process.platform === "win32";
    let timedOut = false;
    // output is ignored: only the exit code counts, and no pipe can keep the check waiting
    const child = spawn(command, { cwd, shell: true, stdio: "ignore", windowsHide: true, detached: !win });
    const timer = setTimeout(() => {
      timedOut = true;
      if (win) execFile("taskkill", ["/pid", String(child.pid), "/T", "/F"], { windowsHide: true }, () => {});
      else try { process.kill(-child.pid!, "SIGKILL"); } catch {}
    }, timeoutMs);
    const end = (r: ProofResult) => { clearTimeout(timer); resolve(r); };
    child.on("error", () => end(no("testFailed")));
    child.on("exit", (code) => end(timedOut ? no("testTimeout") : code === 0 ? yes("testOk") : no("testFailed")));
  });
}

// `cwd` is the working folder of the task's owner; `testCommand` comes from the boss's config, never from an agent.
export async function verifyProof(task: Pick<Task, "proof" | "created">, cwd: string, testCommand?: string, timeoutMs = TEST_TIMEOUT_MS): Promise<ProofResult> {
  const proof = task.proof;
  if (!proof) return no("missing");
  if (proof.kind === "commit") return checkCommit(proof.ref, task.created, cwd);
  if (proof.kind === "file") return checkFile(proof.ref, task.created, cwd);
  if (proof.kind !== "test") return no("missing");
  return testCommand?.trim() ? runTest(testCommand, cwd, timeoutMs) : no("noCommand"); // proof.ref is ignored on purpose
}
