import { execFile } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import type { Idea, Task } from "./board.js";
import { stamp } from "./digest.js";
import type { AskRequest } from "./employee.js";
import type { OfficeEvent } from "./events.js";
import { writeFileAtomic } from "./fsutil.js";
import { dayKey } from "./ledger.js";
import type { Objective } from "./objectives.js";
import { verifyProof, type ProofResult } from "./proof.js";
import { t } from "./runtime.js";

// The report of the day (<office data>/reports/YYYY-MM-DD.md): short, built from facts only (board, activity log, costs, git),
// with no model. Closing the day changes nothing else in the office.

export interface ReportInput {
  now: number;
  tasks: Task[];
  ideas: Idea[];
  objectives: Objective[];             // all of them, oldest first: the report picks the one of the day
  asks: Array<{ name: string; request: Pick<AskRequest, "kind" | "title" | "input"> }>; // employees' permissions and questions not answered yet
  waitingOn: (k: Task) => number[];
  events: OfficeEvent[];                 // today's at least, in any order
  spend: { cost: number; codexTokens: number; byEmployee: Array<{ name: string; today: number }> };
  capReached: boolean;
  halt?: "pause" | "stop";
  hasManager: boolean;
  name: (id: string) => string | undefined; // only for employees: undefined for the boss and the office itself
  cwdOf: (owner: string) => string;
  repos: string[];
  testCommand?: string;
  verify?: typeof verifyProof;
}

const MAX_COMMITS = 8; // the only cut in the report: everything about the office's own work is listed in full
const DATE = /^\d{4}-\d{2}-\d{2}$/;
export const isReportDate = (s: string) => DATE.test(s);

