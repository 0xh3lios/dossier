# What Does One Contract Call Guarantee?

Write down the caller, exact function, starting state and effect. Separate “only an administrator can succeed”, “an administrator will succeed” and “success changes this value”. A single call can answer three different questions.

## Choose the Assertion

For a concrete case, run the selected code. Set up the rights through real entry points when reachability matters. Identify any impersonation or stand-in. Record the inputs, return or refusal and balances before and after. Check the outer transaction too. A callee can revert while its caller catches the error and keeps other writes.

For every admitted input, write a Certora rule. State which calls must succeed, which must fail and what follows on success. Preserve revert outcomes when the claim concerns acceptance. Follow a starting state right on the disputed boundary through each assumption, filter and setup call. If it never reaches the assertion, the rule leaves that case open.

For a condition that must always hold, check the initial state and preservation. Compare three lists independently.

1. Enumerate methods that can affect the condition from the implementation. Include inherited methods, overloads, initializers, fallback and receive paths.
2. Read the specification, configuration, filters and method-specific assumptions. Explain each exclusion. An arbitrary selected call can also make nested calls.
3. Match every selected signature to the native report, including groups with special requirements. Resolve unexpected names against the build. Inspect the base case of every invariant.

## Worked Example · Who Can Appoint an Administrator?

In Sky's Vat ledger, `rely` adds an administrator. The caller must already be one, and the ledger must be open. Consider a call with zero ether to appoint a distinct account that starts without the right.

| Caller | Ledger | Check on the contract |
| --- | --- | --- |
| Administrator | Open | The call succeeds. The new account has the right. |
| Other account | Open | The call reverts. The new account still lacks the right. |
| Administrator | Shut | The call reverts. The new account still lacks the right. |

For the “only” claim, allow either kind of caller and assert that success implies the caller held the right **before** the call. For admission, start open with an administrator and check for success explicitly. Repeat with caller and appointee equal wherever allowed. Applying the distinct-account restriction to every assertion would skip that case.

Test the test in a disposable copy. Remove just the open check. The last case should now reach the call and disagree with the expected refusal. A compile error, failed setup or unrelated assertion tells you nothing about this check. Restore the source for the retained run.

## Check the Environment and Build

- Trace the effective caller, value sent and storage at each hop. For linked contracts check the target, field and storage slot. Two correct addresses can occupy the wrong fields. If the compiler supplies no layout, check whether declaration order in the pinned source establishes the slot. Leave an uncertain link unresolved.
- Inspect summaries, callbacks, return data and delegated writes. A summary describes allowed replies. Check whether the real neighbor can give them. Compare its source or run both together.
- Trace any helper counter to the instruction it counts. Check initialization, direct writes, rollback and unrelated calls. Compare with actual events or balances. Use a fresh observer for each unchanged value and exclude aliases only where required.
- Check the selected revision, compiler, configuration, helpers, loop treatment and prerequisites. An assumed loop exit narrows the claim. A timeout settles nothing. Keep violations visible.
- Require [one complete project](../docs/reference/records.md#prover-projects) with every declaration, selected method, prerequisite and sanity result from one build. Never combine favorable parts of separate attempts. A comparison project gives context only.

## Mistakes the Sky Review Caught

- A test called as a contract and appeared to show direct control. The contract's only forwarding function required a paired caller and prior approval of the call data.
- In four flash loan tests a failed assertion inside the callback looked like an ordinary refused loan. A change confined to the callback exposed the missing error at the outer call.
- Five bridge comparisons passed even with a wrong expected message. Comparing the recipient and other fields separately made the wrong expectations fail.
- Three proofs looked incomplete. Their missing methods were in the report's group for method-specific requirements. Checking both groups recovered the results and their extra assumptions.
