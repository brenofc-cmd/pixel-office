// Open the day (🎯 in the top bar): hand the objective to the project manager, approve the plan once, follow it, resume or end.
// Everything shown comes from the server (board.objective and board.tasks); only what is being typed lives here.
const objectiveUI = (() => {
  const modal = wireModal("objectiveModal", "objectiveClose", () => { const u = ui.get(state.office); if (u) { u.sure = false; u.error = ""; } });
  const body = $("objectiveBody");
  const ui = new Map(); // office id → drafts and what is open on screen
  let shown = "";

  function local(id = state.office) {
    let u = ui.get(id);
    if (!u) { u = { title: "", doneWhen: "", feedback: "", adjust: false, sure: false, fresh: false, busy: false, error: "", key: "" }; ui.set(id, u); }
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

  function renderButton() {
    const x = cur()?.board?.objective, badge = $("objectiveBadge"), btn = $("btnObjective");
    const approve = x?.status === "aguardando_aprovacao";
    badge.hidden = !(approve || x?.status === "pausado" || stopped(x));
    btn.classList.toggle("attention", approve);
    btn.title = x ? `${t("ui.objective.tip")}\n${t(`ui.objective.st.${x.status}`)}` : t("ui.objective.tip");
  }

  // ---------- pieces ----------
  const button = (act, label, cls = "ghost", off = false, extra = "") =>
    `<button type="button" class="btn ${cls}" data-act="${act}"${extra}${off || local().busy ? " disabled" : ""}>${escapeHtml(label)}</button>`;
  const doneLine = (text) => (text ? `<div class="obj-done"><b>${esc("ui.objective.doneLabel")}:</b> ${escapeHtml(text)}</div>` : "");
  const notice = (icon, text, hint = "") => `<div class="obj-notice"><div class="obj-ico">${icon}</div><div>${escapeHtml(text)}</div>${hint ? `<small class="muted">${escapeHtml(hint)}</small>` : ""}</div>`;
  const head = (x) => `<div class="obj-head"><span class="obj-st obj-st-${escapeHtml(x.status)}">${esc(`ui.objective.st.${x.status}`)}</span><h3>${escapeHtml(x.title)}</h3>${doneLine(x.doneWhen)}</div>`;

  function form() {
    const pm = manager();
    if (!pm) return notice("🧑‍💼", t("ui.objective.noManager"));
    const off = local().busy ? " disabled" : "";
    return `<form class="obj-form">
      <label class="field"><span>${esc("ui.objective.label")}</span><textarea id="objTitle" data-draft="title" rows="2" maxlength="300" required placeholder="${esc("ui.objective.ph")}"></textarea></label>
      <label class="field"><span>${esc("ui.objective.doneLabel")}</span><textarea id="objDone" data-draft="doneWhen" rows="2" maxlength="2000" placeholder="${esc("ui.objective.donePh")}"></textarea></label>
      <div class="obj-actions"><button type="submit" class="btn primary big"${off}>${esc("ui.objective.submit", { name: pm.name })}</button></div>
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
    else if (stopped(x)) { mid = notice("⚠", t("ui.objective.stopped", { name: pm.name })); main = button("again", t("ui.objective.again"), "primary"); }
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
        <div class="obj-actions"><button type="submit" class="btn primary"${u.busy ? " disabled" : ""}>${esc("ui.objective.send")}</button>${button("back", t("ui.objective.back"))}</div></form>`
      : `<div class="obj-actions">${u.sure ? "" : `${button("approve", t("ui.objective.approve"), "primary big")}${button("adjust", t("ui.objective.adjust"))}`}${leaveDraft()}</div>`;
    return `${head(x)}<ol class="obj-list">${items}</ol>${actions}`;
  }

  // why a task of the running objective is not running, and the one thing to do about it
  function taskState(x, k, tasks) {
    const waits = (k.after || []).map((id) => tasks.find((y) => y.id === id)).filter((y) => y && y.status !== "done");
    const running = x.status === "em_andamento";
    let line = "", start = "";
    if (k.status === "todo" && waits.length) line = t("ui.objective.waiting", { list: waits.map((y) => y.title).join(", ") });
    else if (k.status === "todo" && running && k.autoStart) line = cur()?.costs?.cap?.reached ? t("ui.objective.held") : t("ui.objective.next", { name: nameOf(k.owner) });
    else if (k.status === "todo") line = t("ui.objective.stoppedTask");
    else if (k.status === "blocked") line = k.notes?.[k.notes.length - 1]?.text || "";
    if (running && !waits.length && cur()?.employees.has(k.owner) && (k.status === "blocked" || (k.status === "todo" && !k.autoStart))) start = button("start", t("ui.objective.start"), "primary small", false, ` data-id="${Number(k.id)}"`);
    return (line || start) ? `<div class="obj-wait"><span>${escapeHtml(line)}</span>${start}</div>` : "";
  }

  function progress(x) {
    const tasks = (cur()?.board?.tasks || []).filter((k) => k.objectiveId === x.id);
    const done = tasks.filter((k) => k.status === "done").length;
    const items = tasks.map((k) => `<li class="obj-item obj-task-${escapeHtml(k.status)}">
      <div class="obj-item-top"><button type="button" class="obj-link" data-act="open" data-id="${Number(k.id)}">${escapeHtml(k.title)}</button><span class="obj-owner">${escapeHtml(nameOf(k.owner))}</span><span class="obj-status">${esc(`ui.board.status.${k.status}`)}</span></div>
      ${doneLine(k.doneWhen)}${taskState(x, k, tasks)}
    </li>`).join("");
    const bar = tasks.length ? `<div class="obj-bar"><i style="width:${Math.round((done / tasks.length) * 100)}%"></i></div><small class="muted">${esc("ui.objective.progress", { done, n: tasks.length })}</small>` : "";
    let top = "", actions = "";
    if (x.status === "pausado") top = `<div class="obj-banner">⏸ ${esc("ui.objective.paused")}</div><div class="obj-actions">${button("resume", t("ui.objective.resume"), "primary big")}</div>`;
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
      u.sure = false;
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
    resume: () => call("/objective/resume", {}),
    cancel: () => call("/objective/cancel", {}),
    start: (id) => call(`/board/tasks/${id}/start`, {}),
    adjust: () => { local().adjust = true; render(); $("objFeedback")?.focus(); },
    back: () => { local().adjust = false; render(); },
    sure: () => { local().sure = true; render(); },
    keep: () => { local().sure = false; render(); },
    fresh: () => { local().fresh = true; render(); $("objTitle")?.focus(); },
    open: (id) => { modal.hide(); openTask(id); },
  };
  body.addEventListener("click", (ev) => {
    const b = ev.target.closest("[data-act]");
    // (the second click of a double click must not press whatever took the first button's place)
    if (b && !b.disabled && ev.detail < 2) ACTS[b.dataset.act]?.(Number(b.dataset.id));
  });
  body.addEventListener("input", (ev) => { const f = ev.target.dataset.draft; if (f) local()[f] = ev.target.value; });
  body.addEventListener("submit", (ev) => {
    ev.preventDefault();
    const u = local();
    if (u.adjust) call("/objective/adjust", { text: u.feedback.trim() });
    else call("/objective", { title: u.title.trim(), doneWhen: u.doneWhen.trim() }, clearForm);
  });

  $("btnObjective").onclick = () => { modal.show(); shown = ""; render(); };
  panelHooks.push((what, officeId) => {
    if (!["office", "board", "status", "costs"].includes(what)) return;
    if (officeId && officeId !== state.office) return;
    renderButton();
    if (modal.open) render();
  });
  return { render };
})();
