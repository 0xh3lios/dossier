---
skills: author review investigate
topics: accounting identity storage certora
---

# Two roles sharing an address

Use when balances or permissions are indexed by caller, recipient, proxy or an independent observer.

Try the same operation with distinct accounts and with the permitted identities equal. Compute the final value by applying the writes in order. A debit and credit can alias even if a third account stays unchanged.

Pick a fresh observer for each unaffected-state assertion. A balance key may need an exclusion that a deposit key does not. Record the exclusion at the assertion that requires it. Test which case would disappear if the restriction were imposed globally.
