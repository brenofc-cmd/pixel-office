// Who is working in Claude Code outside the office: sessions come from `claude agents --json`, subagents from the
// *.meta.json files of the live sessions. Read only: nothing is written to disk, no conversation file is ever opened,
// and nothing the command or the files say is logged (only the reason of an empty list). A session's `name` and a
// subagent's `description` are the only free text that goes to the screen, as `task` (and, outside a git repository, the
// session's name as `project` too): one short clean line. A session's folder never leaves the server: of the repository
// it is in, only the folder's name does, and looking for `.git` only checks that it exists.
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
  task?: string;
  project: string;
  projectId: string; // opaque, the same while the server runs; "" for a parked session
  lead?: true;       // only on the project's oldest interactive session
  parked?: true;     // a background session with no process open: not part of any project
  state: "working" | "waiting" | "idle";
  since: number;
}
export interface Snapshot { list: Visitor[]; reason: null | "off" | "missing" | "failed" | "format" }

const EVERY_MS = 3000;
const TIMEOUT_MS = 10_000;
const MAX_OUTPUT = 1024 * 1024;
const SUBAGENT_FRESH_MS = 60 * 60_000; // `finished` is what ends a subagent: this only covers orphans
const FAILURES_TO_EMPTY = 3;
const TASK_MAX = 80;
const STATES: Record<string, Visitor["state"]> = { busy: "working", waiting: "waiting", idle: "idle" };
// a background session without `status` says how it is in `state`
const BACKGROUND_STATES: Record<string, Visitor["state"]> = { blocked: "waiting", working: "working", running: "working", busy: "working" };
const stateOf = (map: Record<string, Visitor["state"]>, v: unknown) => (typeof v === "string" && Object.hasOwn(map, v) && map[v]) || "idle";
const REPO_TTL_MS = 30_000;

const empty = (reason: Snapshot["reason"]): Snapshot => ({ list: [], reason });
const text = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
// one line without control or text-direction characters, cut without splitting a character in two
const lineOf = (v: unknown) => (typeof v === "string" ? v.replace(/[\s\p{Cc}\p{Bidi_Control}]+/gu, " ").trim() : "");
const taskOf = (v: unknown) => {
  const line = lineOf(v);
  return Array.from(line).slice(0, TASK_MAX).join("").trim() || undefined;
};
// the name Claude Code gives a session nobody named: the folder plus a suffix, as in "pixel-office-00"
const slug = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "-");
const automaticName = (name: string, folder: string) => {
  const found = /^(.*)-[0-9a-f]{2}$/.exec(slug(name));
  return !!found && found[1] === slug(folder);
};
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

// how a folder is compared: Windows does not tell upper from lower case
const folderKey = (dir: string) => (process.platform === "win32" ? path.resolve(dir).toLowerCase() : path.resolve(dir));
const repos = new Map<string, { repo: string | undefined; until: number }>();

// The folder of the git repository `cwd` is in (itself or one above). The home folder and the disk root never count.
async function repoOf(cwd: string): Promise<string | undefined> {
  if (!path.isAbsolute(cwd)) return undefined; // never looked up from the server's own folder
  const key = folderKey(cwd), now = Date.now();
  const kept = repos.get(key);
  if (kept && kept.until > now) return kept.repo;
  const home = folderKey(os.homedir());
  let repo: string | undefined;
  for (let dir = path.resolve(cwd); path.dirname(dir) !== dir; dir = path.dirname(dir)) {
    if (folderKey(dir) !== home && (await mtime(path.join(dir, ".git"))) !== undefined) { repo = dir; break; }
  }
  repos.set(key, { repo, until: now + REPO_TTL_MS });
  return repo;
}

// Opaque ids: a counter per key, kept while the server runs. Nothing of the key (a path, a title) can be read from them.
const projectIds = new Map<string, string>();
const sessionProjects = new Map<string, string>(); // session id -> the id it had last
let lastId = 0;

// A conversation renamed outside a repository has a new key. It keeps its id (the room stays where it is) when nobody has
// that key yet and no other live session is under the old id; the old key is forgotten, so its title separates again.
function projectIdOf(session: string, key: string, others: Array<{ id: string; key: string }>) {
  let id = projectIds.get(key);
  if (!id) {
    const old = sessionProjects.get(session);
    if (old && !others.some((o) => projectIds.get(o.key) === old)) {
      id = old;
      for (const [k, v] of projectIds) if (v === old) projectIds.delete(k);
    } else id = `p${++lastId}`;
    projectIds.set(key, id);
  }
  sessionProjects.set(session, id);
  return id;
}

// Inside a repository the project is the repository. Outside, each conversation is one: only those with the same folder
// and the same title are put together, so one without a title stays alone.
async function projectOf(s: Session) {
  const repo = s.cwd ? await repoOf(s.cwd) : undefined;
  if (repo) return { key: JSON.stringify(["git", folderKey(repo)]), project: path.basename(repo) };
  const key = s.cwd && s.title ? ["title", folderKey(s.cwd), s.title] : ["session", s.id];
  return { key: JSON.stringify(key), project: taskOf(s.title) ?? s.folder };
}

interface Session {
  id: string; name: string; task?: string; state: Visitor["state"]; startedAt?: number;
  cwd: string; folder: string; title: string; // `cwd` never leaves the server
  background: boolean; parked: boolean;
}

