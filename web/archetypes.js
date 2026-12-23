// Who does what, seen on the body: one archetype per kind of work (costume, palette, working gesture, desk object) and the
// personal traits that keep two people of the same kind apart. Only for characters without a look of their own (the
// projects floor): it travels in e.arch, never in the look, so hired staff and saved looks are not touched.
// Loaded before people.js, which calls the hooks below.
(function () {
  // ---------- name -> archetype ----------
  // Whole words, or pieces between hyphens; the order of this list decides ("dev-qa" checks, "dev-arquiteto" plans).
  const WORDS = [
    ["quality", "qa review reviewer revisor revisora revisao test tester testing teste testes conferente conferencia quality qualidade audit auditor"],
    ["plan", "plan planner planning planejamento planejador planejadora arquiteto arquiteta arquitetura architect architecture"],
    ["lead", "supervisor supervisora supervisao supervision lider leader lead cabeca head chefe manager gerente ceo cto direcao diretor diretora coordenador coordenadora coordenacao coordinator"],
    ["design", "designer design ui ux arte art artist artista jogo game"],
    ["research", "explore explorer pesquisa pesquisador pesquisadora analista analyst analise analysis research researcher"],
    ["writer", "writer redator redatora redacao copy copywriter doc docs documentation documentacao escritor escritora tradutor tradutora translator content conteudo"],
    ["dev", "dev developer backend frontend fullstack engenheiro engenheira engineer code coder programador programadora"],
  ].map(([key, words]) => [key, new Set(words.split(" "))]);
  const KEYS = ["lead", "research", "dev", "design", "quality", "plan", "writer", "general"];

  function of(name) {
    const parts = String(name ?? "").normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().split(/[^a-z0-9]+/);
    for (const [key, words] of WORDS) if (parts.some((p) => words.has(p))) return key;
    return "general";
  }

  // ---------- one person ----------
  const hash = (s) => { let h = 2166136261; for (const ch of String(s)) h = Math.imul(h ^ ch.codePointAt(0), 16777619) >>> 0; return h >>> 0; };
  function dice(seed) {
    let s = seed;
    return (list) => {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return list[Math.floor((((t ^ (t >>> 14)) >>> 0) / 4294967296) * list.length)];
    };
  }

  // two or three colourways per kind: [main, second, accent]
  const WAYS = {
    lead: [["#7b2d48", "#f2ede4", "#e0b030"], ["#5a2d6e", "#f2ede4", "#e0b030"]],
    research: [["#b79a5b", "#2f7d74", "#6b4a2a"], ["#a98f66", "#38678f", "#5a3a22"]],
    dev: [["#2d313c", "#46e08a", "#161820"], ["#343048", "#4fd8e8", "#1a1826"]],
    design: [["#f4f1ea", "#22305c", "#d93a3a"], ["#f4f1ea", "#1f1d24", "#e8682c"]],
    quality: [["#f7f9fb", "#3f7cc9", "#2e9e54"], ["#f7f9fb", "#35707a", "#2e9e54"]],
    plan: [["#a9cdea", "#7a3f22", "#2f62b5"], ["#cfe3f2", "#4a4038", "#2f62b5"]],
    writer: [["#d29a2e", "#f3e9d2", "#7a2e2e"], ["#a4482f", "#f3e9d2", "#3f5a3a"]],
    general: [["#7c8794", "#d8dee6", "#3f9d4f"], ["#6a78b8", "#d8dee6", "#3f9d4f"]],
  };

  // the look (same fields as any look) plus what only the drawing of this floor knows
  function person(id, key, role) {
    const pick = dice(hash("who:" + id)), base = agentLook(id, role);
    const [main, second, accent] = pick(WAYS[key]);
    const plain = base.hairStyle === "mohawk" || base.hairStyle === "spiky";
    const look = {
      ...base, top: main, bottom: "#2f3548", topStyle: "shirt", hat: "none", glasses: "none", accessory: "none",
      hairStyle: plain && key !== "dev" && key !== "general" ? "short" : base.hairStyle,
    };
    delete look.blazer;
    if (key === "lead") look.topStyle = "suit", look.tie = accent;
    if (key === "research") Object.assign(look, { hat: "fedora", hatColor: main, top: second });
    if (key === "dev") look.topStyle = "hoodie";
    if (key === "design") Object.assign(look, { hat: "beret", hatColor: accent });
    if (key === "quality") look.glasses = pick(["none", "square"]);
    if (key === "writer") Object.assign(look, { topStyle: "sweater", glasses: "round" });
    if (key === "general") Object.assign(look, { topStyle: "tshirt", hat: "cap", hatColor: accent });
    if (role === "lead") look.glasses = pick(["none", "square", "none"]);
    const arch = {
      key, main, second, accent,
      tall: pick([-1, 0, 1, 2]), face: pick(["round", "long", "square", "pointed", "oval"]), brow: pick(["flat", "thick", "arched", "low"]),
      nose: pick(["dot", "wide", "long", "button"]), mouth: pick(["small", "wide", "smile", "side"]), volume: pick([0, 0, 1, 2]),
      mark: pick(["streak", "freckles", "mole", "scar", "earrings", "plaster", "clip", "rosy"]),
    };
    return { look, arch };
  }

  // the owner: navy and gold, swept hair with a grey lock, short beard, gold glasses and a cup of coffee
  function owner() {
    const look = { ...agentLook("owner", "owner"), fem: false, body: "normal", skin: "#e9bd9a", hairStyle: "sidepart", hair: "#3a2418",
      beard: "stubble", glasses: "none", accessory: "none", blazer: "#242a46" };
    return { look, arch: { key: "owner", main: "#242a46", second: "#f7f7f7", accent: "#ffcc33", tall: 2, face: "square", brow: "thick",
      nose: "long", mouth: "smile", volume: 1, mark: "none" } };
  }

  // ---------- drawing helpers ----------
  const rows = (R, y, list) => { for (const r of list) { if (r) for (let i = 0; i < r.length; i += 2) R(r[i], y, r[i + 1] - r[i], 1); y++; } };
  const box = (k, c, x, y, w, h) => { k.C(c); k.R(x, y, w, h); };
  const EDGE = "#1d1a1f";

  // ---------- costume (over the basic torso, under the arms) ----------
  function dress(k, dir) {
    const { R, C, T, P, role, cx } = k, a = k.e.arch, { tx, tw, sx, sw } = P;
    const front = dir === "down", side = dir === "right";
    const X = side ? sx : tx, W = side ? sw : tw, y = 16 + T;
    switch (a.key) {
      case "owner": // gold shoulder line, a pocket watch chain
        if (front) { box(k, a.accent, tx - 2, y, 4, 2); box(k, a.accent, tx + tw - 2, y, 4, 2); box(k, a.accent, tx + 2, y + 9, 1, 2); box(k, a.accent, tx + 3, y + 11, 3, 1); }
        break;
      case "lead":
        if (front) { box(k, a.accent, tx - 2, y, 5, 2); box(k, a.accent, tx + tw - 3, y, 5, 2); }
        if (role !== "lead") { box(k, a.main, X - 1, y + 1, 3, 11); box(k, a.main, X + W - 2, y + 1, 3, 11); }
        break;
      case "research": // field vest with four big pockets and a loupe on a cord
        box(k, a.main, X, y, W, 13);
        if (front) {
          C(k.L.top); rows(R, y, [[cx - 3, cx + 3], [cx - 2, cx + 2], [cx - 2, cx + 2], [cx - 1, cx + 1]]);
          for (const [px, py] of [[tx + 1, y + 3], [tx + tw - 5, y + 3], [tx + 1, y + 8], [tx + tw - 5, y + 8]]) { box(k, shadeOf(a.main, -46), px, py, 4, 4); box(k, shadeOf(a.main, 40), px, py, 4, 1); }
          box(k, a.accent, cx - 1, y + 4, 2, 9);
          box(k, "#d94a3a", tx + 2, y + 1, 1, 3);
        }
        break;
      case "dev": // the hood bulges behind the neck, a glowing print on the chest
        if (front) {
          C(shadeOf(a.main, 22)); rows(R, y - 3, [[tx - 1, tx + 3, tx + tw - 3, tx + tw + 1], [tx - 2, tx + 4, tx + tw - 4, tx + tw + 2], [tx - 2, tx + 5, tx + tw - 5, tx + tw + 2], [tx - 1, cx - 2, cx + 2, tx + tw + 1]]);
          box(k, a.second, cx - 4, y + 2, 1, 6); box(k, a.second, cx + 3, y + 2, 1, 6);
          C(a.second); rows(R, y + 8, [[cx - 2, cx - 1, cx + 1, cx + 2], [cx - 3, cx - 2, cx + 2, cx + 3], [cx - 2, cx - 1, cx + 1, cx + 2]]);
        }
        break;
      case "design": // striped shirt and a knotted neckerchief
        for (let i = 2; i < 13; i += 3) box(k, a.second, X, y + i, W, 1);
        if (front) { C(a.accent); rows(R, y - 1, [[cx - 4, cx + 4], [cx - 3, cx + 3], [cx - 1, cx + 2], [cx, cx + 3], [cx + 1, cx + 3]]); }
        break;
      case "quality": // white lab coat over a coloured shirt, a green check on the pocket
        box(k, a.main, X - 1, y, W + 2, 16);
        if (front) {
          C(a.second); rows(R, y, [[cx - 3, cx + 3], [cx - 3, cx + 3], [cx - 2, cx + 2], [cx - 2, cx + 2], [cx - 2, cx + 2], [cx - 1, cx + 1], [cx - 1, cx + 1]]);
          box(k, "#c4ccd8", cx - 4, y, 1, 6); box(k, "#c4ccd8", cx + 3, y, 1, 6); box(k, "#c4ccd8", cx, y + 7, 1, 9);
          box(k, a.accent, tx + tw - 5, y + 6, 5, 5); box(k, "#ffffff", tx + tw - 4, y + 8, 1, 1); box(k, "#ffffff", tx + tw - 3, y + 9, 1, 1); box(k, "#ffffff", tx + tw - 2, y + 7, 1, 2);
        }
        break;
      case "plan": // suspenders, open collar, the tube of drawings slung on the back
        if (front) {
          box(k, a.second, tx + 2, y, 2, 13); box(k, a.second, tx + tw - 4, y, 2, 13); box(k, a.second, tx + 2, y + 8, tw - 4, 1);
          C("#ffffff"); rows(R, y, [[cx - 4, cx - 1, cx + 1, cx + 4], [cx - 3, cx - 1, cx + 1, cx + 3]]);
        }
        break;
      case "writer": // open cardigan over a cream turtleneck, big buttons
        box(k, a.main, X - 1, y, W + 2, 13);
        if (front) {
          C(a.second); rows(R, y - 2, [[cx - 3, cx + 3], [cx - 3, cx + 3], [cx - 3, cx + 3], [cx - 3, cx + 3], [cx - 2, cx + 2], [cx - 2, cx + 2], [cx - 2, cx + 2], [cx - 1, cx + 1], [cx - 1, cx + 1]]);
          for (let i = 8; i < 13; i += 3) box(k, a.accent, cx - 1, y + i, 2, 2);
          box(k, shadeOf(a.main, -42), tx + 1, y + 8, 3, 1); box(k, shadeOf(a.main, -42), tx + tw - 4, y + 8, 3, 1);
        }
        break;
      default: // backpack straps over a plain t-shirt
        if (front) { box(k, a.accent, tx + 1, y, 3, 11); box(k, a.accent, tx + tw - 4, y, 3, 11); box(k, shadeOf(a.accent, -50), tx + 1, y + 5, tw - 2, 1); }
    }
  }
  const shadeOf = (hex, d) => shade(hex, d);

  // ---------- head: the face of this person, then what the trade puts on the head ----------
  function head(k, dir) {
    if (dir !== "down") return;
    const { R, C, H, L, b } = k, a = k.e.arch, skin = k.skin, soft = shadeOf(skin, -28), hair = L.hair;
    // face outline
    if (a.face === "round") { C(skin); R(9, 11 + H, 1, 3); R(22, 11 + H, 1, 3); }
    else if (a.face === "square") { C(skin); R(10, 14 + H, 2, 2); R(20, 14 + H, 2, 2); }
    else if (a.face === "long") { C(skin); R(13, 16 + H, 6, 1); }
    else if (a.face === "pointed") { b.clear(10, 13 + H, 1, 2); b.clear(21, 13 + H, 1, 2); b.clear(11, 14 + H, 1, 1); b.clear(20, 14 + H, 1, 1); C(skin); R(15, 16 + H, 2, 1); }
    // hair volume
    if (L.hairStyle !== "bald" && L.hairStyle !== "balding" && L.hat === "none") {
      if (a.volume > 0) { C(hair); R(12, -2 + H, 8, 1); }
      if (a.volume > 1) { C(hair); R(8, 1 + H, 1, 6); R(23, 1 + H, 1, 6); R(14, -3 + H, 5, 1); }
    }
    const brow = shadeOf(hair, -30);
    C(brow);
    if (a.brow === "thick") { R(11, 6 + H, 4, 2); R(17, 6 + H, 4, 2); }
    else if (a.brow === "arched") { R(11, 6 + H, 1, 1); R(12, 5 + H, 2, 1); R(19, 6 + H, 1, 1); R(17, 5 + H, 2, 1); }
    else if (a.brow === "low") { R(11, 7 + H, 3, 1); R(18, 7 + H, 3, 1); }
    C(soft);
    if (a.nose === "wide") R(14, 11 + H, 4, 1);
    else if (a.nose === "long") R(16, 9 + H, 1, 3);
    else if (a.nose === "button") { R(15, 10 + H, 2, 2); }
    const lip = shadeOf(skin, -74);
    if (!(k.o.talk) && L.beard === "none") {
      C(lip);
      if (a.mouth === "wide") R(13, 13 + H, 6, 1);
      else if (a.mouth === "smile") { R(14, 13 + H, 4, 1); R(13, 12 + H, 1, 1); R(18, 12 + H, 1, 1); }
      else if (a.mouth === "side") R(16, 13 + H, 3, 1);
    }
    switch (a.mark) {
      case "streak": if (L.hairStyle !== "bald" && L.hat === "none") { C(lum(hair) > 120 ? "#7a3f22" : "#e8e4da"); R(18, 0 + H, 2, 3); R(19, 3 + H, 2, 2); } break;
      case "freckles": C(shadeOf(skin, -58)); for (const [x, y] of [[11, 11], [13, 12], [19, 12], [21, 11], [12, 13], [20, 13]]) R(x, y + H, 1, 1); break;
      case "mole": C("#3a2418"); R(19, 13 + H, 1, 1); break;
      case "scar": C(shadeOf(skin, 46)); R(19, 5 + H, 1, 1); R(20, 6 + H, 1, 1); R(20, 7 + H, 1, 1); break;
      case "earrings": C("#ffd35a"); R(8, 11 + H, 2, 3); R(22, 11 + H, 2, 3); break;
      case "plaster": C("#f0c9a0"); R(18, 12 + H, 4, 2); C("#c8986a"); R(19, 12 + H, 2, 2); break;
      case "clip": if (L.hairStyle !== "bald" && L.hat === "none") { C("#e85d9a"); R(9, 3 + H, 3, 2); } break;
      case "rosy": C(mix(skin, "#e8485e", 0.5)); R(10, 11 + H, 3, 2); R(19, 11 + H, 3, 2); break;
    }
    switch (a.key) {
      case "owner": // gold frames, the grey lock
        C("#d8d4cc"); R(12, 0 + H, 3, 2); R(11, 2 + H, 2, 3);
        C(a.accent); rows(R, 7 + H, [[11, 14, 18, 21], [10, 11, 14, 18, 21, 22], null, [10, 11, 14, 18, 21, 22], [11, 14, 18, 21]]); R(10, 9 + H, 1, 1); R(21, 9 + H, 1, 1); R(15, 8 + H, 2, 1);
        break;
      case "lead": // headset with a microphone
        C(EDGE); rows(R, -3 + H, [[11, 21], [9, 23]]); R(8, -2 + H, 2, 9); R(22, -2 + H, 2, 9);
        box(k, a.accent, 6, 6 + H, 4, 7); box(k, a.accent, 22, 6 + H, 3, 5);
        box(k, EDGE, 7, 13 + H, 2, 2); box(k, EDGE, 9, 14 + H, 4, 2); box(k, a.accent, 12, 13 + H, 3, 3);
        break;
      case "dev": // big over-ear headphones in the accent colour
        C(EDGE); rows(R, -4 + H, [[11, 21], [9, 23], [8, 11, 21, 24]]); R(7, -1 + H, 2, 8); R(23, -1 + H, 2, 8);
        box(k, a.second, 5, 6 + H, 5, 9); box(k, a.second, 22, 6 + H, 5, 9);
        box(k, EDGE, 6, 8 + H, 2, 5); box(k, EDGE, 24, 8 + H, 2, 5);
        break;
      case "quality": // magnifier visor pushed up on the forehead
        box(k, "#3a4256", 9, 2 + H, 14, 1); box(k, a.second, 10, 1 + H, 5, 3); box(k, a.second, 17, 1 + H, 5, 3);
        box(k, "#d8f0ff", 11, 2 + H, 3, 1); box(k, "#d8f0ff", 18, 2 + H, 3, 1);
        break;
      case "plan": // yellow hard hat and a pencil behind the ear
        C("#f2c230"); rows(R, -4 + H, [[13, 19], [11, 21], [10, 22], [9, 23], [9, 23], [8, 24]]); box(k, "#c99516", 6, 2 + H, 20, 2);
        box(k, "#fff0a8", 12, -2 + H, 3, 3); box(k, "#c99516", 15, -4 + H, 2, 5);
        box(k, EDGE, 22, 4 + H, 5, 4); box(k, "#ff8a3d", 23, 5 + H, 4, 2); box(k, "#f2e2c0", 27, 5 + H, 2, 2);
        break;
      case "writer": // a pen through the hair
        box(k, a.accent, 21, -1 + H, 2, 6); box(k, "#e8e4da", 21, -3 + H, 2, 2);
        break;
    }
  }

  // the tube of drawings sticks out over the shoulder, behind the body
  function behind(k) {
    if (k.e.arch.key !== "plan") return;
    const { T, P } = k;
    for (let i = 0; i < 6; i++) box(k, i < 5 ? "#6e4a2c" : "#f4f1ea", P.tx - 2 - i, 22 + T - i, 5, 4);
  }

  // ---------- arms: what the body does while working, and while nothing happens ----------
  // Returns true when it drew the arms. Only "type" is work: it comes from a real "working" state.
  function pose(k) {
    const { R, C, T, H, o, sleeveC, skin, cx } = k, a = k.e.arch, { axL, axR, aw } = k.P;
    const t = k.still ? 0 : o.t + (o.seed || 0);
    const arm = (x, y, n) => box(k, sleeveC, x, y, aw, n);
    const shoulders = () => { box(k, sleeveC, axL + 1, 16 + T, aw - 1, 1); box(k, sleeveC, axR, 16 + T, aw - 1, 1); };
    const hand = (x, y) => { box(k, EDGE, x - 1, y - 1, 6, 6); box(k, skin, x, y, 4, 4); };
    const path = (pts) => {
      C(sleeveC);
      for (let i = 1; i < pts.length; i++) {
        const [x0, y0] = pts[i - 1], [x1, y1] = pts[i], n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
        for (let s = 0; s <= n; s++) R(Math.round(x0 + ((x1 - x0) * s) / n), Math.round(y0 + ((y1 - y0) * s) / n), aw, 3);
      }
    };
    if (o.anim === "sit") { // nothing happening: arms folded, still
      k.b.part = PeopleArt.part.ARM;
      shoulders(); arm(axL, 17 + T, 7); arm(axR, 17 + T, 7);
      box(k, shadeOf(sleeveC, -26), axL + 2, 23 + T, axR - axL, 4); box(k, shadeOf(sleeveC, 30), axL + 4, 23 + T, axR - axL - 6, 1);
      box(k, skin, axL + 2, 21 + T, 4, 3); box(k, skin, axR - 4, 25 + T, 4, 3);
      return true;
    }
    if (o.anim !== "type") return false;
    const tick = (ms, n = 2) => Math.floor(t / ms) % n;
    shoulders();
    switch (a.key) {
      case "research": { // loupe up to the eye, sweeping
        const sw = [0, 1, 2, 1][tick(260, 4)];
        path([[axL, 17 + T], [axL - 5, 20 + T], [axL - 3, 14 + T]]);
        path([[axR, 17 + T], [axR + 2, 23 + T], [axR - 3, 26 + T]]);
        hand(axL - 3, 14 + T);
        const x = 1 + sw, y = 5 + H;
        C(EDGE); rows(R, y - 1, [[x + 2, x + 8], [x, x + 10], [x, x + 10], [x - 1, x + 11], [x - 1, x + 11], [x - 1, x + 11], [x, x + 10], [x, x + 10], [x + 2, x + 8]]);
        box(k, "#e0b030", x + 1, y, 8, 7); box(k, "#bfe6ff", x + 2, y + 1, 6, 5); box(k, "#ffffff", x + 3, y + 1, 2, 2);
        box(k, a.accent, x + 1, y + 8, 3, 5);
        return true;
      }
      case "design": { // the pen tablet held up, a stroke growing on it
        const s = tick(220, 5);
        path([[axL, 17 + T], [axL - 3, 23 + T], [axL, 25 + T]]);
        box(k, EDGE, 1, 19 + T, 17, 14); box(k, "#4a4f5e", 2, 20 + T, 15, 12); box(k, "#f6f4ee", 3, 21 + T, 13, 10);
        const pts = [[4, 28], [6, 26], [8, 24], [10, 25], [12, 23]];
        for (let i = 0; i <= s; i++) box(k, i < 3 ? "#d93a3a" : "#2f62b5", pts[i][0], pts[i][1] + T, 3, 2);
        const [px, py] = pts[s];
        path([[axR, 17 + T], [axR + 2, 22 + T], [px + 6, py + T - 2]]);
        hand(px + 4, py + T - 3); box(k, EDGE, px + 3, py + T - 3, 2, 3);
        return true;
      }
      case "quality": { // stamping the report: up high, then down with a thud
        const down = tick(420);
        box(k, EDGE, 2, 20 + T, 14, 14); box(k, "#a5682f", 3, 21 + T, 12, 12); box(k, "#fdfdf8", 4, 23 + T, 10, 10); box(k, "#c3ccd6", 7, 20 + T, 5, 3);
        box(k, "#5a6478", 5, 25 + T, 7, 1); box(k, "#5a6478", 5, 27 + T, 5, 1);
        if (down) box(k, a.accent, 8, 29 + T, 4, 3);
        path([[axL, 17 + T], [axL - 3, 24 + T], [axL, 27 + T]]); hand(axL - 1, 27 + T);
        const hy = down ? 24 + T : 11 + T, hx = down ? 9 : 24;
        path([[axR, 17 + T], down ? [axR + 2, 22 + T] : [axR + 4, 14 + T], [hx, hy]]);
        box(k, EDGE, hx - 2, hy - 4, 7, 10); box(k, "#8a3b2b", hx - 1, hy - 3, 5, 4); box(k, "#c9d1d9", hx - 1, hy + 3, 5, 2);
        hand(hx - 1, hy - 1);
        return true;
      }
      case "plan": { // the drawing unrolled between the hands, a finger following a line
        const s = tick(350, 4);
        path([[axL, 17 + T], [axL - 4, 22 + T], [axL - 4, 23 + T]]); path([[axR, 17 + T], [axR + 4, 22 + T], [axR + 4, 23 + T]]);
        box(k, EDGE, 0, 20 + T, 32, 14); box(k, "#2f62b5", 1, 21 + T, 30, 12);
        C("#cfe6ff"); R(4, 23 + T, 10, 1); R(4, 23 + T, 1, 7); R(13, 23 + T, 1, 7); R(4, 29 + T, 10, 1); R(17, 25 + T, 10, 1); R(17, 28 + T, 7, 1); R(21, 23 + T, 1, 6);
        box(k, "#ffffff", 5 + s * 2, 26 + T, 2, 2);
        box(k, "#e8f2ff", 0, 21 + T, 2, 12); box(k, "#e8f2ff", 30, 21 + T, 2, 12);
        hand(-1, 25 + T); hand(29, 25 + T);
        return true;
      }
      case "writer": { // a page in one hand, the pen scratching across it
        const s = tick(140, 4);
        path([[axL, 17 + T], [axL - 3, 23 + T], [axL, 27 + T]]);
        box(k, EDGE, 4, 19 + T, 15, 15); box(k, "#fdf6e0", 5, 20 + T, 13, 13);
        C("#6a5a48"); R(7, 22 + T, 9, 1); R(7, 24 + T, 7, 1); R(7, 26 + T, 9, 1); R(7, 28 + T, 2 + s * 2, 1);
        hand(3, 28 + T);
        const px = 9 + s * 2;
        path([[axR, 17 + T], [axR + 3, 24 + T], [px + 5, 27 + T]]);
        box(k, EDGE, px, 23 + T, 3, 3); box(k, a.accent, px + 1, 24 + T, 3, 3); hand(px + 3, 26 + T);
        return true;
      }
      case "lead": { // on the headset: one hand on the ear, the other making the point
        const s = tick(380);
        path([[axL, 17 + T], [axL - 5, 20 + T], [axL - 1, 13 + T]]); hand(axL - 1, 11 + H);
        path([[axR, 17 + T], [axR + 2, 24 + T], [axR - 4, 23 + T - s * 3]]); hand(axR - 7, 22 + T - s * 3);
        box(k, skin, axR - 9, 23 + T - s * 3, 3, 2);
        return true;
      }
      case "dev": { // fast typing: elbows wide, hands jumping in turn
        const s = tick(110);
        path([[axL, 17 + T], [axL - 6, 22 + T], [axL + 1, 24 + T]]); path([[axR, 17 + T], [axR + 6, 22 + T], [axR - 1, 24 + T]]);
        hand(axL + 3, 22 + T + s * 4); hand(axR - 4, 26 + T - s * 4);
        box(k, a.second, axL + 4, 20 + T + (1 - s) * 2, 1, 2); box(k, a.second, axR - 2, 20 + T + s * 2, 1, 2);
        return true;
      }
      default: { // turning a wrench over the desk
        const s = tick(300);
        path([[axL, 17 + T], [axL - 4, 22 + T], [axL + 2, 25 + T]]); hand(axL + 3, 25 + T);
        const hx = 4 + s * 2, hy = 17 + T + s * 3;
        path([[axR, 17 + T], [axR + 5, 16 + T], [axR + 4, 12 + T]]);
        hand(axR + 3, 9 + T + s * 2);
        box(k, EDGE, axR + 3, 0 + T + s * 2, 7, 10); box(k, "#c3ccd6", axR + 4, 1 + T + s * 2, 5, 3); box(k, "#c3ccd6", axR + 5, 3 + T + s * 2, 3, 7); box(k, EDGE, axR + 6, 1 + T + s * 2, 1, 2);
        box(k, "#c3ccd6", hx, hy + 8, 3, 2);
        return true;
      }
    }
  }

  // the owner sits back with a coffee: a representation, never work
  function ownerArms(k) {
    const { T, sleeveC, skin } = k, { axL, axR, aw } = k.P;
    box(k, sleeveC, axL, 17 + T, aw + 1, 9); box(k, skin, axL + 1, 26 + T, 4, 3);
    box(k, sleeveC, axR, 17 + T, aw + 1, 6); box(k, sleeveC, axR - 4, 21 + T, 6, 4);
    box(k, EDGE, axR - 9, 17 + T, 8, 10); box(k, "#242a46", axR - 8, 18 + T, 6, 8); box(k, "#ffcc33", axR - 8, 20 + T, 6, 2);
    box(k, EDGE, axR - 2, 19 + T, 3, 5); box(k, skin, axR - 5, 22 + T, 4, 3);
  }

  // ---------- on the desk ----------
  // x = the desk's centre, f = its top edge. Left of the keyboard (x-46..x-20) and the far right corner stay for objects;
  // nothing rises above f-16, so faces, hands and the name tag stay clear.
  function desk(b, x, f, key, { working, t, lead }) {
    const r = (c, px, py, w, h) => { b.fillStyle = c; b.fillRect(x + px, f + py, w, h); };
    const o = (c, px, py, w, h) => { r(EDGE, px - 1, py - 1, w + 2, h + 2); r(c, px, py, w, h); };
    if (lead) { // the responsible's desk: dark wood with a gold edge and a name plate
      r("#5c3618", -46, 0, 92, 4); r("#e0b030", -46, 16, 92, 1); r("#5c3618", -46, 17, 92, 5);
    }
    switch (key) {
      case "lead": // desk phone and a lamp
        o("#2a2d34", -42, 5, 16, 9); r("#7a1f2f", -40, 3, 12, 3); r("#d8dee6", -39, 8, 2, 2); r("#d8dee6", -35, 8, 2, 2); r("#d8dee6", -31, 8, 2, 2);
        o("#e0b030", -44, -14, 12, 5); r("#2a2d34", -39, -9, 2, 12); r("#fff3b0", -42, -10, 8, 2);
        break;
      case "research": // a pile of books and one open
        o("#8a3b3b", -44, 6, 20, 5); o("#3f7cc9", -42, 0, 18, 5); o("#3a9d5d", -43, -6, 17, 5); o("#e0b030", -41, -11, 14, 4);
        r("#f5f5f5", -44, 7, 3, 3); r("#f5f5f5", -42, 1, 3, 3);
        break;
      case "dev": // a second screen and a mug
        o("#2a2d34", -45, -14, 20, 18); r(working ? "#0f2a22" : "#101218", -43, -12, 16, 14); r("#2a2d34", -37, 5, 4, 4); r("#2a2d34", -41, 9, 12, 2);
        if (working) for (let i = 0; i < 5; i++) r("#5cf2a5", -41 + (i % 2) * 2, -10 + i * 2.5 | 0, 4 + ((i * 5 + Math.floor(t / 260)) % 9), 1);
        o("#46e08a", 33, 7, 7, 8); r("#46e08a", 41, 9, 2, 4);
        break;
      case "design": // colour swatches fanned out and a cup of pencils
        ["#d93a3a", "#e8682c", "#f2c230", "#3a9d5d", "#2f62b5", "#8a52b8"].forEach((c, i) => o(c, -45 + i * 4, 4 + Math.abs(i - 2), 3, 11));
        o("#f4f1ea", 33, 4, 9, 11); r("#d93a3a", 34, -6, 2, 10); r("#2f62b5", 37, -8, 2, 12); r("#f2c230", 40, -4, 2, 8);
        break;
      case "quality": // the pile of reports and the rubber stamp
        o("#fdfdf8", -43, 2, 18, 13); r("#c3ccd6", -43, 6, 18, 1); r("#c3ccd6", -43, 10, 18, 1); r("#2e9e54", -34, 8, 2, 5); r("#2e9e54", -37, 10, 3, 3);
        o("#8a3b2b", -40, -9, 7, 6); r("#c9d1d9", -39, -3, 5, 3); o("#2a2d34", -42, 0, 11, 2);
        break;
      case "plan": // rolled drawings and a long ruler
        o("#2f62b5", -45, -2, 22, 6); r("#e8f2ff", -45, -2, 3, 6); o("#e8f2ff", -42, 6, 22, 5); r("#2f62b5", -23, 6, 3, 5);
        o("#f2c230", -45, 14, 30, 3); for (let i = 0; i < 9; i++) r(EDGE, -43 + i * 3, 14, 1, 2);
        break;
      case "writer": // a typewriter with the sheet coming out
        o("#fdf6e0", -41, -13, 14, 16); r("#6a5a48", -39, -10, 10, 1); r("#6a5a48", -39, -7, 8, 1); r("#6a5a48", -39, -4, 10, 1);
        o("#7a2e2e", -45, 3, 22, 12); r("#2a2d34", -44, 3, 20, 3); for (let i = 0; i < 6; i++) { r("#f3e9d2", -42 + i * 3, 8, 2, 2); r("#f3e9d2", -41 + i * 3, 11, 2, 2); }
        break;
      case "general": // a red toolbox
        o("#c0392b", -44, 2, 20, 12); r("#8f2a20", -44, 6, 20, 1); r("#e0b030", -36, 5, 4, 3); o("#c3ccd6", -40, -4, 12, 3); r("#c3ccd6", -40, -1, 2, 3); r("#c3ccd6", -30, -1, 2, 3);
        break;
    }
  }

  window.Archetypes = { KEYS, of, person, owner, dress, head, behind, pose, ownerArms, desk };
})();
