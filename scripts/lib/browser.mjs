// Headless Chrome/Edge over the DevTools protocol, for the screen tests. No new dependency (ws is already one).
// Actions are real mouse and keyboard events; eval() is only for reading the page. errors holds console errors and exceptions.
//   const b = await launch(); // null when no browser is installed
//   await b.goto(url); await b.click(sel); await b.type(sel, text); await b.shot(file); await b.close();
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import WebSocket from "ws";

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// PIXEL_OFFICE_BROWSER, when set, is the only place looked at.
export function findBrowser(env = process.env) {
  let list;
  if (env.PIXEL_OFFICE_BROWSER) list = [env.PIXEL_OFFICE_BROWSER];
  else if (process.platform === "win32") {
    const roots = [env.PROGRAMFILES, env["PROGRAMFILES(X86)"], env.LOCALAPPDATA].filter(Boolean);
    list = ["Google/Chrome/Application/chrome.exe", "Microsoft/Edge/Application/msedge.exe"].flatMap((p) => roots.map((r) => path.join(r, p)));
  } else if (process.platform === "darwin") {
    list = ["/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge"];
  } else {
    const dirs = (env.PATH || "").split(path.delimiter).filter(Boolean);
    list = ["google-chrome", "chromium", "chromium-browser", "microsoft-edge"].flatMap((n) => dirs.map((d) => path.join(d, n)));
  }
  return list.find((p) => fs.existsSync(p)) ?? null;
}

export async function launch({ width = 1366, height = 850 } = {}) {
  const exe = findBrowser();
  if (!exe) return null;
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "po-browser-"));
  const proc = spawn(exe, ["--headless=new", "--remote-debugging-port=0", `--user-data-dir=${dir}`, "--no-first-run", `--window-size=${width},${height}`, "about:blank"], { stdio: "ignore" });
  let failed = null;
  proc.on("error", (e) => { failed = e; });
  let ws;
  // only what was started here is closed, and only its temporary profile is removed
  async function close() {
    if (ws?.readyState === WebSocket.OPEN) {
      try { await Promise.race([send("Browser.close"), sleep(3000)]); } catch {}
      ws.close();
    }
    for (let i = 0; i < 20 && proc.exitCode === null && !failed; i++) await sleep(250);
    proc.kill();
    try { fs.rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 }); } catch {}
  }

  let next = 0;
  const pending = new Map(), errors = [], handlers = new Map();
  const send = (method, params = {}) => new Promise((res, rej) => {
    const id = ++next;
    const timer = setTimeout(() => { pending.delete(id); rej(new Error(`browser did not answer ${method}`)); }, 30e3);
    pending.set(id, { res, rej, timer });
    ws.send(JSON.stringify({ id, method, params }));
  });
  const evaluate = async (expression) => (await send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true })).result.value;

  try {
    let port;
    for (let i = 0; i < 80 && !port && !failed; i++) {
      await sleep(250);
      try { port = fs.readFileSync(path.join(dir, "DevToolsActivePort"), "utf8").split("\n")[0]; } catch {}
    }
    if (!port) throw new Error(`the browser did not start: ${failed?.message ?? exe}`);
    const page = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find((x) => x.type === "page");
    ws = new WebSocket(page.webSocketDebuggerUrl);
    await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
    ws.onmessage = (m) => {
      const x = JSON.parse(m.data);
      if (x.id) {
        const p = pending.get(x.id);
        if (!p) return;
        pending.delete(x.id);
        clearTimeout(p.timer);
        x.error ? p.rej(new Error(x.error.message)) : p.res(x.result);
        return;
      }
      const p = x.params;
      if (x.method === "Runtime.exceptionThrown") errors.push("exception: " + (p.exceptionDetails.exception?.description || p.exceptionDetails.text));
      if (x.method === "Runtime.consoleAPICalled" && ["error", "assert"].includes(p.type)) errors.push("console: " + p.args.map((a) => a.value ?? a.description).join(" "));
      if (x.method === "Log.entryAdded" && p.entry.level === "error") errors.push(`log: ${p.entry.text} ${p.entry.url || ""}`);
      handlers.get(x.method)?.(p);
    };
    for (const d of ["Runtime", "Log", "Page"]) await send(`${d}.enable`);
    await send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: false });
  } catch (e) {
    await close();
    throw e;
  }

  async function waitFor(expression, secs = 30) {
    for (let i = 0; i < secs * 4; i++) { if (await evaluate(expression)) return true; await sleep(250); }
    throw new Error("timeout waiting: " + expression);
  }
  // center of a visible element that is really on top there (so the click lands on it)
  async function point(sel) {
    const js = `(() => { const e = document.querySelector(${JSON.stringify(sel)}); if (!e || e.disabled) return null; e.scrollIntoView({block:"nearest"}); const r = e.getBoundingClientRect(); if (!r.width) return null; const x = r.x + r.width/2, y = r.y + r.height/2, top = document.elementFromPoint(x, y); return e === top || e.contains(top) ? {x, y} : null; })()`;
    for (let i = 0; i < 60; i++) { const p = await evaluate(js); if (p) return p; await sleep(250); }
    throw new Error("not clickable: " + sel);
  }
  // one press and release at a point; count is the click's `detail` (2 = second click of a double click)
  async function clickAt(p, count = 1) {
    await send("Input.dispatchMouseEvent", { type: "mouseMoved", x: p.x, y: p.y });
    for (const type of ["mousePressed", "mouseReleased"]) await send("Input.dispatchMouseEvent", { type, x: p.x, y: p.y, button: "left", clickCount: count });
  }
  async function click(sel) {
    const p = await point(sel);
    await clickAt(p);
    return p;
  }

  return {
    errors, send, waitFor, click, clickAt, close,
    eval: evaluate,
    on: (method, fn) => handlers.set(method, fn),
    async goto(url) { await send("Page.navigate", { url }); await sleep(500); await waitFor("document.readyState === 'complete'"); },
    async type(sel, text) { await click(sel); await send("Input.insertText", { text }); },
    async shot(file) { fs.writeFileSync(file, Buffer.from((await send("Page.captureScreenshot", { format: "png" })).data, "base64")); return file; },
    text: (sel) => evaluate(`document.querySelector(${JSON.stringify(sel)})?.innerText ?? null`),
  };
}