const tr = (key: string, vars?: Record<string, string | number>) => t(`server.report.${key}`, vars);
// Text written by others (titles, notes, commit subjects) goes on one line and cannot make links or formatting.
const clean = (s: string, n = 90) => { const x = s.replace(/\s+/g, " ").replace(/\[/g, "(").replace(/\]/g, ")").replace(/[`*]/g, "").trim(); return x.length > n ? x.slice(0, n - 1) + "…" : x; };
const capped = (lines: string[], max: number) => (lines.length > max ? [...lines.slice(0, max), tr("more", { n: lines.length - max })] : lines);
// The boss's own command, character for character, in a code block whose fence no run of backticks inside it can close.
const codeBlock = (text: string) => {
  const fence = "`".repeat(Math.max(3, ...(text.match(/`+/g) ?? []).map((run) => run.length + 1)));
  return `${fence}\n${text}\n${fence}`;
};
const section = (key: string, lines: string[], count?: number) =>
  `## ${tr(`section.${key}`)}${count === undefined ? "" : ` (${count})`}\n${(lines.length ? lines : [tr("none")]).map((l) => `- ${l}`).join("\n")}`;

const git = (cwd: string, args: string[]) => new Promise<string | undefined>((resolve) => {
  execFile("git", args, { cwd, timeout: 5000, encoding: "utf8", windowsHide: true, maxBuffer: 4e6 }, (err, out) => resolve(err ? undefined : out.trim()));
});

// Commits made today on any branch of the office's repositories. undefined: no folder of the office is a git repository.
async function commitsToday(repos: string[], from: number): Promise<string[] | undefined> {
  const seen = new Map<string, string>();
  let any = false;
  for (const cwd of new Set(repos)) {
    const out = await git(cwd, ["log", "--exclude=refs/stash", "--all", "--no-show-signature", `--since=${new Date(from).toISOString()}`, "--format=%H%x09%h%x09%s"]);
    if (out === undefined) continue;
    any = true;
    for (const line of out.split("\n").filter(Boolean)) {
      const [hash, short, ...subject] = line.split("\t");
      seen.set(hash, `${short} ${clean(subject.join("\t"))}`);
    }
  }
  return any ? [...seen.values()] : undefined;
}

export async function buildReport(o: ReportInput): Promise<string> {
  const day = dayKey(o.now);
  const from = new Date(o.now).setHours(0, 0, 0, 0);
  const isOpen = (v: Objective) => v.status !== "concluido" && v.status !== "encerrado";
  // the open one, or else the last one if it was finished or cancelled today
  const last = o.objectives[o.objectives.length - 1];
  const open = o.objectives.find(isOpen) ?? null;
  const x = open ?? (last && dayKey(last.updated) === day ? last : null);
  const who = (k: Task) => o.name(k.owner) ?? k.owner;
  const task = (k: Task) => `#${k.id} ${clean(k.title)} — ${who(k)}`;

  // ---- done today, each with its proof checked now ----
  const finished = new Set(o.events.filter((e) => e.kind === "task_status" && e.data?.to === "done" && dayKey(e.ts) === day).map((e) => e.task));
  const done = o.tasks.filter((k) => k.status === "done" && finished.has(k.id));
  const verify = o.verify ?? verifyProof;
  let test: { cwd: string; result: ProofResult } | undefined; // the owner's test runs at most once per closing
  const proofs: string[] = [];
  let unverified = 0;
  for (const k of done) {
    const cwd = o.cwdOf(k.owner);
    let r: ProofResult;
    if (k.proof?.kind !== "test") r = await verify(k, cwd, o.testCommand);
    else {
      test ??= { cwd, result: await verify(k, cwd, o.testCommand) };
      r = test.cwd === cwd ? test.result : { verified: false, reason: "server.report.testElsewhere" };
    }
    if (!r.verified) unverified++;
    const ref = k.proof && k.proof.kind !== "test" ? ` (${clean(k.proof.ref, 60)})` : "";
    proofs.push(`${task(k)}: ${tr(r.verified ? "verified" : "unverified", { reason: t(r.reason) })}${ref}`);
  }

  // ---- not done, with why ----
  const reason = (k: Task): string => {
    if (o.halt) return tr(`why.${o.halt}`);
    if (k.needsBoss) return tr("why.boss");
    if (k.status === "blocked") return tr("why.blocked");
    if (k.status === "review") return tr("why.review");
    if (k.status === "doing") return tr("why.doing");
    const waits = o.waitingOn(k);
    if (waits.length) return tr("why.waits", { list: waits.map((id) => `#${id}`).join(", ") });
    if (o.capReached) return tr("why.cap");
    if (k.objectiveId !== undefined && k.objectiveId === open?.id && open.status === "pausado") return tr("why.objectivePaused");
    return tr("why.todo");
  };
  const unfinished = o.tasks.filter((k) => k.status !== "done").sort((a, b) => Number(b.status === "blocked") - Number(a.status === "blocked") || a.id - b.id);
  const left = unfinished.map((k) => {
    const note = k.status === "blocked" ? k.notes[k.notes.length - 1] : undefined;
    return `${task(k)}: ${reason(k)}${note && o.name(note.by) ? ` — ${tr("agentNote")}: "${clean(note.text, 120)}"` : ""}`;
  });
  const openLine = open ? [tr("objectiveOpen", { title: clean(open.title), why: tr(o.halt ? `why.${o.halt}` : `status.${open.status}`) })] : [];

  // ---- what only the boss can decide ----
  const decisions: string[] = o.asks.map(({ name, request }) => {
    const questions = Array.isArray(request.input.questions) ? (request.input.questions as Array<{ question?: unknown }>) : [];
    const text = request.kind === "question" ? questions.map((q) => String(q?.question ?? "")).filter(Boolean).join(" / ") || request.title : request.title;
    return tr(`decide.${request.kind}`, { name: clean(name, 30), text: clean(text, 160) });
  });
  if (open?.status === "aguardando_aprovacao") decisions.push(tr("decide.plan", { title: clean(open.title) }));
  for (const k of unfinished) {
    if (k.needsBoss) decisions.push(tr("decide.stuck", { id: k.id, title: clean(k.title) }));
    else if (k.status === "blocked") decisions.push(tr("decide.blocked", { id: k.id, title: clean(k.title) }));
    // a delivery of the open objective is the project manager's to check, when there is one
    else if (k.status === "review" && !(o.hasManager && open && k.objectiveId === open.id)) decisions.push(tr("decide.review", { id: k.id, title: clean(k.title) }));
  }

  const money = [tr("cost", { cost: o.spend.cost.toFixed(2) })];
  if (o.spend.codexTokens) money.push(tr("tokens", { n: o.spend.codexTokens }));
  const each = o.spend.byEmployee.filter((e) => e.today > 0).map((e) => `${clean(e.name, 30)} US$ ${e.today.toFixed(2)}`);
  if (each.length) money.push(each.join(" · "));
  if (o.capReached) money.push(tr("why.cap"));

  const commits = await commitsToday(o.repos, from);
  const gitLines = commits === undefined ? [tr("noGit")] : capped(commits, MAX_COMMITS);

  const command = o.testCommand?.trim() ? o.testCommand : undefined;
  const testLine = !command ? tr("test.noCommand")
    : !test ? tr("test.notAsked")
    : `${tr(test.result.verified ? "test.passed" : test.result.reason.endsWith("testTimeout") ? "test.timeout" : "test.failed")}\n${codeBlock(command)}`;

  // ---- tomorrow: at most three ----
  const stuck = unfinished.filter((k) => k.status === "blocked" && !k.needsBoss);
  const ideas = o.ideas.filter((i) => i.status === "new").length;
  const next: string[] = [];
  if (decisions.length) next.push(tr("next.decide", { n: decisions.length }));
  if (stuck.length) next.push(tr("next.unblock", { list: stuck.slice(0, 5).map((k) => `#${k.id}`).join(", ") }));
  if (open && open.status !== "aguardando_aprovacao") next.push(tr("next.resume", { title: clean(open.title) }));
  if (unverified) next.push(tr("next.check", { n: unverified }));
  if (ideas) next.push(tr("next.ideas", { n: ideas }));
  if (!next.length) next.push(tr("next.fresh"));

  return [
    `# ${tr("title", { date: day })}`,
    `${x ? tr("objective", { title: clean(x.title, 160), status: tr(`status.${x.status}`) }) : tr("noObjective")}\n${tr("closedAt", { time: stamp(o.now).slice(11) })}`,
    section("done", proofs, done.length),
    section("left", [...openLine, ...left], unfinished.length) /* the open objective is listed, not counted: tasks only */,
    section("decisions", decisions, decisions.length),
    section("cost", money),
    section("git", gitLines, commits?.length),
    section("tests", [testLine]),
    section("tomorrow", next.slice(0, 3)),
  ].join("\n\n") + "\n";
}

// ---- files ----
const folder = (dataDir: string) => path.join(dataDir, "reports");
const closing = new Set<string>();

// undefined: this office is already closing its day. The file is named after the day the closing began.
export async function closeDay(dataDir: string, input: ReportInput): Promise<{ date: string; markdown: string } | undefined> {
  if (closing.has(dataDir)) return undefined;
  closing.add(dataDir);
  try {
    const date = dayKey(input.now);
    const markdown = await buildReport(input);
    await writeFileAtomic(path.join(folder(dataDir), `${date}.md`), markdown, { backup: false });
    return { date, markdown };
  } finally {
    closing.delete(dataDir);
  }
}

// Newest first.
export function listReports(dataDir: string): string[] {
  let names: string[];
  try { names = fs.readdirSync(folder(dataDir)); } catch { return []; }
  return names.filter((f) => f.endsWith(".md") && DATE.test(f.slice(0, -3))).map((f) => f.slice(0, -3)).sort().reverse();
}

export function readReport(dataDir: string, date: string): string | undefined {
  if (!DATE.test(date)) return undefined;
  try { return fs.readFileSync(path.join(folder(dataDir), `${date}.md`), "utf8"); } catch { return undefined; }
}
