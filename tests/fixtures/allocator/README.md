# Could the BLOOM Vault repay in full?

At [Ethereum block 26,037,945](https://etherscan.io/block/26037945), its Buffer held **zero USDS**. A single full wipe of this urn required **1,662,286,988.113497 USDS** at the recorded rate. Even a permitted caller needed additional funding.

This fixture runs a scratch inquiry against a [deployment](dossiers/allocator/dossier.json) with no pre-existing formal check. From the repository root, run `node tests/fixtures/allocator/study.ts` or `node --test tests/allocator.test.ts`.

## Historical basis

[The retained reads](reads.json) are selected Ethereum `eth_call` results from September 23, 2026 at 04:57:59 UTC. To reproduce, verify the block hash there, select the stored block number for every call and start with the [Vault](https://etherscan.io/address/0x26512a41c8406800f21094a7a7a0f980f6e25d43). The file retains integers as unscaled decimal strings and maps flags equal to one to true. Encode the ASCII ilk as a zero-padded bytes32.

| Contract | Getter and interpretation |
| --- | --- |
| Vault | `ilk()`, `buffer()`, `vat()`, `jug()`, `usds()`, `usdsJoin()` and `roles()` identify the participants. |
| Vat | `urns(ilk, vault)` word 2 gives this urn's art. `ilks(ilk)` words 2 and 5 give rate and dust. `live()` was true. |
| Jug | `base()` was zero. `ilks(ilk)` gave duty of 10²⁷ and rho in Unix seconds. With unchanged settings, the drip multiplier stays at one. |
| Vault and Roles | `wards(caller)` was one. `canCall(ilk, caller, vault, 0xb38a1620)` returned false for `wipe(uint256)`. The local ward supplied [authorization](https://github.com/sky-ecosystem/dss-allocator/blob/6e99d87374cff66e93fe44c55d4ed240dac1c3dc/src/AllocatorVault.sol#L73-L79). |
| USDS | `decimals()` was 18. `balanceOf(buffer)` was zero. The three `allowance(owner, spender)` pairs were Buffer → Vault, Vault → Join and Buffer → other spender. All were at the uint256 maximum. |

[The calculation](study.ts) uses integer arithmetic. With RAY = 10²⁷, debt in rad is `art × rate`. The smallest candidate amount in wad is `ceil(debt / RAY)`. The calculation checks that [the Vault's floor division](https://github.com/sky-ecosystem/dss-allocator/blob/6e99d87374cff66e93fe44c55d4ed240dac1c3dc/src/AllocatorVault.sol#L139-L147) returns exactly the urn's art. Full repayment leaves zero debt. Partial repayment, minimum residual debt, new draws and changes to the duty or permissions fall outside this projection.

## Conditional futures

[The Spock model](repayment.spock) represents exactly one full amount. It assumes the selected caller can act, downstream contracts execute successfully, and an external participant may supply the full shortfall once or repeatedly decline. A competing use assumes a separate spender can actually exercise its recorded allowance for the full amount. The counterfactual removes only that use.

| Question | Modeled answer |
| --- | --- |
| Can existing cash alone settle? | No. The Buffer starts empty. |
| Can settlement occur with cooperation? | Yes, after request, contribution and wipe. |
| Is that possibility preserved after every step? | No. A competing use can consume the sole contribution. |
| Does reserving that contribution preserve the option? | Yes, each reachable state admits a path to payment. |
| Does reservation guarantee payment? | No. A request and refusal can repeat indefinitely. |

Allowances alone cannot establish an executable third-party action. The historical calls do not establish operational control, availability of funding, execution of a wipe or conditions today. The inquiry tests conditional paths and makes no recommendation.
