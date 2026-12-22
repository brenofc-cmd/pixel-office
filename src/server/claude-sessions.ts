// Who is working in Claude Code outside the office: sessions come from `claude agents --json`, subagents from the
// *.meta.json files of the live sessions. Read only: nothing is written to disk, no conversation file is ever opened,
// and nothing the command or the files say is logged (only the reason of an empty list).
import { execFile } from "node:child_process";
import fsp from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { officeSessions } from "./employee.js";

export interface Visitor {
  id: string;
  kind: "session" | "subagent";
  parentId?: string;
  name: string;
  description?: string;
  project: string;
  state: "working" | "waiting" | "idle";
  since: number;
}
export interface Snapshot { list: Visitor[]; reason: null | "off" | "missing" | "failed" | "format" }

const EVERY_MS = 3000;
const TIMEOUT_MS = 10_000;
const MAX_OUTPUT = 1024 * 1024;
const SUBAGENT_FRESH_MS = 10 * 60_000;
const STATES: Record<string, Visitor["state"]> = { busy: "working", waiting: "waiting", idle: "idle" };

const empty = (reason: Snapshot["reason"]): Snapshot => ({ list: [], reason });
const text = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const mtime = async (file: string) => { try { return (await fsp.stat(file)).mtimeMs; } catch { return undefined; } };
const names = async (dir: string) => { try { return await fsp.readdir(dir); } catch { return []; } };

type Run = { out: string } | { reason: "missing" | "failed" };

function runCommand(timeout: number): Promise<Run> {
  const bin = process.env.PIXEL_OFFICE_CLAUDE_BIN || "claude";
  const script = bin.endsWith(".mjs");
  return new Promise((resolve) => {
    const child = execFile(script ? process.execPath : bin, [...(script ? [bin] : []), "agents", "--json"],
      { timeout, maxBuffer: MAX_OUTPUT, windowsHide: true, encoding: "utf8" },
      (err, out) => resolve(!err ? { out } : { reason: (err as NodeJS.ErrnoException).code === "ENOENT" ? "missing" : "failed" }));
    child.stdin?.end();
  });
}

interface Session { id: string; name: string; project: string; state: Visitor["state"]; startedAt?: number }

function parseSessions(out: string): Session[] | null {
  let raw: unknown;
  try { raw = JSON.parse(out); } catch { return null; }
  if (!Array.isArray(raw)) return null;
  const found: Session[] = [];
  for (const x of raw as Array<Record<string, unknown> | null>) {
    // the id becomes a folder name below: anything that could leave the folder is dropped
    if (typeof x?.sessionId !== "string" || !/^[\w-]+$/.test(x.sessionId)) continue;
    const project = typeof x.cwd === "string" ? path.win32.basename(x.cwd) : "";
    found.push({
      id: x.sessionId,
      name: text(x.name, 40) || project || x.sessionId.slice(0, 8),
      project,
      state: (typeof x.status === "string" && Object.hasOwn(STATES, x.status) && STATES[x.status]) || "idle",
      startedAt: typeof x.startedAt === "number" ? x.startedAt : undefined,
    });
  }
  return raw.length && !found.length ? null : found;
}

async function subagentsOf(sessions: Session[], now: number): Promise<Array<Omit<Visitor, "since"> & { seen: number }>> {
  const root = path.join(process.env.PIXEL_OFFICE_CLAUDE_DIR || process.env.CLAUDE_CONFIG_DIR || path.join(os.homedir(), ".claude"), "projects");
  const found: Array<Omit<Visitor, "since"> & { seen: number }> = [];
  for (const project of await names(root)) {
    for (const s of sessions) {
      const dir = path.join(root, project, s.id, "subagents");
      for (const file of await names(dir)) {
        const agent = /^(agent-[\w-]+)\.meta\.json$/.exec(file)?.[1];
        if (!agent) continue;
        const written = await mtime(path.join(dir, file));
        const active = (await mtime(path.join(dir, `${agent}.jsonl`))) ?? written; // stat only: the conversation is never opened
        if (written === undefined || active === undefined || active < (s.startedAt ?? 0) || now - active >= SUBAGENT_FRESH_MS) continue;
        let meta: Record<string, unknown>;
        try { meta = JSON.parse(await fsp.readFile(path.join(dir, file), "utf8")); } catch { continue; }
        if (!meta || meta.finished === true) continue;
        const description = text(meta.description, 80);
        found.push({
          id: `${s.id}/${agent}`, kind: "subagent", parentId: s.id,
          name: text(meta.agentType, 40) || "subagent",
          ...(description ? { description } : {}),
          project: s.project, state: "working", seen: written,
        });
      }
    }
  }
  return found;
}

// Keeps what was last seen of each visitor, so `since` is the last change of state. Two reads never run at once.
export function createVisitorReader({ timeoutMs = TIMEOUT_MS } = {}): () => Promise<Snapshot> {
  let known = new Map<string, { state: Visitor["state"]; since: number }>();
  let running: Promise<Snapshot> | undefined;

  async function read(): Promise<Snapshot> {
    const run = await runCommand(timeoutMs);
    if ("reason" in run) return empty(run.reason);
    const all = parseSessions(run.out);
    if (!all) return empty("format");
    const sessions = all.filter((s) => !officeSessions.has(s.id)); // the employees are already in the office
    const now = Date.now();
    const subagents = await subagentsOf(sessions, now);
    const next: typeof known = new Map();
    const since = (id: string, state: Visitor["state"], first: number) => {
      const old = known.get(id);
      const at = !old ? first : old.state === state ? old.since : now;
      next.set(id, { state, since: at });
      return at;
    };
    const list: Visitor[] = [
      ...sessions.map((s): Visitor => ({ id: s.id, kind: "session", name: s.name, project: s.project, state: s.state, since: since(s.id, s.state, s.startedAt ?? now) })),
      ...subagents.map(({ seen, ...a }): Visitor => ({ ...a, since: since(a.id, a.state, seen) })),
    ];
    known = next;
    return { list: list.sort((a, b) => (a.id < b.id ? -1 : 1)), reason: null }; // stable order: "changed" means changed
  }

  return () => (running ??= read().catch(() => empty("failed")).finally(() => { running = undefined; }));
}

export interface VisitorWatcherOptions {
  hasClients: () => boolean;
  enabled: () => boolean;
  send: (snapshot: Snapshot) => void; // only called when something changed
  everyMs?: number;
}

// Reads every few seconds, only while a screen is open. Call poke() when one connects (or the setting changes).
export function watchVisitors({ hasClients, enabled, send, everyMs = EVERY_MS }: VisitorWatcherOptions) {
  const read = createVisitorReader();
  let last = empty(null);
  let timer: NodeJS.Timeout | undefined;
  let busy = false, stopped = false;

  const publish = (next: Snapshot) => {
    if (JSON.stringify(next) === JSON.stringify(last)) return;
    last = next;
    send(next);
  };
  const tick = async () => {
    clearTimeout(timer);
    if (busy || stopped || !hasClients()) return;
    busy = true;
    try {
      const next = enabled() ? await read() : empty("off");
      if (!stopped) publish(enabled() ? next : empty("off"));
    } catch { /* a screen that failed to receive must not stop the loop */ }
    busy = false;
    if (!stopped && hasClients()) timer = setTimeout(tick, everyMs).unref();
  };

  return {
    poke: () => void tick(),
    current: (): Snapshot => (enabled() ? last : empty("off")),
    stop: () => { stopped = true; clearTimeout(timer); },
  };
}
