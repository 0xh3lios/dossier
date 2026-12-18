# Run two operations against the same balance

Define release and payment on the same ledger so that the second call sees the funds made available by the first. Keep the amount due on that ledger as well. You can then change the starting balance or the order of calls without having to reconcile two accounts of the same money.

[Documentation](../README.md) · [Develop a codebase dossier](commission.md) · [Spock in Dossier](../reference/spock.md)

Ask [Author](../../skills/author/SKILL.md) to try the example in a temporary directory with [Spock](workspace.md#prepare-the-cli). It writes no Dossier records.

> Run the three pool models below. Show the balances after each call. With one unit locked, can we still make a partial payment? Keep the operations unchanged.

## Put the amount on the operation

This small standalone example varies the locked balance and the property. The [bundled pool](../../examples/pool/README.md) also allows waiting and studies an external contribution. Its saved state counts belong to that larger model.

`release(amount)` moves units from `locked` to `free`. Add `pay(amount)` to the same `Pool`. It reduces both `free` and `due`, leaving `locked` untouched. The search chooses one or two units in `next`. A later check can change the amounts or order there without rewriting either guard.

<details>
<summary>Complete pool.spock example</summary>

```spock
const LOCKED: Int;

struct Pool {
    locked: Int,
    free: Int,
    due: Int,
}

impl Pool {
    action release(self, amount: Int) -> Pool {
        require 0 < amount && amount <= self.locked;
        Self {
            ..self,
            locked: self.locked - amount,
            free: self.free + amount,
        }
    }

    action pay(self, amount: Int) -> Pool {
        require 0 < amount && amount <= self.free && amount <= self.due;
        Self {
            ..self,
            free: self.free - amount,
            due: self.due - amount,
        }
    }

    action open() -> Pool {
        Pool { locked: LOCKED, free: 0, due: 2 }
    }

    action next(self) -> Pool {
        let amount = one_of({1, 2});
        any { self.release(amount), self.pay(amount) }
    }

    fn settled(self) -> Bool {
        self.due == 0
    }

    fn partial(self) -> Bool {
        self.due == 1
    }

    fn can_pay_one() -> Temporal {
        possibly(Pool::partial)
    }

    fn payable() -> Temporal {
        possibly(Pool::settled)
    }
}

model funded {
    const LOCKED = 2;
    init = Pool::open;
    next = Pool::next;
    deadlock = false;
    properties = [Pool::payable];
}

model short {
    ..funded;
    const LOCKED = 1;
    expect = property(Pool::payable);
}

model installment {
    ..short;
    properties = [Pool::can_pay_one];
    expect = ok;
}
```

Save the block as `pool.spock` in a temporary directory. From the plugin directory run `node_modules/.bin/spock check --no-cache --json /path/to/pool.spock` with the actual path.

</details>

## Change one premise at a time

| Model | Change | Outcome |
| --- | --- | --- |
| `funded` | Start with two units locked and none free. | `release(2) → pay(2)` settles the claim. |
| `short` | Lower the starting locked balance to one. | No admitted sequence settles the claim. |
| `installment` | Keep the shortfall and ask whether one unit can be paid. | `release(1) → pay(1)` leaves one unit due. |

Read `outcome` and `witnesses` in the [native report](../reference/spock.md#paths-in-a-native-report). All three runs meet their expectations. The `short` model expects its property to fail. The last witness takes `(locked, free, due)` from `(1, 0, 2)` through `(0, 1, 2)` to `(0, 0, 1)`.

## Give the two answers separate addresses

Suppose the operating guide says “The pool can pay the claim.” With one unit locked, that sentence can prompt two different decisions. A reader willing to accept one unit can proceed. A reader who needs both units must wait for another source of funds.

For a dossier that admits these payment sizes and this starting balance, keep the two checks under one payment behavior. The following addresses illustrate how to name them.

| Check | Proposition | Native model and result |
| --- | --- | --- |
| `pool/claims/payment/full` | The pool can settle both units from one locked unit | `short` refutes `Pool::payable` |
| `pool/claims/payment/partial` | The pool can pay one unit and leave one due | `installment` satisfies `Pool::can_pay_one` |

Both checks use the same payment guard and starting balance. Changing the initial amount to two requires reviewing each answer. The `funded` run settles the full-payment question at two. To check the partial payment there, select `Pool::can_pay_one` from that start. A question about a one-off funding proposal belongs in an investigation.

These are hypothetical starts. The guards exclude unsuccessful attempts, and `deadlock = false` permits a state with no available move. The witnesses establish possibility. For a real pool, [compare each step with the implementation](author.md#run-and-assess-one-check). If it requires payment in full, the installment path is spurious. Correct the shared payment rule and revisit every dependent check.
