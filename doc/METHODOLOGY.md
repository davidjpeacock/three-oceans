# Methodology & Assumptions

This document explains the mathematical rules, sequencing logic, and 2026
Canadian tax parameters used by **Three Oceans**.

---

## 1. Debt Elimination & Rollover Engine (`DebtPayoff.gs`)

- **Monthly Simulation:** Starts on the first day of next month and runs until all debt balances reach `$0`, capped at 360 months. If minimums do not cover monthly interest, the schedule stops at the cap with a remaining balance.
- **Interest & Minimums:** Each month accrues `Balance × (APR / 12)` once per active loan and pays at least each loan's minimum due (capped at `Balance + Interest`). Cascading overpayments do not re-accrue interest.
- **Targeting Order:**
  - **Avalanche:** Sorts loans descending by APR.
  - **Snowball:** Sorts loans ascending by initial balance.
- **Lump Sums & Surplus Cascade:** Targeted debt lump sums apply first to the named loan (with any excess above payoff cascading into the general monthly pool). The remaining pool (`Total Minimums + Monthly Top-Up + Untargeted Lump Sums - Minimums Paid`) is applied to the top-ranked active loan, cascading immediately to the next loan if a debt is paid off mid-month.
- **Investment Rollover Allocation (`allocateDebtRollover_`):**
  - When **Rollover to Investments** is `On`, starting in the month all debts reach `$0`, `Total Minimums + Monthly Top-Up` is added to monthly investment contributions.
  - If a specific **Rollover Account** and/or **Rollover Vehicle** is selected, 100% of the rollover routes to matching account(s) (weighted by starting balance if multiple match).
  - If set to `Proportional` / `Any` and non-TFSA accounts exist, Three Oceans first allocates up to `$583.33/mo` (`$7,000/yr`) across TFSA accounts, then distributes the remainder proportionally across all accounts by starting balance. If every account is a TFSA, the rollover is split evenly across the TFSA accounts.

---

## 2. Accumulation Engine (`ProjectionEngine.gs`)

- **Compounding Convention:** Nominal annual returns $r_{\text{annual}}$ are converted to an effective monthly rate via:
  $$r_{\text{monthly}} = (1 + r_{\text{annual}})^{1/12} - 1$$
- **Cash-Flow Timing:** Monthly contributions, debt rollovers, and same-month lump sums are applied at the start of the month (floored at `$0` balance) before monthly growth is calculated.

---

## 3. Retirement Drawdown Sequencing (`RetirementDrawdown.gs`)

For each calendar year from **Start Age** through **End Age**, Three Oceans executes a four-step tax- and clawback-aware withdrawal sequence to hit your inflation-indexed **Desired After-Tax Income**:

