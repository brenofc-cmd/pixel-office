// The projects floor: the owner's room on top and one room per project below, with its lead and its agents at their desks.
// These are the agents the owner runs in Claude Code outside the office. Everything shown comes from the server's list
// (web/app.js hands it to set()); without data nobody moves. Names, projects and descriptions are free text:
// textContent only. Loaded as a classic script after office.js (it reuses its furniture and drawPerson).
(() => {
  const STEPS = [2, 1.5, 1.25, 1];  // scales that keep the pixels crisp
  const MAX = 12;                   // agents shown in one room; the others are behind "+N"
  const PAD = 10, GAP = 14, HALL = 24, WALL = 34; // outer margin, gap between rooms, corridor above a row, a room's wall
  const OWNER_WALL = 46, OWNER_H = 124, OWNER_MIN = 500, OWNER_MAX = 760;
  const ABOVE = 48;                 // from a desk's top edge to the highest point of the person behind it
  const TAG_H = 44;                 // a name tag, in screen pixels (three lines of 10px)
  const INK = "#1d1a1f", AMBER = "#ffd166";
  // wall, floor, floor line and trim of each project's room; picked by the project's number, so a room keeps its colours
  const PALETTES = [
    { wall: "#5f8a94", floor: "#c9a06f", line: "#b58c5c", trim: "#3d5f68", kind: "wood" },
    { wall: "#8d7aa8", floor: "#7f8fa8", line: "#72829b", trim: "#5d4d78", kind: "carpet" },
    { wall: "#7f9a6c", floor: "#d8d3c6", line: "#c3beb0", trim: "#56714a", kind: "tile" },
    { wall: "#b08068", floor: "#a9805a", line: "#96704d", trim: "#7d5443", kind: "wood" },
    { wall: "#6f7fb0", floor: "#b9bfae", line: "#a7ad9c", trim: "#4a588a", kind: "tile" },
    { wall: "#a89060", floor: "#6f8f86", line: "#638078", trim: "#76633c", kind: "carpet" },
  ];
  const tr = (k, vars) => t("ui.projects." + k, vars);
  const el = (tag, cls, text) => { const x = document.createElement(tag); if (cls) x.className = cls; if (text !== undefined) x.textContent = text; return x; };
  const put = (x, l, t_, w, h) => { x.style.left = l + "px"; x.style.top = t_ + "px"; if (w !== undefined) x.style.width = w + "px"; if (h !== undefined) x.style.height = h + "px"; };
  const setText = (x, s) => { if (x.textContent !== s) x.textContent = s; };
  const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };
  const number = (id) => Number(String(id).replace(/\D/g, "")) || 0;
  const stored = () => { try { return localStorage.getItem("po.floor"); } catch { return null; } };
  const store = (v) => { try { localStorage.setItem("po.floor", v); } catch {} };

  // how long it has been in this state; nothing under a minute or when unknown (since 0)
  const timeText = (v) => {
    const min = v.since ? Math.floor((Date.now() - v.since) / 60_000) : 0;
    return !(min >= 1) ? "" : min < 60 ? tr("minutes", { n: min }) : tr("hours", { n: Math.floor(min / 60) });
  };
  const stateLine = (v) => [tr("state." + v.state), timeText(v)].filter(Boolean).join(" · ");
  // a session is named after its folder, which is often the project's name too: not said twice
  const roleLine = (v, lead) => {
    if (v.kind === "subagent") return "↳ " + v.name;
    const word = tr(lead ? "lead" : "session");
    return v.project && v.name === v.project.slice(0, v.name.length) ? word : `${word} · ${v.name}`;
  };

  // ---------- who is in which room ----------
  // Stable: rooms by project number, people by id. A state change never moves anybody.
  function roomsOf(list) {
    const map = new Map();
    for (const v of list) {
      if (v.parked || !v.projectId) continue;
      if (!map.has(v.projectId)) map.set(v.projectId, []);
      map.get(v.projectId).push(v);
    }
    const byId = (a, b) => (a.id < b.id ? -1 : 1);
    return [...map].sort((a, b) => number(a[0]) - number(b[0]) || (a[0] < b[0] ? -1 : 1)).map(([id, people]) => {
      const sessions = people.filter((v) => v.kind === "session").sort(byId);
      const head = sessions.find((v) => v.lead) || sessions[0] || null; // only background sessions: no lead, the first one sits there
      const team = [...sessions.filter((v) => v !== head), ...people.filter((v) => v.kind !== "session").sort(byId)];
      return {
        id, head, team: team.slice(0, MAX), more: team.slice(MAX),
        name: (head || people[0]).project || "?",
        waiting: people.some((v) => v.state === "waiting"),
      };
    });
  }

  // ---------- geometry ----------
  // Everything in logical pixels for a screen of aw x ah screen pixels. Picks the largest scale at which all fits.
  function plan(rooms, aw, ah) {
    const n = rooms.length;
    const wanted = n === 4 ? 2 : Math.min(3, Math.max(1, n));
    const measure = (s, cols, across) => {
      const cell = Math.max(100, Math.ceil(128 / s)), pitch = 86 + Math.ceil(TAG_H / s);
      const cellsOf = (r) => r.team.length;
      const used = Math.max(2, ...rooms.map((r) => Math.min(across, cellsOf(r))));
      const roomW = Math.max(used * cell + 24, Math.ceil(236 / s));
      const heightOf = (r) => WALL + pitch * (1 + Math.ceil(cellsOf(r) / across)) + 4 + (r.more.length ? 24 : 0);
      const heights = [], own = rooms.map(heightOf);
      for (let i = 0; i < n; i += cols) heights.push(Math.max(...own.slice(i, i + cols)));
      const margin = cols === 1 ? PAD + GAP : PAD;
      const w = Math.max(n ? cols * roomW + (cols - 1) * GAP + 2 * margin : 0, OWNER_MIN + 2 * PAD);
      const h = PAD + OWNER_H + heights.reduce((a, x) => a + x + HALL, 0) + PAD;
      return { s, cols, across, cell, pitch, roomW, heights, own, margin, w, h };
    };
    let best = null;
    for (const s of STEPS) {
      for (let cols = wanted; cols >= 1 && !best; cols--) {
        for (const across of cols === 1 ? [3, 4, 5, 6, 2] : [3, 4, 2]) {
          const m = measure(s, cols, across);
          if (m.w * s <= aw && m.h * s <= ah) { best = m; break; }
        }
        if (cols < wanted) break; // one column fewer at most, or a narrow screen
      }
      if (best) break;
    }
    if (!best) { // it scrolls: as many columns as fit the width at 1x
      for (let cols = wanted; cols >= 1 && !best; cols--) {
        for (const across of [3, 2]) { const m = measure(1, cols, across); if (m.w <= aw - 16 || (cols === 1 && across === 2)) { best = m; break; } }
      }
    }

    // spread the room that is left
    const { s, cols, margin } = best;
    const lw = Math.floor(aw / s), lh = Math.floor(ah / s);
    const rows = best.heights.length;
    const roomW = n ? Math.max(best.roomW, Math.min(best.roomW + 300, Math.floor((Math.min(lw, 1180) - 2 * margin - (cols - 1) * GAP) / cols))) : 0;
    const inner = n ? cols * roomW + (cols - 1) * GAP : 0;
    const w = Math.max(inner + 2 * margin, Math.min(lw, OWNER_MAX + 2 * PAD), OWNER_MIN + 2 * PAD);
    let spare = Math.max(0, lh - best.h);
    const ownerH = OWNER_H + Math.min(28, Math.floor(spare * (n ? 0.2 : 0.5)));
    spare -= ownerH - OWNER_H;
    const grow = rows ? Math.min(110, Math.floor(spare / rows)) : 0;

    const ownerW = Math.min(w - 2 * PAD, OWNER_MAX);
    const owner = { x: Math.floor((w - ownerW) / 2), y: PAD, w: ownerW, h: ownerH };
    let y = owner.y + owner.h;
    const out = [];
    for (let row = 0; row < rows; row++) {
      y += HALL;
      const slice = rooms.slice(row * cols, row * cols + cols);
      const rowW = slice.length * roomW + (slice.length - 1) * GAP;
      // a short last row stays on the grid's left, except a single row, which is centred
      const x0 = Math.floor((w - (rows === 1 ? rowW : inner)) / 2);
      const h = best.heights[row] + grow;
      slice.forEach((r, i) => out.push({ r, row, x: x0 + i * (roomW + GAP), y, w: roomW, h: Math.min(h, best.own[row * cols + i] + grow + 140) }));
      y += h;
    }
    const h = y + PAD + (n ? 0 : Math.ceil(70 / s));
    return { ...best, w, h, owner, rooms: out, roomW, fit: w * s <= aw && h * s <= ah };
  }

  // Where the desks of a room go. (x, f): centre of a desk and its top edge.
  function seats(box, m) {
    const { r } = box, cells = r.team.length, rows = Math.ceil(cells / m.across);
    const need = WALL + m.pitch * (1 + rows) + 4 + (r.more.length ? 24 : 0);
    const spread = Math.min(26, Math.floor(Math.max(0, box.h - need) / (rows + 2)));
    const top = box.y + WALL + spread + (rows ? 0 : Math.min(30, Math.floor(Math.max(0, box.h - need) / 3)));
    const head = { x: box.x + Math.floor(box.w / 2), f: top + ABOVE };
    const list = [];
    for (let i = 0; i < cells; i++) {
      const row = Math.floor(i / m.across), inRow = Math.min(m.across, cells - row * m.across);
      const gap = Math.min(Math.floor((box.w - 24) / inRow), m.cell + 28);
      list.push({ x: box.x + Math.floor(box.w / 2 + (i - row * m.across - (inRow - 1) / 2) * gap), f: head.f + (row + 1) * (m.pitch + spread), gap });
    }
    return { head, list, rows, bottom: (list.at(-1)?.f ?? head.f) + m.pitch - ABOVE };
  }

  // ---------- painting (the parts that do not move) ----------
  const fill = (b, c, x, y, w, h) => { b.fillStyle = c; b.fillRect(x, y, w, h); };

  function paintFloor(b, p, x, y, w, h) {
    fill(b, p.floor, x, y, w, h);
    b.fillStyle = p.line;
    if (p.kind === "wood") for (let j = 0; j * 12 < h; j++) { b.fillRect(x, y + j * 12, w, 1); for (let i = (j % 3) * 22 + 14; i < w; i += 66) b.fillRect(x + i, y + j * 12, 1, Math.min(12, h - j * 12)); }
    else if (p.kind === "tile") for (let j = 0; j * 24 < h; j++) for (let i = j % 2; i * 24 < w; i += 2) b.fillRect(x + i * 24, y + j * 24, Math.min(24, w - i * 24), Math.min(24, h - j * 24));
    else for (let j = 4; j < h - 2; j += 8) for (let i = 4 + ((j >> 3) % 2) * 4; i < w - 2; i += 8) b.fillRect(x + i, y + j, 2, 2);
  }

  function paintShell(b, p, box, wall) {
    const { x, y, w, h } = box;
    fill(b, INK, x - 3, y - 3, w + 6, h + 6);
    paintFloor(b, p, x, y, w, h);
    fill(b, p.wall, x, y, w, wall);
    fill(b, "rgba(255,255,255,.14)", x, y, w, 3);
    fill(b, p.trim, x, y + wall - 5, w, 5);
    fill(b, "rgba(0,0,0,.22)", x, y + wall, w, 4);
  }

  function paintWindow(b, x, y, w, hgt) {
    outlineRect(b, x, y, w, hgt, "#f4f4f4");
    const sky = skyColors();
    fill(b, sky.top || sky[0] || "#8cc8f0", x + 3, y + 3, w - 6, hgt - 6);
    fill(b, "rgba(255,255,255,.55)", x + 7, y + 7, Math.floor(w / 3), 3);
    fill(b, "#f4f4f4", x + Math.floor(w / 2) - 1, y, 2, hgt);
    fill(b, "#d7d3c8", x - 2, y + hgt, w + 4, 3);
  }

  function paintRug(b, x, y, w, h, main, edge) {
    outlineRect(b, x, y, w, h, main);
    b.fillStyle = edge;
    b.fillRect(x + 3, y + 3, w - 6, 2); b.fillRect(x + 3, y + h - 5, w - 6, 2); b.fillRect(x + 3, y + 3, 2, h - 6); b.fillRect(x + w - 5, y + 3, 2, h - 6);
    for (let i = 4; i < h - 2; i += 5) { b.fillRect(x - 4, y + i, 3, 2); b.fillRect(x + w + 1, y + i, 3, 2); }
  }

  // a runner from the owner's door down to every room: the org chart, on the floor
  function paintHalls(b, m) {
    const { owner, rooms, w } = m;
    if (!rooms.length) return;
    const mid = Math.floor(w / 2), centre = (q) => q.x + Math.floor(q.w / 2), busOf = (q) => q.y - HALL + 7;
    const spine = m.cols === 2 ? rooms[0].x + m.roomW + Math.floor(GAP / 2) : m.cols === 1 ? rooms[0].x - 9 : rooms[0].x + m.roomW + Math.floor(GAP / 2);
    const first = busOf(rooms[0]), last = busOf(rooms.at(-1)), from = owner.y + owner.h;
    const paths = [[mid, from, mid, first]];
    if (last !== first) paths.push([spine, first, spine, last]);
    for (const bus of new Set(rooms.map(busOf))) {
      const row = rooms.filter((q) => busOf(q) === bus);
      const ends = [...row.map(centre), ...(bus === first ? [mid] : []), ...(last !== first ? [spine] : [])];
      paths.push([Math.min(...ends), bus, Math.max(...ends), bus]);
      for (const q of row) paths.push([centre(q), bus, centre(q), q.y]);
    }
    for (const [grow, color] of [[6, INK], [5, "#c9a14a"], [3, "#8a3b3b"]])
      for (const [x0, y0, x1, y1] of paths) fill(b, color, x0 - grow, y0 - grow * (x0 === x1 ? 0 : 1), x1 - x0 + 2 * grow, y1 - y0 + (x0 === x1 ? 0 : 2 * grow));
    fill(b, "#3a2415", mid - 14, from - 2, 28, 5); // the owner's doorway
  }

  function paintRoom(b, m, box, at) {
    const p = paletteOf(box.r.id);
    const { x, y, w, h, r } = box, side = Math.floor((w - 1.5 * m.cell) / 2);
    paintShell(b, p, box, WALL);
    // the plaque sits in the middle of the wall; what fits beside it
    const plaque = (r.name.length * 8.5 + (r.waiting ? 100 : 0) + 24) / m.s; // about what it takes on screen
    const free = Math.floor((w - Math.min(w - 12, plaque)) / 2);
    if (free >= 46) paintWindow(b, x + w - 42, y + 6, 32, 18);
    if (free >= 80) { fill(b, "#5c3d22", x + 10, y + 22, 30, 3); ["#d9534f", "#3f7cc9", "#ffd166", "#3a9d5d", "#c678dd"].forEach((c, i) => fill(b, c, x + 12 + i * 5, y + 11 + (i % 2), 4, 11 - (i % 2))); }
    if (free >= 100) drawClock(b, x + w - 66, y + 15);
    // the lead's place
    const rw = Math.min(w - 20, Math.round(m.cell * 1.3));
    paintRug(b, at.head.x - Math.floor(rw / 2), at.head.f - 22, rw, 52, p.trim, AMBER);
    const low = y + h - 34;
    if (side >= 40) { drawBookshelf(b, x + 6, y + WALL + 30); drawPlant(b, x + w - 38, y + WALL + 14, 2); }
    else if (!at.rows) { drawPlant(b, x + 2, y + h - 34, 2); }
    // corners and the space under the desks
    const margin = at.list.length ? Math.min(...at.list.map((q) => q.x - x)) - 50 : side;
    const spare = y + h - at.bottom - (r.more.length ? 24 : 0), cx = x + Math.floor(w / 2);
    if (margin >= 30 || spare >= 34) { drawPlant(b, x + 2, low, 2); drawPlant(b, x + w - 34, low, 2); }
    if (spare >= 96) { // a lounge
      paintRug(b, cx - 70, y + h - 92, 140, 82, p.trim, p.wall);
      drawSofa(b, cx - 48, y + h - 82);
      drawCoffeeTable(b, cx - 48, y + h - 46);
      if (w >= 250) { drawLamp(b, cx - 102, y + h - 40, 0); drawPlant(b, cx + 74, y + h - 46, 2); }
    } else if (spare >= 44 && w >= 200) drawSofa(b, cx - 48, y + h - 34);
    if (margin >= 70 && h >= 220) { drawCooler(b, x + 6, y + Math.floor(h / 2) + 20); drawPlant(b, x + w - 38, y + Math.floor(h / 2) + 14, 1); }
  }

  function paintOwner(b, m, parked) {
    const box = m.owner, { x, y, w, h } = box, mid = x + Math.floor(w / 2), f = y + OWNER_WALL + 36;
    paintShell(b, { wall: "#4b3550", floor: "#6e4630", line: "#5c3826", trim: "#c9a14a", kind: "wood" }, box, OWNER_WALL);
    fill(b, AMBER, x, y + OWNER_WALL - 7, w, 1);
    paintWindow(b, mid - 34, y + 4, 68, 32);
    for (const [cx, dir] of [[mid - 40, -1], [mid + 34, 1]]) { fill(b, "#9c3f46", cx, y + 2, 6, 36); fill(b, "#7d2f36", cx + (dir < 0 ? 0 : 4), y + 2, 2, 36); }
    paintRug(b, mid - 110, y + OWNER_WALL + 10, 220, h - OWNER_WALL - 18, "#8a3b3b", AMBER);
    drawBookshelf(b, x + 8, y + OWNER_WALL + 30);
    drawBookshelf(b, x + 40, y + OWNER_WALL + 30);
    drawPlant(b, x + 78, y + h - 36, 2);
    drawPlant(b, mid - 156, y + h - 36, 2);
    drawPlant(b, mid + 124, y + h - 36, 2);
    if (parked) drawCabinets(b, x + w - 104, y + OWNER_WALL + 22);
    else if (w >= 560) drawSofa(b, x + w - 108, y + h - 36);
    else drawPlant(b, x + w - 40, y + h - 36, 2);
    return { x: mid, f };
  }

  // the owner is a representation: at the desk, never typing nor walking
  function paintBoss(b, seat) {
    const { x, f } = seat, { look, arch } = Archetypes.owner(), e = { look, arch, role: "owner", color: AMBER, seed: 1 };
    outlineRect(b, x - 17, f - 40, 34, 34, "#5a2b2b");
    fill(b, "#7d3f3f", x - 14, f - 37, 28, 4); fill(b, AMBER, x - 17, f - 40, 34, 2);
    drawPerson(b, x - 16, f - 34, e, { dir: "down", anim: "sit", frame: 0, t: 5000, seed: 1 });
    outlineRect(b, x - 62, f, 124, 26, "#5c3618");
    fill(b, "#8f5d3a", x - 62, f, 124, 6); fill(b, AMBER, x - 62, f + 6, 124, 1);
    fill(b, "#43260f", x - 56, f + 11, 30, 12); fill(b, "#43260f", x + 26, f + 11, 30, 12);
    fill(b, AMBER, x - 43, f + 15, 4, 2); fill(b, AMBER, x + 39, f + 15, 4, 2); fill(b, AMBER, x - 9, f + 13, 18, 6);
    outlineRect(b, x + 30, f - 12, 24, 16, "#2a2d34"); fill(b, "#3a3e47", x + 40, f + 4, 4, 3);
    outlineRect(b, x - 46, f - 2, 16, 8, "#f5f5f5"); fill(b, "#9aa4b5", x - 43, f + 1, 10, 1);
    // a globe on its stand, a navy and gold pen set, a trophy
    outlineRect(b, x - 60, f - 16, 12, 12, "#3f7cc9"); fill(b, "#3a9d5d", x - 57, f - 13, 5, 4); fill(b, "#3a9d5d", x - 54, f - 8, 4, 3);
    fill(b, AMBER, x - 61, f - 11, 14, 1); fill(b, AMBER, x - 55, f - 4, 2, 4); outlineRect(b, x - 59, f, 10, 3, AMBER);
    outlineRect(b, x + 8, f + 1, 16, 5, "#242a46"); fill(b, AMBER, x + 10, f + 2, 12, 1);
    outlineRect(b, x + 56, f - 12, 6, 6, AMBER); fill(b, AMBER, x + 58, f - 6, 2, 4); outlineRect(b, x + 55, f - 2, 8, 2, AMBER);
  }

  // ---------- painting (people and their desks) ----------
  const paletteOf = (id) => PALETTES[(number(id) || 1) % PALETTES.length];

  function paintSeat(b, seat, v, lead, now) {
    const { x, f } = seat, still = REDUCED_MOTION.matches, seed = hash(v.id) % 1000;
    const role = lead ? "lead" : "agent";
    // a subagent's name is its kind of work; a session's name is free text, so an extra session stays a generalist
    const key = lead ? "lead" : v.kind === "subagent" ? Archetypes.of(v.name) : "general";
    const { look, arch } = Archetypes.person(v.id, key, role);
    const e = {
      look, arch, role, roleColor: lead ? paletteOf(v.projectId).trim : undefined, color: look.top, seed,
      seat: { tx: x / TILE - 0.5, ty: f / TILE - 1 }, path: [],
      status: v.state === "idle" ? "idle" : v.state, anim: v.state === "working" ? "type" : "sit",
    };
    e.tx = e.seat.tx; e.ty = e.seat.ty;
    const waiting = v.state === "waiting", moving = v.state !== "idle" && !still;
    // a little left of the desk's middle, so the screen does not cover the arm
    drawChair(b, x - 22, f);
    drawPerson(b, x - 22, waiting ? f - 44 : f - 34, e, { dir: "down", anim: waiting ? "await" : e.anim, frame: 0, t: moving ? now : 5000, seed });
    drawDesk(b, e, still ? 0 : now);
    if (v.state === "idle") { fill(b, "#101218", x + 12, f - 16, 26, 18); fill(b, "rgba(255,255,255,.08)", x + 14, f - 14, 8, 2); } // screen off
    Archetypes.desk(b, x, f, key, { working: v.state === "working", t: still ? 0 : now, lead });
    if (lead) { outlineRect(b, x - 12, f + 16, 24, 5, "#e0b030"); fill(b, "#fff3b0", x - 10, f + 17, 20, 1); }
    if (waiting) {
      const top = f - 46 - (!still && Math.floor(now / 300) % 2 ? 2 : 0);
      fill(b, INK, x - 35, top - 1, 20, 24); fill(b, INK, x - 19, top + 19, 6, 4);
      fill(b, AMBER, x - 34, top, 18, 22); fill(b, AMBER, x - 18, top + 18, 4, 3);
      fill(b, "#3a2a00", x - 27, top + 4, 4, 9); fill(b, "#3a2a00", x - 27, top + 16, 4, 4);
    }
  }

  // ---------- the floor itself ----------
  class ProjectsFloor {
    constructor(office) {
      this.office = office;
      this.list = [];
      this.reason = null;
      this.owner = "";
      this.floor = stored() === "projects" ? "projects" : "office";
      this.chosen = stored() !== null; // without a choice the floor follows what there is to show
      this.m = null;                   // the current geometry
      this.seats = [];                 // {v, lead, x, f}
      this.tags = [];                  // {v, line}: the state-and-time lines
      this.card = null;                // {key, el}: the open details
      this.stale = true;
      this.host = document.getElementById("projectsFloor");
      this.tabs = document.getElementById("floorTabs");
      this.scene = el("div", "pf-scene");
      this.canvas = el("canvas");
      this.layer = el("div", "pf-layer");
      this.scene.append(this.canvas, this.layer);
      this.host.appendChild(this.scene);
      this.below = el("button", "pf-below", "▼ " + tr("state.waiting"));
      this.below.type = "button";
      this.below.hidden = true;
      this.below.onclick = () => this.layer.querySelector(".pf-room.waiting.under")?.scrollIntoView({ block: "center", behavior: REDUCED_MOTION.matches ? "auto" : "smooth" });
      this.host.parentElement.appendChild(this.below);
      this.host.addEventListener("scroll", () => this.lookBelow());
      this.ctx = this.canvas.getContext("2d");
      this.back = document.createElement("canvas"); // rooms and furniture
      this.buf = document.createElement("canvas");

      for (const b of this.tabs.querySelectorAll("[data-floor]")) b.onclick = () => { this.chosen = true; store(b.dataset.floor); this.show(b.dataset.floor); };
      this.canvas.addEventListener("click", (ev) => this.click(ev));
      this.canvas.addEventListener("mousemove", (ev) => this.canvas.classList.toggle("hover", !!this.hit(ev)));
      document.addEventListener("keydown", (ev) => { if (ev.key === "Escape") this.close(); });
      new ResizeObserver(() => { this.stale = true; this.render(); }).observe(this.host);
      // the furniture editor and the meeting happen in the office
      new MutationObserver(() => this.syncBody()).observe(document.body, { attributes: true, attributeFilter: ["class"] });
      // employees waiting are counted on the office's tab, since the office is out of sight
      new MutationObserver(() => this.renderTabs()).observe(document.getElementById("roster"), { childList: true });
      setInterval(() => this.tick(), 1000);
      let last = 0;
      const loop = (now) => {
        requestAnimationFrame(loop);
        if (document.hidden || this.floor !== "projects" || !this.m || this.office.offline) return; // no server: the scene freezes
        if (REDUCED_MOTION.matches && now - last < 500) return;
        last = now;
        this.draw(now);
      };
      requestAnimationFrame(loop);
      this.show(this.floor);
    }

    set(snapshot) {
      this.list = Array.isArray(snapshot?.list) ? snapshot.list : [];
      this.reason = snapshot?.reason ?? null;
      this.stale = true;
      if (!this.chosen && this.floor === "office" && roomsOf(this.list).length && !this.busy()) this.show("projects");
      else { this.renderTabs(); this.render(); }
    }

    setOwner(name) {
      this.owner = typeof name === "string" ? name : "";
      this.stale = true;
      this.render();
    }

    // shown for this visit only (the guided tour): nothing is stored as the owner's choice
    toOffice() { this.chosen = true; this.show("office"); }

    busy() { return document.body.classList.contains("layout-editing") || document.body.classList.contains("meeting-open"); }

    syncBody() {
      const editing = document.body.classList.contains("layout-editing"), meeting = document.body.classList.contains("meeting-open");
      const opened = (editing && !this.was?.editing) || (meeting && !this.was?.meeting);
      const offline = document.body.classList.contains("offline");
      if (offline !== !!this.was?.offline) this.office.fit(); // the notice takes or frees a line
      this.was = { editing, meeting, offline };
      this.tabs.querySelector('[data-floor="projects"]').disabled = editing;
      if (opened && this.floor !== "office") this.show("office");
    }

    show(floor) {
      this.floor = floor === "projects" ? "projects" : "office";
      const on = this.floor === "projects";
      document.body.classList.toggle("floor-projects", on);
      this.host.hidden = !on;
      this.office.hidden = on;
      this.close();
      this.renderTabs();
      if (on) this.render();
      else this.office.fit();
      this.lookBelow();
    }

    lookBelow() {
      let any = false;
      if (this.floor === "projects") {
        const bottom = this.host.getBoundingClientRect().bottom;
        for (const room of this.layer.querySelectorAll(".pf-room.waiting")) {
          const under = room.getBoundingClientRect().top + 60 > bottom; // not even its plaque and lead in sight
          room.classList.toggle("under", under);
          any ||= under;
        }
      }
      this.below.hidden = !any;
    }

    renderTabs() {
      const rooms = roomsOf(this.list);
      const counts = { projects: [rooms.length, this.list.filter((v) => !v.parked && v.state === "waiting").length], office: [null, this.office.emps.filter((e) => e.status === "waiting").length] };
      for (const b of this.tabs.querySelectorAll("[data-floor]")) {
        const [total, waiting] = counts[b.dataset.floor], on = b.dataset.floor === this.floor;
        b.classList.toggle("on", on);
        b.setAttribute("aria-pressed", String(on));
        const count = b.querySelector(".ft-count"), alert = b.querySelector(".ft-wait");
        count.hidden = total === null;
        setText(count, String(total ?? ""));
        alert.hidden = !waiting;
        setText(alert, tr("waitingCount", { n: waiting }));
      }
    }

    // ----- building the scene -----
    render() {
      if (this.floor !== "projects" || !this.stale) return;
      const aw = this.host.clientWidth - 8, ah = this.host.clientHeight - 8;
      if (aw < 50 || ah < 50) return;
      this.stale = false;
      const rooms = roomsOf(this.list);
      const m = (this.m = plan(rooms, aw, ah)), s = m.s;
      const parked = this.list.filter((v) => v.parked);
      const dpr = window.devicePixelRatio || 1;
      for (const c of [this.back, this.buf]) { c.width = m.w; c.height = m.h; }
      this.canvas.width = Math.round(m.w * s * dpr); this.canvas.height = Math.round(m.h * s * dpr);
      put(this.scene, 0, 0, Math.round(m.w * s), Math.round(m.h * s));
      this.scene.style.left = this.scene.style.top = "";
      this.ctx.imageSmoothingEnabled = false;

      const b = this.back.getContext("2d");
      paintHalls(b, m);
      const boss = paintOwner(b, m, parked.length);
      paintBoss(b, boss);
      this.layer.textContent = "";
      this.seats = [];
      this.tags = [];
      this.ownerDom(m, rooms, parked);
      for (const box of m.rooms) {
        const at = seats(box, m);
        paintRoom(b, m, box, at);
        this.roomDom(m, box, at);
      }
      if (!rooms.length) {
        const note = el("p", "pf-empty", tr(this.reason === "off" ? "off" : this.reason ? "unavailable" : "empty"));
        put(note, m.owner.x * s, (m.owner.y + m.owner.h + 14) * s, m.owner.w * s);
        this.layer.appendChild(note);
      }
      if (this.card) this.fillCard();
      this.lookBelow();
      this.draw(performance.now());
    }

    ownerDom(m, rooms, parked) {
      const s = m.s, box = m.owner, mid = box.x + box.w / 2;
      const room = el("section", "pf-owner");
      put(room, box.x * s, box.y * s, box.w * s, box.h * s);
      const side = Math.min(232, (box.w / 2 - 46) * s);
      const plaque = el("div", "pf-nameplate");
      plaque.append(el("b", "", this.owner || tr("ownerNeutral")), el("span", "", tr("ownerRoom")));
      put(plaque, box.w * s / 2 + 46 * s, 5 * s);
      plaque.style.maxWidth = side + "px";
      const board = el("dl", "pf-board");
      const live = this.list.filter((v) => !v.parked);
      for (const [key, value] of [["projects", rooms.length], ["working", live.filter((v) => v.state === "working").length], ["waiting", live.filter((v) => v.state === "waiting").length]]) {
        const cell = el("div", key === "waiting" && value ? "alert" : "");
        cell.append(el("dd", "", String(value)), el("dt", "", tr("board." + key, { n: value })));
        board.appendChild(cell);
      }
      put(board, (mid - box.x - 46) * s - side, 4 * s, side);
      room.append(board, plaque);
      if (parked.length) {
        const archive = el("button", "pf-archive", tr("parked", { n: parked.length }));
        archive.type = "button";
        archive.onclick = () => this.open({ parked: true }, archive);
        archive.style.right = 6 * s + "px";
        archive.style.bottom = 6 * s + "px";
        room.appendChild(archive);
      }
      this.layer.appendChild(room);
    }

    roomDom(m, box, at) {
      const s = m.s, r = box.r;
      const room = el("section", "pf-room" + (r.waiting ? " waiting" : ""));
      room.dataset.project = r.id;
      put(room, box.x * s, box.y * s, box.w * s, box.h * s);
      const plaque = el("h3", "pf-plaque");
      plaque.title = r.name;
      plaque.appendChild(el("span", "pf-name", r.name));
      if (r.waiting) plaque.appendChild(el("strong", "", tr("state.waiting")));
      plaque.style.maxWidth = (box.w - 12) * s + "px";
      put(plaque, box.w * s / 2, (WALL - 5) * s / 2);
      room.appendChild(plaque);

      const tag = (v, seat, lead, width) => {
        const x = el("button", `pf-tag ${v.state}${lead ? " lead" : ""}`);
        x.type = "button";
        x.dataset.id = v.id;
        const state = el("span", "pf-state", stateLine(v));
        x.append(el("span", "pf-who", roleLine(v, lead)), el("span", "pf-task", v.task || "—"), state);
        put(x, (seat.x - box.x) * s - width / 2, (seat.f - box.y + 34) * s, width, TAG_H);
        x.onclick = () => this.open({ id: v.id }, x);
        room.appendChild(x);
        this.tags.push({ v, state });
        this.seats.push({ v, lead, x: seat.x, f: seat.f });
      };
      if (r.head) tag(r.head, at.head, !!r.head.lead, Math.min(box.w - 16, m.cell * 1.6) * s);
      r.team.forEach((v, i) => tag(v, at.list[i], false, Math.min(at.list[i].gap, m.cell + 28) * s - 8));
      if (r.more.length) {
        const more = el("button", "pf-more" + (r.more.some((v) => v.state === "waiting") ? " waiting" : ""), tr("more", { n: r.more.length }));
        more.type = "button";
        more.onclick = () => this.open({ room: r.id }, more);
        put(more, box.w * s / 2, (at.bottom - box.y) * s);
        room.appendChild(more);
      }
      this.layer.appendChild(room);
    }

    draw(now) {
      const m = this.m, b = this.buf.getContext("2d");
      b.clearRect(0, 0, m.w, m.h);
      b.drawImage(this.back, 0, 0);
      for (const box of m.rooms) if (box.r.waiting) { // the room that needs the owner stands out
        const pulse = REDUCED_MOTION.matches ? 1 : 0.5 + 0.5 * Math.sin(now / 260);
        fill(b, `rgba(255,209,102,${0.06 + 0.07 * pulse})`, box.x, box.y, box.w, box.h);
        b.strokeStyle = AMBER; b.lineWidth = 4; b.strokeRect(box.x - 3, box.y - 3, box.w + 6, box.h + 6);
        b.strokeStyle = `rgba(255,209,102,${0.25 + 0.35 * pulse})`; b.lineWidth = 3; b.strokeRect(box.x - 6.5, box.y - 6.5, box.w + 13, box.h + 13);
      }
      for (const q of this.seats) paintSeat(b, q, q.v, q.lead, now);
      this.ctx.drawImage(this.buf, 0, 0, this.canvas.width, this.canvas.height);
    }

    tick() {
      if (document.hidden || this.office.offline) return;
      this.renderTabs();
      if (this.floor === "projects") for (const { v, state } of this.tags) setText(state, stateLine(v));
    }

    // ----- details -----
    hit(ev) {
      if (!this.m) return null;
      const r = this.canvas.getBoundingClientRect(), x = (ev.clientX - r.left) / this.m.s, y = (ev.clientY - r.top) / this.m.s;
      return this.seats.find((q) => Math.abs(x - q.x) <= 46 && y >= q.f - 42 && y <= q.f + 30) || null;
    }

    click(ev) {
      const q = this.hit(ev);
      if (!q) return this.close();
      const r = this.canvas.getBoundingClientRect();
      this.open({ id: q.v.id }, null, { x: ev.clientX - r.left, y: ev.clientY - r.top });
    }

    open(key, anchor, point) {
      this.close();
      const card = el("div", "pf-card");
      card.setAttribute("role", "dialog");
      this.scene.appendChild(card);
      let at = point;
      if (!at) { const a = anchor.getBoundingClientRect(), r = this.scene.getBoundingClientRect(); at = { x: a.right - r.left, y: a.top - r.top }; }
      this.card = { key, el: card, at };
      this.fillCard();
    }

    close() { this.card?.el.remove(); this.card = null; }

    fillCard() {
      const { key, el: card, at } = this.card;
      const line = (tag, text, cls) => card.appendChild(el(tag, cls, text));
      card.textContent = "";
      const x = el("button", "pf-close", "×");
      x.type = "button"; x.setAttribute("aria-label", tr("close"));
      x.onclick = () => this.close();
      card.appendChild(x);
      const several = (title, list) => {
        line("b", title);
        for (const v of list) { line("p", `${v.name} · ${v.parked ? tr("stopped") : tr("state." + v.state)}`); if (v.task) line("p", tr("task", { task: v.task }), "task"); }
      };
      if (key.parked) {
        const list = this.list.filter((v) => v.parked);
        if (!list.length) return this.close();
        several(tr("parked", { n: list.length }), list);
      } else if (key.room) {
        const r = roomsOf(this.list).find((q) => q.id === key.room);
        if (!r?.more.length) return this.close();
        several(tr("hiddenTitle", { n: r.more.length }), r.more);
      } else {
        const v = this.list.find((q) => q.id === key.id);
        if (!v) return this.close(); // it is gone
        const mother = v.parentId && this.list.find((q) => q.id === v.parentId);
        line("b", v.name);
        if (v.task) line("p", tr("task", { task: v.task }), "task");
        line("p", v.kind === "subagent" ? tr("subOf", { name: mother?.name || "?" }) : tr(v.lead ? "leadSession" : "otherSession"));
        line("p", tr("project", { name: v.project || "?" }));
        line("p", v.since ? tr("stateSince", { state: tr("state." + v.state), time: new Date(v.since).toLocaleTimeString(PO.locale, { hour: "2-digit", minute: "2-digit" }) }) : tr("state." + v.state));
      }
      // beside what was clicked, inside what is in sight
      const top = this.host.scrollTop - this.scene.offsetTop, bottom = top + this.host.clientHeight;
      put(card, Math.max(4, Math.min(at.x + 8, this.scene.clientWidth - card.offsetWidth - 4)), Math.max(4, top + 4, Math.min(at.y - 20, bottom - card.offsetHeight - 8, this.scene.clientHeight - card.offsetHeight - 4)));
    }
  }

  window.ProjectsFloor = ProjectsFloor;
})();
