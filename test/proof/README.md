# Mathematical proof suite

This directory is the mathematical correctness gate. It derives financial rules
from `doc/METHODOLOGY.md` and checks the engine against closed-form identities,
exhaustive finite domains, independent reference calculations, invariants, and
negative controls.

The proof suite is the released numeric gate. It explains correctness from the
documented rule rather than comparing frozen outputs.

## Running

```bash
npm run test:proof    # the dedicated proof gate
npm test              # the full unit, component, specification, property, and proof suite
```

CI runs `npm run test:proof` on Node 26 in a separate job, so the numeric gate
has its own check. `npm test` also runs these tests with the rest of the suite.

## Independence

Reference calculations live in `reference/` and are written from the documented
rule, not by calling the engine:

- `reference/tax.ts` — brackets, BPA phaseouts, the federal age credit, surtax,
  abatement, health premium, OAS clawback with a separate OAS measure, indexing,
  and an independent gross-up bisection.
- `disability-income.proof.test.ts` — RDSP LDAP rates and caps, pro-rata taxable
  share, CPP/QPP disability timing and indexing, provincial support indexing
  and non-taxable cash, separate OAS/GIS measures, and survivor RDSP removal.
- `household-tax.proof.test.ts` — per-person returns and the explicit pension
  split, verified against the single-person tax function.
- `household-drawdown.proof.test.ts` — two owned accounts, household target
  conservation, the pension-split path, and the survivor transition.
- `spousal-rrsp.proof.test.ts` — the ITA 146(8.3) window and cap against an
  independent FIFO reference, drawdown tax routing, pension splitting after
  attribution, GIS invariance, RRIF carry, and both survivor directions.
- `gis.proof.test.ts` — single and couple GIS, the income test, the survivor
  reset, and the capacity solver.
- `reference/lif.ts` — CRA reciprocal/table rule, LIF schedule families and
  statutory anchors, LIRA unlock caps.
- `reference/debt.ts` — independent monthly event simulation plus closed-form
  amortization, term-mode derivation, and zero-rate schedules.
- `reference/rollover.ts` — independent target matcher and allocator.
- `reference/projection.ts` — compound-growth and annuity-due closed forms plus
  an independent recurrence for zero-floor cases.
- `reference/drawdown.ts` — single-account first-year reference using the tax
  and LIF references.
- `retirement-allocation.proof.test.ts` — the share-weighted drawdown blend and
  the LIF prior-year earnings cap.
- `reference/capacity.ts` — the annuity-due closed form for a tax-free,
  benefit-free constant income that exhausts the opening balance.
- `reference/spousal.ts` — the three-year window, FIFO consumption, and cap,
  written independently of `src/model/spousal.ts`.

The home-purchase proof derives the HBP start-year offset, the minimum
repayment recurrence, and the FHSA deadline identity directly from the
documented rules and `home-config.ts`; it does not call the engine to obtain an
expected value.

The retirement-allocation proof applies the documented share-weighted blend to
the first drawdown year and the LIF prior-year earnings test. The blend is a
closed-form identity, so no separate reference implementation is needed.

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
| Capacity solve | `2` | Dollar-precision bisection plus its conservative floor |

Every check combines the absolute tolerance with `1e-12 × max(1, |actual|,
|expected|)` so large balances cannot hide a relative error and near-zero
cancellation is not held to an impossible absolute limit.

## Rule coverage

