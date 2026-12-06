# Methodology & Assumptions

This document explains the financial rules implemented by the pure TypeScript
engine. The model is educational and informational only; it is not tax,
financial, or legal advice.

All dates are strings (`YYYY-MM` or `YYYY-MM-DD`). `today` is a required model
parameter. The engine does not read the wall clock or depend on the browser
timezone.

## 1. Debt payoff and rollover

`src/model/debt.ts`

- **Monthly simulation:** starts on the first day of the month after `today`,
  runs until all loans reach zero, and stops at 360 months.
- **Interest and minimums:** each active loan accrues
  `balance × (APR / 12)` once per month. The minimum due is capped at
  `balance + interest`. Cascading overpayments do not re-accrue interest.
- **Order:** Avalanche sorts by APR descending; Snowball sorts by starting
  balance ascending.
- **Lump sums:** targeted sums apply to the named loan first, with excess
  returned to the general pool. The remaining pool
  (`total minimums + monthly top-up + general lump sums − minimums paid`) is
  applied to the top-ranked active loan and cascades immediately when a loan is
  settled.
- **Rollover:** once every debt is paid off, `total minimums + monthly top-up`
  is added to investments from the payoff month onward.
  - `Proportional` / `Any` is the explicit “no target” choice. It first fills
    TFSA capacity at up to `$7,000 / 12` per month across TFSA accounts, then
    distributes the remainder by starting balance. If every account is a TFSA,
    it splits evenly.
  - An account/vehicle target routes 100% to matching accounts, weighted by
    starting balance. An explicit target that matches no account allocates
    nothing and is a validation warning; it never silently becomes
    proportional.
- Zero-balance loans are ignored before the simulation. This avoids a
  zero-balance cascade and keeps the simulation finite.
- **Timeline alignment:** a unified timeline period inside a debt series carries
  that series' payment, principal, interest, and ending balance. After the
  series' final row, those flow components are zero; remaining debt is zero and
  cumulative interest stays at its final total. The accelerated and
  minimums-only series are aligned independently.

## 2. Accumulation

`src/model/projection.ts`

- **Compounding:** nominal annual return `r` becomes the effective monthly rate
  `(1 + r)^(1/12) − 1`.
- **Timing:** monthly contributions, rollover allocations, and same-month lump
  sums are applied at the start of the month, with the balance floored at zero,
  before monthly growth.
- **Horizon:** the projection runs for the configured horizon but auto-extends
  to January of the drawdown start year.
- **Output:** balances are keyed by account id. `accountBalances`,
  `projectionBalanceAt`, and `openingBalances` replace the old positional grid
  access.

## 3. Retirement drawdown

`src/model/drawdown.ts`

For each calendar year from plan start age through plan end age, the engine
runs a four-step tax- and clawback-aware sequence to reach the inflation-indexed
after-tax target.

1. **Mandatory floor and fixed income**
   - Adds CPP/QPP (actuarially adjusted and indexed), OAS (adjusted, indexed,
     plus the 10% age-75 increase), and DB pensions (lifetime plus
     bridge-to-65, scaled by each pension’s CPI share).
   - Applies mandatory CRA minimums to RRIF and LIF income using
     `1 / (90 − age)` through age 70 and the fixed table from 71 to 95+.
   - RRSPs and LIRAs remain unconverted until their global conversion ages.
     There is no minimum in the conversion year; the first RRIF/LIF minimum is
     the following year.
   - A LIRA is locked until conversion. The one-time unlock is capped by LIF
     jurisdiction and modelled as a tax-deferred transfer to an unlocked RRSP;
     the remainder becomes a LIF.
   - LIF withdrawals are capped by the jurisdiction’s annual maximum. After the
     first LIF year, the cap is the greater of the scheduled percentage or
     prior-year investment earnings where applicable.
2. **Pre-clawback registered draws (LIF, then RRIF, then RRSP)**
   - Draws additional funds up to available room while stopping at the indexed
     OAS recovery-tax threshold whenever OAS is being received.
   - Pre-conversion RRSP withdrawals are optional and fully taxable.
3. **TFSA shield**
   - Any remaining after-tax shortfall is drawn tax-free from TFSAs to avoid
     clawbacks and higher marginal rates.
4. **Registered overflow (LIF, then RRIF, then RRSP)**
   - Once TFSAs are exhausted, the remaining net shortfall is solved by
     bisection (`solveGrossNeededForNet`) across remaining LIF room, RRIF
     balances, and RRSP balances, accounting for marginal tax and OAS clawback
     together.

The output includes summary rows and chart series keyed by stable column ids.
Opening balances come from the in-memory projection, not from a rendered grid.

## 4. Canadian tax and clawback

`src/model/tax-config.ts` and `src/model/tax.ts`

Tax rules are data, versioned in `TAX_CONFIG_2026`:

- **Federal:** five progressive brackets from 14% to 33%, a Basic Personal
  Amount phasing from `$16,452` to `$14,829` between `$181,440` and `$258,482`,
  and Quebec’s 16.5% federal abatement.
- **Provincial/territorial:** full bracket and BPA schedules for all 13
  jurisdictions, including Ontario’s two-tier surtax and health premium and
  Manitoba’s BPA phaseout above `$200,000`.
- **OAS recovery tax:** 15% of net world income above the 2026 threshold
  (`$95,323`), capped at OAS received and deducted when computing income tax.
  The threshold and rate have one home in `OAS_CLAWBACK_2026`.
- **Indexing:** brackets, BPA phaseout, and the OAS threshold scale by
  `(1 + inflation)^years-from-base`.
- **CRA minimums:** `CRA_MINIMUM_TABLE_2026` and its version are data in the
  same tax-config module.

## 5. Validation and identity

- Account `type` is a required legal enum; the engine never inspects a name.
- `entersDrawdown()` is the only membership rule:
  RRSP/RRIF/LIRA/LIF always; TFSA only when `retirement` is true; Non-Registered
  never in v1.
- Missing birthdate, invalid calendar dates, unknown references, and impossible
  ages are validation problems, not silent repairs.
- The v1 schema persists inputs only. Results are always recomputed.

## 6. Known simplifications (v1)

- Single-individual model; no spousal income splitting or survivor benefits.
- Drawdown covers registered retirement accounts, TFSAs, and DB pensions.
  Non-Registered accounts are projection-only; capital gains, dividends, and
  interest sequencing are a future modelling feature.
- Ontario Health Premium thresholds are nominal and not inflation-indexed.
- Global RRSP/LIRA conversion ages; no partial conversions or per-account
  maturity dates. Split accounts if different dates are required.
- LIRA unlocking is modelled as a tax-deferred RRSP transfer. Cash unlocking,
  small-balance, hardship, and shortened-life-expectancy routes are not
  modelled.
- The conversion year is a full calendar year; first-year LIF maximums are not
  prorated for a mid-year conversion.
- LIF maximum schedules and CRA factors use fixed tables; verify against the
  applicable jurisdiction.
- Age credit, pension income credit, and provincial low-income reductions are
  not modelled, making tax estimates slightly conservative.

## 7. Verification

The rules above are checked at several levels: hand-calculated specification
tests, generated-input property invariants, and the mathematical proof suite in
`test/proof/`. The proof suite derives expected values from this document rather
than from frozen outputs and is the released numeric gate. See
[TESTING.md](TESTING.md) and [`test/proof/README.md`](../test/proof/README.md)
for the coverage matrix and tolerance policy.
