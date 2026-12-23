// Visitors: the agents the owner runs in Claude Code outside the office. They are not employees: they stand on free tiles, take no
// desk and block no path. Everything shown comes from the server's list (web/app.js hands it to set()); without data nobody moves.
// Names, projects and descriptions are free text: textContent only. Loaded as a classic script after office.js.
(() => {
  const L = POLayout;
  const MAX = 12;
  const APART = 4;      // two visitors are at least this many tiles apart in x, so their tags never touch...
  const APART_Y = 4;    // ...or this many in y, so the three lines of a tag do not cover whoever stands below
  const NEAR = 6;       // a subagent keeps its tile only while it is this close to its session
  const ROOM_ORDER = ["lounge", "archive", "kitchen", "meeting", "office"];
  const INK = "#1d1a1f", AQUA = "#7fe3e0";

  const CSS_TEXT = `
.visitor-label, .visitor-more { position: absolute; transform: translate(-50%, 0); box-sizing: border-box; text-align: center; white-space: nowrap;
  font-family: "Silkscreen", monospace; font-size: 10px; line-height: 1.25; color: #eafffd; background: rgba(12, 26, 34, .85); border: 1px dashed ${AQUA}; border-radius: 4px; padding: 0 3px; }
.labels .label { z-index: 1; } /* an employee's name stays above the visitors' tags */
.visitor-label span { display: block; max-width: var(--w); margin: 0 auto; overflow: hidden; text-overflow: ellipsis; }
.visitor-label span.task { font: 9px/1.3 "IBM Plex Mono", monospace; color: #fff; }
.visitor-label span.task:empty { display: none; }
.visitor-label.waiting span.task { color: #3a2a00; }
.visitor-label small { display: flex; justify-content: center; font-family: "IBM Plex Mono", monospace; font-size: 9px; color: #bfe6e4; }
/* the state is never cut: when it does not fit beside the time they stack, and a long state breaks between words */
.visitor-label em, .visitor-label i { font-style: normal; }
.visitor-label em { max-width: var(--w); white-space: normal; }
.visitor-label i:not(:empty)::before { content: "·"; margin: 0 2px; }
.visitor-label small.stack { flex-direction: column; align-items: center; }
.visitor-label small.stack i::before { display: none; }
.visitor-label.waiting, .visitor-more.waiting { background: #ffd166; color: #3a2a00; border: 1px solid #3a2a00; }
.visitor-label.waiting small { color: #3a2a00; }
.visitor-card { position: absolute; z-index: 6; width: 230px; max-height: 260px; overflow: auto; box-sizing: border-box; padding: 8px 10px; border-radius: 8px;
  background: #111a22; border: 1px solid ${AQUA}; color: #eafffd; font: 11px/1.45 "IBM Plex Mono", monospace; box-shadow: 0 10px 30px rgba(0,0,0,.6); overflow-wrap: anywhere; }
.visitor-card b { display: block; font-family: "Silkscreen", monospace; font-size: 11px; margin-right: 18px; }
.visitor-card p { margin: 4px 0 0; }
.visitor-card p.task { color: #fff; font-weight: 600; }
.visitor-card button { position: absolute; top: 4px; right: 6px; background: none; border: 0; color: inherit; font-size: 15px; cursor: pointer; }
`;

  const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };
  const pick = (arr, h, shift) => arr[(h >>> shift) % arr.length];
  const lookOf = (id) => {
    const h = hash(id);
    return {
      skin: pick(["#f1c9a5", "#d9a273", "#a8734a", "#7a4f32", "#f6d7bd"], h, 0), hair: pick(["#3b2a20", "#141014", "#8a5a2b", "#c9973b", "#7a7f88"], h, 4),
      hairStyle: pick(["short", "spiky", "buzz", "bald"], h, 8), top: pick(["#2f8f9d", "#4a6fd0", "#7a5fc0", "#3f9d6b", "#b5653f"], h, 12),
      bottom: "#2f3548", topStyle: "hoodie", shoes: "sneakers",
    };
  };
  const rank = (v) => (v.state === "waiting" ? 0 : v.kind === "session" ? 1 : 2);
  const byRank = (a, b) => rank(a) - rank(b) || a.since - b.since || (a.id < b.id ? -1 : 1);
  const dist = (a, b) => Math.hypot(a.tx - b.tx, a.ty - b.ty);
  const tr = (k, vars) => t("ui.visitors." + k, vars);
  const stateText = (v) => tr("state." + v.state);
  // a session is already named after its project: the word is not repeated
  const repeated = (v) => v.kind === "session" && !!v.project && v.name === v.project.slice(0, v.name.length);
  const subText = (v) => [v.kind === "subagent" && tr("sub"), !repeated(v) && (v.project || "?"), stateText(v)].filter(Boolean).join(" · ");
  // how long the visitor has been in this state; nothing under a minute or when unknown (since 0)
  const timeText = (v, now) => {
    const min = v.since ? Math.floor((now - v.since) / 60_000) : 0;
    return !(min >= 1) ? "" : min < 60 ? tr("minutes", { n: min }) : tr("hours", { n: Math.floor(min / 60) });
  };
  const CH = 5.4;       // width of one character of the tag's second line

  // Free, reachable tiles away from doors, the entrance, desks and room names, in the order they are filled. `strict` also keeps
  // one tile of air around the places employees hang out at.
  function freeTiles(office, strict) {
    const b = office.scene.build, out = [];
    const near = (list, x, y, r) => list.some(([sx, sy]) => Math.abs(x - sx) <= r && Math.abs(y - sy) <= r);
    const doors = L.DOORS.concat(...L.DOOR_GROUPS.map((g) => g.a.concat(g.b)));
    const spots = [...office.spots, ...office.meetingSpots].flatMap((s) => (s.via ? [[s.tx, s.ty], s.via] : [[s.tx, s.ty]]));
    for (const name of ROOM_ORDER) {
      const r = L.ROOMS.find((q) => q.key === name), mid = Math.floor((r.x0 + r.x1) / 2);
      for (let y = r.y0 + 1; y <= Math.min(r.y1, L.ROWS - 3); y++) for (let x = Math.max(r.x0, 2); x <= Math.min(r.x1, L.COLS - 3); x++) {
        const k = L.key(x, y);
        if (b.blocked.has(k) || b.soft.has(k) || (b.reach.size > 40 && !b.reach.has(k))) continue;
        if (near(doors, x, y, 0) || near(spots, x, y, strict ? 1 : 0)) continue;
        if (Math.abs(x - L.ENTRANCE.tx) <= 1 && y >= L.ENTRANCE.ty - 2) continue;
        if (y >= r.y1 - 2 && Math.abs(x - mid) <= 3) continue; // the room's name (and "+N" in the lounge)
        if (b.desks.some((d) => Math.abs(x - d.tx) <= 2 && y - d.ty >= -2 && y - d.ty <= 3)) continue;
        out.push({ tx: x, ty: y });
      }
    }
    return out;
  }

  // Who stands where: {at: Map(id -> tile), hidden: [visitor]}. `old` keeps people where they already are.
  function place(office, list, old) {
    const passes = [freeTiles(office, true), freeTiles(office, false)];
    const shown = list.slice().sort(byRank).slice(0, MAX);
    const at = new Map();
    const fits = (p) => ![...at.values()].some((q) => Math.abs(p.tx - q.tx) < APART && Math.abs(p.ty - q.ty) < APART_Y);
    const same = (p) => (q) => q.tx === p.tx && q.ty === p.ty;
    const order = shown.slice().sort((a, b) => (a.kind === "subagent") - (b.kind === "subagent") || byRank(a, b));
    for (const v of order) {
      const p = old.get(v.id), mother = v.parentId && at.get(v.parentId);
      if (p && passes[1].some(same(p)) && fits(p) && (!mother || dist(p, mother) <= NEAR)) at.set(v.id, p);
    }
    for (const v of order) {
      if (at.has(v.id)) continue;
      const mother = v.parentId && at.get(v.parentId);
      // a subagent takes the tile nearest to its session (a crowded one counts as a little farther); others fill the rooms in order
      const air = new Set(passes[0].map((q) => L.key(q.tx, q.ty)));
      const far = (q) => dist(q, mother) + (air.has(L.key(q.tx, q.ty)) ? 0 : 1.5);
      const found = mother ? passes[1].slice().sort((a, b) => far(a) - far(b)).find(fits) : passes[0].find(fits) || passes[1].find(fits);
      if (found) at.set(v.id, found);
    }
    const hidden = list.filter((v) => !at.has(v.id)).sort(byRank);
    // never leave somebody waiting out of sight just because the others were there first
    if (old.size && hidden.some((v) => v.state === "waiting")) return place(office, list, new Map());
    return { at, hidden };
  }

  class OfficeVisitors {
    constructor(office) {
      this.office = office;
      this.list = [];
      this.at = new Map();
      this.hidden = [];
      this.scene = null;       // the office.scene the tiles were computed for
      this.els = new Map();    // id -> name tag
      this.more = null;        // the "+N" tag
      this.card = null;        // {id | null (the hidden ones), el}
      this.buf = document.createElement("canvas");
      this.buf.width = 48; this.buf.height = 64;
      const style = document.createElement("style");
      style.textContent = CSS_TEXT;
      document.head.appendChild(style);
      document.addEventListener("keydown", (ev) => { if (ev.key === "Escape") this.close(); });
    }

    set(list) {
      this.list = Array.isArray(list) ? list : [];
      this.scene = null;
      if (this.card) this.fillCard();
    }

    // Nothing is drawn while the furniture is being edited, or while the server is away (the states would be old).
    get away() { return this.office.editing || this.office.offline; }

    sync() {
      if (!this.office.scene || this.scene === this.office.scene) return;
      this.scene = this.office.scene;
      const r = place(this.office, this.list, this.at);
      this.at = r.at;
      this.hidden = r.hidden;
    }

    shown() { return this.list.filter((v) => this.at.has(v.id)); }

    // Depth-sorted with the rest of the scene.
    items(now) {
      if (this.away) return [];
      this.sync();
      return this.shown().map((v) => ({ y: (this.at.get(v.id).ty + 1) * TILE + 1, draw: (b) => this.drawOne(b, v, now) }));
    }

    drawOne(b, v, now) {
      const p = this.at.get(v.id), x = p.tx * TILE, y = p.ty * TILE, seed = hash(v.id) % 1000;
      const still = REDUCED_MOTION.matches, waiting = v.state === "waiting", working = v.state === "working";
      b.save();
      b.setLineDash([4, 3]);
      b.lineWidth = 2;
      b.strokeStyle = waiting ? "#ffd166" : AQUA;
      if (waiting) { b.fillStyle = `rgba(255,209,102,${still ? 0.35 : 0.25 + 0.2 * Math.sin(now / 250)})`; }
      b.beginPath(); b.ellipse(x + 16, y + TILE - 2, waiting ? 18 : 14, waiting ? 7 : 5, 0, 0, Math.PI * 2);
      if (waiting) b.fill();
      b.stroke();
      b.restore();
      // the person goes through a small buffer, so that the see-through look does not show the outline layers
      const g = this.buf.getContext("2d");
      g.clearRect(0, 0, 48, 64);
      // (a fixed clock: only a working or waiting visitor moves)
      drawPerson(g, 8, 8, { look: lookOf(v.id), color: AQUA, seed }, { dir: "down", anim: "stand", frame: 0, t: working && !still ? now : 5000, seed });
      const hop = waiting && !still && now % 1200 < 300 ? -3 : 0;
      b.save();
      b.globalAlpha = v.state === "idle" ? 0.55 : 0.85;
      b.drawImage(this.buf, x - 8, y - 24 + hop);
      b.restore();
      if (working) { // a laptop in the hands, keys flickering
        b.fillStyle = INK; b.fillRect(x + 8, y + 10, 16, 11);
        b.fillStyle = "#9aa4b5"; b.fillRect(x + 9, y + 11, 14, 8);
        b.fillStyle = AQUA; b.fillRect(x + 14, y + 13, 4, 3);
        b.fillStyle = "#f1f5ff"; b.fillRect(x + 9 + (still ? 4 : Math.floor(now / 160 + seed) % 6 * 2), y + 19, 3, 2);
      }
    }

    // Bubbles, the link to the session that called a subagent, and the name tags.
    overlay(b, now) {
      const away = this.away;
      if (away) this.close();
      const shown = away ? [] : this.shown();
      for (const v of shown) {
        const p = this.at.get(v.id), mother = v.parentId && this.at.get(v.parentId);
        if (mother) {
          b.save(); b.setLineDash([2, 5]); b.lineWidth = 2; b.strokeStyle = "rgba(127,227,224,.8)";
          b.beginPath(); b.moveTo(p.tx * TILE + 16, p.ty * TILE + TILE - 2); b.lineTo(mother.tx * TILE + 16, mother.ty * TILE + TILE - 2); b.stroke(); b.restore();
        }
      }
      for (const v of shown) if (v.state !== "idle") this.bubble(b, v, now);
      this.tags(shown);
    }

    bubble(b, v, now) {
      const p = this.at.get(v.id), cx = p.tx * TILE + 16, waiting = v.state === "waiting";
      const w = waiting ? 22 : 28, h = waiting ? 20 : 14;
      const top = p.ty * TILE - 22 + (!REDUCED_MOTION.matches && Math.floor(now / 300) % 2 ? -1 : 0);
      b.fillStyle = INK; b.fillRect(cx - w / 2 - 1, top - h - 1, w + 2, h + 2); b.fillRect(cx - 3, top, 6, 3);
      b.fillStyle = waiting ? "#ffd166" : "#fff"; b.fillRect(cx - w / 2, top - h, w, h); b.fillRect(cx - 2, top, 4, 2);
      b.fillStyle = waiting ? "#3a2a00" : "#2b2b2b";
      if (waiting) { b.fillRect(cx - 2, top - 17, 4, 9); b.fillRect(cx - 2, top - 6, 4, 4); return; }
      const n = REDUCED_MOTION.matches ? 0 : Math.floor(now / 350) % 4;
      for (let i = 0; i < 3; i++) b.fillRect(cx - 10 + i * 8, top - 8 + (i < n ? -2 : 0), 4, 4);
    }

    // Name tags are DOM, like the employees'; setEmployees empties the labels layer, so a lost tag is put back.
    tags(shown) {
      const host = this.office.labelsEl, s = this.office.scale;
      const ids = new Set(shown.map((v) => v.id));
      for (const [id, el] of this.els) if (!ids.has(id)) { el.remove(); this.els.delete(id); }
      for (const v of shown) {
        let el = this.els.get(v.id);
        if (!el) {
          el = document.createElement("div");
          const line = document.createElement("small");
          line.append(document.createElement("em"), document.createElement("i"));
          const task = document.createElement("span"); // what it is doing, when the server knows
          task.className = "task";
          el.append(document.createElement("span"), task, line);
          this.els.set(v.id, el);
        }
        if (!el.isConnected) host.appendChild(el);
        const p = this.at.get(v.id);
        this.put(el, "visitor-label " + v.state, (p.tx * TILE + 16) * s, (p.ty * TILE + TILE + 2) * s);
        const small = el.lastChild, [state, time] = small.children;
        const w = APART * TILE * s - 12, words = stateText(v), since = timeText(v, Date.now()); // 12: the gap to the next tag, padding and border
        el.style.setProperty("--w", w + "px");
        this.text(el.firstChild, (v.kind === "subagent" ? "↳ " : "") + v.name);
        this.text(el.children[1], v.task || "");
        this.text(state, words);
        this.text(time, since);
        small.classList.toggle("stack", !!since && (words.length + since.length) * CH + 10 > w); // 10: the dot between them
      }
      const n = this.away ? 0 : this.hidden.length;
      if (!n) { this.more?.remove(); this.more = null; return; }
      if (!this.more) this.more = document.createElement("div");
      if (!this.more.isConnected) host.appendChild(this.more);
      this.put(this.more, "visitor-more" + (this.hidden.some((v) => v.state === "waiting") ? " waiting" : ""), this.moreAt().x * s, this.moreAt().y * s);
      this.text(this.more, tr("more", { n }));
    }

    put(el, cls, left, top) { if (el.className !== cls) el.className = cls; el.style.left = left + "px"; el.style.top = top + "px"; }
    text(el, s) { if (el.textContent !== s) el.textContent = s; }
    moreAt() { const r = L.ROOMS.find((q) => q.key === "lounge"); return { x: (r.x0 + r.x1 + 1) / 2 * TILE, y: r.y1 * TILE }; }

    // ---------- pointer ----------
    // The visitor id under the pointer, "" for the "+N" tag, null for nothing.
    hit(ev) {
      if (this.away) return null;
      const p = this.office.toLogical(ev);
      const m = this.moreAt();
      if (this.hidden.length && Math.abs(p.x - m.x) <= 48 && p.y >= m.y - 2 && p.y <= m.y + 18) return "";
      for (const [id, a] of this.at) {
        const x = a.tx * TILE, y = a.ty * TILE;
        if (p.x >= x && p.x <= x + TILE && p.y >= y - 24 && p.y <= y + TILE + 24) return id;
      }
      return null;
    }

    click(ev) {
      const id = this.hit(ev);
      this.close();
      if (id === null) return;
      const el = document.createElement("div");
      el.className = "visitor-card";
      el.setAttribute("role", "dialog");
      this.office.canvas.parentElement.appendChild(el);
      this.card = { id: id || null, el };
      this.fillCard();
      const p = this.office.toLogical(ev), s = this.office.scale, host = this.office.canvas;
      el.style.left = Math.max(4, Math.min(p.x * s + 16, host.clientWidth - el.offsetWidth - 4)) + "px";
      el.style.top = Math.max(4, Math.min(p.y * s - 20, host.clientHeight - el.offsetHeight - 4)) + "px";
    }

    close() { this.card?.el.remove(); this.card = null; }

    fillCard() {
      const { id, el } = this.card;
      const line = (tag, text, cls) => { const x = document.createElement(tag); x.textContent = text; if (cls) x.className = cls; el.appendChild(x); };
      const task = (v) => { if (v.task) line("p", tr("task", { task: v.task }), "task"); };
      el.textContent = "";
      const x = document.createElement("button");
      x.type = "button"; x.textContent = "×"; x.setAttribute("aria-label", tr("close"));
      x.onclick = () => this.close();
      el.appendChild(x);
      if (id === null) { // the ones that did not fit
        this.scene = null; this.sync();
        if (!this.hidden.length) return this.close(); // everybody fits now
        line("b", tr("hiddenTitle", { n: this.hidden.length }));
        for (const v of this.hidden) { line("p", `${v.name} · ${subText(v)}`); task(v); }
        return;
      }
      const v = this.list.find((q) => q.id === id);
      if (!v) return this.close(); // it is gone
      const mother = v.parentId && this.list.find((q) => q.id === v.parentId);
      line("b", v.name);
      task(v);
      line("p", v.kind === "subagent" ? tr("subOf", { name: mother?.name || "?" }) : tr("session"));
      if (!repeated(v)) line("p", tr("project", { name: v.project || "?" }));
      line("p", v.since ? tr("stateSince", { state: stateText(v), time: new Date(v.since).toLocaleTimeString(PO.locale, { hour: "2-digit", minute: "2-digit" }) }) : stateText(v));
    }
  }

  window.OfficeVisitors = OfficeVisitors;
})();
