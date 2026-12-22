import path from "node:path";
import { EventEmitter } from "node:events";
import { isObject, readJsonSafe, writeJsonAtomicSync } from "./fsutil.js";
import { dayKey } from "./ledger.js";
import type { Board, Task } from "./board.js";
import { t } from "./runtime.js";

// The boss's objective of the day. The project manager answers it with a plan; the plan lives here, not on the board, until the
// boss approves it, so nothing (not even an office that runs on its own) can start work nobody approved.
export type ObjectiveStatus = "rascunho" | "aguardando_aprovacao" | "em_andamento" | "pausado" | "concluido" | "encerrado";
const NEXT: Record<ObjectiveStatus, readonly ObjectiveStatus[]> = {
  rascunho: ["aguardando_aprovacao", "encerrado"],          // the manager is planning
  aguardando_aprovacao: ["rascunho", "em_andamento", "encerrado"],
  em_andamento: ["pausado", "concluido", "encerrado"],
  pausado: ["em_andamento", "concluido", "encerrado"],
  concluido: [],
  encerrado: [],
};
export const MIN_ITEMS = 2, MAX_ITEMS = 6, MAX_RETURNS = 2, MAX_REVIEW_CALLS = 2;

// The project manager found a delivery wanting. The first time it goes back to its owner, approved to begin again; the second
// time it stays "blocked" for the boss and nothing more is tried on it by itself.
export function sendBack(board: Board, task: Task, by: string, note: string, blockedNote: string): "back" | "blocked" {
  const returns = (task.returns ?? 0) + 1;
  board.markTask(task.id, { returns });
  if (returns >= MAX_RETURNS) {
    board.markTask(task.id, { needsBoss: true });
    board.updateTask(task.id, { status: "blocked", note: `${note}\n\n${blockedNote}` }, by);
    return "blocked";
  }
  board.markTask(task.id, { autoStart: "user" }); // before the change: whoever hears of it finds it approved
  board.updateTask(task.id, { status: "todo", note }, by);
  return "back";
}
export const givenUp = (k: Task) => !!k.needsBoss;
function leaveToBoss(board: Board, id: number, note: string, by: string) {
  board.markTask(id, { needsBoss: true }); // before the change: whoever hears of it finds it waiting for the boss
  board.updateTask(id, { status: "blocked", note }, by);
}

export interface PlanItem {
  title: string;
  detail: string;
  owner: string;    // employee id
  doneWhen: string;
  after: number[];  // positions in the plan, 1-based
}
export interface Objective {
  id: number;
  date: string;     // local day it was opened
  title: string;
  doneWhen: string;
  status: ObjectiveStatus;
  plan: PlanItem[];
  feedback?: string; // the boss's last request for a change of the plan
  created: number;
  updated: number;
}

// An error the boss or the manager can act on: `code` is a key under server.objective.
export class ObjectiveError extends Error {
  constructor(public code: string, public vars: Record<string, string | number> = {}) { super(code); }
}

const closed = (o: Objective) => o.status === "concluido" || o.status === "encerrado";

// Checks a plan and returns the positions in an order where every item comes after its prerequisites.
export function checkPlan(items: PlanItem[], owners: string[]): number[] {
  if (items.length < MIN_ITEMS || items.length > MAX_ITEMS) throw new ObjectiveError("planSize", { min: MIN_ITEMS, max: MAX_ITEMS, n: items.length });
  items.forEach((it, i) => {
    const n = i + 1;
    if (!it.title.trim()) throw new ObjectiveError("planTitle", { n });
    if (!it.doneWhen.trim()) throw new ObjectiveError("planDoneWhen", { n });
    if (!owners.includes(it.owner)) throw new ObjectiveError("planOwner", { n, owner: it.owner });
    for (const d of it.after) if (!Number.isInteger(d) || d < 1 || d > items.length || d === n) throw new ObjectiveError("planDep", { n, dep: d });
  });
  const order: number[] = [];
  while (order.length < items.length) {
    const next = items.findIndex((it, i) => !order.includes(i + 1) && it.after.every((d) => order.includes(d)));
    if (next < 0) throw new ObjectiveError("planCycle");
    order.push(next + 1);
  }
  return order;
}

export class Objectives extends EventEmitter {
  private file: string;
  private data: { next: number; list: Objective[] };
  // Both in memory, so a restart counts for nothing: the call now out for each delivery, and the calls that ended without a decision.
  private asked = new Map<number, symbol>();
  private undecided = new Map<number, number>();

