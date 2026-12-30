# `dossier read` · What Stands Behind This Answer?

Use `dossier read <address>` for one record, what it rests on and what relies on it. Take an address from [find](find.md) or the [address table](records.md#addresses). A record address is case-sensitive. It names a subject, even if the subject lives inside a larger file.

## Follow the Pool's Shortfall

Run these in `examples/pool`.

```sh
dossier read pool/claims/payment
dossier read pool/claims/payment/claims/full
dossier read pool/proof/capacity
dossier read properties/withdrawal-capacity/arguments/shortfall
```

The behavior explains a release. The claim limits the answer to one locked unit, none free and two due. Follow the proof to see why changing the order cannot close that gap. Follow the argument back to the saver who must act alone.

“Rests on” gives the next records to check. “Used by” shows which answers may change with this one. In `--json` these are `restsOn` and `usedBy`. Look at `standing.is` and `standing.reasons`. An `open` answer needs evidence, an answer to an objection or another step named in the reasons. A result that `stands` has current support. A `read` result also has a current comparison by someone who did not write it. A section can be in order while a claim is open.

A claim needs at least one supporting citation. Every supporting or assumed result must stand. A search alone needs independent tests and matching contract replays of the paths used, or an accepted argument that also cites a contract result. An argument also needs acceptance of its present words. For a property, read the whole argument behind `holds` or `violated`. A qualifying argument leaves the decision to others.

If someone offers a contribution, keep the calculation and change the question. Read `pool/claims/payment/claims/calls` for the tested example. A different starting balance would call for a fresh [review](../../methods/review.md).

Use [verify](verify.md) if a dependency has changed. For a question about a deployed account use [ask](ask.md).