function parseSessions(out: string): Session[] | null {
  let raw: unknown;
  try { raw = JSON.parse(out); } catch { return null; }
  if (!Array.isArray(raw)) return null;
  const found: Session[] = [];
  for (const x of raw as Array<Record<string, unknown> | null>) {
    // the id becomes a folder name below: anything that could leave the folder is dropped
    if (typeof x?.sessionId !== "string" || !/^[\w-]+$/.test(x.sessionId)) continue;
    const cwd = typeof x.cwd === "string" ? x.cwd : "";
    const folder = path.win32.basename(cwd);
    const title = typeof x.name === "string" && !automaticName(x.name, folder) ? lineOf(x.name) : "";
    const background = x.kind === "background";
    found.push({
      id: x.sessionId,
      name: folder.slice(0, 40) || "Claude Code",
      task: taskOf(title),
      cwd, folder, title, background,
      parked: background && x.pid == null, // only whether there is a pid is looked at
      state: background && typeof x.status !== "string" ? stateOf(BACKGROUND_STATES, x.state) : stateOf(STATES, x.status),
      startedAt: typeof x.startedAt === "number" ? x.startedAt : undefined,
    });
  }
  return raw.length && !found.length ? null : found;
}

type Placed = Session & { project: string; projectId: string };

// The project of every session and who leads it: the oldest interactive one (startedAt, then id). Parked ones are outside.
async function placed(sessions: Session[]): Promise<{ list: Placed[]; leads: Set<string> }> {
  const keyed = [];
  for (const s of sessions) keyed.push({ s, ...(await projectOf(s)) });
  const live = keyed.filter((x) => !x.s.parked).map((x) => ({ id: x.s.id, key: x.key }));
  const list: Placed[] = keyed.map(({ s, key, project }) => (
    { ...s, project, projectId: s.parked ? "" : projectIdOf(s.id, key, live.filter((o) => o.id !== s.id)) }));
  const oldest = new Map<string, Placed>();
  const age = (s: Placed) => s.startedAt ?? Number.MAX_SAFE_INTEGER;
  for (const s of list) {
    if (s.parked || s.background) continue;
    const old = oldest.get(s.projectId);
    if (!old || age(s) < age(old) || (age(s) === age(old) && s.id < old.id)) oldest.set(s.projectId, s);
  }
  return { list, leads: new Set([...oldest.values()].map((s) => s.id)) };
}

async function subagentsOf(sessions: Placed[], now: number): Promise<Array<Omit<Visitor, "since"> & { seen: number }>> {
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
        found.push({
          id: `${s.id}/${agent}`, kind: "subagent", parentId: s.id,
          name: text(meta.agentType, 40) || "subagent",
          task: taskOf(meta.description),
          project: s.project, projectId: s.projectId, state: "working", seen: written,
        });
      }
    }
  }
  return found;
}

// Keeps what was last seen of each visitor, so `since` is the last change of state. Two reads never run at once.
// A failed read answers with the last list; only the third in a row empties it and gives the reason.
// With nothing seen before (first read, after the list was emptied or forget()), a session's `since` is 0: unknown.
export function createVisitorReader({ timeoutMs = TIMEOUT_MS } = {}) {
  let known: Map<string, { state: Visitor["state"]; since: number }> | undefined;
  let last: Snapshot | undefined;
  let failures = 0;
  const forget = () => { known = undefined; last = undefined; failures = 0; };
  const failed = (reason: Snapshot["reason"]) => {
    if (last && ++failures < FAILURES_TO_EMPTY) return last;
    forget();
    return empty(reason);
  };
  let running: Promise<Snapshot> | undefined;

  async function read(): Promise<Snapshot> {
    const run = await runCommand(timeoutMs);
    if ("reason" in run) return failed(run.reason);
    const all = parseSessions(run.out);
    if (!all) return failed("format");
    // the employees are already in the office
    const { list: sessions, leads } = await placed(all.filter((s) => !officeSessions.has(s.id)));
    const now = Date.now();
    const subagents = await subagentsOf(sessions.filter((s) => !s.parked), now); // no process, nobody to have called one
    const next: NonNullable<typeof known> = new Map();
    const since = (id: string, state: Visitor["state"], first: number) => {
      const old = known?.get(id);
      const at = !old ? first : old.state === state ? old.since : now;
      next.set(id, { state, since: at });
      return at;
    };
    const list: Visitor[] = [
      ...sessions.map((s): Visitor => ({
        id: s.id, kind: "session", name: s.name, ...(s.task && { task: s.task }), project: s.project, projectId: s.projectId,
        ...(leads.has(s.id) && { lead: true as const }), ...(s.parked && { parked: true as const }),
        state: s.state, since: since(s.id, s.state, known ? s.startedAt ?? now : 0),
      })),
      ...subagents.map(({ seen, task, ...a }): Visitor => ({ ...a, ...(task && { task }), since: since(a.id, a.state, seen) })),
    ];
    known = next;
    failures = 0;
    return (last = { list: list.sort((a, b) => (a.id < b.id ? -1 : 1)), reason: null }); // stable order: "changed" means changed
  }

  return Object.assign(() => (running ??= read().catch(() => failed("failed")).finally(() => { running = undefined; })), { forget });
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
  // nobody is watching: what was seen is dropped, so a screen that opens later is not shown who already left
  const drop = () => { read.forget(); last = empty(null); };
  const tick = async () => {
    clearTimeout(timer);
    if (busy || stopped) return;
    if (!hasClients()) return drop();
    busy = true;
    try {
      if (!enabled()) read.forget();
      const next = enabled() ? await read() : empty("off");
      if (!stopped) publish(enabled() ? next : empty("off"));
    } catch { /* a screen that failed to receive must not stop the loop */ }
    busy = false;
    if (!hasClients()) drop();
    else if (!stopped) timer = setTimeout(tick, everyMs).unref();
  };

  return {
    poke: () => void tick(),
    current: (): Snapshot => (enabled() ? last : empty("off")),
    stop: () => { stopped = true; clearTimeout(timer); },
  };
}
