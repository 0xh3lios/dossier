import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";
import { engineVersion, readReport, runSpock, validIntegers } from "../src/spock.ts";

const root = mkdtempSync(join(tmpdir(), "dossier-spock-"));
after(() => rmSync(root, { recursive: true, force: true }));
const check = { root, spec: "nested/count.spock", mode: "check", model: "bounded" } as const;
mkdirSync(join(root, "nested"));
writeFileSync(join(root, "spock.toml"), "[check]\nmax_distinct = 1\n");
writeFileSync(join(root, "params.spock"), "const LIMIT: Int = 2;");
writeFileSync(join(root, check.spec), `
use params::LIMIT;
fn impossible() -> Bool { LIMIT < 0 }
struct State { n: Int }
impl State {
    action init() -> State { State { n: 0 } }
    action empty() -> State { require false; State { n: 0 } }
    action pick_initial() -> State { let x = one_of(0..3); State { n: x } }
    action advance(self) -> State { State { n: self.n + 1 } }
    action add(self) -> State { require self.n < LIMIT; State { n: self.n + 1 } }
    action step(self) -> State { self.add() }
    fn safe(self) -> Bool { self.n <= LIMIT }
    fn small(self) -> Bool { self.n < LIMIT }
    fn avoids_negative_one(self) -> Bool { self.n != -1 }
    fn finished(self) -> Bool { self.n == LIMIT }
    fn unchanged(self, next: State) -> Bool { self.n == next.n }
    fn grows(self, next: State) -> Bool { self.n < next.n }
    action setup() -> State { State { n: -1 } }
    action select(self) -> State {
        require self.n == -1;
        let x = one_of(0..3);
        State { n: x }
    }
    action wait_here(self) -> State { self }
    fn middle() -> Temporal { possibly(fn(s: State) { s.n == 1 }) }
    fn upper() -> Temporal { possibly(fn(s: State) { s.n == 3 }) }
    fn done() -> Temporal { eventually(fn(s: State) { s.n == LIMIT }) }
}
model bounded {
    init = State::init;
    next = State::add;
    invariants = [State::safe];
    deadlock = false;
}
model bug { ..bounded; invariants = [State::small]; expect = invariant(State::small); }
model weak { ..bounded; invariants = [State::avoids_negative_one]; }
model hidden_bug { ..bug; next = State::step; hidden = [State::add]; }
model premise { ..bounded; assumptions = [impossible]; }
model empty { ..bounded; init = State::empty; }
model pruned { ..bounded; constraints = [State::small]; }
model step_pruned { ..bounded; step_constraints = [State::unchanged]; }
model unchecked { ..bounded; invariants = []; properties = [State::done]; }
model partial { ..bug; properties = [State::done]; }
model none { ..bounded; invariants = []; }
model step_ok { ..none; step_properties = [State::grows]; }
model step_bug { ..none; step_properties = [State::unchanged]; }
model stuck { ..none; deadlock = true; }
model terminal_ok { ..stuck; terminal = State::finished; }
model still_enabled { ..bounded; terminal = State::finished; next = State::advance; deadlock = true; }
model choices { ..bounded; init = State::pick_initial; }
model each_start { ..none; init = State::pick_initial; next = State::wait_here; properties = [State::middle]; }
model one_choice { ..none; init = State::setup; next = State::select; properties = [State::middle]; }
model upper_bound { ..one_choice; properties = [State::upper]; }
model infinite { ..none; next = State::advance; deadlock = true; }
`);

test("a reachable setup choice differs from reachability at every initial state", () => {
  const every = runSpock({ ...check, model: "each_start" });
  const some = runSpock({ ...check, model: "one_choice" });
  const excluded = runSpock({ ...check, model: "upper_bound" });
  assert.equal(every.status, "violated", every.detail);
  assert.equal(every.report.distinct, 3);
  assert.deepEqual(every.report.outcome, { kind: "property", name: "State::middle" });
  assert.equal(some.status, "holds", some.detail);
  assert.equal(some.report.distinct, 4);
  const paths = some.report.witnesses as { trace: { state: { n: number } }[] }[];
  assert.deepEqual(paths[0].trace.map(step => step.state.n), [-1, 1]);
  assert.equal(excluded.status, "violated", excluded.detail);
  assert.deepEqual(excluded.report.outcome, { kind: "property", name: "State::upper" });
});

