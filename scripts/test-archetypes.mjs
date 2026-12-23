// The trades on the projects floor (web/archetypes.js): which name is which kind of work, the same person for the same id,
// and nothing changes for someone who has a look of their own.
import assert from "node:assert/strict";
import { loadOffice } from "./lib/office-harness.mjs";

const FILES = ["web/layout.js", "web/office.js", "web/archetypes.js", "web/people.js"];
const { ctx, run } = loadOffice({ files: FILES });
const A = ctx.Archetypes;

// ---------- names ----------
const NAMES = {
  lead: ["supervisor", "Supervisão", "dev-lider", "Team Lead", "manager", "CEO", "cto", "direção", "cabeça"],
  research: ["Explore", "pesquisador", "data-analyst", "Analista", "research"],
  dev: ["dev", "dev-frontend", "dev-backend", "Engenheiro", "code", "dev-jogador"],
  design: ["designer", "ui", "ux-writer", "dev-jogo", "Arte"],
  quality: ["dev-qa", "code-reviewer", "Review", "teste", "conferente"],
  plan: ["Plan", "dev-arquiteto", "solution_architect", "Planejamento"],
  writer: ["writer", "Redator", "copy", "docs", "tradutor"],
  general: ["general-purpose", "claude", "", "leadership", "planilha", "guide", "__proto__", "constructor"],
};
for (const [key, names] of Object.entries(NAMES)) for (const n of names) assert.equal(A.of(n), key, `"${n}" is ${key}`);
for (const n of [null, undefined, 42]) assert.equal(A.of(n), "general");
assert.deepEqual([...A.KEYS].sort(), Object.keys(NAMES).sort());

// ---------- people ----------
const plain = (x) => JSON.parse(JSON.stringify(x));
for (const key of A.KEYS) {
  const people = Array.from({ length: 40 }, (_, i) => plain(A.person("agent-" + i, key, "agent")));
  assert.deepEqual(plain(A.person("agent-7", key, "agent")), people[7], `${key}: same id, same person`);
  assert.equal(new Set(people.map((p) => JSON.stringify(p))).size, 40, `${key}: forty different people`);
  assert.deepEqual([...new Set(people.map((p) => p.look.fem))].sort(), [false, true], `${key}: both genders`);
  assert.ok(new Set(people.map((p) => p.look.skin)).size >= 6, `${key}: many skin tones`);
  assert.ok(new Set(people.map((p) => p.arch.main)).size <= 2 && people.every((p) => p.arch.key === key), `${key}: one trade, few colours`);
  assert.equal(new Set(people.map((p) => p.arch.tall)).size, 4, `${key}: four heights`);
}
const person = plain(A.person("agent-3", "dev", "agent"));
assert.ok(!("arch" in person.look) && !("tall" in person.look), "the personal traits never enter the look format");

// ---------- every trade draws, and working, idle and waiting are different pictures ----------
ctx.ImageData = class { constructor(data) { ctx.__px = data; } };
ctx.__cv = run("document.createElement('canvas')");
const pixels = (office, e, anim) => {
  office.ctx.__e = e; office.ctx.__a = anim;
  office.run("drawPerson(document.createElement('canvas').getContext('2d'), 0, 0, __e, { dir: 'down', anim: __a, frame: 0, t: 5000, seed: 1 })");
  return Buffer.from(office.ctx.__px).toString("base64");
};
const office = { ctx, run };
for (const key of A.KEYS) {
  const { look, arch } = A.person("someone", key, "agent");
  const e = { look, arch, role: "agent", color: look.top, seed: 1 };
  assert.equal(new Set(["type", "sit", "await"].map((a) => pixels(office, e, a))).size, 3, `${key}: working, idle and waiting differ`);
}

// ---------- a saved look stays as it is ----------
const saved = { fem: true, skin: "#d9a273", hair: "#3b2a20", hairStyle: "long", top: "#4a6fd0", bottom: "#2f3548", topStyle: "hoodie", glasses: "round" };
const before = JSON.stringify(saved);
const without = loadOffice({ files: FILES.filter((f) => f !== "web/archetypes.js") });
without.ctx.ImageData = class { constructor(data) { without.ctx.__px = data; } };
for (const anim of ["type", "sit", "stand", "await"]) {
  const e = { look: saved, color: "#4a6fd0", seed: 1 };
  assert.equal(pixels(office, e, anim), pixels(without, e, anim), `saved look, ${anim}: the trades do not touch it`);
}
assert.equal(JSON.stringify(saved), before);
console.log("ok archetypes: names, people, poses, saved looks");
