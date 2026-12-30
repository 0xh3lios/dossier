# Which Evidence Can Answer My Question?

Finish the sentence “I would change my answer if I saw …” before you choose a tool. A single refusal can settle whether refusal is possible. It takes more to say that every refusal leaves the same balance.

| What the claim promises | What to look for | Where it stops |
| --- | --- | --- |
| This call can succeed or fail in this state. | A [test](one-step.md) of the selected implementation. For Solidity, use Foundry. | The callers, amounts and replies actually tried. |
| Every successful call has this effect. Only this caller can succeed. | A [Certora rule](one-step.md) on that implementation. | Its admitted states, calls and treatment of other contracts. |
| A condition survives every call. | A Certora invariant covering construction and each method that can change it. | The build and methods covered. |
| Some order of actions or arrangement of rights can change the outcome. | A [Spock search](open-search.md) with those choices open. | The model and bounds. Check its calls and replay the paths on the contracts. |
| This is the exact amount for these inputs. | An [integer calculation](mathematics.md) from saved inputs. | These inputs and this order of operations. |
| This bound holds for every allowed amount or sequence. | A [Lean proof](mathematics.md) and evidence tying its definitions to the code. | The named theorem and its assumptions. |
| This account held the right at this block. | A [reading](authority.md) of the deployed contract. | That network, instance, index and block. |
| People can count on this outcome. | A [property argument](properties.md) from the applicable claims. | The whole stated scope must be covered. |

Check for usable evidence first. Read the assertion, input selection and native result. A familiar name can hide a different caller or an extra assumption. Trace each contract the conclusion needs. If one relies on another's reply, check the pair together or cite what proves the reply possible. Explain the missing part in `gap`.

## Worked Example · What Did the Recipient Receive?

Suppose a test requests 10 raw units. The test token reports 9. The recipient's balance moves from 40 to 48. The ledger credits 8.

1. The run shows the three different quantities. Compare the ledger, remaining limit, event and return value separately. Cite the assertion that compares 48 with 40 for the balance claim.
2. Change the token's reply alone. If the balance still rises by 8 and the ledger credits 8, this distinguishes two explanations in these runs. To say the ledger **always** credits the difference, check all admitted replies and balances with a rule.
3. An unrelated deposit of 2 during a callback would let a transfer of 6 produce the same increase. To attribute all 8 to the sender, exclude other writes during measurement. Check whether the installed token can produce these replies.
4. To say the recipient can spend the credit, follow a withdrawal. A balance increase alone leaves that question open.

Use `supports` for evidence establishing the claim to the stated extent, `challenges` for contrary evidence, `illustrates` for an example and `assumes` when the result takes the claim for granted. Each use has its own `shows`. A reading can feed a calculation or an argument assumption. [Claim citations](../docs/reference/records.md#behaviors-and-claims) name local evidence.

## Mistakes the Sky Review Caught

- “Any amount” came from 256 random inputs. The run listed the sample count. No rule covered the rest.
- A claim named three rate strategies. The tests exercised two. Matching each strategy to its own assertion exposed the gap.
- A test said a guard could run after a failed check. Its stand-in skipped the checks that the real guard repeated on entry. Reading both functions changed the conclusion.