  constructor(dataDir: string) {
    super();
    this.file = path.join(dataDir, "objectives.json");
    const l = readJsonSafe<{ next?: number; list?: Objective[] }>(this.file, () => ({}), { validate: isObject, label: "objectives" });
    const list = (Array.isArray(l.list) ? l.list : []).filter((x) => isObject(x) && typeof x.id === "number" && x.status in NEXT);
    this.data = { next: Math.max(l.next ?? 1, 1 + list.reduce((m, x) => Math.max(m, x.id), 0)), list };
  }

  private save(o: Objective) {
    o.updated = Date.now();
    writeJsonAtomicSync(this.file, this.data);
    this.emit("change", o);
  }

  get list(): Objective[] { return this.data.list; }
  get open(): Objective | undefined { return this.data.list.find((x) => !closed(x)); }
  // What the screen shows: the open one, or today's last one once it is finished.
  current(now = Date.now()): Objective | null {
    const last = this.data.list[this.data.list.length - 1];
    return this.open ?? (last?.status === "concluido" && dayKey(last.updated) === dayKey(now) ? last : null);
  }
  // A plan is being made or waits for the boss: the manager may not put work in motion meanwhile.
  get planning(): boolean { const s = this.open?.status; return s === "rascunho" || s === "aguardando_aprovacao"; }

  create(title: string, doneWhen: string, now = Date.now()): Objective {
    if (!title.trim()) throw new ObjectiveError("titleRequired");
    if (this.open) throw new ObjectiveError("alreadyOpen", { title: this.open.title });
    const o: Objective = { id: this.data.next++, date: dayKey(now), title: title.trim().slice(0, 300), doneWhen: doneWhen.trim().slice(0, 2000), status: "rascunho", plan: [], created: now, updated: now };
    this.data.list.push(o);
    this.save(o);
    return o;
  }

  move(o: Objective, to: ObjectiveStatus) {
    if (!NEXT[o.status].includes(to)) throw new ObjectiveError("wrongStatus");
    o.status = to;
    this.save(o);
  }

  submitPlan(items: PlanItem[], owners: string[]): Objective {
    const o = this.open;
    if (o?.status !== "rascunho") throw new ObjectiveError("noPlanWanted");
    checkPlan(items, owners);
    o.plan = items.map((it) => ({ title: it.title.trim().slice(0, 160), detail: it.detail.trim().slice(0, 6000), owner: it.owner, doneWhen: it.doneWhen.trim().slice(0, 1000), after: [...new Set(it.after)] }));
    this.move(o, "aguardando_aprovacao");
    return o;
  }

  // Back to the manager: with the boss's words, or (while still a draft) just to ask once more.
  adjust(text: string): Objective {
    const o = this.open;
    if (!o || !this.planning) throw new ObjectiveError("wrongStatus");
    if (o.status === "aguardando_aprovacao" && !text.trim()) throw new ObjectiveError("feedbackRequired");
    if (text.trim()) o.feedback = text.trim().slice(0, 4000);
    if (o.status === "aguardando_aprovacao") this.move(o, "rascunho"); else this.save(o);
    return o;
  }

  // The plan becomes tasks on the board, in dependency order, each one marked as approved. `run` starts what can start.
  approve(board: Board, owners: string[], createdBy: string, doneLabel: string): Task[] {
    const o = this.open;
    if (o?.status !== "aguardando_aprovacao") throw new ObjectiveError("nothingToApprove");
    const ids = new Map<number, number>(), tasks: Task[] = [];
    const order = checkPlan(o.plan, owners); // again: somebody may have left since the plan was made
    this.move(o, "em_andamento"); // first, so a second click finds nothing to approve
    for (const n of order) {
      const it = o.plan[n - 1];
      const detail = `${it.detail}\n\n${doneLabel}: ${it.doneWhen}`.trim();
      // closed only after the project manager (or the boss) has checked the result
      const k = board.addTask(it.owner, it.title, detail, createdBy, true, it.after.map((d) => ids.get(d)!), undefined, { objectiveId: o.id, doneWhen: it.doneWhen });
      board.markTask(k.id, { autoStart: "user" });
      ids.set(n, k.id);
      tasks.push(k);
    }
    return tasks;
  }

  // Starts every approved task of the running objective whose prerequisites are done. The office decides through `ready` whether
  // this owner can take it now; a task is never parked in an employee's own queue, so a cap or a pause holds it here.
  run(board: Board, ready: (k: Task) => boolean, launch: (k: Task) => void) {
    const o = this.open;
    if (o?.status !== "em_andamento") return;
    for (const k of [...board.tasks]) {
      if (k.objectiveId === o.id && k.status === "todo" && k.autoStart && !board.waitingOn(k).length && ready(k)) launch(k);
    }
  }