test("lowering follows the selected actions and UTF-8 guard offsets in the imported source", () => {
  const spec = "nested/picked.spock";
  writeFileSync(join(root, "balance.spock"), `
    // Δ is measured in raw units. One step → one unit.
    struct Account { credit: Int }
    impl Account {
      action open() -> Account { Account { credit: 1 } }
      action spend(self, x: Int) -> Account {
        require x > 0 && self.credit >= x;
        Account { credit: self.credit - x }
      }
      action unused(self) -> Account { self }
      action next(self) -> Account { self.spend(1) }
      fn empty(self) -> Bool { self.credit == 0 }
      fn spent() -> Temporal { possibly(Account::empty) }
    }
  `);
  writeFileSync(join(root, spec), `
    use balance::Account;
    model base {
      init = Account::open;
      next = Account::next;
      terminal = Account::empty;
      deadlock = true;
    }
    model picked { ..base; properties = [Account::spent]; }
  `);
  const result = runSpock({ ...check, spec, model:"picked", includeNative:true });
  assert.equal(result.status,"holds",result.detail);
  const m = result.native!;
  assert.equal(m.model,"picked");
  assert.equal(m.deadlock,true);
  assert.match(m.terminal!,/Account::empty$/);
  assert.deepEqual(m.actions.map(a => a.name.split("::").pop()),["next","spend"]);
  assert.deepEqual(m.actions[1].parameters,[{name:"x",type:"Int"}]);
  assert.deepEqual(m.actions[1].guards,["x > 0 && self.credit >= x"]);
  assert.equal(m.opportunities, undefined);
  assert.match(m.properties[0].name,/Account::spent$/);
  assert(m.predicates.includes(m.terminal!));
});

test("an enabled successor still runs at a terminal predicate", () => {
  const result = runSpock({ ...check, model: "still_enabled", maxStates: 10 });
  assert.equal(result.status, "violated", result.detail);
  assert.equal(result.report.distinct, 4);
});

test("a counterexample preserves signed state integers without losing a raw unit", () => {
  const spec = "range.spock";
  for (const sign of ["", "-"]) {
    for (const magnitude of ["9007199254740991", "9007199254740993"]) {
      const value = sign + magnitude;
      writeFileSync(join(root, spec), `
        struct Amount { hi: Int, lo: Int }
        struct State { ledger: Amount }
        impl State {
          action open() -> State { State { ledger: Amount { hi: ${value}, lo: 3 } } }
          action next(self) -> State { self }
          fn zero(self) -> Bool { self.ledger.hi == 0 }
        }
        model bounded { init = State::open; next = State::next; invariants = [State::zero]; }
      `);
      const result = runSpock({ ...check, spec });
      if (magnitude.endsWith("1")) {
        assert.equal(result.status, "violated", result.detail);
        assert.ok(JSON.stringify(result.report).includes(value));
      } else {
        assert.equal(result.status, "violated", result.detail);
        assert.deepEqual(result.integerPaths, ["/trace/0/state/ledger/hi"]);
        assert.ok(validIntegers(result));
        const saved = JSON.parse(JSON.stringify(result));
        assert.equal(saved.report.trace[0].state.ledger.hi, value);
        assert.equal(saved.report.trace[0].state.ledger.lo, 3);
      }
    }
  }
});

test("wide trace values have reversible pointers and remain distinct from native strings", () => {
  const raw = `{"witnesses":[{"trace":[{"state":{"a~/b":[18446744073709551615,"9007199254740993"]}}]}],
    "behavior":[{"args":[-9223372036854775808]}],"distinct":4,"seconds":0.125}`;
  const { report, integerPaths } = readReport(raw);
  const paths = ["/behavior/0/args/0", "/witnesses/0/trace/0/state/a~0~1b/0"];
  assert.deepEqual(integerPaths, paths);
  const result = { status: "holds" as const, detail: "", report: report as Record<string, unknown>, integerPaths };
  assert.ok(validIntegers(result));
  assert.equal(JSON.parse(JSON.stringify(report)).behavior[0].args[0], "-9223372036854775808");
  assert.equal(JSON.parse(JSON.stringify(report)).witnesses[0].trace[0].state["a~/b"][0], "18446744073709551615");
  for (const wrong of [[], [paths[0], paths[0]], ["/distinct"], ["/behavior/1/args/0"], ["/trace/0/state/~2"]]) {
    assert.equal(validIntegers({ ...result, integerPaths: wrong }), false);
  }
  assert.deepEqual(readReport('{"trace":[{"state":{"n":7}}]}'), { report:{trace:[{state:{n:7}}]} });
});

test("wide counts, out-of-range state integers and rounded exponent forms cannot establish a verdict", () => {
  assert.throws(() => readReport('{"distinct":9007199254740993}'), /distinct.*9007199254740993/);
  assert.throws(() => readReport('{"outcome":{"line":9007199254740993}}'), /outcome.*line/);
  for (const raw of ["18446744073709551616", "-9223372036854775809", "1e18", "1e1000"]) {
    assert.throws(() => readReport('{"trace":[{"state":{"n":' + raw + '}}]}'), /trace.*state.*n/);
  }
});

