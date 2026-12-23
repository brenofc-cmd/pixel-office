// Open the day (🎯 in the top bar): hand the objective to the project manager, approve the plan once, follow it, resume or end.
// The same screen is the control room: what waits for the boss, pause / stop all / resume, spend and quota, who does what.
// Everything shown comes from the server; only what is being typed lives here.
const objectiveUI = (() => {
  const modal = wireModal("objectiveModal", "objectiveClose", () => { const u = ui.get(state.office); if (u) { u.sure = u.sureStop = false; u.error = ""; } });
  const body = $("objectiveBody");
  const ui = new Map(); // office id → drafts and what is open on screen
  let shown = "";

  function local(id = state.office) {
    let u = ui.get(id);
    if (!u) { u = { title: "", doneWhen: "", feedback: "", adjust: false, sure: false, sureStop: false, fresh: false, busy: false, error: "", key: "" }; ui.set(id, u); }
    return u;
  }
  // a new objective or a new status: whatever was open or failed belongs to the old one
  function sync() {
    const u = local(), x = cur()?.board?.objective;
    const key = x ? `${x.id}:${x.status}` : "none";
    if (cur()?.board && u.key !== key) Object.assign(u, { key, feedback: "", adjust: false, sure: false, fresh: false, error: "" });
    return u;
  }

  const manager = () => [...(cur()?.employees.values() ?? [])].find((e) => e.manager);
  const nameOf = (id) => cur()?.employees.get(id)?.name || id;
  const esc = (key, vars) => escapeHtml(t(key, vars));
  const stopped = (x) => x?.status === "rascunho" && ["idle", "error"].includes(manager()?.status);

  const halted = () => cur()?.board?.halt; // "pause" | "stop" | undefined
  const tasksNow = () => cur()?.board?.tasks || [];
  // a task of the open objective in review is the project manager's to check, not the boss's
  const managerChecks = (k) => { const x = cur()?.board?.objective; return !!x && k.objectiveId === x.id && ["em_andamento", "pausado"].includes(x.status) && !!manager(); };

  // ---------- stopped without delivering ----------
  // A task in progress whose owner is free and asks for nothing, seen like that for a while: nobody is on it.
  const STALLED_MS = 30e3;
  const stalledSince = new Map(); // office:task → first time seen like this
  // A new attempt the office itself scheduled after a passing provider error is not "stopped": its activity log says until when.
  const retryUntil = new Map(); // office:task → when that attempt is due
  const logRead = new Set(); // offices whose log was read since the connection came up
  function noteRetry(officeId, ev) {
    if (ev?.kind !== "emp_retry" || ev.task === undefined) return;
    const key = `${officeId}:${ev.task}`;
    retryUntil.set(key, Math.max(retryUntil.get(key) || 0, ev.ts + (ev.data?.sec || 0) * 1000));
    stalledSince.delete(key);
  }
  // the page may have been opened in the middle of the wait; a restart of the server drops what was scheduled before it
  async function readLog(officeId) {
    logRead.add(officeId);
    try {
      const { events } = await api("GET", `/api/offices/${encodeURIComponent(officeId)}/activity?limit=1000`); // newest first
      for (const ev of events) { if (ev.kind === "server_start") break; noteRetry(officeId, ev); }
      renderButton();
      if (modal.open) render();
    } catch { logRead.delete(officeId); }
  }
  function watch() {
    if (!state.online) { logRead.clear(); retryUntil.clear(); }
    const seen = new Set();
    for (const [officeId, o] of state.offices) {
      const x = o.board?.objective;
      if (!state.online) continue;
      if (!logRead.has(officeId)) readLog(officeId);
      if (o.board?.halt) continue;
      for (const k of o.board?.tasks || []) {
        const e = o.employees.get(k.owner);
        if (k.status !== "doing" || e?.status !== "idle" || e.pending.length || e.compacting || (x?.status === "pausado" && k.objectiveId === x.id)) continue;
        const key = `${officeId}:${k.id}`;
        if (Date.now() < retryUntil.get(key)) continue;
        seen.add(key);
        if (!stalledSince.has(key)) stalledSince.set(key, Date.now());
      }
    }
    for (const key of stalledSince.keys()) if (!seen.has(key)) stalledSince.delete(key);
  }
  const stalled = () => tasksNow().filter((k) => Date.now() - (stalledSince.get(`${state.office}:${k.id}`) ?? Date.now()) > STALLED_MS);

  function renderButton() {
    const x = cur()?.board?.objective, badge = $("objectiveBadge"), btn = $("btnObjective");
    const approve = x?.status === "aguardando_aprovacao";
    badge.hidden = !(approve || halted() || x?.status === "pausado" || stopped(x) || stalled().length);
    btn.classList.toggle("attention", approve);
    btn.title = x ? `${t("ui.objective.tip")}\n${t(`ui.objective.st.${x.status}`)}` : t("ui.objective.tip");
  }

  // ---------- pieces ----------
  const button = (act, label, cls = "ghost", off = false, extra = "") =>
    `<button type="button" class="btn ${cls}" data-act="${act}"${extra}${off || local().busy ? " disabled" : ""}>${escapeHtml(label)}</button>`;
  const doneLine = (text) => (text ? `<div class="obj-done"><b>${esc("ui.objective.doneLabel")}:</b> ${escapeHtml(text)}</div>` : "");
  const notice = (icon, text, hint = "") => `<div class="obj-notice"><div class="obj-ico">${icon}</div><div>${escapeHtml(text)}</div>${hint ? `<small class="muted">${escapeHtml(hint)}</small>` : ""}</div>`;
  const head = (x) => `<div class="obj-head"><span class="obj-st obj-st-${escapeHtml(x.status)}">${esc(`ui.objective.st.${x.status}`)}</span><h3>${escapeHtml(x.title)}</h3>${doneLine(x.doneWhen)}</div>`;

  // ---------- control room ----------
  // What waits for the boss, first on the screen. Same source as the inbox, without ideas and the manager's own checks.
  function waiting(x) {
    const rows = [];
    const row = (icon, text, detail, label, act, id = "") => rows.push(`<li><button type="button" class="ctl-wait" data-act="${act}" data-id="${escapeHtml(String(id))}"><i>${icon}</i><span class="ctl-text"><b>${escapeHtml(text)}</b>${detail ? `<small>${escapeHtml(detail)}</small>` : ""}</span><span class="ctl-go">${escapeHtml(label)}</span></button></li>`);
    const chat = t("ui.control.go.chat"), task = t("ui.control.go.task");
    if (x?.status === "aguardando_aprovacao") row("📝", t("ui.control.wait.plan"), x.title, t("ui.control.go.plan"), "plan");
    if (stopped(x) && !halted()) row("⚠", t("ui.control.wait.noPlan", { name: manager().name }), x.title, t("ui.control.go.plan"), "plan");
    for (const k of stalled()) row("⚠", t("ui.control.wait.stalled", { name: nameOf(k.owner), title: k.title }), "", chat, "chat", k.owner);
    for (const it of inboxUI.items()) {
      const { group, e, a, k } = it;
      if (group === "asks") row("🔐", t("ui.control.wait.ask", { name: e.name }), a.title || a.toolName, chat, "chat", e.id);
      else if (group === "questions") row("💬", t("ui.control.wait.question", { name: e.name }), a.input?.questions?.[0]?.question || a.title, chat, "chat", e.id);
      else if (group === "errors") row("⚠", t("ui.control.wait.error", { name: e.name }), "", chat, "chat", e.id);
      else if (group === "blocked") row("⛔", t("ui.control.wait.blocked", { title: k.title }), k.returns >= 2 ? t("ui.control.why.returnedTwice") : k.notes?.[k.notes.length - 1]?.text, task, "open", k.id);
      else if (group === "review" && !managerChecks(k)) row("🔍", t("ui.control.wait.review", { title: k.title }), nameOf(k.owner), task, "open", k.id);
    }
    if (!rows.length) return `<div class="ctl-calm">✓ ${esc("ui.control.nothing")}</div>`;
    return `<section class="ctl-waiting"><h3>${esc("ui.control.waiting", { n: rows.length })}</h3><ul>${rows.join("")}</ul></section>`;
  }

  function spend() {
    const c = cur()?.costs;
    if (!c) return esc("ui.control.spendLoading");
    const daily = Number(c.cap?.daily) || 0;
    const text = daily ? t("ui.control.spend", { spent: usd(c.today), cap: usd(daily) }) : t("ui.control.spendNoCap", { spent: usd(c.today) });
    return `${escapeHtml(text)}${c.cap?.reached ? ` <b class="ctl-bad">${esc("ui.control.capReached")}</b>` : ""}`;
  }
  // a window that has already reset says nothing about now
  function quota() {
    const q = state.quota;
    const known = (w) => w && !(w.resetsAt && w.resetsAt < Date.now());
    const pct = (label, w) => `${t(label)} ${known(w) ? `${Math.round(Number(w.pct) || 0)}%` : t("ui.control.unknown")}`;
    const parts = known(q?.claude?.fiveHour) || known(q?.claude?.week) ? [pct("ui.strip.q5h", q.claude.fiveHour), pct("ui.strip.qWeek", q.claude.week)] : [];
    if (known(q?.codex?.primary)) parts.push(pct("ui.strip.qCodex", q.codex.primary));
    return escapeHtml(t("ui.control.quota", { value: parts.join(" · ") || t("ui.control.unknown") }));
  }

  function controls(x) {
    const u = local(), halt = halted();
    let buttons;
    if (u.sureStop && halt !== "stop") buttons = `<div class="obj-sure"><span>${esc("ui.control.stopSure")}</span>${button("stopAll", t("ui.control.stopYes"), "danger")}${button("keepStop", t("ui.control.back"))}</div>`;
    else buttons = [
      // a paused objective with the office running (after a restart): it can be resumed, and the other tasks paused
      halt || x?.status === "pausado" ? button("resume", t("ui.control.resume"), "primary") : "",
      halt ? "" : button("pause", `⏸ ${t("ui.control.pause")}`),
      halt === "stop" ? "" : button("sureStop", `⏹ ${t("ui.control.stopAll")}`, "danger"),
    ].join("");
    const banner = halt ? `<div class="ctl-halt" role="status"><b>${halt === "stop" ? "⏹" : "⏸"} ${esc(`ui.control.halt.${halt}`)}</b><span>${esc(`ui.control.haltHint.${halt}`)}</span></div>` : "";
    return `<section class="ctl-bar${halt ? ` ctl-${escapeHtml(halt)}` : ""}">${banner}<div class="ctl-buttons">${buttons}</div><div class="ctl-numbers"><span>${spend()}</span><span>${quota()}</span></div></section>`;
  }

  // what each employee is doing now, and on which task
  function team() {
    const rows = [...(cur()?.employees.values() ?? [])].map((e) => {
      const busy = e.status === "working" || e.status === "waiting";
      const doing = busy ? tasksNow().filter((k) => k.owner === e.id && k.status === "doing") : [];
      const k = doing.find((y) => y.id === e.task) ?? (doing.length === 1 ? doing[0] : null);
      const status = e.compacting ? t("ui.chat.compacting") : STATUS_T[e.status] || e.status;
      return `<li><button type="button" data-act="chat" data-id="${escapeHtml(e.id)}"><i class="dot ${escapeHtml(e.status)}"></i><b>${escapeHtml(e.name)}</b><span>${escapeHtml(status)}</span><small>${k ? escapeHtml(`#${k.id} ${k.title}`) : ""}</small></button></li>`;
    });
    return `<h3>${esc("ui.control.team")}</h3>${rows.length ? `<ul class="ctl-team">${rows.join("")}</ul>` : `<div class="muted">${esc("ui.control.noTeam")}</div>`}`;
  }

  // ---------- objective ----------
  function form() {
    const pm = manager();
    if (!pm) return notice("🧑‍💼", t("ui.objective.noManager"));
    const off = local().busy || halted() ? " disabled" : "";
    return `<form class="obj-form">
      <label class="field"><span>${esc("ui.objective.label")}</span><textarea id="objTitle" data-draft="title" rows="2" maxlength="300" required placeholder="${esc("ui.objective.ph")}"></textarea></label>
      <label class="field"><span>${esc("ui.objective.doneLabel")}</span><textarea id="objDone" data-draft="doneWhen" rows="2" maxlength="2000" placeholder="${esc("ui.objective.donePh")}"></textarea></label>
      <div class="obj-actions"><button type="submit" class="btn primary big"${off}>${esc("ui.objective.submit", { name: pm.name })}</button>${halted() ? `<small class="muted">${esc("ui.control.resumeFirst")}</small>` : ""}</div>
    </form>`;
  }

  // the way out of an open objective, asked twice on the screen itself
  function leave(label, question, yes) {
    if (!local().sure) return button("sure", label, "ghost obj-leave");
    return `<div class="obj-sure"><span>${escapeHtml(question)}</span>${button("cancel", yes, "danger")}${button("keep", t("ui.objective.keep"))}</div>`;
  }
  const leaveDraft = () => leave(t("ui.objective.cancel"), t("ui.objective.cancelSure"), t("ui.objective.cancelYes"));

  function planning(x) {
    const pm = manager();
    const feedback = x.feedback ? `<blockquote class="obj-quote"><b>${esc("ui.objective.adjust")}:</b> ${escapeHtml(x.feedback)}</blockquote>` : "";
    let mid, main = "";
    if (!pm) mid = notice("🧑‍💼", t("ui.objective.noManager"));
    else if (stopped(x)) { mid = notice(halted() ? "⏸" : "⚠", halted() ? t("ui.control.why.planStopped") : t("ui.objective.stopped", { name: pm.name })); main = button("again", t("ui.objective.again"), "primary", !!halted()); }
    else mid = notice("📝", t("ui.objective.planning", { name: pm.name }), t("ui.objective.planningHint"));
    return `${head(x)}${feedback}${mid}<div class="obj-actions">${main}${leaveDraft()}</div>`;
  }

  function approval(x) {
    const u = local();
    const items = x.plan.map((it) => `<li class="obj-item">
      <div class="obj-item-top"><b>${escapeHtml(it.title)}</b><span class="obj-owner">${escapeHtml(nameOf(it.owner))}</span></div>
      ${it.detail ? `<div class="obj-detail">${escapeHtml(it.detail)}</div>` : ""}
      ${doneLine(it.doneWhen)}
      ${it.after.length ? `<div class="obj-after">⏳ ${esc("ui.objective.after", { list: it.after.map((n) => `${n}. ${x.plan[n - 1]?.title ?? ""}`).join(", ") })}</div>` : ""}
    </li>`).join("");
    const actions = u.adjust
      ? `<form class="obj-form"><label class="field"><span>${esc("ui.objective.adjust")}</span><textarea id="objFeedback" data-draft="feedback" rows="3" maxlength="4000" required placeholder="${esc("ui.objective.adjustPh")}"></textarea></label>
        <div class="obj-actions"><button type="submit" class="btn primary"${u.busy || halted() ? " disabled" : ""}>${esc("ui.objective.send")}</button>${button("back", t("ui.objective.back"))}</div></form>`
      : `<div class="obj-actions">${u.sure ? "" : `${button("approve", t("ui.objective.approve"), "primary big", !!halted())}${button("adjust", t("ui.objective.adjust"), "ghost", !!halted())}`}${leaveDraft()}</div>${halted() ? `<small class="muted">${esc("ui.control.resumeFirst")}</small>` : ""}`;
    return `${head(x)}<ol class="obj-list">${items}</ol>${actions}`;
  }

  // why a task of the running objective is not running, and the one thing to do about it
  function taskState(x, k, tasks) {
    const waits = (k.after || []).map((id) => tasks.find((y) => y.id === id)).filter((y) => y && y.status !== "done");
    const running = x.status === "em_andamento", halt = halted();
    const why = [];
    let start = "";
    if (k.returns > 0 && k.status !== "done") why.push(k.returns >= 2 && k.status === "blocked" ? t("ui.control.why.returnedTwice") : t("ui.control.why.returned", { n: k.returns }));
    if (k.status === "todo" && waits.length) why.push(t("ui.objective.waiting", { list: waits.map((y) => y.title).join(", ") }));
    else if (k.status === "todo" && halt) why.push(t(`ui.control.halt.${halt}`));
    else if (k.status === "todo" && running && k.autoStart) why.push(cur()?.costs?.cap?.reached ? t("ui.objective.held") : t("ui.objective.next", { name: nameOf(k.owner) }));
    else if (k.status === "todo") why.push(t("ui.objective.stoppedTask"));
    else if (k.status === "blocked") why.push(k.notes?.[k.notes.length - 1]?.text || "");
    else if (k.status === "review") why.push(!managerChecks(k) ? t("ui.control.why.yourReview") : halt || !running ? t("ui.control.why.checkHeld") : t("ui.control.why.check", { name: manager().name }));
    if (running && !halt && !waits.length && cur()?.employees.has(k.owner) && (k.status === "blocked" || (k.status === "todo" && !k.autoStart))) start = button("start", t("ui.objective.start"), "primary small", false, ` data-id="${Number(k.id)}"`);
    const line = why.filter(Boolean).join(" · ");
    return (line || start) ? `<div class="obj-wait"><span title="${escapeHtml(line)}">${escapeHtml(line)}</span>${start}</div>` : "";
  }

  function progress(x) {
    const tasks = (cur()?.board?.tasks || []).filter((k) => k.objectiveId === x.id);
    const done = tasks.filter((k) => k.status === "done").length;
    const items = tasks.map((k) => `<li class="obj-item obj-task-${escapeHtml(k.status)}" title="${k.doneWhen ? escapeHtml(`${t("ui.objective.doneLabel")}: ${k.doneWhen}`) : ""}">
      <div class="obj-item-top"><button type="button" class="obj-link" data-act="open" data-id="${Number(k.id)}">${escapeHtml(k.title)}</button><span class="obj-owner">${escapeHtml(nameOf(k.owner))}</span><span class="obj-status">${esc(`ui.board.status.${k.status}`)}</span></div>
      ${taskState(x, k, tasks)}
    </li>`).join("");
    const bar = tasks.length ? `<div class="obj-bar"><i style="width:${Math.round((done / tasks.length) * 100)}%"></i></div><small class="muted">${esc("ui.objective.progress", { done, n: tasks.length })}</small>` : "";
    let top = "", actions = "";
    // paused with no pause or stop from the boss: the office was restarted (the resume button is in the control bar)
    if (x.status === "pausado" && !halted()) top = `<div class="obj-banner">⏸ ${esc("ui.objective.paused")}</div>`;
    if (x.status === "concluido") actions = button("fresh", t("ui.objective.fresh"), "primary");
    else actions = leave(t("ui.objective.end"), t("ui.objective.endSure"), t("ui.objective.end"));
    return `${head(x)}${top}${bar}<ul class="obj-list">${items}</ul><div class="obj-actions">${actions}</div>`;
  }

  function render() {
    const u = sync(), board = cur()?.board, x = board?.objective;
    let html;
    if (!board) html = notice("⏳", t("ui.objective.loading"));
    else if (!x || (x.status === "concluido" && u.fresh)) html = form();
    else if (x.status === "rascunho") html = planning(x);
    else if (x.status === "aguardando_aprovacao") html = approval(x);
    else html = progress(x);
    if (board) html = `${waiting(x)}${controls(x)}<div class="ctl-objective">${html}</div>${team()}`;
    if (u.error) html = `<div class="obj-error" role="alert">${escapeHtml(u.error)}</div>${html}`;
    // most updates of the office change nothing here: leave the screen (and the caret) alone
    if (`${state.office}\n${html}` === shown) return;
    shown = `${state.office}\n${html}`;
    const at = body.contains(document.activeElement) ? document.activeElement : null;
    const caret = at?.dataset.draft ? [at.id, at.selectionStart, at.selectionEnd] : null;
    body.innerHTML = html;
    body.querySelectorAll("[data-draft]").forEach((el) => { el.value = u[el.dataset.draft]; });
    if (caret) { const el = $(caret[0]); if (el) { el.focus(); el.setSelectionRange(caret[1], caret[2]); } }
  }

  // ---------- actions ----------
  // One request at a time per office: a second click finds the button off (and the server refuses it anyway).
  async function call(path, payload, done) {
    const officeId = state.office, u = local(officeId);
    if (u.busy) return;
    u.busy = true; u.error = ""; render();
    try {
      const r = await api("POST", `/api/offices/${encodeURIComponent(officeId)}${path}`, payload);
      const board = state.offices.get(officeId)?.board;
      // the board message may already have brought something newer than this answer
      if (board && "objective" in r && (!r.objective || !board.objective || r.objective.updated >= board.objective.updated)) board.objective = r.objective;
      done?.(u);
      u.sure = u.sureStop = false;
    } catch (err) {
      u.error = err instanceof TypeError ? t("ui.toast.noConnection") : err.message;
    }
    u.busy = false;
    renderButton();
    if (modal.open) render();
  }

  const clearForm = (u) => { u.title = u.doneWhen = ""; };
  const ACTS = {
    approve: () => call("/objective/approve", {}),
    again: () => call("/objective/adjust", { text: "" }),
    resume: () => call("/resume", {}),
    pause: () => call("/pause", {}),
    stopAll: () => call("/stop-all", {}),
    sureStop: () => { local().sureStop = true; render(); },
    keepStop: () => { local().sureStop = false; render(); },
    chat: (id) => { modal.hide(); openChat(id); },
    plan: () => body.querySelector(".ctl-objective")?.scrollIntoView({ block: "start" }),
    cancel: () => call("/objective/cancel", {}),
    start: (id) => call(`/board/tasks/${Number(id)}/start`, {}),
    adjust: () => { local().adjust = true; render(); $("objFeedback")?.focus(); },
    back: () => { local().adjust = false; render(); },
    sure: () => { local().sure = true; render(); },
    keep: () => { local().sure = false; render(); },
    fresh: () => { local().fresh = true; render(); $("objTitle")?.focus(); },
    open: (id) => { modal.hide(); openTask(Number(id)); },
  };
  body.addEventListener("click", (ev) => {
    const b = ev.target.closest("[data-act]");
    // (the second click of a double click must not press whatever took the first button's place)
    if (b && !b.disabled && ev.detail < 2) ACTS[b.dataset.act]?.(b.dataset.id);
  });
  body.addEventListener("input", (ev) => { const f = ev.target.dataset.draft; if (f) local()[f] = ev.target.value; });
  body.addEventListener("submit", (ev) => {
    ev.preventDefault();
    const u = local();
    if (u.adjust) call("/objective/adjust", { text: u.feedback.trim() });
    else call("/objective", { title: u.title.trim(), doneWhen: u.doneWhen.trim() }, clearForm);
  });

  $("btnObjective").onclick = () => { modal.show(); shown = ""; render(); };
  panelHooks.push((what, officeId, data) => {
    if (what === "activity") noteRetry(officeId, data);
    if (!["office", "board", "activity", "status", "costs", "quota", "ask", "unread", "result"].includes(what)) return;
    watch(); // every office: the time starts counting before the boss looks at it
    if (officeId && officeId !== state.office) return;
    renderButton();
    if (modal.open) render();
  });
  // time alone changes things: a task goes unattended for long enough, a quota window resets
  setInterval(() => { watch(); renderButton(); if (modal.open) render(); }, 5e3);
  return { render };
})();
