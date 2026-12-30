import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, join, resolve } from "node:path";
import { test } from "node:test";

const root = resolve(import.meta.dirname, "..");
const pool = join(root, "examples/pool");
const address = "pool/proof/capacity";
const pin = readFileSync(join(pool, "lean/lean-toolchain"), "utf8").trim();
const version = pin.split(":v")[1];

// A normal test run should never ask elan to download a missing toolchain.
function unavailable() {
  const installed = spawnSync("elan", ["toolchain", "list"], { encoding: "utf8" });
  if (installed.status === 0 && !installed.stdout.split(/\s+/).includes(pin)) {
    const direct = spawnSync("lean", ["--version"], { cwd: root, encoding: "utf8" });
    if (!direct.stdout?.includes("(version " + version + ",")) return "Missing " + pin;
  }
  const probe = spawnSync("lean", ["--version"], {
    cwd: root, encoding: "utf8", env: { ...process.env, ELAN_TOOLCHAIN: pin },
  });
  return probe.stdout?.includes("(version " + version + ",") ? false : "Missing " + pin;
}

const skip = unavailable();
function fixture(t) {
  const dir = mkdtempSync(join(tmpdir(), "dossier-lean-test-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  cpSync(pool, dir, { recursive: true, filter: file => ![".scratch", ".lake"].includes(basename(file)) });
  const path = file => join(dir, file);
  const read = file => readFileSync(path(file), "utf8");
  const write = (file, body) => writeFileSync(path(file), body);
  function cli(expected, ...args) {
    const r = spawnSync(process.execPath, [join(root, "bin/dossier"), "--root", dir, ...args, "--json"], {encoding:"utf8"});
    assert.equal(r.status, expected, r.stderr + r.stdout);
    return JSON.parse(r.stdout);
  }
  const file = "dossiers/pool/evidence.json";
  const record = JSON.parse(read(file));
  const item = record.evidence.find(f => f.id === "capacity");
  const save = () => write(file, JSON.stringify(record, null, 2) + "\n");
  return {cli, path, read, write, item, save};
}

test("a Lean build must contain the named local theorem and use only accepted axioms", {skip}, t => {
  const {cli, write, item, save} = fixture(t);
  // All of these declarations elaborate. None may certify the requested theorem.
  write("lean/Pool.lean", [
    "import Std.Tactic",
    "def Pool.value : Nat := 2",
    "theorem Pool.unfinished : False := by sorry",
    "axiom Pool.unsupported : False",
    "private theorem helper : False := Pool.unsupported",
    "theorem Pool.unsound : False := helper",
    "",
  ].join("\n"));
  for (const [declaration, reason] of [
    ["Pool.absent", /Expected a theorem/],
    ["Pool.value", /Expected a theorem/],
    ["Nat.add_assoc", /defined in .*expected Pool/],
    ["Pool.unfinished", /sorryAx/],
    ["Pool.unsound", /Pool.unsupported/],
  ]) {
    item.declaration = declaration;
    save();
    const result = cli(1, "run", address, "--save");
    assert.equal(result.record.outcome, "failed", declaration);
    assert.match(result.record.note, reason);
    assert.equal(cli(0, "read", address).standing.is,"open");
  }
});

test("Only the proof depends on an imported Lean module", {skip}, t => {
  const {cli, path, read, write, item, save} = fixture(t)
  const search = "pool/search/funded"
  cli(0, "run", search, "--save")
  const dep = "lean/Pool/Dependencies.lean"
  mkdirSync(path("lean/Pool"))
  write(dep, "import Std.Tactic\n")
  write("lean/Pool.lean", read("lean/Pool.lean").replace("import Std.Tactic", "import Pool.Dependencies"))
  item.files.push(dep)
  save()
  const proof = cli(0, "run", address, "--save").record.proof
  assert.equal(proof.module, "Pool")
  assert.equal(proof.declaration, "Pool.capacity")
  assert.match(proof.type, /Pool\.run/)
  assert.deepEqual(proof.axioms, ["Classical.choice", "Quot.sound", "propext"])
  assert.equal(cli(0, "read", address).standing.is,"stands")
  write(dep, "import Std.Tactic\n-- Review this change.\n")
  assert.equal(cli(0, "read", address).standing.is,"open")
  assert.equal(cli(0, "read", search).standing.is,"stands")
})
