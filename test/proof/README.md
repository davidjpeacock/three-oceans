# Mathematical proof suite

This directory is the mathematical replacement for corpus-as-oracle. It derives
financial rules from `doc/METHODOLOGY.md` and checks the engine against
closed-form identities, exhaustive finite domains, independent reference
calculations, invariants, and negative controls.

The candidate corpus and `test/parity/` remain as a release-candidate bridge
until cleanup. They answer a different question:

| Layer | Question | Evidence |
| :--- | :--- | :--- |
| Candidate corpus | Does the engine still produce the frozen candidate numbers? | Frozen labelled values and row digests |
| Proof suite | Does the engine obey the documented rule? | Closed forms, domains, references, invariants |

Parity detects change. Proof explains correctness. The proof suite must pass
with the candidate corpus excluded; the corpus remains a redundant candidate
bridge until cleanup.

## Running

```bash
npm run test:proof    # all non-corpus tests, including this directory
npm test              # the normal suite, including parity while present
```

`vitest.proof.config.ts` excludes `test/parity/**` and the corpus-coupled
`test/unit/corpus-inputs.test.ts` while the candidate bridge is present. CI runs
`npm run test:proof` on Node 22 and 24 in a separate job.

## Independence

Reference calculations live in `reference/` and are written from the documented
rule, not by calling the engine:

- `reference/tax.ts` — brackets, BPA phaseouts, surtax, abatement, health
  premium, OAS clawback, indexing, and an independent gross-up bisection.
- `reference/lif.ts` — CRA reciprocal/table rule, LIF schedule families and
  statutory anchors, LIRA unlock caps.
- `reference/debt.ts` — independent monthly event simulation plus closed-form
  amortization and zero-rate schedules.
- `reference/rollover.ts` — independent target matcher and allocator.
- `reference/projection.ts` — compound-growth and annuity-due closed forms plus
  an independent recurrence for zero-floor cases.
- `reference/drawdown.ts` — single-account first-year reference using the tax
  and LIF references.

Shared inputs are the tax data in `src/model/tax-config.ts` (the rule itself),
the scenario types, and the date helpers. The engine entry points are the
subject under test, never the source of the expected value.

The drawdown reference is deliberately limited to single-account cases where a
closed form exists. Multi-account interactions are proved with invariants
(cash-flow conservation, account continuity, tax recomputation) rather than by
copying the engine's four-step algorithm and calling it independent.

## Tolerance policy

The proof suite uses named tolerances in `tolerance.ts`; it does not use the
looser generated-input helper's blanket `0.05` allowance.

| Invariant | Tolerance | Reason |
| :--- | :--- | :--- |
| Rates, percentages, age/jurisdiction selection | `1e-12` | Exact rule values |
| Closed-form identities | `1e-9` | Double-precision algebra |
| Iterative money sums up to 360 months | `1e-6` | Accumulated rounding |
| Tax totals from bracket intervals | `1e-7` | Many interval additions |
| Bisection target net | `1e-4` | 40–60 iteration solve |
| Candidate corpus canonicalisation (parity only) | 6 decimals | Not a proof tolerance |

Every check combines the absolute tolerance with `1e-12 × max(1, |actual|,
|expected|)` so large balances cannot hide a relative error and near-zero
cancellation is not held to an impossible absolute limit.

## Rule coverage

| Rule | Independent proof | Negative control |
| :--- | :--- | :--- |
| Bracket integration and thresholds | Closed-form integral, continuity, marginal rates | Bracket rate and threshold mutants |
| Federal and Manitoba BPA phaseouts | Linear ramp endpoints, slope-aware marginal rate | Federal and Manitoba slope mutants |
| Ontario surtax, Quebec abatement, health premium | Reference equality across bands and boundaries | Surtax and top-band health premium mutants |
| OAS clawback | Threshold, cap, taxable-income deduction, reference equality | Clawback-rate mutant |
| Gross-up solver | Independent adaptive bisection and target-net check | Solver scaling mutant |
| CRA minimums | Reciprocal rule through 70, table 71–95, 95 cap, full domain | Reciprocal and cap mutants |
| LIF maximums | Full age × jurisdiction domain, family mapping, statutory anchors | Age-floor and schedule-index mutants |
| LIRA unlock caps | Full jurisdiction × conversion-age domain | Age-gate mutant |
| Debt amortization | Fixed-payment closed form, zero-rate closed form, 360 cap | Interest and cap mutants |
| Debt ordering and lump sums | Avalanche/Snowball routing, targeted/general cascade, conservation | Ordering and targeted-missing mutants |
| Rollover matching and allocation | Exhaustive small spaces, pool conservation, TFSA priority, even splits | TFSA-cap and invalid-target mutants |
| Projection growth and timing | Compound growth, annuity due, start-of-month flows, zero floor | Monthly-rate, timing, and floor mutants |
| Projection horizon and opening balance | Drawdown extension, opening fallback, account alignment | — (covered by timeline/registry proof) |
| Drawdown minima and caps | Full CRA age domain, LIF anchors, single-account reference | Minimum and LIF-cap mutants |
| Conversion timing | Conversion-year zero minimum, following-year minimum | Conversion-timing mutant |
| TFSA shield and overflow | Threshold stop, TFSA fill, registered overflow, clawback tax | Shield mutant |
| DB pension indexing | Indexing-share closed form and bridge stop | Indexing mutant |
| Drawdown conservation | Gross = withdrawals + benefits, net = gross − tax, account continuity, tax recomputation | — (covered by conservation proof and tax controls) |
| LIRA split | Locked/unlocked shares and caps | — (covered by drawdown proof) |
| Timeline coverage and ages | Contiguous periods, no overlap, age monotonicity, markers | Period-coverage mutant |
| Timeline source conservation | Opening balances, annual balance source, debt alignment, assumptions | — (covered by conservation proof) |
| Registry completeness | Every output id has a column; every column is exercised; hidden month column stays hidden | Registry-gap mutant |

## Negative controls

`mutation-controls.test.ts` contains thirty controls. Each control runs the same
evidence twice: once against the correct rule and once against a deliberate
mutation of that rule. The correct run must pass and the mutated run must be
rejected. This is a dependency-free equivalent of mutation testing; it records
that every financial rule family has a detector that is sensitive to a known
error.

The controls are not a substitute for running a source-mutation tool. They prove
that the proof predicates are not vacuous for the named mutations; if a future
change makes a predicate weaker, the corresponding control should fail.

## Stop conditions

- A proof failure is a stop condition. Determine whether the rule document, the
  engine, or the reference is wrong before changing anything.
- Never re-bless candidate corpus values or weaken a proof tolerance to make a
  test pass.
- A genuine old bug is recorded in `corpus/known-deviations.json` with a
  regression test, not silently matched.
- Do not remove `corpus/` or `test/parity/` before candidate verification is
  recorded and the cleanup step begins.