test("pinned Spock checks the imported model and ignores ambient configuration and expectations", () => {
  assert.equal(engineVersion(), "0.18.0");
  const safe = runSpock(check);
  assert.equal(safe.status, "holds", safe.detail);
  assert.equal(safe.report.distinct, 3);
  const bug = runSpock({ ...check, model: "bug" });
  assert.equal(bug.report.expectation_matched, true);
  assert.equal(bug.status, "violated");
  assert.deepEqual(bug.report.outcome, { kind: "invariant", name: "State::small" });
  assert.deepEqual(bug.report.trace, [
    { action: null, args: [], state: { n: 0 } },
    { action: "State::add", args: [], state: { n: 1 } },
    { action: "State::add", args: [], state: { n: 2 } },
  ]);
});

test("a missing model, empty state set, empty scope and pruned search cannot pass", () => {
  const missing = runSpock({ ...check, model: "absent" });
  assert.equal(missing.status, "error");
  assert.match(missing.detail, /absent/);
  writeFileSync(join(root, "unfinished.spock"), "struct Incomplete {\n");
  const malformed = runSpock({ ...check, spec: "unfinished.spock" });
  assert.equal(malformed.status, "error");
  assert.match(malformed.detail, /expected a field/);
  for (const model of ["empty", "none", "pruned", "step_pruned"]) {
    const answer = runSpock({ ...check, model });
    assert.deepEqual(answer.report.outcome, { kind: "ok" });
    assert.equal(answer.status, "inconclusive", model);
  }
});

test("step properties and deadlock policies each supply a finite checking scope", () => {
  for (const model of ["step_ok", "terminal_ok"]) {
    const answer = runSpock({ ...check, model });
    assert.equal(answer.status, "holds", answer.detail);
  }
  const step = runSpock({ ...check, model: "step_bug" });
  assert.equal(step.status, "violated");
  assert.deepEqual(step.report.outcome, { kind: "step_property", name: "State::unchanged" });
  assert.deepEqual(step.report.trace, [
    { action: null, args: [], state: { n: 0 } },
    { action: "State::add", args: [], state: { n: 1 } },
  ]);
  const stuck = runSpock({ ...check, model: "stuck" });
  assert.equal(stuck.status, "violated");
  assert.deepEqual(stuck.report.outcome, { kind: "deadlock" });
  assert.deepEqual((stuck.report.trace as unknown[]).at(-1), { action: "State::add", args: [], state: { n: 2 } });
});

test("an unchecked temporal requirement keeps a safety counterexample visible but incomplete", () => {
  const answer = runSpock({ ...check, model: "partial" });
  assert.equal(answer.status, "inconclusive");
  assert.deepEqual(answer.report.outcome, { kind: "invariant", name: "State::small" });
  assert.deepEqual(answer.report.unchecked, ["State::done"]);
  assert.match(answer.detail, /violation of State::small.*State::done/);
});

test("a state limit also applies to a witness found on the last frontier", () => {
  for (const model of ["bounded", "bug"]) {
    const answer = runSpock({ ...check, model, maxStates: 2 });
    assert.equal(answer.report.distinct, 3);
    assert.equal(answer.status, "inconclusive", model);
  }
  const partial = runSpock({ ...check, model: "partial", maxStates: 2 });
  assert.equal(partial.status, "inconclusive");
  assert.match(partial.detail, /violation of State::small.*State::done.*exceeded 2/);
});

test("a wall-clock timeout interrupts an unbounded counter", () => {
  const answer = runSpock({ ...check, model: "infinite", timeoutMs: 2 });
  assert.equal(answer.status, "inconclusive");
  assert.match(answer.detail, /timed out/);
});

test("optional Spock inspection shares the run deadline and preserves a settled verdict", t => {
  const job = { ...check, includeNative: true, timeoutMs: 10_000 };
  assert.ok(runSpock({ ...job, model: "bug" }).native);
  // Advance the clock between native commands without waiting for a real timeout.
  let now = 0;
  let elapsed = job.timeoutMs;
  t.mock.method(Date, "now", () => now += elapsed);
  const violation = runSpock({ ...job, model: "bug" });
  assert.equal(violation.status, "violated");
  assert.equal(violation.native, undefined);
  // Finite success still needs the required scope inspection.
  const incomplete = runSpock(job);
  assert.equal(incomplete.status, "inconclusive");
  assert.equal(incomplete.native, undefined);
  elapsed = job.timeoutMs / 2;
  const success = runSpock(job);
  assert.equal(success.status, "holds");
  assert.equal(success.native, undefined);
  const partial = runSpock({ ...job, model: "bug" });
  assert.equal(partial.status, "violated");
  assert.equal(partial.native, undefined);
});