  // Calls `ask` for each delivery of the running objective that waits for the project manager's check, one call at a time.
  // `still` is for the moment the call is really delivered: a call dropped then (paused, cap, already decided, another manager)
  // may be made again later. `over` is for when the call is finished with: after MAX_REVIEW_CALLS turns that ended with the
  // delivery still undecided it is "blocked" for the boss, as after a second return (and `over` answers true).
  review(board: Board, ceo: string, allowed: () => boolean, ask: (k: Task, still: (sameCeo?: boolean) => boolean, over: (delivered: boolean) => boolean) => void) {
    const pending = (id: number) => {
      const o = this.open, k = board.tasks.find((x) => x.id === id);
      return o?.status === "em_andamento" && k?.objectiveId === o.id && k.status === "review" ? k : undefined;
    };
    const waits = (id: number) => { const k = pending(id); return k && k.owner !== ceo && allowed() ? k : undefined; };
    for (const { id } of [...board.tasks]) {
      const k = waits(id);
      if (!k || this.asked.has(id)) continue;
      const call = Symbol();
      this.asked.set(id, call);
      const current = () => this.asked.get(id) === call; // not one that a decision, or a resume, has overtaken
      ask(k, (sameCeo = true) => {
        const ok = sameCeo && !!waits(id);
        if (!ok && current()) this.asked.delete(id);
        return ok;
      }, (delivered) => {
        if (!current()) return false;
        this.asked.delete(id);
        if (!delivered || !pending(id)) return false;
        const n = (this.undecided.get(id) ?? 0) + 1;
        this.undecided.set(id, n);
        if (n < MAX_REVIEW_CALLS) return false;
        leaveToBoss(board, id, t("server.objective.noDecision", { id }), ceo);
        return true;
      });
    }
  }
  // No project manager in the office: nobody will check these deliveries, so they wait for the boss. Returns them.
  unchecked(board: Board): Task[] {
    const o = this.open;
    if (o?.status !== "em_andamento") return [];
    const left = board.tasks.filter((k) => k.objectiveId === o.id && k.status === "review");
    for (const k of left) leaveToBoss(board, k.id, t("server.objective.noCeo", { id: k.id }), "system");
    return left;
  }
  // A task left review: its next delivery is a new one. Not when its own owner took it back: the calls already made for it
  // still count (and the one that may be out stays), so an owner cannot reset the limit of MAX_REVIEW_CALLS.
  taskChanged(k: Task, by?: string) {
    if (k.status === "review" || (by === k.owner && k.status !== "done")) return;
    this.asked.delete(k.id);
    this.undecided.delete(k.id);
  }

  // The board changed: all tasks done = objective done; no task left at all = closed.
  settle(board: Board) {
    const o = this.open;
    if (!o || (o.status !== "em_andamento" && o.status !== "pausado")) return;
    const mine = board.tasks.filter((k) => k.objectiveId === o.id);
    if (!mine.length) this.move(o, "encerrado");
    else if (mine.every((k) => k.status === "done")) this.move(o, "concluido");
  }

  // Resumes after a pause: everything not yet started counts as approved again.
  resume(board: Board) {
    const o = this.open;
    if (o?.status !== "pausado") throw new ObjectiveError("wrongStatus");
    for (const k of board.tasks) if (k.objectiveId === o.id && k.status === "todo") board.markTask(k.id, { autoStart: "user" });
    this.asked.clear(); // a call that was lost while it stood still is made again
    this.undecided.clear();
    this.move(o, "em_andamento");
  }

  // The boss drops it. Tasks already on the board stay there, but nothing more begins by itself.
  cancel(board: Board): Objective {
    const o = this.open;
    if (!o) throw new ObjectiveError("wrongStatus");
    this.move(o, "encerrado");
    for (const k of board.tasks) if (k.objectiveId === o.id && k.autoStart) board.markTask(k.id, { autoStart: null });
    return o;
  }

  // After a restart nobody works on anything: the boss resumes with one click instead of work starting on its own.
  pauseAtStart(board: Board, note: string) {
    const o = this.open;
    if (o?.status !== "em_andamento") return;
    this.move(o, "pausado");
    for (const k of [...board.tasks]) if (k.objectiveId === o.id && k.status === "doing") board.updateTask(k.id, { status: "todo", note }, "system");
  }
}