| Rule | Independent proof | Negative control |
| :--- | :--- | :--- |
| Bracket integration and thresholds | Closed-form integral, continuity, marginal rates | Bracket rate and threshold mutants |
| Federal and Manitoba BPA phaseouts | Linear ramp endpoints, slope-aware marginal rate | Federal and Manitoba slope mutants |
| Federal age credit | Age-65 start, full and partial amounts, indexed threshold, pre-clawback income base, non-refundable cap | Reference equality across the age-credit boundaries |
| Ontario surtax, Quebec abatement, health premium | Reference equality across bands and boundaries | Surtax and top-band health premium mutants |
| OAS clawback | Threshold, cap, taxable-income deduction, reference equality | Clawback-rate mutant |
| Gross-up solver | Independent adaptive bisection and target-net check | Solver scaling mutant |
| CRA minimums | Reciprocal rule through 70, table 71–95, 95 cap, full domain | Reciprocal and cap mutants |
| LIF maximums | Full age × jurisdiction domain, family mapping, statutory anchors | Age-floor and schedule-index mutants |
| LIRA unlock caps | Full jurisdiction × conversion-age domain | Age-gate mutant |
| Debt amortization | Fixed-payment closed form, term-mode derivation and inverse, zero-rate closed form, 360 cap | Interest and cap mutants |
| Debt ordering and lump sums | Avalanche/Snowball routing, targeted/general cascade, conservation | Ordering and targeted-missing mutants |
| Rollover matching and allocation | Exhaustive small spaces, pool conservation, TFSA priority, even splits | TFSA-cap and invalid-target mutants |
| Projection growth and timing | Compound growth, annuity due, start-of-month flows, zero floor, RRSP conversion-year stop | Monthly-rate, timing, floor, and stop-year mutants |
| Projection horizon and opening balance | Drawdown extension, retired today's-balance opening, projection-only horizon fallback, account alignment | — (covered by timeline/registry proof) |
| Contribution eligibility | Ineligible account types return zero flows; RRSP stop at the owner's conversion year; other drawdown accounts stop at plan start | — (covered by projection proof and specification) |
| Drawdown minima and caps | Full CRA age domain, LIF anchors, single-account reference | Minimum and LIF-cap mutants |
| RDSP drawdown | LDAP formula through age 95, 10% cap, pro-rata taxable share | LDAP-rate and taxable-share mutants |
| Disability income | CPP/QPP disability timing and indexing, provincial support indexing and non-taxable cash, OAS/GIS measure separation, survivor removal | CPP/QPP disability timing mutant |
| Retirement allocation | Share-weighted drawdown return and LIF prior-year earnings cap | Blend mutant |
| Household tax and pension split | Per-person returns, split conservation, net identity | Split-conservation mutant |
| Spousal RRSP attribution | Independent FIFO window/cap reference, exhaustive histories, tax routing, GIS invariance, RRIF carry, survivor directions | Contributor-routing, cap, window, and conversion-reset mutants |
| Survivor transition | Deceased zeroing, active-account rollover continuity, single-person GIS | Survivor-zeroing and rollover mutants |
| Conversion timing | Conversion-year zero minimum, following-year minimum | Conversion-timing mutant |
| TFSA shield and overflow | Threshold stop, TFSA fill, registered overflow, clawback tax | Shield mutant |
| GIS | Single, couple-both-OAS, and couple-one-OAS categories; OAS/GIS/TFSA exclusion; maximum and cutoff; survivor reset; non-taxable net | Category, cutoff, and OAS-exclusion mutants |
| DB pension indexing | Indexing-share closed form and bridge stop | Indexing mutant |
| Drawdown conservation | Gross = withdrawals + benefits, net = gross − tax, account continuity, tax recomputation | — (covered by conservation proof and tax controls) |
| Debt-funded target phase | Indexed lifestyle target plus the payment made in each calendar year; mid-year payoff; no-step cases; 360-month carry | Full-year payment mutant |
| LIRA split | Locked/unlocked shares and caps | — (covered by drawdown proof) |
| DC pension conversion | Drawdown-start conversion, first-year LIF minimum, RRSP conversion timing, employer contribution compounding | — (covered by drawdown and projection proof) |
| Income capacity and shortfall flags | Annuity-due closed form, infeasible upper bound, terminal-balance monotonicity, flag identity | Upper-bound mutant |
| Timeline coverage and ages | Contiguous periods, retired plan starts in drawdown, no overlap, age monotonicity, markers | Period-coverage mutant |
| Timeline source conservation | Opening balances, annual balance source, debt alignment, assumptions | — (covered by conservation proof) |
| HBP repayment schedule | Statutory start-year domain, minimum recurrence, row continuity, full recovery, owner age | — (covered by specification and property) |
| FHSA deadline and transfers | Earliest-trigger identity, owner age, transfer conservation, no income | — (covered by specification and property) |
| Registry completeness | Every output id has a column; every column is exercised; hidden month column stays hidden | Registry-gap mutant |

## Negative controls

`mutation-controls.test.ts` contains fifty-one controls. Each control runs the same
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
- Never weaken a proof tolerance to make a test pass.
- The proof suite is the released numeric gate; do not reintroduce a frozen
  golden-output oracle.
