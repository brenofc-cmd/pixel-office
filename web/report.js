// Close the day (🌙 in the top bar): write today's report and read back the previous days. The server builds and keeps the
// reports (GET /reports, GET /reports/:date, POST /day/close); the screen only shows what it answered.
const reportUI = (() => {
  const modal = wireModal("reportModal", "reportClose");
  const body = $("reportBody");
  const ui = new Map(); // office id → what the server last answered and what is in flight
  let shown = "";

  function local(id = state.office) {
    let u = ui.get(id);
    if (!u) { u = { dates: null, sel: null, report: null, loading: false, closing: false, error: null, seq: 0 }; ui.set(id, u); }
    return u;
  }
  const base = (id) => `/api/offices/${encodeURIComponent(id)}`;
  const two = (n) => String(n).padStart(2, "0");
  // the server runs on this machine, so its local date is this one
  const today = () => { const d = new Date(); return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`; };
  const day = (date) => { const [y, m, d] = String(date).split("-").map(Number); return new Date(y, m - 1, d).toLocaleDateString(PO.locale, { day: "numeric", month: "short", year: "numeric" }); };
  const esc = (key, vars) => escapeHtml(t(key, vars));
  const why = (err) => (err instanceof TypeError ? t("ui.toast.noConnection") : err.message);
  const working = () => [...(cur()?.employees.values() ?? [])].some((e) => e.status === "working" || e.status === "waiting");
  const update = (id) => { if (id === state.office && modal.open) render(); };

  async function read(id, date) {
    const u = local(id), seq = ++u.seq;
    u.sel = date; u.report = null; u.error = null; u.loading = true; update(id);
    try {
      const r = await api("GET", `${base(id)}/reports/${encodeURIComponent(date)}`);
      if (seq !== u.seq) return;
      u.report = { date, markdown: r.markdown };
    } catch (err) {
      if (seq !== u.seq) return;
      u.error = { text: t("ui.report.errorDay", { message: why(err) }), retry: true };
    }
    u.loading = false; update(id);
  }

  // the list of days, then the one on screen (the newest the first time), read again since closing overwrites it
  async function load(id = state.office) {
    const u = local(id), seq = ++u.seq;
    u.loading = true; u.error = null; update(id);
    try {
      const r = await api("GET", `${base(id)}/reports`);
      if (seq !== u.seq) return;
      u.dates = [...(r.dates || [])].sort().reverse();
    } catch (err) {
      if (seq !== u.seq) return;
      u.loading = false; u.error = { text: t("ui.report.errorList", { message: why(err) }), retry: true };
      update(id); return;
    }
    const date = u.dates.includes(u.sel) ? u.sel : u.dates[0];
    if (date) return read(id, date);
    u.sel = u.report = null; u.loading = false; update(id);
  }

  async function close() {
    const id = state.office, u = local(id);
    if (u.closing) return;
    u.closing = true; u.error = null; u.seq++; u.loading = false; update(id);
    try {
      const res = await fetch(`${base(id)}/day/close`, { method: "POST" });
      const r = await res.json().catch(() => ({}));
      if (res.status === 409) u.error = { text: t("ui.report.busy"), retry: true };
      else if (!res.ok) throw new Error(r.error || res.statusText);
      else {
        u.dates = [r.date, ...(u.dates || []).filter((d) => d !== r.date)].sort().reverse();
        u.sel = r.date;
        u.report = { date: r.date, markdown: r.markdown };
      }
    } catch (err) {
      u.error = { text: t("ui.report.errorClose", { message: why(err) }), retry: false };
    }
    u.closing = false; update(id);
  }

  function main(u) {
    if (u.closing) return `<div class="rep-state" role="status"><div class="rep-ico">⏳</div>${esc("ui.report.closing")}</div>`;
    const error = u.error ? `<div class="rep-error" role="alert"><span>${escapeHtml(u.error.text)}</span>${u.error.retry ? `<button type="button" class="btn small" data-act="retry">${esc("ui.report.retry")}</button>` : ""}</div>` : "";
    if (u.loading) return `${error}<div class="rep-state" role="status"><div class="rep-ico">⏳</div>${esc("ui.report.loading")}</div>`;
    // without the list of days there is no telling whether today is already closed, so closing is not offered yet
    if (!u.dates) return error;
    const now = today(), closed = u.dates.includes(now);
    const button = `<button type="button" class="btn primary" data-act="close">${esc(closed ? "ui.report.closeAgain" : "ui.report.close")}</button>`;
    const bar = `<div class="rep-actions">${button}${closed ? `<small class="muted">${esc("ui.report.overwrite")}</small>` : ""}</div>`;
    if (!u.dates.length) return `${error}<div class="rep-state"><div class="rep-ico">🌙</div>${esc("ui.report.empty")}<small class="muted">${esc("ui.report.emptyHint")}</small></div>${bar}`;
    const r = u.report;
    const text = r ? `<h3 class="rep-day">${esc(r.date === now ? "ui.report.today" : "ui.report.past", { date: day(r.date) })}</h3><article class="rep-text">${md(r.markdown)}</article>` : "";
    return `${error}${bar}${text}`;
  }

  function render() {
    const u = local();
    const days = (u.dates || []).map((d) => `<button type="button" class="rep-date${d === u.sel ? " on" : ""}" data-act="day" data-date="${escapeHtml(d)}"${d === u.sel ? ' aria-current="true"' : ""}${u.closing ? " disabled" : ""}>${escapeHtml(day(d))}${d === today() ? ` <small>${esc("ui.report.todayTag")}</small>` : ""}</button>`).join("");
    const note = working() ? `<div class="rep-note">${esc("ui.report.working")}</div>` : "";
    const html = `${note}<div class="rep-cols${days ? "" : " solo"}">${days ? `<nav class="rep-days"><h3>${esc("ui.report.days")}</h3>${days}</nav>` : ""}<div class="rep-main">${main(u)}</div></div>`;
    // updates of the office that change nothing here must not move the reading position
    if (`${state.office}\n${html}` === shown) return;
    shown = `${state.office}\n${html}`;
    body.innerHTML = html;
  }

  body.addEventListener("click", (ev) => {
    const b = ev.target.closest("[data-act]");
    if (!b || b.disabled || ev.detail > 1) return;
    if (b.dataset.act === "close") close();
    else if (b.dataset.act === "day") read(state.office, b.dataset.date);
    else load();
  });
  const open = () => { modal.show(); shown = ""; if (local().closing) render(); else load(); };
  $("btnReport").onclick = open;
  panelHooks.push((what, officeId) => {
    if (!modal.open || !["office", "status"].includes(what)) return;
    if (officeId && officeId !== state.office) return;
    // another office came on screen: its days have not been asked for yet
    if (what === "office" && !local().dates && !local().loading && !local().error && !local().closing) load();
    else render();
  });
  return { open };
})();
