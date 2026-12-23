// The people's art: heads, hair, hats, arms, roles and the finishing pass (coloured outline, contact lines, light).
// Loaded after office.js. personShapes() (office.js) paints rectangles into a recorder here, each tagged with the body
// part it belongs to; the recording is turned into a small canvas once and reused while it does not change.
(function () {
  // Part = drawing layer. Where two parts touch, the lower one gets a shade line (that keeps the arm off the trunk).
  const LEGS = 1, SHOE = 2, TORSO = 3, ARM = 5, HEAD = 6, HAIR = 7, HAT = 8, ITEM = 9;

  // ---------- recorder and finishing pass ----------
  const X0 = 10, Y0 = 12, W = 52, HH = 64; // margin around the 32x48 box (hats, raised arms, mugs)
  const colorIds = new Map(), colors = [[0, 0, 0, 0]];
  function colorId(s) {
    let id = colorIds.get(s);
    if (id !== undefined) return id;
    let c;
    if (typeof s !== "string") c = [128, 128, 128, 1]; // a broken colour in a hand-edited look: grey, never a crash
    else if (s[0] === "#") {
      const h = s.length === 4 ? "#" + s[1] + s[1] + s[2] + s[2] + s[3] + s[3] : s;
      c = [...hexRgb(h.slice(0, 7)), 1];
    } else {
      const n = s.match(/[\d.]+/g) || [0, 0, 0];
      c = [+n[0], +n[1], +n[2], n[3] === undefined ? 1 : +n[3]];
    }
    id = colors.push(c) - 1;
    colorIds.set(s, id);
    return id;
  }

  const rec = {
    cmds: [], flip: false, part: TORSO, fillStyle: "#000",
    fillRect(x, y, w, h) { this.cmds.push(this.flip ? 32 - x - w : x, y, w, h, colorId(this.fillStyle), this.part); },
    clear(x, y, w, h) { this.cmds.push(this.flip ? 32 - x - w : x, y, w, h, 0, this.part); },
  };

  const rgb = new Float32Array(W * HH * 3), part = new Uint8Array(W * HH), out = new Uint8ClampedArray(W * HH * 4);
  function rasterize(cmds) {
    part.fill(0); out.fill(0);
    for (let i = 0; i < cmds.length; i += 6) {
      const c = colors[cmds[i + 4]], p = cmds[i + 5], a = c[3];
      const x0 = Math.max(0, Math.round(cmds[i]) + X0), y0 = Math.max(0, Math.round(cmds[i + 1]) + Y0);
      const x1 = Math.min(W, Math.round(cmds[i] + cmds[i + 2]) + X0), y1 = Math.min(HH, Math.round(cmds[i + 1] + cmds[i + 3]) + Y0);
      for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
        const n = y * W + x, m = n * 3;
        if (!a) { part[n] = 0; continue; }
        if (a < 1) { if (part[n]) for (let k = 0; k < 3; k++) rgb[m + k] += (c[k] - rgb[m + k]) * a; continue; }
        rgb[m] = c[0]; rgb[m + 1] = c[1]; rgb[m + 2] = c[2]; part[n] = p;
      }
    }
    const at = (x, y) => (x < 0 || y < 0 || x >= W || y >= HH ? 0 : part[y * W + x]);
    for (let y = 0; y < HH; y++) for (let x = 0; x < W; x++) {
      const n = y * W + x, p = part[n], o = n * 4;
      const up = at(x, y - 1), down = at(x, y + 1), left = at(x - 1, y), right = at(x + 1, y);
      if (p) {
        let k = 1, lift = 0;
        // contact line under whatever lies on top of this pixel
        if (p !== ARM && p < ITEM && (up === ARM || down === ARM || left === ARM || right === ARM)) k = p < ARM ? 0.62 : 0.72;
        else if (p < HEAD && up >= HEAD) k = 0.66; // the head's shadow on the neck and shoulders
        else if (p === HEAD && up >= HAIR) k = 0.86; // the fringe's shadow on the forehead
        else if (p === HAIR && up === HAT) k = 0.7;
        // light from the top left, on clothes and limbs (heads and hair carry their own)
        if (p <= ARM) {
          if (!right || !down) k *= 0.8;
          else if (!left || !up) lift = 0.17;
        }
        const m = n * 3;
        for (let c = 0; c < 3; c++) out[o + c] = (rgb[m + c] + (255 - rgb[m + c]) * lift) * k;
        out[o + 3] = 255;
      } else if (up || down || left || right) {
        // outline: a deep tone of the piece next to it (the topmost one)
        let best = -1, bp = 0;
        if (down > bp) { bp = down; best = n + W; }
        if (right > bp) { bp = right; best = n + 1; }
        if (left > bp) { bp = left; best = n - 1; }
        if (up > bp) { bp = up; best = n - W; }
        const m = best * 3;
        let r = rgb[m] * 0.34 + 8, g = rgb[m + 1] * 0.3 + 4, b = rgb[m + 2] * 0.34 + 12;
        const l = (r * 299 + g * 587 + b * 114) / 1000, cap = 58; // always darker than the floor
        if (l > cap) { r *= cap / l; g *= cap / l; b *= cap / l; }
        out[o] = r; out[o + 1] = g; out[o + 2] = b; out[o + 3] = 255;
      }
    }
    const cv = document.createElement("canvas");
    cv.width = W; cv.height = HH;
    cv.getContext("2d").putImageData(new ImageData(out.slice(), W, HH), 0, 0);
    return cv;
  }

  // a taller or shorter person: everything above the waist moves, the feet stay where they are
  function stretch(cmds, n) {
    const WAIST = 26;
    for (let i = 0; i < cmds.length; i += 6) {
      const y = cmds[i + 1], end = y + cmds[i + 3];
      if (y >= WAIST) continue;
      cmds[i + 1] = y - n;
      if (end > WAIST) cmds[i + 3] += n; // crosses the waist: the bottom stays
    }
  }

  const cache = new Map(), CACHE_MAX = 900; // one entry per distinct picture (look + pose + frame), oldest out first
  function draw(b, ox, oy, e, o, shapes) {
    rec.cmds.length = 0; rec.flip = false; rec.part = TORSO;
    shapes(rec, e, o);
    if (e.arch?.tall) stretch(rec.cmds, e.arch.tall);
    const key = rec.cmds.join();
    let cv = cache.get(key);
    if (!cv) {
      cv = rasterize(rec.cmds);
      cache.set(key, cv);
      if (cache.size > CACHE_MAX) cache.delete(cache.keys().next().value);
    }
    b.drawImage(cv, Math.round(ox) - X0, Math.round(oy) - Y0);
  }

  // ---------- heads ----------
  // Rows of a shape: spans(R, top, [[x0, x1], ...]) paints one row per pair (x1 excluded); null skips a row.
  function spans(R, y, rows) {
    for (const r of rows) {
      if (r) for (let i = 0; i < r.length; i += 2) R(r[i], y, r[i + 1] - r[i], 1);
      y++;
    }
  }
  const many = (n, r) => Array(n).fill(r);
  function tones(k) {
    const h = k.L.hair, faded = k.hs === "buzz" || k.hs === "mohawk" ? mix(k.L.skin, h, 0.55) : h;
    const s = k.L.skin;
    return {
      h, base: faded, hl: shade(h, lum(h) < 60 ? 46 : 34), hd: shade(h, -34),
      skin: s, soft: shade(s, -20), dark: shade(s, -38), light: shade(s, 20),
    };
  }
  // strands: [x, y, length] vertical 1px locks
  const locks = (R, H, list) => { for (const [x, y, n] of list) R(x, y + H, 1, n); };

  function hairFront(k, t) {
    const { R, C, H, hs } = k, { h, base, hl, hd } = t;
    const cap = (fringe) => { C(h); spans(R, -1 + H, [[13, 19], [11, 21], [10, 22], [9, 23], [9, 23], [9, 23], ...fringe]); };
    const shine = () => { C(hl); spans(R, 1 + H, [[12, 16], [11, 13], [10, 12]]); };
    switch (hs) {
      case "bald": case "balding":
        C(t.skin); spans(R, 0 + H, [[12, 20], [11, 21]]);
        C(t.light); spans(R, 2 + H, [[12, 15], [12, 13]]);
        if (hs === "balding") {
          C(h); spans(R, 5 + H, [[9, 11, 21, 23], [8, 11, 21, 24], [8, 11, 21, 24], [8, 11, 21, 24], [9, 10, 22, 23]]);
          C(hd); locks(R, H, [[22, 6, 4]]); C(hl); locks(R, H, [[9, 6, 3]]);
        }
        return;
      case "buzz":
        C(base); spans(R, 0 + H, [[12, 20], [10, 22], [9, 23], [9, 23], [9, 23], [9, 11, 21, 23], [9, 11, 21, 23], [9, 10, 22, 23]]);
        C(mix(t.skin, h, 0.35)); spans(R, 5 + H, [[11, 21]]);
        C(shade(base, 26)); spans(R, 1 + H, [[12, 15], [11, 12]]);
        return;
      case "mohawk":
        C(mix(t.skin, h, 0.3)); spans(R, 1 + H, [[11, 21], [10, 22], [9, 23], [9, 23], [9, 11, 21, 23], [9, 10, 22, 23]]);
        C(h); spans(R, -5 + H, [[13, 15, 16, 18], [13, 19], [13, 19], [12, 20], [13, 19], [13, 19], [13, 19], [13, 19], [13, 19], [14, 18], [15, 17]]);
        C(hl); locks(R, H, [[14, -3, 6], [16, -5, 3]]); C(hd); locks(R, H, [[18, -3, 7], [16, 0, 4]]);
        return;
      case "afro":
        C(h); spans(R, -5 + H, [[12, 20], [9, 23], [7, 25], [6, 26], [6, 26], [6, 26], [6, 26], [6, 26], [6, 26], [6, 13, 19, 26], [6, 11, 21, 26], [6, 10, 22, 26], [7, 10, 22, 25], [8, 10, 22, 24]]);
        C(hd); for (const [x, y] of [[23, -2], [24, 0], [23, 2], [24, 4], [22, 3], [9, 3], [12, 2], [17, 1], [20, -1], [15, -3], [8, 6], [23, 6], [13, 3], [19, 3]]) R(x, y + H, 2, 1);
        C(hl); for (const [x, y] of [[11, -3], [9, -1], [14, -2], [8, 1], [12, 0], [17, -3], [18, -1]]) R(x, y + H, 2, 1);
        return;
      case "curly":
        C(h); spans(R, -2 + H, [[11, 13, 15, 18, 20, 22], [10, 23], [9, 23], [8, 24], [8, 24], [9, 23], [8, 24], [8, 12, 14, 17, 19, 24], [8, 11, 22, 24], [8, 10, 22, 24], [9, 10, 23, 24]]);
        C(hd); for (const [x, y] of [[21, 0], [19, 2], [22, 3], [16, 3], [11, 3], [13, 1], [23, 6], [9, 5], [15, 0]]) R(x, y + H, 2, 1);
        C(hl); for (const [x, y] of [[11, -1], [10, 1], [15, -1], [13, 3], [9, 3], [19, 0], [18, 4]]) R(x, y + H, 2, 1);
        return;
      case "spiky":
        C(h); spans(R, -4 + H, [[14, 15, 19, 20], [10, 11, 13, 16, 18, 20], [10, 13, 13, 16, 17, 22], [10, 22], [10, 22], [9, 23], [9, 23], [9, 23], [9, 23], [9, 11, 12, 14, 16, 18, 20, 23], [9, 11, 22, 23], [9, 10, 22, 23]]);
        C(hl); locks(R, H, [[14, -3, 3], [19, -3, 3], [11, -1, 2], [12, 1, 2], [10, 2, 2]]);
        C(hd); locks(R, H, [[16, -1, 4], [21, -1, 4], [22, 2, 3]]);
        return;
      case "sidepart":
        cap([[9, 19, 21, 23], [9, 14, 21, 23], [9, 11, 22, 23], [9, 10]]);
        shine();
        C(hd); locks(R, H, [[19, 0, 5], [22, 2, 5]]); R(12, 5 + H, 5, 1);
        return;
      case "long":
        cap([[9, 18, 20, 23], [7, 13, 21, 25]]);
        spans(R, 6 + H, [...many(5, [7, 11, 21, 25]), ...many(10, [7, 10, 22, 25]), [7, 11, 21, 25], [8, 11, 21, 24], [9, 10, 22, 23]]);
        shine();
        C(hl); locks(R, H, [[8, 8, 9], [23, 11, 6]]);
        C(hd); locks(R, H, [[24, 6, 14], [9, 15, 7], [22, 5, 6], [18, 0, 5]]);
        return;
      case "bob":
        cap([[9, 15, 17, 23], [7, 11, 21, 25]]);
        spans(R, 6 + H, [...many(6, [7, 11, 21, 25]), [7, 10, 22, 25], [7, 11, 21, 25], [8, 12, 20, 24]]);
        shine();
        C(hl); locks(R, H, [[8, 6, 5]]);
        C(hd); locks(R, H, [[24, 5, 8], [16, 0, 4]]); spans(R, 14 + H, [[8, 12, 20, 24]]);
        return;
      case "bun":
        C(h); spans(R, -5 + H, [[14, 18], [13, 19], [13, 19], [14, 18]]);
        cap([[9, 12, 20, 23], [9, 11, 21, 23], [9, 10, 22, 23], [9, 10, 22, 23]]);
        shine();
        C(hl); R(14, -4 + H, 3, 1);
        C(hd); spans(R, -1 + H, [[13, 19]]); locks(R, H, [[17, -4, 3], [21, 2, 4], [13, 1, 3]]);
        return;
      case "ponytail":
        cap([[9, 16, 21, 23], [9, 12, 22, 23], [9, 10], [9, 10]]);
        spans(R, 2 + H, [[23, 25], [23, 26], [23, 27], ...many(7, [23, 27]), [23, 26], [24, 26], [24, 25]]);
        shine();
        C(hd); locks(R, H, [[22, 2, 3], [25, 6, 7], [17, 0, 4]]);
        C(k.e.color || "#c0504d"); R(23, 4 + H, 2, 2);
        C(hl); locks(R, H, [[24, 7, 5]]);
        return;
      case "braid":
        cap([[9, 16, 21, 23], [9, 12, 22, 23], [9, 10, 22, 23], [9, 10, 22, 23]]);
        shine();
        C(h); spans(R, 8 + H, [[21, 24], [21, 24]]);
        for (let i = 0; i < 4; i++) { C(h); spans(R, 10 + i * 4 + H, [[21, 25], [20, 25], [21, 24], [22, 24]]); C(hl); R(22, 10 + i * 4 + H, 2, 1); C(hd); R(21, 12 + i * 4 + H, 2, 1); }
        C(k.e.color || "#c0504d"); R(22, 25 + H, 2, 1); C(h); spans(R, 26 + H, [[21, 25], [22, 24]]);
        return;
      default: // short
        cap([[9, 15, 19, 23], [9, 12, 21, 23], [9, 11, 22, 23], [9, 10, 22, 23]]);
        shine();
        C(hd); locks(R, H, [[22, 2, 5], [18, 1, 2], [19, 3, 2], [15, 3, 2]]);
    }
  }

  function hairSide(k, t) {
    const { R, C, H, hs } = k, { h, base, hl, hd } = t;
    const cap = () => { C(h); spans(R, -1 + H, [[13, 19], [11, 21], [10, 22], [10, 23], [10, 23], [10, 23], [10, 18, 20, 23], [10, 16], [10, 15], [10, 14], [10, 13], [10, 13], [11, 13]]); };
    const shine = () => { C(hl); spans(R, 1 + H, [[13, 18], [12, 14], [11, 13]]); };
    const locksDark = () => { C(hd); locks(R, H, [[10, 4, 7], [15, 3, 4], [19, 1, 2]]); };
    switch (hs) {
      case "bald": case "balding":
        C(t.skin); spans(R, 0 + H, [[13, 19], [12, 21]]);
        C(t.light); R(15, 2 + H, 3, 1);
        if (hs === "balding") { C(h); spans(R, 6 + H, [[10, 14], [10, 15], [10, 14], [10, 14], [10, 13], [11, 13]]); C(hl); locks(R, H, [[11, 7, 3]]); }
        return;
      case "buzz":
        C(base); spans(R, 0 + H, [[13, 19], [11, 21], [10, 22], [10, 22], [10, 22], [10, 16], [10, 15], [10, 14], [10, 14], [10, 13], [10, 13]]);
        C(shade(base, 26)); spans(R, 1 + H, [[13, 17], [12, 13]]);
        return;
      case "mohawk":
        C(mix(t.skin, h, 0.3)); spans(R, 1 + H, [[11, 21], [10, 22], [10, 22], [10, 21], [10, 15], [10, 14], [10, 13]]);
        C(h); spans(R, -5 + H, [[13, 20], [11, 21], [10, 22], [9, 22], [9, 15], [9, 13], [10, 13]]);
        C(hl); spans(R, -4 + H, [[14, 19], [12, 14]]);
        return;
      case "afro":
        C(h); spans(R, -5 + H, [[12, 21], [9, 23], [8, 25], [7, 26], [7, 26], [7, 26], [7, 26], [7, 26], [7, 25], [7, 19, 23, 24], [7, 17], [7, 15], [8, 14], [9, 13]]);
        C(hd); for (const [x, y] of [[23, -1], [9, 4], [12, 2], [16, 0], [20, -2], [8, 7], [13, 6], [22, 3]]) R(x, y + H, 2, 1);
        C(hl); for (const [x, y] of [[12, -3], [10, -1], [15, -2], [9, 1], [13, 0], [18, -3]]) R(x, y + H, 2, 1);
        return;
      case "curly":
        C(h); spans(R, -2 + H, [[12, 14, 16, 19, 20, 22], [11, 22], [9, 23], [9, 24], [9, 24], [10, 23], [9, 20, 21, 24], [9, 16], [8, 15], [9, 15], [9, 14], [8, 13], [10, 12]]);
        C(hd); for (const [x, y] of [[20, 1], [13, 4], [10, 7], [17, 3], [12, 9]]) R(x, y + H, 2, 1);
        C(hl); for (const [x, y] of [[12, 0], [10, 3], [17, 0], [11, 6], [15, 2]]) R(x, y + H, 2, 1);
        return;
      case "spiky":
        C(h); spans(R, -4 + H, [[14, 15, 19, 20], [11, 12, 13, 16, 18, 20], [11, 16, 17, 22], [11, 22], [10, 23], [10, 23], [10, 23], [9, 23], [10, 23], [10, 18, 19, 20, 21, 23], [10, 15], [10, 14], [10, 13], [11, 13]]);
        C(hl); locks(R, H, [[14, -3, 3], [19, -3, 3], [12, -1, 3]]);
        locksDark();
        return;
      case "sidepart":
        cap(); shine(); locksDark();
        C(h); spans(R, 5 + H, [[16, 21], [17, 19]]);
        return;
      case "long":
        cap(); C(h); spans(R, 6 + H, [...many(8, [8, 14]), [8, 15], ...many(7, [8, 15]), [8, 14], [9, 14], [10, 12]]);
        shine();
        C(hl); locks(R, H, [[9, 8, 10]]);
        C(hd); locks(R, H, [[12, 9, 11], [14, 14, 6], [15, 3, 3]]);
        return;
      case "bob":
        cap(); C(h); spans(R, 4 + H, [[9, 16], [9, 16], ...many(5, [8, 15]), [8, 15], [8, 16], [9, 17]]);
        shine();
        C(hl); locks(R, H, [[10, 5, 6]]);
        C(hd); locks(R, H, [[13, 6, 7]]); spans(R, 13 + H, [[10, 17]]);
        return;
      case "bun":
        C(h); spans(R, -4 + H, [[9, 13], [8, 14], [8, 14], [8, 14], [9, 14]]);
        cap(); shine(); locksDark();
        C(hl); R(9, -3 + H, 3, 1);
        return;
      case "ponytail":
        cap(); C(h); spans(R, 3 + H, [[8, 11], [6, 11], [5, 10], [5, 10], [5, 10], [5, 10], [5, 10], [5, 9], [5, 9], [5, 9], [6, 9], [6, 9], [6, 8], [7, 8]]);
        shine(); locksDark();
        C(k.e.color || "#c0504d"); R(10, 4 + H, 2, 2);
        C(hl); locks(R, H, [[7, 6, 8]]);
        return;
      case "braid":
        cap(); shine(); locksDark();
        C(h); spans(R, 6 + H, [[8, 11], [8, 11]]);
        for (let i = 0; i < 4; i++) { C(h); spans(R, 8 + i * 4 + H, [[7, 11], [6, 11], [6, 10], [7, 9]]); C(hl); R(7, 9 + i * 4 + H, 2, 1); C(hd); R(8, 11 + i * 4 + H, 2, 1); }
        C(k.e.color || "#c0504d"); R(7, 23 + H, 2, 1); C(h); spans(R, 24 + H, [[6, 10], [7, 9]]);
        return;
      default:
        cap(); shine(); locksDark();
    }
  }

  function hairBack(k, t) {
    const { R, C, H, hs } = k, { h, base, hl, hd } = t;
    const full = [[13, 19], [11, 21], [10, 22], ...many(10, [9, 23]), [10, 22], [11, 21], [13, 19]];
    const cap = () => { C(base); spans(R, -1 + H, full); };
    const shine = () => { C(hl); spans(R, 1 + H, [[12, 18], [11, 13], [10, 12], [10, 11]]); };
    const strands = () => { C(hd); locks(R, H, [[21, 3, 8], [18, 6, 7], [13, 8, 5], [10, 7, 4]]); spans(R, 11 + H, [[11, 21], [13, 19]]); };
    switch (hs) {
      case "bald": case "balding":
        C(t.skin); spans(R, 0 + H, [[12, 20], [11, 21], [10, 22], ...many(9, [9, 23]), [10, 22], [11, 21], [13, 19]]);
        C(t.light); spans(R, 2 + H, [[12, 16], [11, 13]]);
        C(t.soft); spans(R, 12 + H, [[10, 22], [11, 21]]);
        if (hs === "balding") { C(h); spans(R, 7 + H, [[9, 11, 21, 23], [9, 12, 20, 23], [9, 23], [9, 23], [9, 23], [10, 22], [12, 20]]); C(hd); locks(R, H, [[20, 9, 4], [12, 10, 3]]); C(hl); locks(R, H, [[10, 8, 3]]); }
        return;
      case "buzz":
        cap(); C(shade(base, 24)); spans(R, 1 + H, [[12, 17], [11, 12]]);
        C(shade(base, -20)); spans(R, 11 + H, [[10, 22], [12, 20]]);
        return;
      case "mohawk":
        C(mix(t.skin, h, 0.3)); spans(R, 1 + H, [[11, 21], [10, 22], ...many(9, [9, 23]), [10, 22], [11, 21], [13, 19]]);
        C(h); spans(R, -5 + H, [[15, 17], ...many(15, [14, 18]), [15, 17]]);
        C(hl); locks(R, H, [[15, -4, 12]]); C(hd); locks(R, H, [[17, -3, 13]]);
        return;
      case "afro":
        C(h); spans(R, -5 + H, [[12, 20], [9, 23], [7, 25], ...many(13, [6, 26]), [7, 25], [8, 24], [11, 21]]);
        C(hd); for (const [x, y] of [[23, 0], [22, 4], [23, 8], [18, 2], [14, 6], [19, 9], [9, 9], [11, 11], [15, 11], [21, 11], [8, 5]]) R(x, y + H, 2, 1);
        C(hl); for (const [x, y] of [[11, -3], [9, -1], [14, -2], [8, 2], [12, 1], [17, -3], [10, 4], [15, 3]]) R(x, y + H, 2, 1);
        return;
      case "curly":
        C(h); spans(R, -2 + H, [[11, 13, 15, 18, 20, 22], [10, 23], [9, 23], [8, 24], [8, 24], [9, 23], [8, 24], [8, 24], [9, 23], [8, 24], [8, 24], [9, 23], [8, 24], [9, 23], [10, 14, 16, 22]]);
        C(hd); for (const [x, y] of [[20, 0], [16, 3], [21, 5], [12, 6], [18, 8], [10, 10], [15, 11], [21, 10]]) R(x, y + H, 2, 1);
        C(hl); for (const [x, y] of [[12, 0], [10, 3], [15, 0], [11, 8], [17, 5], [13, 3], [19, 11]]) R(x, y + H, 2, 1);
        return;
      case "spiky":
        C(h); spans(R, -4 + H, [[14, 15, 19, 20], [10, 11, 13, 16, 18, 20], [10, 16, 17, 22]]);
        cap(); shine(); strands();
        C(hl); locks(R, H, [[14, -3, 3], [19, -3, 3]]);
        return;
      case "long":
        cap(); C(h); spans(R, 8 + H, [...many(4, [8, 24]), ...many(10, [7, 25]), [8, 24], [8, 12, 13, 19, 20, 24], [9, 11, 14, 18, 21, 23]]);
        shine();
        C(hl); locks(R, H, [[10, 9, 11], [15, 13, 9]]);
        C(hd); locks(R, H, [[22, 4, 17], [19, 9, 12], [13, 14, 9], [8, 16, 5]]);
        return;
      case "bob":
        cap(); C(h); spans(R, 4 + H, [[8, 24], [8, 24], ...many(8, [7, 25]), [8, 24], [9, 23]]);
        shine();
        C(hl); locks(R, H, [[9, 6, 6]]);
        C(hd); locks(R, H, [[22, 4, 8], [17, 7, 6], [13, 9, 4]]); spans(R, 13 + H, [[10, 22]]);
        return;
      case "bun":
        cap(); shine(); strands();
        C(h); spans(R, -5 + H, [[14, 18], [13, 19], [12, 20], [12, 20], [12, 20], [13, 19], [14, 18]]);
        C(hd); spans(R, 2 + H, [[13, 19]]); locks(R, H, [[18, -3, 4]]);
        C(hl); spans(R, -4 + H, [[14, 17], [13, 14]]);
        return;
      case "ponytail": case "braid":
        cap(); shine(); strands();
        C(h);
        if (hs === "ponytail") {
          spans(R, 9 + H, [[14, 18], [13, 19], ...many(10, [12, 20]), [13, 19], [13, 19], [14, 18], [15, 17]]);
          C(hl); locks(R, H, [[14, 11, 11]]); C(hd); locks(R, H, [[18, 12, 10], [16, 18, 6]]);
          C(k.e.color || "#c0504d"); R(14, 10 + H, 4, 1);
        } else {
          spans(R, 9 + H, [[14, 18], [14, 18]]);
          for (let i = 0; i < 4; i++) { C(h); spans(R, 11 + i * 4 + H, [[13, 19], [12, 20], [13, 19], [14, 18]]); C(hl); R(14, 12 + i * 4 + H, 2, 1); C(hd); R(17, 13 + i * 4 + H, 2, 1); }
          C(k.e.color || "#c0504d"); R(14, 27 + H, 4, 1); C(h); spans(R, 28 + H, [[13, 19], [14, 18]]);
        }
        return;
      case "sidepart":
        cap(); shine(); strands();
        C(hd); locks(R, H, [[18, -1, 5]]);
        return;
      default:
        cap(); shine(); strands();
    }
  }

  // ---------- hats ----------
  function hat(k, dir) {
    const { R, C, H, F } = k, c = F.hatColor, d = shade(c, -38), l = shade(c, 34);
    const side = dir === "right", back = dir === "up";
    const X = side ? 1 : 0; // profile: the crown sits a pixel forward
    const dome = () => { C(c); spans(R, -2 + H, [[13 + X, 19 + X], [10 + X, 22 + X], [9 + X, 23 + X], [8 + X, 24 + X], [8 + X, 24 + X], [8 + X, 24 + X], [8 + X, 24 + X]]); C(l); spans(R, -1 + H, [[11 + X, 15 + X], [10 + X, 12 + X], [9 + X, 10 + X]]); };
    switch (F.hat) {
      case "cap":
        dome();
        C(d); locks(R, H, [[16 + X, -2, 7]]); locks(R, H, [[22 + X, 1, 4]]);
        if (side) { C(d); spans(R, 5 + H, [[9, 26], [19, 27]]); }
        else if (back) { C(d); spans(R, 5 + H, [[8, 24]]); C(k.L.hair); R(14, 3 + H, 4, 2); C(c); R(13, 2 + H, 6, 1); }
        else { C(d); spans(R, 5 + H, [[8, 24], [9, 23]]); C(l); R(13, 1 + H, 6, 3); C(c); R(14, 2 + H, 4, 1); }
        break;
      case "beanie":
        dome(); C(c); spans(R, 5 + H, [[8 + X, 24 + X]]);
        C(d); spans(R, 4 + H, [[8 + X, 24 + X], null, [8 + X, 24 + X]]); locks(R, H, [[21 + X, 0, 4]]);
        C(l); spans(R, -5 + H, [[14 + X, 18 + X], [13 + X, 19 + X], [14 + X, 18 + X]]); for (let x = 9 + X; x < 23 + X; x += 3) R(x, 5 + H, 1, 1);
        break;
      case "cowboy":
        C(c); spans(R, -4 + H, [[11 + X, 15 + X, 17 + X, 21 + X], [10 + X, 22 + X], ...many(4, [9 + X, 23 + X]), [3, 5, 9 + X, 23 + X, 27, 29], [3, 7, 9 + X, 23 + X, 25, 29], [4, 28], [7, 25]]);
        C(d); spans(R, 2 + H, [[9 + X, 23 + X], [9 + X, 23 + X]]); spans(R, 5 + H, [[6, 26]]); locks(R, H, [[21 + X, -2, 4]]);
        C(l); locks(R, H, [[11 + X, -2, 3]]); R(16, 2 + H, 2, 1);
        break;
      case "fedora":
        C(c); spans(R, -3 + H, [[11 + X, 15 + X, 17 + X, 21 + X], [10 + X, 22 + X], ...many(5, [9 + X, 23 + X]), [6, 26 + X], [7, 25 + X]]);
        C(shade(c, -75)); spans(R, 1 + H, [[9 + X, 23 + X], [9 + X, 23 + X], [9 + X, 23 + X]]); C(d); spans(R, 5 + H, [[7, 25 + X]]); locks(R, H, [[16 + X, -2, 2]]);
        C(l); locks(R, H, [[11 + X, -2, 3]]);
        break;
      case "bucket":
        C(c); spans(R, -2 + H, [[12 + X, 20 + X], [10 + X, 22 + X], ...many(4, [9 + X, 23 + X]), [8, 24 + X], [7, 25 + X], [6, 9, 23, 26 + X]]);
        C(d); spans(R, 3 + H, [[9 + X, 23 + X]]); spans(R, 6 + H, [[7, 25 + X]]); locks(R, H, [[21 + X, -1, 4]]);
        C(l); spans(R, -1 + H, [[11 + X, 15 + X], [10 + X, 11 + X]]);
        break;
      case "beret":
        C(c); spans(R, -3 + H, [[11, 19], [8, 22], [6, 23], [6, 23], [7, 23], [9, 23]]);
        C(d); spans(R, 2 + H, [[9, 23]]); R(15, -4 + H, 2, 1);
        C(l); spans(R, -2 + H, [[10, 15], [8, 10]]);
        break;
      case "bandana":
        C(c); spans(R, -1 + H, [[12 + X, 20 + X], [10 + X, 22 + X], [9 + X, 23 + X], [9 + X, 23 + X], [9 + X, 23 + X]]);
        C(d); spans(R, 3 + H, [[9 + X, 23 + X]]);
        C(l); spans(R, 0 + H, [[11 + X, 15 + X]]); for (const [x, y] of [[13, 2], [17, 1], [20, 2]]) R(x + X, y + H, 1, 1);
        C(c);
        if (side) spans(R, 3 + H, [[7, 10], [6, 10], [6, 8], [6, 8], [6, 7]]);
        else if (back) spans(R, 4 + H, [[14, 18], [13, 15, 17, 19], [13, 15, 17, 19], [13, 14, 18, 19]]);
        else spans(R, 3 + H, [[23, 25], [23, 25], [23, 25], [23, 26], [24, 26]]);
        break;
      case "hood":
        C(c);
        if (back) {
          spans(R, -3 + H, [[13, 19], [10, 22], [9, 23], [8, 24], ...many(8, [7, 25]), [8, 24], [8, 24], [7, 25], [6, 26], [6, 26], [9, 23], [12, 20], [14, 18]]);
          C(d); locks(R, H, [[16, -2, 12], [23, 3, 8]]); spans(R, 11 + H, [[9, 12, 20, 23]]); spans(R, 13 + H, [[10, 22]]);
          C(l); spans(R, -1 + H, [[10, 14], [9, 11], [8, 10]]);
        } else if (side) {
          spans(R, -3 + H, [[13, 20], [10, 22], [9, 23], [8, 24], [8, 24], [8, 17, 22, 24], [8, 15, 22, 24], [8, 14, 22, 24], ...many(6, [8, 13]), [8, 14], [7, 14], [6, 14], [7, 13]]);
          C(d); locks(R, H, [[12, 4, 10]]); spans(R, 2 + H, [[17, 22]]);
          C(l); spans(R, -1 + H, [[11, 15], [10, 12]]);
        } else {
          spans(R, -3 + H, [[13, 19], [10, 22], [8, 24], [7, 25], [7, 25], [7, 12, 20, 25], [7, 10, 22, 25], ...many(8, [7, 10, 22, 25]), [6, 11, 21, 26], [6, 12, 20, 26], [7, 11, 21, 25]]);
          C(d); locks(R, H, [[9, 4, 10], [22, 4, 10]]); spans(R, 2 + H, [[12, 20]]);
          C(l); spans(R, -1 + H, [[10, 15], [9, 11], [8, 10]]);
        }
        break;
    }
  }

  // ---------- heads with faces ----------
  const LID = "#160f14";
  function mouthLaugh(k, x, w) {
    const { R, C, H, o, lau, lt, still } = k, big = lau > 0.55 && (still || Math.floor(lt / 110) % 3 !== 2);
    C("#4a1522"); R(x, 12 + H, w, big ? 3 : 2);
    C("#ffffff"); R(x, 12 + H, w, 1);
    if (big) { C("#e0607a"); R(x + 1, 14 + H, w - 2, 1); }
    const ph = Math.floor(lt / 260) % 4;
    if (lau > 0.5 && (still || ph === 1 || ph === 2)) { C("#8fd3ff"); R(w === 4 || x > 15 ? (x > 15 ? 17 : (o.seed || 0) % 2 ? 12 : 19) : (o.seed || 0) % 2 ? 12 : 19, 11 + H + (still ? 0 : ph - 1), 1, 2); }
  }
  const lips = (k, t) => (k.L.fem ? mix(t.skin, "#d83a66", 0.62) : mix(t.skin, lum(t.skin) < 120 ? "#e8707a" : "#7a2a34", 0.5));
  const blush = (t) => mix(t.skin, "#f0556a", 0.3);
  const browColor = (k, t) => mix(k.F.hat === "none" || k.F.hat === "cap" ? t.h : "#3b2412", "#140c10", lum(t.skin) < 120 ? 0.7 : 0.35);

  function headFront(k) {
    const { R, C, H, L, F, P, o, blink, lau } = k, t = tones(k);
    rec.part = HEAD;
    C(t.skin);
    if (L.fem) spans(R, 2 + H, [[12, 20], [11, 21], ...many(8, [10, 22]), [11, 21], [12, 20], [14, 18]]);
    else spans(R, 2 + H, [[12, 20], [11, 21], ...many(9, [10, 22]), [11, 21], [13, 19]]);
    if (P.belly) spans(R, 9 + H, [...many(4, [9, 23]), [10, 22], [11, 21]]);
    spans(R, 9 + H, [[9, 10, 22, 23], [9, 10, 22, 23]]); // ears
    C(t.soft); locks(R, H, [[21, 5, 7]]); spans(R, 13 + H, [[18, 21]]);
    C(t.soft); R(9, 10 + H, 1, 1); R(22, 10 + H, 1, 1);
    rec.part = HAIR;
    hairFront(k, t);
    rec.part = HAT;
    hat(k, "down");
    rec.part = HEAD;
    // brows and eyes
    if (F.hat !== "bandana") { C(browColor(k, t)); R(11, 6 + H, 3, 1); R(18, 6 + H, 3, 1); }
    if (!blink) {
      C(LID); R(12, 8 + H, 2, 1); R(18, 8 + H, 2, 1);
      if (L.fem) { R(11, 8 + H, 1, 2); R(20, 8 + H, 1, 2); R(11, 7 + H, 1, 1); R(20, 7 + H, 1, 1); }
      C("#ffffff"); R(12, 9 + H, 1, 2); R(19, 9 + H, 1, 2);
      C(mix(F.eyes, LID, 0.55)); R(13, 9 + H, 1, 1); R(18, 9 + H, 1, 1);
      C(F.eyes); R(13, 10 + H, 1, 1); R(18, 10 + H, 1, 1);
    } else if (lau) { // happy squint: ^ ^
      C(LID); R(11, 10 + H, 1, 1); R(12, 9 + H, 2, 1); R(14, 10 + H, 1, 1); R(17, 10 + H, 1, 1); R(18, 9 + H, 2, 1); R(20, 10 + H, 1, 1);
    } else { C(LID); R(12, 10 + H, 2, 1); R(18, 10 + H, 2, 1); if (L.fem) { R(11, 9 + H, 1, 1); R(20, 9 + H, 1, 1); } }
    C(t.soft); R(15, 11 + H, 2, 1); // nose
    C(blush(t)); R(11, 11 + H, 2, 1); R(19, 11 + H, 2, 1);
    if (lau) mouthLaugh(k, lau > 0.55 ? 13 : 14, lau > 0.55 ? 6 : 4);
    else if (o.talk && Math.floor((o.t + (o.seed || 0)) / 140) % 2) { C("#4a1522"); R(14, 12 + H, 4, 2); }
    else { C(lips(k, t)); R(15, 13 + H, 2, 1); if (L.fem) { R(14, 12 + H, 1, 1); R(17, 12 + H, 1, 1); } }
    if (L.fem && !["long", "bob", "afro", "curly", "braid"].includes(k.hs) && F.hat !== "hood") { C("#ffd35a"); R(8, 11 + H, 2, 2); R(22, 11 + H, 2, 2); }
    rec.part = HAIR;
    beardFront(k, t);
    rec.part = HAT;
    glassesFront(k);
    accessoryFront(k);
    if (k.e.arch) Archetypes.head(k, "down");
    if (o.deep) { // deep focus: big over-ear headphones
      C("#2a2a30"); spans(R, -2 + H, [[12, 20], [10, 22]]);
      spans(R, 0 + H, [[9, 11, 21, 23], ...many(5, [8, 10, 22, 24])]);
      C("#3a3a44"); spans(R, 6 + H, many(7, [6, 10, 22, 26]));
      C(k.e.color || "#e5a02d"); R(7, 7 + H, 2, 5); R(23, 7 + H, 2, 5);
    }
  }

  function beardFront(k, t) {
    const { R, C, H, F } = k, b = F.beardColor, bl = shade(b, 36), bd = shade(b, -30);
    switch (F.beard) {
      case "full": case "long":
        C(b); spans(R, 10 + H, [[10, 11, 21, 22], [10, 12, 20, 22], [10, 14, 18, 22], [10, 14, 18, 22], [11, 21], [13, 19]]);
        C(bd); spans(R, 14 + H, [[17, 21]]);
        if (F.beard === "long") { C(b); spans(R, 16 + H, [[12, 20], [13, 19], [14, 18]]); C(bl); locks(R, H, [[14, 14, 4]]); C(bd); locks(R, H, [[18, 14, 4]]); }
        C(bl); R(11, 13 + H, 1, 2);
        break;
      case "stubble":
        C(mix(t.skin, b, 0.3)); spans(R, 11 + H, [[10, 11, 21, 22], [10, 12, 20, 22], [10, 14, 18, 22], [11, 21], [13, 19]]);
        break;
      case "chin":
        C(b); spans(R, 12 + H, [[12, 20], [12, 14, 18, 20], [12, 20], [13, 19]]); C(bl); R(14, 14 + H, 1, 1);
        break;
      case "goatee":
        C(b); spans(R, 14 + H, [[13, 19], [14, 18], [14, 18], [15, 17]]); C(bl); locks(R, H, [[15, 14, 3]]);
        break;
      case "mustache":
        C(b); spans(R, 12 + H, [[12, 20], [11, 13, 19, 21]]); C(bd); R(15, 12 + H, 2, 1);
        break;
    }
  }

  function glassesFront(k) {
    const { R, C, H, F } = k;
    if (F.glasses === "square") {
      C("#4a5470"); spans(R, 7 + H, [[10, 15, 17, 22], [10, 11, 14, 18, 21, 22], [10, 11, 14, 15, 17, 18, 21, 22], [10, 11, 14, 15, 17, 18, 21, 22]]);
      C("#7c879c"); spans(R, 11 + H, [[11, 14, 18, 21]]);
      C("rgba(190,225,255,.16)"); R(11, 8 + H, 3, 3); R(18, 8 + H, 3, 3);
    } else if (F.glasses === "round") {
      C("#8a5a1e"); spans(R, 7 + H, [[11, 14, 18, 21], [10, 11, 14, 15, 17, 18, 21, 22], [10, 11, 14, 18, 21, 22], [10, 11, 14, 15, 17, 18, 21, 22], [11, 14, 18, 21]]);
      C("rgba(190,225,255,.12)"); R(11, 8 + H, 3, 3); R(18, 8 + H, 3, 3);
    } else if (F.glasses === "sun") {
      C("#17151b"); spans(R, 8 + H, [[9, 23], [10, 15, 17, 22], [10, 15, 17, 22], [11, 14, 18, 21]]);
      C("#7a94ae"); R(11, 9 + H, 2, 1); R(11, 10 + H, 1, 1); R(18, 9 + H, 2, 1); R(18, 10 + H, 1, 1);
    }
  }

  function accessoryFront(k) {
    const { R, C, H, L } = k;
    if (L.accessory !== "headphones" && L.accessory !== "headset") return;
    C("#24222a"); spans(R, 0 + H, [[12, 20], [10, 12, 20, 22]]); spans(R, 2 + H, many(5, [8, 10, 22, 24]));
    if (L.accessory === "headphones") {
      C("#3c3a46"); spans(R, 7 + H, many(6, [7, 10, 22, 25]));
      C("#7a7890"); locks(R, H, [[8, 8, 4]]); locks(R, H, [[23, 8, 4]]);
    } else {
      C("#3c3a46"); spans(R, 7 + H, many(5, [22, 25]));
      C("#24222a"); spans(R, 12 + H, [[22, 23], [19, 23]]); C("#8a889c"); R(18, 13 + H, 2, 2);
    }
  }

  function headBack(k) {
    const { R, C, H, T, L, F } = k, t = tones(k);
    rec.part = TORSO;
    C(t.skin); R(14, 13 + H, 4, 4);
    rec.part = HEAD;
    C(t.skin); spans(R, 9 + H, [[8, 10, 22, 24], [9, 10, 22, 23]]);
    rec.part = HAIR;
    hairBack(k, t);
    rec.part = HAT;
    hat(k, "up");
    if (F.topStyle === "hoodie" && F.hat !== "hood") {
      const d = shade(L.top, -40), cx = k.cx;
      C(d); spans(R, 15 + T, [[cx - 7, cx + 7], [cx - 8, cx + 8], [cx - 8, cx + 8], [cx - 7, cx + 7], [cx - 5, cx + 5], [cx - 3, cx + 3]]);
      C(L.top); spans(R, 16 + T, [[cx - 6, cx + 6], [cx - 7, cx + 7], [cx - 6, cx + 6], [cx - 4, cx + 4]]);
    }
    if (L.accessory === "headphones" || L.accessory === "headset" || k.o.deep) {
      C("#24222a"); spans(R, 0 + H, [[12, 20], [10, 22]]);
      spans(R, 2 + H, many(5, [8, 10, 22, 24]));
      C("#3c3a46"); spans(R, 7 + H, many(6, [7, 10, 22, 25]));
    }
  }

  function headSide(k) {
    const { R, C, H, L, F, P, o, blink, lau } = k, t = tones(k);
    rec.part = HEAD;
    C(t.skin); spans(R, 2 + H, [[13, 20], [12, 21], ...many(6, [11, 22]), [11, 22], [11, 23], [11, 22], [12, 21], [14, 20]]);
    if (P.belly) spans(R, 10 + H, many(4, [11, 23]));
    C(t.soft); spans(R, 13 + H, [[13, 17]]); R(21, 11 + H, 1, 1);
    rec.part = HAIR;
    hairSide(k, t);
    if (["short", "sidepart", "spiky", "buzz", "mohawk", "bald", "balding", "bun", "ponytail"].includes(k.hs)) { // the ear shows
      rec.part = HEAD;
      C(t.skin); spans(R, 8 + H, [[14, 16], [13, 16], [13, 16], [14, 16]]); C(t.dark); R(14, 9 + H, 1, 2);
    }
    rec.part = HAT;
    hat(k, "right");
    rec.part = HEAD;
    if (F.hat !== "bandana" && F.hat !== "hood") { C(browColor(k, t)); R(17, 6 + H, 4, 1); }
    if (!blink) {
      C(LID); R(18, 8 + H, 2, 1); if (L.fem) { R(17, 8 + H, 1, 2); R(17, 7 + H, 1, 1); }
      C("#ffffff"); R(18, 9 + H, 1, 2); C(mix(F.eyes, LID, 0.55)); R(19, 9 + H, 1, 1); C(F.eyes); R(19, 10 + H, 1, 1);
    } else if (lau) { C(LID); R(17, 10 + H, 1, 1); R(18, 9 + H, 2, 1); R(20, 10 + H, 1, 1); } else { C(LID); R(18, 10 + H, 2, 1); }
    C(blush(t)); R(16, 11 + H, 2, 1);
    if (lau) mouthLaugh(k, lau > 0.55 ? 18 : 19, lau > 0.55 ? 4 : 3);
    else if (o.talk && Math.floor((o.t + (o.seed || 0)) / 140) % 2) { C("#4a1522"); R(19, 12 + H, 3, 2); }
    else { C(lips(k, t)); R(20, 13 + H, 2, 1); }
    rec.part = HAIR;
    const bc = F.beardColor, bl = shade(bc, 36);
    switch (F.beard) {
      case "full": case "long":
        C(bc); spans(R, 9 + H, [[15, 16], [15, 17], [15, 19], [15, 19, 21, 22], [15, 22], [17, 21]]);
        if (F.beard === "long") { spans(R, 15 + H, [[16, 21], [17, 21], [18, 20]]); C(bl); locks(R, H, [[18, 13, 4]]); }
        break;
      case "stubble": C(mix(t.skin, bc, 0.3)); spans(R, 11 + H, [[15, 17], [15, 19], [15, 19], [16, 21]]); break;
      case "chin": C(bc); spans(R, 12 + H, [[18, 22], [18, 19], [17, 22], [17, 20]]); break;
      case "goatee": C(bc); spans(R, 14 + H, [[17, 21], [18, 21], [19, 21], [19, 20]]); break;
      case "mustache": C(bc); spans(R, 12 + H, [[19, 23], [19, 20]]); break;
    }
    rec.part = HAT;
    if (F.glasses === "square" || F.glasses === "round") {
      C(F.glasses === "square" ? "#2c3342" : "#8a5a1e");
      spans(R, 7 + H, [[17, 22], [17, 18, 21, 22], [13, 18, 21, 22], [17, 18, 21, 22], [17, 22]]);
    } else if (F.glasses === "sun") { C("#17151b"); spans(R, 8 + H, [[13, 23], [17, 23], [17, 22], [18, 21]]); C("#7a94ae"); R(19, 9 + H, 2, 1); }
    const acc = L.accessory;
    if (acc === "headphones" || acc === "headset" || o.deep) {
      C("#24222a"); spans(R, -1 + H, [[13, 19], [12, 20]]); spans(R, 1 + H, many(6, [12, 15]));
      C("#3c3a46"); spans(R, 7 + H, [[12, 16], [11, 17], [11, 17], [11, 17], [11, 17], [12, 16]]);
      C(o.deep ? k.e.color || "#e5a02d" : "#7a7890"); R(13, 8 + H, 2, 4);
      if (acc === "headset") { C("#24222a"); spans(R, 13 + H, [[15, 17], [17, 21]]); C("#8a889c"); R(21, 13 + H, 2, 2); }
    }
  }

  // ---------- arms ----------
  // A hanging arm: rounded shoulder, sleeve with a cuff, and (with `hand`) a hand of its own.
  function arm(k, x, y, sleeve, hand) {
    const { R, C, T, sleeveC, skin, F } = k, w = k.P.aw, left = x + w / 2 < 16;
    const bare = F.topStyle === "tank" && k.role !== "owner";
    C(sleeveC);
    if (y <= 18 + T) { R(left ? x + 1 : x, y - 1, w - 1, 1); }
    R(x, y, w, sleeve);
    if (!bare) { C(shade(sleeveC, -42)); R(x, y + sleeve - 1, w, 1); }
    if (k.suit) { C("#f7f7f7"); R(x, y + sleeve - 1, w, 1); }
    if (hand) {
      C(skin); R(x, y + sleeve, w, 3); R(left ? x + 1 : x, y + sleeve + 3, w - 1, 1);
      C(shade(skin, -30)); R(left ? x + w - 1 : x, y + sleeve + 2, 1, 1);
    }
  }
  // a limb along a path of points, `aw` thick
  function limb(R, pts, w) {
    for (let i = 1; i < pts.length; i++) {
      const [x0, y0] = pts[i - 1], [x1, y1] = pts[i], n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
      for (let s = 0; s <= n; s++) R(Math.round(x0 + ((x1 - x0) * s) / n), Math.round(y0 + ((y1 - y0) * s) / n), w, 3);
    }
  }
  const hand = (k, x, y, w = 4) => { const { R, C, skin } = k; C(skin); R(x, y + 1, w, 2); R(x + 1, y, w - 2, 4); C(shade(skin, -34)); R(x + 1, y + 3, w - 2, 1); };

  // Typing, front view: elbows out, forearms in, hands taking turns on the keys.
  function typeArms(k, tap) {
    const { R, C, T, sleeveC } = k, { axL, axR, aw } = k.P;
    C(sleeveC);
    R(axL + 1, 16 + T, aw - 1, 1); R(axR, 16 + T, aw - 1, 1);
    limb(R, [[axL, 17 + T], [axL - 2, 21 + T], [axL + 2, 21 + T + tap * 2]], aw);
    limb(R, [[axR, 17 + T], [axR + 2, 21 + T], [axR - 2, 23 + T - tap * 2]], aw);
    hand(k, axL + 4, 21 + T + tap * 3);
    hand(k, axR - 5, 24 + T - tap * 3);
  }

  // An arm thrown up: shoulder, elbow out, open hand beside the head. side -1 = left, 1 = right; `sp` spreads it further.
  function raised(k, side, sp = 0, lift = 0) {
    const { R, C, T, H, sleeveC } = k, { axL, axR, aw } = k.P;
    const x = side < 0 ? axL : axR, out = x + side * (3 + sp);
    C(sleeveC); R(side < 0 ? axL + 1 : axR, 16 + T, aw - 1, 1);
    limb(R, [[x, 17 + T], [out, 13 + T], [out, 5 + H + lift]], aw);
    hand(k, side < 0 ? out - 1 : out, 1 + H + lift, aw + 1);
  }

  // Waiting for the owner: one hand raised and calling, the other on the hip.
  function awaitArms(k) {
    const { R, C, T, H, o, sleeveC } = k, { axL, axR, aw } = k.P;
    const w = k.still ? 0 : [0, 1, 2, 1][Math.floor(o.t / 160) % 4];
    C(sleeveC);
    R(axL + 1, 16 + T, aw - 1, 1); R(axR, 16 + T, aw - 1, 1);
    limb(R, [[axL, 17 + T], [axL - 4, 21 + T], [axL - 4, 22 + T], [axL, 25 + T]], aw);
    hand(k, axL + 1, 24 + T, 4);
    C(sleeveC);
    limb(R, [[axR, 17 + T], [axR + 4, 13 + T], [axR + 4 + (w >> 1), 7 + H]], aw);
    const x = axR + 3 + w, y = 0 + H, skin = k.skin;
    C(skin); spans(R, y, [[x, x + 1, x + 2, x + 3, x + 4, x + 5], [x, x + 1, x + 2, x + 3, x + 4, x + 5], [x, x + 5], [x, x + 5], [x - 1, x + 5], [x, x + 5], [x + 1, x + 4]]);
    C(shade(skin, -34)); R(x + 1, y + 6, 3, 1);
  }

  // Back view: what the arms do (the desk is on the far side, so typing shows as elbows working).
  function armsBack(k, swing) {
    const { R, C, T, H, o, sleeveC, skin } = k, { axL, axR, aw } = k.P;
    const shoulders = () => { C(sleeveC); R(axL + 1, 16 + T, aw - 1, 1); R(axR, 16 + T, aw - 1, 1); };
    switch (o.anim) {
      case "type": {
        const tap = Math.floor(o.t / 160) % 2;
        shoulders();
        limb(R, [[axL, 17 + T], [axL - 3, 21 + T + tap * 2], [axL - 1, 22 + T + tap * 2]], aw);
        limb(R, [[axR, 17 + T], [axR + 3, 23 + T - tap * 2], [axR + 1, 24 + T - tap * 2]], aw);
        C(skin); R(axL - 1, 18 + T + tap * 2, aw, 3); R(axR + 1, 20 + T - tap * 2, aw, 3);
        return;
      }
      case "wave": case "hop": case "cheer": case "stretch": case "await": {
        const w = k.still ? 0 : Math.floor(o.t / 250) % 2, two = o.anim === "cheer" || o.anim === "stretch";
        if (two) raised(k, -1, 0, w); else arm(k, axL, 17 + T, 7, true);
        raised(k, 1, 0, two ? 1 - w : w);
        return;
      }
      default: arm(k, axL, 17 + T + swing, 7, true); arm(k, axR, 17 + T - swing, 7, true);
    }
  }

  // ---------- clothes finish and roles ----------
  const LEAD = "#5b6170", GOLD = "#ffcc33", NAVY = "#242a46";
  // collar, folds, belt buckle; then what the role wears over the clothes
  function torso(k, dir) {
    const { R, C, T, H, F, P, L, role, cx, sitting } = k, { tx, tw, sx, sw } = P;
    rec.part = TORSO;
    const top = L.top, d = shade(top, -30), l = shade(top, 36);
    const plain = !role && !F.topStyle.match(/suit|blazer|tank|crop/);
    if (plain) {
      C(d);
      if (dir === "down") { R(tx + 2, 25 + T, 3, 1); R(tx + tw - 5, 23 + T, 1, 1); R(tx + tw - 4, 24 + T, 2, 1); }
      else if (dir === "up") { R(cx - 1, 20 + T, 2, 1); R(cx, 21 + T, 1, 4); R(tx + 2, 26 + T, 2, 1); R(tx + tw - 4, 26 + T, 2, 1); }
      else { R(sx + 3, 25 + T, 3, 1); R(sx + 5, 24 + T, 2, 1); }
      if (F.topStyle === "tshirt" || F.topStyle === "dress") {
        C(F.topStyle === "dress" ? l : d);
        if (dir === "down") { R(cx - 3, 16 + T, 1, 1); R(cx + 2, 16 + T, 1, 1); R(cx - 2, 17 + T, 4, 1); }
        else if (dir === "right") R(sx + sw - 4, 16 + T, 4, 1);
      }
    }
    if (F.topStyle !== "dress" && !k.suit && dir !== "up" && F.topStyle !== "hoodie") { C("#d8c060"); R(dir === "down" ? cx - 1 : sx + sw - 2, 28 + T, 2, 1); }
    if (role === "lead") { // a waistcoat in the room's colour (e.roleColor): the shirt's sleeves stay, unlike the owner's blazer
      const v = k.e.roleColor || LEAD, vd = shade(v, -45), vl = shade(v, 55);
      if (dir === "down") {
        C(v); spans(R, 16 + T, [[tx, cx - 3, cx + 3, tx + tw], [tx, cx - 3, cx + 3, tx + tw], [tx, cx - 2, cx + 2, tx + tw], [tx, cx - 2, cx + 2, tx + tw], [tx, cx - 1, cx + 1, tx + tw], ...many(7, [tx, tx + tw])]);
        C(vl); spans(R, 16 + T, [[cx - 4, cx - 3, cx + 3, cx + 4], [cx - 4, cx - 3, cx + 3, cx + 4], [cx - 3, cx - 2, cx + 2, cx + 3], [cx - 3, cx - 2, cx + 2, cx + 3], [cx - 2, cx - 1, cx + 1, cx + 2]]);
        C("#f4f7fa"); R(cx - 3, 16 + T, 2, 1); R(cx + 1, 16 + T, 2, 1);
        C(vd); R(tx, 27 + T, tw, 1); R(cx - 1, 25 + T, 1, 1);
        C("#1f2a44"); locks(R, T, [[cx - 3, 16, 3], [cx + 2, 16, 3]]); R(cx - 2, 19 + T, 1, 1); R(cx + 1, 19 + T, 1, 1);
        R(cx - 3, 19 + T, 6, 5); C("#ffffff"); R(cx - 2, 20 + T, 4, 3); C("#2f7de0"); R(cx - 2, 20 + T, 2, 2); C("#1f2a44"); R(cx, 21 + T, 2, 1);
      } else if (dir === "up") {
        C(v); spans(R, 16 + T, [[tx, cx - 2, cx + 2, tx + tw], ...many(11, [tx, tx + tw])]);
        C(vl); R(cx - 2, 17 + T, 4, 1); C(vd); R(tx, 27 + T, tw, 1); R(tx + 2, 23 + T, tw - 4, 1);
      } else {
        C(v); R(sx, 16 + T, sw - 2, 12); if (P.belly) R(sx + sw - 2, 20 + T, 3, 8);
        C(vl); R(sx + sw - 3, 16 + T, 1, 4); C(vd); R(sx, 27 + T, sw, 1);
        C("#1f2a44"); locks(R, T, [[sx + sw - 2, 17, 4]]); R(sx + sw - 3, 20 + T, 4, 4); C("#ffffff"); R(sx + sw - 2, 21 + T, 2, 2);
      }
    } else if (role === "owner") {
      const c = L.blazer || NAVY, cd = shade(c, -34), cl = shade(c, 30);
      const tail = sitting ? 0 : 4; // a longer coat: it shows standing even without the colour
      if (dir === "down") {
        C(c); spans(R, 16 + T, [[tx - 1, cx - 3, cx + 3, tx + tw + 1], [tx - 1, cx - 3, cx + 3, tx + tw + 1], [tx - 1, cx - 2, cx + 2, tx + tw + 1], [tx, cx - 2, cx + 2, tx + tw], [tx, cx - 1, cx + 1, tx + tw], ...many(8, [tx, tx + tw])]);
        if (tail) spans(R, 29 + T, many(tail, [tx - 1, cx - 2, cx + 2, tx + tw + 1]));
        C("#f7f7f7"); spans(R, 16 + T, [[cx - 3, cx + 3], [cx - 3, cx + 3], [cx - 2, cx + 2], [cx - 2, cx + 2], [cx - 1, cx + 1]]);
        C(GOLD); spans(R, 16 + T, [[cx - 1, cx + 1], [cx - 1, cx + 1], [cx - 1, cx + 1], [cx - 1, cx + 1], [cx - 1, cx + 1]]);
        C(cl); spans(R, 16 + T, [[cx - 4, cx - 3, cx + 3, cx + 4], [cx - 4, cx - 3, cx + 3, cx + 4], [cx - 3, cx - 2, cx + 2, cx + 3], [cx - 3, cx - 2, cx + 2, cx + 3], [cx - 2, cx - 1, cx + 1, cx + 2]]);
        C(GOLD); R(tx + 2, 20 + T, 2, 2); R(cx - 1, 23 + T, 2, 1); R(cx - 1, 26 + T, 2, 1); R(tx + tw - 4, 21 + T, 2, 1);
      } else if (dir === "up") {
        C(c); spans(R, 16 + T, [[tx - 1, tx + tw + 1], [tx - 1, tx + tw + 1], [tx - 1, tx + tw + 1], ...many(10, [tx, tx + tw])]);
        if (tail) spans(R, 29 + T, many(tail, [tx - 1, cx - 1, cx + 1, tx + tw + 1]));
        C(cd); locks(R, T, [[cx, 19, 10]]); C(GOLD); R(cx - 4, 16 + T, 8, 1); R(tx + 1, 26 + T, tw - 2, 1);
      } else {
        C(c); R(sx, 16 + T, sw, 13); if (P.belly) R(sx + sw, 20 + T, 2, 8);
        if (tail) spans(R, 29 + T, many(tail, [sx - 1, sx + sw - 2]));
        C("#f7f7f7"); spans(R, 16 + T, [[sx + sw - 3, sx + sw], [sx + sw - 3, sx + sw], [sx + sw - 2, sx + sw], [sx + sw - 1, sx + sw]]);
        C(GOLD); R(sx + sw - 1, 17 + T, 1, 3); R(sx + sw - 5, 20 + T, 2, 2);
      }
    }
    if (k.e.arch) Archetypes.dress(k, dir);
    if (dir === "down" && !P.belly && !role) { rec.clear(tx, 16 + T, 1, 1); rec.clear(tx + tw - 1, 16 + T, 1, 1); } // round shoulders
  }

  // The lead's clipboard, in the free hand.
  function held(k, dir) {
    const { R, C, T, o, role } = k;
    if (role !== "lead" || o.bust || k.lauPose || o.tool || o.micro || !["stand", "walk", "sitfree", "slump"].includes(o.anim)) return;
    const x = dir === "right" ? k.P.sx + 6 : k.P.axL - 4, y = 21 + T;
    rec.part = ITEM;
    C("#7a4a24"); R(x, y, 8, 10);
    C("#fdfdf8"); R(x + 1, y + 2, 6, 7);
    C("#c3ccd6"); R(x + 2, y - 1, 4, 3);
    C("#5a6478"); R(x + 2, y + 4, 4, 1); R(x + 2, y + 6, 3, 1);
    C("#2e9e54"); R(x + 5, y + 6, 1, 1);
    C(k.skin); R(x + 3, y + 8, 3, 3);
  }

  // ---------- a varied look for someone who has none: always the same for the same id ----------
  const SKINS = ["#fbe3d0", "#f6d3bd", "#f1c9a5", "#e9bd9a", "#d9a877", "#c68642", "#a0673f", "#6e4429"];
  const HAIRS = ["#2b2225", "#3a2418", "#5a3420", "#7a5230", "#b8471f", "#d4a05a", "#e6c064", "#8a8a8a"];
  const EYES = ["#5b3a1e", "#8a6a2a", "#3f8f4f", "#4a9de0", "#7f8c9a"];
  const TOPS = ["#e06c75", "#61afef", "#98c379", "#c678dd", "#e5c07b", "#56b6c2", "#d19a66", "#f78fb3", "#f5f5f5", "#3f5aa8", "#7a5fc0", "#3f9d6b"];
  const BOTTOMS = ["#2f3548", "#3b3f4a", "#5a4634", "#2e5d3a", "#6b7280", "#c9a074", "#3f5aa8"];
  const HATCOLORS = ["#3f51b5", "#d9534f", "#2e5d3a", "#ffd166", "#c678dd"];
  function agentLook(id, role) {
    let s = 2166136261;
    for (const ch of String(id)) s = Math.imul(s ^ ch.codePointAt(0), 16777619) >>> 0;
    const rnd = () => { // mulberry32
      s = (s + 0x6d2b79f5) >>> 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    const pick = (a) => a[Math.floor(rnd() * a.length)];
    const fem = rnd() < 0.5;
    const look = {
      fem, body: pick(["normal", "normal", "slim", "muscular", "heavy"]), skin: pick(SKINS), hair: pick(HAIRS), eyes: pick(EYES),
      hairStyle: pick(fem ? ["long", "bun", "ponytail", "curly", "bob", "braid", "afro", "sidepart"] : ["short", "buzz", "sidepart", "curly", "spiky", "mohawk", "afro", "bald", "balding"]),
      top: pick(TOPS), bottom: pick(BOTTOMS),
      topStyle: pick(fem ? ["tshirt", "hoodie", "dress", "shirt", "sweater", "polo", "crop", "tank"] : ["tshirt", "hoodie", "shirt", "sweater", "polo", "suit", "tank"]),
      bottomStyle: pick(fem ? ["pants", "skirt", "cargo", "joggers", "shorts", "longskirt"] : ["pants", "cargo", "joggers", "bermuda", "shorts"]),
      shoes: pick(fem ? ["dark", "sneakers", "hightops", "boots", "loafers", "sandals"] : ["dark", "sneakers", "hightops", "boots", "loafers"]),
      beard: !fem && rnd() < 0.4 ? pick(["stubble", "full", "goatee", "chin", "mustache"]) : "none",
      glasses: rnd() < 0.28 ? pick(["square", "round", "sun"]) : "none",
      accessory: rnd() < 0.15 ? pick(["headphones", "headset"]) : "none",
      hat: rnd() < 0.15 ? pick(["cap", "beanie", "beret", "bandana", "bucket"]) : "none",
      hatColor: pick(HATCOLORS),
    };
    if (role === "owner") { look.hat = "none"; look.blazer = pick(["#242a46", "#2b2b33", "#3a2a3a"]); look.topStyle = "blazer"; look.bottomStyle = "pants"; look.shoes = "dark"; }
    if (role === "lead") look.hat = "none";
    return look;
  }

  window.agentLook = agentLook;
  window.PeopleArt = { draw, part: { LEGS, SHOE, TORSO, ARM }, arm, raised, typeArms, awaitArms, armsBack, headFront, headBack, headSide, torso, held };
})();
