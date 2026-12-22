// A stand-in for the Claude Code program, for tests: it speaks the Agent SDK's JSON-per-line protocol, calls no model and
// spends nothing. Point PIXEL_OFFICE_SDK_EXECUTABLE at this file. What it does with a message is chosen by a directive
// found in the message's text (the first one wins; without one it answers a fixed line):
//   fake:plan=<base64 JSON>  calls the office tool submit_plan        (build it with fakePlan(tasks))
//   fake:done                calls update_task {status: "done"} on the task "#<id>" last named before the directive
//   fake:wait                stays busy until interrupted
//   fake:approve             the project manager's check: update_task {status: "done"} on that task
//   fake:return              sends that task back (status "todo" with a note); fake:return-once approves it the second time
//   fake:pass                answers without deciding anything
//   fake:tool=<base64 JSON>  calls the office tool {name, args}
// PIXEL_OFFICE_FAKE_LOG, if set, receives one JSON line per event: {pid, event: "start" | "message" | "tool" | "interrupt", ...}.
import fs from "node:fs";
import path from "node:path";
import readline from "node:readline";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";

export const FAKE_CLAUDE = fileURLToPath(import.meta.url);
export const FAKE_COST = 0.01; // per message answered
export const fakePlan = (tasks) => `fake:plan=${Buffer.from(JSON.stringify(tasks)).toString("base64")}`;

function main() {
  const at = process.argv.indexOf("--resume");
  const session = at > 0 ? process.argv[at + 1] : crypto.randomUUID();
  const model = "fake-claude";
  const log = (event, data = {}) => { if (process.env.PIXEL_OFFICE_FAKE_LOG) fs.appendFileSync(process.env.PIXEL_OFFICE_FAKE_LOG, JSON.stringify({ pid: process.pid, event, ...data }) + "\n"); };
  const send = (m) => process.stdout.write(JSON.stringify(m) + "\n");
  const emit = (m) => send({ ...m, session_id: session, uuid: crypto.randomUUID() });
  const say = (content) => emit({ type: "assistant", parent_tool_use_id: null, message: { id: crypto.randomUUID(), type: "message", role: "assistant", model, content: [content], usage: { input_tokens: 1, output_tokens: 1 } } });

  const replies = new Map(); // control requests of ours waiting for the SDK's answer
  const ask = (request) => new Promise((resolve, reject) => {
    const request_id = crypto.randomUUID();
    replies.set(request_id, { resolve, reject });
    send({ type: "control_request", request_id, request });
  });
  let rpc = 0;
  async function tool(name, args) {
    say({ type: "tool_use", id: crypto.randomUUID(), name: `mcp__office__${name}`, input: args });
    const res = await ask({ subtype: "mcp_message", server_name: "office", message: { jsonrpc: "2.0", id: ++rpc, method: "tools/call", params: { name, arguments: args } } });
    const { result, error } = res.mcp_response ?? {};
    const text = error?.message ?? (result?.content ?? []).map((c) => c.text ?? "").join("\n");
    log("tool", { name, args, ok: !error && !result?.isError, text });
    return text;
  }

  const returned = new Set(); // tasks already sent back once by fake:return-once
  let spent = 0, stop; // stop: ends the turn that is waiting for an interrupt
  async function turn(text) {
    log("message", { text });
    emit({ type: "system", subtype: "init", model, cwd: process.cwd(), tools: [], mcp_servers: [], permissionMode: "default" });
    const call = /fake:tool=([A-Za-z0-9+/=]+)/.exec(text);
    const found = /fake:(plan=([A-Za-z0-9+/=]+)|done|wait|approve|return-once|return|pass)/.exec(text);
    let answer = "ok (fake)", interrupted = false;
    if (call) { const { name, args } = JSON.parse(Buffer.from(call[1], "base64").toString("utf8")); answer = await tool(name, args); }
    else if (found?.[2]) answer = await tool("submit_plan", { tasks: JSON.parse(Buffer.from(found[2], "base64").toString("utf8")) });
    else if (["done", "approve", "return", "return-once"].includes(found?.[1])) {
      const id = [...text.slice(0, found.index).matchAll(/#(\d+)/g)].at(-1)?.[1];
      const back = found[1] === "return" || (found[1] === "return-once" && !returned.has(id));
      if (back) returned.add(id);
      if (id) answer = await tool("update_task", { id: Number(id), status: back ? "todo" : "done", note: back ? "missing (fake)" : "done (fake)" });
    } else if (found?.[1] === "wait") {
      await new Promise((resolve) => { stop = resolve; });
      stop = undefined;
      interrupted = true;
    }
    if (!interrupted) say({ type: "text", text: answer });
    spent += FAKE_COST;
    emit({ type: "result", subtype: interrupted ? "error_during_execution" : "success", is_error: interrupted, ...(interrupted ? { errors: ["interrupted"] } : { result: answer }),
      duration_ms: 1, duration_api_ms: 0, num_turns: 1, total_cost_usd: Number(spent.toFixed(4)), usage: {}, modelUsage: {}, permission_denials: [] });
  }

  let chain = Promise.resolve(); // one message at a time, as the real program
  log("start", { session });
  const input = readline.createInterface({ input: process.stdin });
  input.on("line", (line) => {
    let m;
    try { m = JSON.parse(line); } catch { return; }
    if (m.type === "control_request") {
      // initialize, interrupt and whatever else: acknowledged
      send({ type: "control_response", response: { subtype: "success", request_id: m.request_id, response: m.request.subtype === "mcp_status" ? { mcpServers: [] } : {} } });
      if (m.request.subtype === "interrupt") { log("interrupt"); stop?.(); }
    } else if (m.type === "control_response") {
      const w = replies.get(m.response.request_id);
      replies.delete(m.response.request_id);
      if (m.response.subtype === "success") w?.resolve(m.response.response ?? {});
      else w?.reject(new Error(m.response.error));
    } else if (m.type === "user") {
      const c = m.message?.content;
      const text = typeof c === "string" ? c : (c ?? []).map((b) => b.text ?? "").join("\n");
      chain = chain.then(() => turn(text)).catch((err) => { process.stderr.write(`fake-claude: ${err.stack ?? err}\n`); process.exit(1); });
    }
  });
  // the SDK closed our input: finish what is being answered and leave (a waiting turn has nobody left to wait for)
  input.on("close", () => { stop?.(); chain.then(() => process.stdout.write("", () => process.exit(0))); setTimeout(() => process.exit(0), 2000).unref(); });
}

if (process.argv[1] && path.resolve(process.argv[1]) === FAKE_CLAUDE) main();