test("a finite match, divergence and model violation are different observations", () => {
  const job = { ...check, mode: "trace", trace: "observed.jsonl" } as const;
  const observe = (text: string) => writeFileSync(join(root, job.trace), text);
  const start = '{"state":{"n":0}}\n{"action":"add","state":{"n":1}}\n';
  observe(start + '{"action":"add","state":{"n":2}}\n');
  assert.equal(runSpock(job).status, "matches");
  assert.equal(runSpock({ ...job, model: "bug" }).status, "violated");
  observe(start + '{"action":"add","state":{"n":0}}\n');
  const impossible = runSpock(job);
  assert.equal(impossible.status, "diverges");
  assert.equal(impossible.report.matched, 2);
  assert.match(impossible.detail, /line 3/);
  observe('{"state":{}}\n{"action":"add","state":{}}\n');
  const action = runSpock(job);
  assert.equal(action.status, "matches");
  assert.deepEqual((action.report.coverage as { observed_fields: string[] }).observed_fields, []);
  observe('{"state":{}}\n');
  assert.equal(runSpock(job).status, "inconclusive");
  const limited = runSpock({ ...job, model: "choices", maxStates: 1 });
  assert.equal(limited.status, "inconclusive");
  assert.match(limited.detail, /more than 1 state/);
  observe("");
  assert.equal(runSpock(job).status, "error");
});

test("a false assumption prevents both checking and trace matching", () => {
  const job = { ...check, model: "premise" };
  const finite = runSpock(job);
  assert.equal(finite.status, "inconclusive");
  assert.deepEqual(finite.report.outcome, { kind: "assumption", name: "impossible" });
  const trace = "premise.jsonl";
  writeFileSync(join(root, trace), '{"state":{"n":0}}\n');
  const observed = runSpock({ ...job, mode: "trace", trace });
  assert.equal(observed.status, "inconclusive", observed.detail);
  assert.match(observed.detail, /assumption impossible/);
  assert.equal((observed.report.outcome as { kind: string }).kind, "error");
});

test("a hidden step can violate the model before the next observation matches", () => {
  const trace = "hidden.jsonl";
  writeFileSync(join(root, trace), '{"state":{"n":0}}\n{"state":{"n":1}}\n');
  const answer = runSpock({ ...check, mode: "trace", model: "hidden_bug", trace });
  assert.equal(answer.status, "violated", answer.detail);
  assert.equal(answer.report.matched, 1);
  assert.match(answer.detail, /hidden step.*line 2/);
  assert.deepEqual((answer.report.behavior as unknown[]).at(-1),
    { line: null, action: "State::add", args: [], state: { n: 2 } });
});

test("Spock can report proved with no obligations or unchecked temporal properties", () => {
  for (const model of ["none", "unchecked"]) {
    const answer = runSpock({ ...check, mode: "prove", model });
    assert.deepEqual(answer.report.outcome, { kind: "proved" });
    assert.equal(answer.status, "inconclusive");
  }
});

test("native proof requires complete induction and distinguishes a failed obligation", t => {
  const job = { ...check, mode: "prove" } as const;
  const proof = runSpock(job);
  if (proof.status === "error" && proof.detail.includes("`z3` not found on PATH")) {
    t.skip("Spock's optional proof backend is unavailable");
    return;
  }
  assert.equal(proof.status, "proved", proof.detail);
  assert.equal(proof.report.proved, 3);
  const failed = runSpock({ ...job, model: "bug" });
  assert.equal(failed.report.failed, 1);
  assert.equal(failed.status, "inconclusive");
  assert.match(failed.detail, /reached/);
  // -2 -> -1 refutes induction, but the finite counter starts at 0 and only increments.
  const weak = runSpock({ ...job, model: "weak" });
  assert.equal(weak.status, "inconclusive");
  assert.match(weak.detail, /no path.*within 6 steps/);
  assert.equal(runSpock({ ...check, model: "weak" }).status, "holds");
  const vacuous = runSpock({ ...job, model: "premise" });
  assert.equal(vacuous.status, "inconclusive");
  assert.match(vacuous.detail, /contradictory/i);
  const partial = runSpock({ ...job, model: "partial" });
  assert.equal(partial.status, "inconclusive");
  assert.match(partial.detail, /Induction failed.*State::done/);

  // An unbound constant makes native check dispatch to induction.
  const spec = "abstract.spock";
  writeFileSync(join(root, spec), `
const N: Int;
struct State { n: Int }
impl State {
    action init() -> State { State { n: 0 } }
    action add(self) -> State { require self.n < N; State { n: self.n + 1 } }
    fn safe(self) -> Bool { self.n >= 0 }
}
model bounded {
    init = State::init;
    next = State::add;
    invariants = [State::safe];
    deadlock = false;
}
`);
  const automatic = runSpock({ ...check, spec });
  assert.equal(automatic.status, "proved", automatic.detail);
  assert.equal(automatic.report.proved, 3);
  assert.equal(automatic.report.distinct, undefined);
});