1. **Mandatory Floor & Fixed Income:**
   - Adds **CPP/QPP** (actuarially adjusted for start age and indexed by inflation), **OAS** (actuarially adjusted, indexed by inflation, and increased by 10% starting at age 75), and **Defined Benefit pensions** (lifetime + bridge-to-65, scaled by each pension's `% of CPI` indexing factor).
   - Computes mandatory **CRA minimum withdrawals** on `RRIF` and `LIF` accounts using `1 / (90 - age)` through age 70 and CRA's fixed age table from 71 to 95+.
   - Keeps `RRSP` and `LIRA` accounts unconverted until their global maturity age (default 71, the year you turn 71). There is no minimum in the conversion year; the first RRIF/LIF minimum is the following year. A `LIRA` is locked and cannot be drawn before conversion.
   - Applies the configured one-time `LIRA` unlock at conversion. The unlocked percentage is capped by the selected LIF jurisdiction and is modelled as a tax-deferred transfer to an unlocked `RRSP`; the remaining balance becomes a `LIF`.
   - Caps `LIF` withdrawals at the selected jurisdiction's annual LIF maximum percentage (and, after the first LIF year, the greater of the scheduled percentage or prior-year investment earnings where applicable).
2. **Pre-Clawback Registered Draws (`LIF` first, then `RRIF`, then `RRSP`):**
   - If after-tax income is still below target, draws additional funds from `LIF` accounts (up to their annual LIF ceiling), then `RRIF` accounts, then `RRSP` accounts—**stopping at the indexed OAS recovery tax threshold** (`$95,323` in 2026 CAD, indexed annually) whenever OAS is being received. Pre-conversion `RRSP` withdrawals are optional and fully taxable.
3. **Tax-Free Shield (`TFSA`):**
   - Any remaining net after-tax shortfall is drawn tax-free from `TFSA` accounts so you avoid triggering OAS clawbacks or higher marginal tax brackets.
4. **Registered Overflow (`LIF` first, then `RRIF`, then `RRSP`):**
   - Once TFSA balances are exhausted (or if no TFSA exists), any remaining net shortfall is solved iteratively using binary search (`solveGrossNeededForNet_`) across remaining `LIF` room, `RRIF` balances, and `RRSP` balances, accounting for marginal tax and OAS clawback simultaneously.

---

## 4. 2026 Canadian Tax & Clawback Engine

Tax brackets, basic personal amounts, surtax and phaseout thresholds, and the OAS clawback threshold scale forward each year by $(1 + \text{inflation})^t$:

- **Federal Tax (2026):** 5 progressive brackets (`14%` up to `$58,523`, `20.5%`, `26%`, `29%`, `33%` above `$258,482`), Basic Personal Amount (`$16,452` phasing down to `$14,829` between `$181,440` and `$258,482`) credited at `14%`, and Quebec's `16.5%` federal tax abatement.
- **Provincial & Territorial Tax (2026):** Full bracket and Basic Personal Amount schedules for all 13 jurisdictions (`AB`, `BC`, `MB`, `NB`, `NL`, `NS`, `NT`, `NU`, `ON`, `PE`, `QC`, `SK`, `YT`), including:
  - **Ontario:** Two-tier surtax (`20%` over `$5,818` basic provincial tax; additional `36%` over `$7,446`) and the Ontario Health Premium (`$0`–`$900`).
  - **Manitoba:** Basic Personal Amount phaseout above `$200,000` (indexed).
- **OAS Recovery Tax (Clawback):** `15%` of net world income exceeding `$95,323` (2026 CAD, indexed), capped at total OAS received and deducted from taxable income when computing federal/provincial income tax.

---

## 5. Known Simplifications (v0.8.1)

- Single-individual model (no spousal income splitting or survivor benefit modeling).
- Drawdown covers retirement accounts only: `RRSP`/`RRIF`, `LIRA`/`LIF`, `TFSA`, and defined benefit pensions. Non-registered/general savings accounts remain projection-only; modeling their capital gains, eligible dividends, and interest income in drawdown is a future feature.
- Ontario Health Premium thresholds are applied to nominal income and are not inflation-indexed.
- The global conversion ages apply to every `RRSP` and `LIRA` in the workbook. Partial `RRSP`→`RRIF` conversions and per-account maturity dates are not modelled; split an account into separate rows if you need different dates. Accounts named `RRIF` or `LIF` are assumed to be in income mode before the drawdown window begins.
- The one-time `LIRA` unlock is modelled as a tax-deferred transfer to an unlocked `RRSP`. Cash unlocking (which is taxable) and other unlocking routes (small balance, hardship, shortened life expectancy) are not modelled. The unlock percentage is capped by jurisdiction; verify the applicable cap and eligibility age with the regulator.
- The conversion year is treated as a full calendar year, and first-year LIF maximums are not prorated for a mid-year conversion.
- LIF maximum schedules and CRA minimum factors use fixed tables and simplified jurisdiction rules; verify figures against the applicable jurisdiction.
- Age credit, pension income credit, and provincial low-income tax reductions are not modeled (making tax estimates slightly conservative).
