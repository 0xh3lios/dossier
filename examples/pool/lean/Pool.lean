import Std.Tactic

namespace Pool

/-- Paid and added count actual flows since the start of the sequence. -/
structure Ledger where
  locked : Nat
  free : Nat
  due : Nat
  paid : Nat := 0
  added : Nat := 0
deriving Repr

inductive Call where
  | release (amount : Nat)
  | pay (amount : Nat)
  | contribute (amount : Nat)
  | idle

def step (s : Ledger) : Call → Ledger
  | .release x =>
      if 0 < x ∧ x ≤ s.locked then {s with locked := s.locked - x, free := s.free + x}
      else s
  | .pay x =>
      if 0 < x ∧ x ≤ s.free ∧ x ≤ s.due then
        {s with free := s.free - x, due := s.due - x, paid := s.paid + x}
      else s
  | .contribute x => {s with free := s.free + x, added := s.added + x}
  | .idle => s

def run (s : Ledger) (calls : List Call) := calls.foldl step s

private def Balanced (assets claim : Nat) (s : Ledger) : Prop :=
  s.locked + s.free + s.paid = assets + s.added ∧ s.due + s.paid = claim

private theorem oneStep {assets claim : Nat} {s : Ledger} (h : Balanced assets claim s)
    (call : Call) : Balanced assets claim (step s call) := by
  unfold Balanced at *
  cases call with
  | idle => exact h
  | contribute x => simp only [step]; omega
  | release x => simp only [step]; split <;> simp_all <;> omega
  | pay x => simp only [step]; split <;> simp_all <;> omega

private theorem flows {assets claim : Nat} {s : Ledger} (h : Balanced assets claim s)
    (calls : List Call) : Balanced assets claim (run s calls) := by
  induction calls generalizing s with
  | nil => exact h
  | cons a rest ih => exact ih (oneStep h a)

/-- Payments already made plus remaining capacity depend only on the starting
balance, the claim and actual contributions. Capacity does not force a payment. -/
theorem capacity (locked free due : Nat) (calls : List Call) :
    let t := run {locked, free, due} calls
    t.paid + min (t.locked + t.free) t.due = min (locked + free + t.added) due ∧
    (locked + free + t.added < due → 0 < t.due) := by
  have start : Balanced (locked + free) due {locked, free, due} := by simp [Balanced]
  have h := flows start calls
  unfold Balanced at h
  omega

end Pool
