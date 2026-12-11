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
- **Payment cadence:** `paymentAmount` is the amount of each scheduled payment.
  `paymentFrequency` is `Monthly`, `SemiMonthly`, `BiWeekly`, or `Weekly`. The
  simulation uses the monthly equivalent
  `paymentAmount × {12, 24, 26, 52} / 12`. Monthly is exact; semi-monthly is
  exactly twice a monthly payment; bi-weekly and weekly are smoothed. Months
  with three bi-weekly payments are not modelled, so the payoff month is
  approximate within a month. Interest remains `balance × (APR / 12)` per
  month; semi-annual mortgage compounding is not modelled.
- **Payment or term input:** `paymentMode` is `Payment` or `Term`. Payment
  mode stores `paymentAmount` as the amount of each scheduled payment. Term mode
  stores `amortizationTerm` and `termUnit` (`Years` or `Months`); the
  per-payment amount is derived from `balance`, `rate`, the term in months, and
  `paymentFrequency`. The monthly payment is
  `B × r / (1 − (1 + r)^−N)` with `r = rate / 12` and `N` the term in months; a
  zero rate is `B / N`. The monthly payment is then converted to the selected
  cadence by the payment-cadence rule. A term over 360 months is rejected, and
  a payment-mode payment that does not exceed the monthly interest is rejected.
- **Interest and minimums:** each active loan accrues
  `balance × (APR / 12)` once per month. The monthly-equivalent minimum due is
  capped at `balance + interest`. Cascading overpayments do not re-accrue
  interest.
- **Order:** Avalanche sorts by APR descending; Snowball sorts by starting
  balance ascending.
- **Monthly budget:** starts at `total monthly-equivalent minimums + monthly
  top-up`. A loan that settles keeps its monthly-equivalent minimum in the
  budget only when that loan's `recycleFreedPayment` is true. An exempt loan's
  minimum leaves the budget from the following month, so the budget steps down
  and never increases. The payoff month's overage still cascades, because that
  money is already paid. With recycling on for every loan the budget is constant
  and the arithmetic is unchanged from a fixed-budget simulation.
- **Top-up cadence:** `topUpAmount` is the amount of each top-up and
  `topUpFrequency` is `Monthly`, `SemiMonthly`, `BiWeekly`, or `Weekly`. The
  engine uses `monthlyDebtTopUp` to convert it to the monthly budget amount.
  Monthly is the default and preserves existing numbers.
- **Lump sums:** targeted sums apply to the named loan first, with excess
  returned to the general pool. The remaining pool
  (`current monthly budget + general lump sums − minimums paid`) is applied to
  the top-ranked active loan and cascades immediately when a loan is settled. A
  lump sum is stored as a calendar date but applied in its containing month. A
  sum before the simulation starts, after the final simulated month, or when
  there are no active loans is retained but not applied; the model reports the
  scheduled, applied, and unapplied totals.
- **Rollover:** once every debt is paid off, the budget in effect after the
  final payoff (`monthly-equivalent top-up + recycled monthly-equivalent
  minimums`) is added to investments from the payoff month onward. With
  recycling off for every loan, that is the monthly-equivalent top-up alone.
  - `Proportional` / `Any` is the explicit "no target" choice. It first fills
    TFSA capacity at up to `$7,000 / 12` per month across TFSA accounts, then
    distributes the remainder by starting balance. If every account is a TFSA, it
    splits evenly.
  - An account/vehicle target routes 100% to matching accounts, weighted by
    starting balance. An explicit target that matches no account allocates
    nothing and is a validation warning; it never silently becomes proportional.
- **Baseline:** the minimums-only comparison runs the same strategy and
  per-loan recycling flags with a zero top-up and no lump sums. With recycling
  on it keeps the fixed minimums budget, as before. With recycling off for every
  loan it is a true minimums-only schedule, so `interestSaved` and `monthsSaved`
  compare the top-up against the same step-down behaviour.
- Zero-balance loans are ignored before the simulation. This avoids a
  zero-balance cascade and keeps the simulation finite.
- **Timeline alignment:** a unified timeline period inside a debt series carries
  that series' payment, principal, interest, and ending balance. After the
  series' final row, those flow components are zero; remaining debt is zero and
  cumulative interest stays at its final total. The accelerated and
  minimums-only series are aligned independently. When debt remains at the
  360-month cap, `annualDebtPayments` carries the budget in effect after the
  final row, not the initial budget.
- **Per-loan series:** `TimelineResult.debtSeries` repeats each loan's remaining
  balance and cumulative interest from `DebtSimulationRow.perLoan`; `debtLoans`
  reports each loan's payoff month and payoff order. The order is the first month
  the loan reaches zero, tie-broken by the strategy-sorted loan order. These are
  derived views of the same simulation and do not change the payoff rules.

## 2. Accumulation

`src/model/projection.ts`

- **Compounding:** nominal annual return `r` becomes the effective monthly rate
  `(1 + r)^(1/12) − 1`.
- **Timing:** monthly-equivalent contributions, rollover allocations,
  same-month lump sums, home-purchase withdrawals, HBP repayments, and direct
  transfers are applied at the start of the month, with the balance floored at
  zero, before monthly growth. The home flows are described in §4.
- **Dated one-off amounts:** account events, debt lump sums, transfers, and home
  purchases store a full calendar date. The engine applies each amount in its
  containing month; the day is retained for reference and does not change the
  monthly growth, interest, or opening-balance calculations. A dated amount
  outside the window the engine reads is retained and warned about rather than
  rejected. The windows are the projection for account events, the debt
  simulation for lump sums, and before drawdown for home flows.
- **Contribution eligibility:** regular contributions exist only for `RRSP`,
  `DC`, `TFSA`, `FHSA`, and `Non-Registered` accounts. `RRIF`, `LIRA`, and
  `LIF` accounts have no contribution amount or frequency; their balance grows
  from the starting balance, returns, transfers, and dated amounts. A scenario
  file that stored contributions on an ineligible type is migrated by dropping
  them.
- **Contribution cadence:** `contributionAmount` is the amount of each
  scheduled contribution for an eligible account type. `contributionFrequency`
  is `Monthly`, `SemiMonthly`, `BiWeekly`, or `Weekly`, and the projection uses
  the same monthly equivalent as the debt simulation. Monthly is the default
  and preserves existing numbers. Annual contributions continue to use the
  dated contribution inputs rather than a contribution frequency.
- **Contribution stop:** an RRSP stops regular contributions after December of
  the year its owner turns `rrspConversionAge` (the birth year plus that age).
  Other account types that enter drawdown stop at the owner's plan-start
  drawdown year, keeping the existing January convention; a DC pension keeps
  that same plan-start stop. Projection-only accounts contribute for the
  projection length. In a two-person plan the rule is applied per owner. The
  RRSP stop also bounds the spousal attribution ledger for recurring
  contributions.
- **Income entry units:** CPP, OAS, DB pension benefits, and the desired
  after-tax income store the amount the user entered plus its unit. The model
  derives the annual value in `model/income.ts`; no annual value is stored.
  CPP and OAS are monthly benefits, so they only offer a monthly or annual
  entry unit; annual is the default for a new plan. DB pension and target
  entry follow the same rule.
- **Benefit maximums:** `CPP_QPP_MAX_2026` ($1,507.65 a month, $18,091.80 a
  year for benefits beginning January 2026; the QPP published the same 2026
  maximum) and `OAS_MAX_2026` ($762.50 a month, $9,150.00 a year for
  October–December 2026 at 65–74) are reference amounts. A new plan prefills
  them at 65; they are not personal estimates. The model still applies the
  start-age adjustment, indexing, and the OAS age-75 increase. The constants
  live with the tax-year data; nothing is fetched. Source: Canada.ca CPP and
  OAS payment amounts.
- **DC contributions:** a DC pension account resolves its employee and employer
  contributions from one account-level basis. `Dollars` uses
  `contributionAmount` and `employerContributionAmount` as per-payment amounts
  converted with the account's `contributionFrequency`. `Percent` uses
  `annualDcSalary(account) × percent / 12` for both shares and is therefore
  independent of the contribution cadence. `pensionableEarnings` is the amount
  per `salaryFrequency`; `annualDcSalary` derives the annual figure for the
  percentage flows and the employer cap. Salary and percentages are flat in
  nominal terms; neither is indexed. The salary does not enter tax, GIS, the
  retirement target, or the capacity report.
- **DC employer cap:** an optional `employerAnnualCap` (dollars) or
  `employerAnnualCapPercent` (of the derived annual salary) caps the employer
  share in each calendar year. The cap applies after the monthly amount is
  resolved, resets each January, and never applies to the employee share. In the
  first projection year the full entered cap is available from the projection
  start month, so a mid-year planner enters the remaining cap. The cap and the
  plan-start contribution stop compose; whichever comes first wins. The model
  does not index the cap and applies it to monthly equivalents, so the nominal
  annual cap does not change with the contribution cadence.
- **DC cash flow and capacity:** both shares compound together and appear in the
  account and portfolio cash-flow outputs. A DC account whose only possible flow
  is an employer contribution capped at zero does not create a timeline row. The
  capacity report's extra-contribution solver scales the active employee basis
  (`contributionAmount`, or `employeeContributionPercent` for a percentage
  plan) and leaves the employer share and the cap fixed; only the employee share
  is treated as the user's own saving.
- **Projection length (horizon):** the projection runs for the configured length
  but auto-extends to January of the drawdown start year. For a drawdown plan it
  cannot shorten or lengthen the accumulation timeline; it controls only a
  projection-only plan with no drawdown accounts or DB pensions.
- **Retired plans:** once the person's age on `today` reaches `planStartAge`, a
  plan with a drawdown starts on January 1 of the next calendar year. The
  projection has no months and `openingBalances` are each account's
  `startBalance`. A retired plan with no drawdown accounts or DB pensions keeps
  the projection-only timeline and uses the projection length.
- **Retirement allocation:** the projection always uses `annualReturn`, up to
  the account's drawdown entry year. An account may carry an optional
  `retirementAllocation`; the drawdown blend is described in §3. The projection
  does not model a mid-year switch or separate sleeve balances.
- **Opening balances:** `openingBalances` comes from the drawdown January when a
  future drawdown is in range, today's start balance for a retired drawdown
  plan, and the last projected month for a projection-only plan.
  `openingBalanceSource` records which case supplied the balances.
- **Spousal attribution ledger:** for each RRSP, projection records positive
  contributions by calendar year: monthly-equivalent contributions, positive
  dated amounts, debt-rollover allocations, and HBP repayments. Direct transfers
  are not contributions and do not enter the ledger; a negative dated amount is
  a withdrawal and does not reduce it. Recurring, dated, and rollover
  contributions stop at the account owner's plan start; HBP repayments continue
  on their repayment schedule. Contributions before the projection start are embedded in
  the opening balance and are not recorded, so an already-retired plan has no
  modelled contribution history. The ledger follows the source account through
  RRSP → RRIF conversion.
- **Output:** balances are keyed by account id. Drawdown and the UI consume
  `accountBalances`, `projectionBalanceAt`, and `openingBalances` directly.
  Projection also exposes `contributionsByAccountYear` for the attribution
  ledger, and drawdown exposes the attributed amount by year and account for
  tests; neither is a results column.

## 3. Retirement drawdown

`src/model/drawdown.ts`

For each calendar year from the first modeled drawdown year through plan end
age, the engine runs a four-step tax- and clawback-aware sequence to reach the
inflation-indexed after-tax target.

1. **Mandatory floor and fixed income**
   - Adds CPP/QPP (actuarially adjusted and indexed), OAS (adjusted, indexed,
     plus the 10% age-75 increase), and DB pensions (lifetime plus bridge-to-65,
     scaled by each pension's CPI share).
   - Applies mandatory CRA minimums to RRIF and LIF income using `1 / (90 − age)`
     through age 70 and the fixed table from 71 to 95+.
   - RRSPs and LIRAs remain unconverted until their global conversion ages. There
     is no minimum in the conversion year; the first RRIF/LIF minimum is the
     following year.
   - A LIRA is locked until conversion. The one-time unlock is capped by LIF
     jurisdiction and modelled as a tax-deferred transfer to an unlocked RRSP;
     the remainder becomes a LIF. The unlocked share keeps its own draw and
     ending-balance series, so its income and balance are never attributed to a
     personal RRSP.
   - LIF withdrawals are capped by the jurisdiction's annual maximum. After the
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
   - Once TFSAs are exhausted, the remaining net shortfall is solved by bisection
     (`solveGrossNeededForNet`) across remaining LIF room, RRIF balances, and
     RRSP balances, accounting for marginal tax and OAS clawback together.

### Retirement allocation

An account that enters drawdown may carry one optional
`retirementAllocation`: a moved share, a post-switch annual return, and an
optional display vehicle. From the account's drawdown entry year, the effective
return is
`(1 - share) × annualReturn + share × retirementAllocation.annualReturn`.
The projection keeps `annualReturn`; the switch applies for the whole first
drawdown year (January), never a mid-year date. The share is assumed rebalanced
annually. The account keeps one balance, one series, and one vehicle label; the
model does not track sleeve balances. LIRA and locked DC split halves use the
same blended return in both halves, and the LIF prior-year earnings test uses
the blend. A share of 0 is an explicit no-op; a share of 1 moves the whole
account.

### Household drawdown

A two-person household starts at the first retirement. Each person’s accounts
enter at their own start year; the second person’s accounts keep growing and
receiving contributions until then, and their balances are included in the
household total but are not available for withdrawals. A retirement allocation
follows the same entry year: the later retiree’s accounts keep the accumulation
return until their own drawdown start. The engine computes a return for each
person, applies the explicit pension split, and checks the household after-tax
target against the combined net. Both returns continue through the later plan
end. Per-person tax, net income, CPP/QPP, OAS, and age are reported alongside
the household totals; the two net incomes sum to the household net.

#### Survivor transition

The earlier plan end is the last full year both people are alive. From January 1
of the following year the plan is a survivor plan; the later plan end sets the
household horizon.

- The deceased person’s CPP, OAS, and DB lifetime pension stop. OAS remains an
  individual benefit, so the survivor keeps their own OAS. GIS is recalculated
  as a single-person benefit.
- Registered and TFSA balances roll over tax-free to the survivor, preserving
  account types. Rolled LIRA/LIF accounts keep the deceased person’s LIF
  jurisdiction, unlock settings, and conversion ages. A rolled account keeps
  its retirement allocation blend. Account minimums and maximums continue on
  the original annuitant’s age schedule; income is attributed to the survivor.
- A DB pension pays the survivor `survivorPercent` of the lifetime benefit. The
  bridge stops at 65 or the first death. The survivor pension begins at the
  later of the first death and the deceased person’s pension start age.
- CPP survivor income is `cppSurvivorPercent` of the deceased person’s CPP at
  65, indexed. It begins at the survivor’s CPP start age, or at the first death
  if the survivor is already receiving CPP. It is added to the survivor’s own
  CPP; the combined benefit is not capped.
- Survivor spending is `spendingPercent` of the lifestyle target. Debt
  payments, HBP repayments, and one-off expenses keep their own rules.
- Pension splitting is disabled in survivor years. The deceased person’s return
  is zero and the survivor files the only return.

#### Spousal RRSP attribution

An RRSP may name a `contributor`; absent means the owner. This models the
spousal rule in ITA 146(8.3), not the general attribution regime in ITA
74.1–74.5.

- A withdrawal is attributed to the contributor up to the contributions made in
  the withdrawal year and the two preceding calendar years that have not already
  been attributed. Any excess belongs to the owner.
- The model consumes contributions oldest first. The statute sets the window and
  cap, not a dollar-level ordering; oldest-first is the documented convention and
  preserves each contribution's full three-year window.
- Attribution is applied to minimums and optional withdrawals, before the GIS
  income test and before the household gross-up solve. The attributed amount is
  included on exactly one return; combined income is unchanged.
- Attributed RRIF/LIF income is eligible pension income on the contributor's
  return only when the contributor has reached 65. Pension splitting applies
  after attribution.
- The ledger follows the source account through RRSP → RRIF conversion. It is
  not reset at conversion.
- If the contributor dies first, attribution stops in the survivor years. If the
  annuitant dies first, the rollover preserves the contributor and the ledger;
  with two people the contributor is the survivor, so the income is theirs.
- A standalone RRIF has no contributor field. Mixed personal and spousal
  contributions must be entered as separate accounts.

### DC pensions

A DC pension is an account, not a DB pension. Its legal type is `DC`, and its
drawdown behaviour is selected by the required `conversion` setting.

- **At drawdown start**, the opening balance converts. The conversion age is the
  turned age of the first drawdown year, so the first row is the conversion year
  and follows the existing "no minimum in the conversion year" rule.
- **`conversion: "LIF"`** splits the balance with the global LIRA unlock share,
  capped by `lifJurisdiction` at the DC conversion age. The locked share follows
  the LIRA → LIF rules, including CRA minimums and the jurisdiction's LIF
  maximum. The unlocked share follows the RRSP → RRIF rules at the global RRSP
  conversion age. Both shares retain the DC account's `sourceAccountId` and
  `sourceType`; they do not use the LIRA-specific `unlocked` qualifier, so they
  are never reported as an unlocked LIRA.
- **`conversion: "RRSP"`** treats the balance as an unlocked RRSP available from
  drawdown start, converting to RRIF income at the global RRSP conversion age.
  If drawdown starts after that age, the existing RRSP rule already applies RRIF
  minimums in the first year.
- **Contributions** share one basis for the employee and the employer. Both are
  either monthly dollar amounts or percentages of the account's annual
  `pensionableEarnings`; the cap independently uses either an annual dollar
  limit or a percentage of the same earnings. A percentage cap reduces the
  employer share once the used amount reaches the cap, then resumes in January.
  The employee share continues. A true employer match, salary growth, payroll
  timing, CPP/EI treatment, and contribution-room enforcement are not modelled.
- **Not modelled:** a direct DC-to-RRIF transfer with a zero first-year minimum,
  annuity purchases, contribution room and the pension adjustment, vesting,
  employer match formulas, and per-DC jurisdiction or conversion ages. Those are
  separate decisions, not implied by the DC account.

### Debt-funded target phase

When a plan sets a desired after-tax income and a loan remains outstanding during
drawdown, the target has two phases. The drawdown target for calendar year `Y` is:

`targetNet(Y) = desiredAfterTaxIncome × inflationFactor(Y) + debtPayments(Y) + homePayments(Y) + oneOffExpenses(Y)`

- `debtPayments(Y)` is the sum of the accelerated debt simulation's actual
  `totalPayment` for the months in `Y`. It includes loan minimums, the monthly
  top-up, and lump sums actually applied, and it is nominal.
- `homePayments(Y)` is the HBP cash repayment for the year, described below.
- `oneOffExpenses(Y)` is the sum of the one-off retirement expenses dated in
  `Y`, each indexed from today's dollars with the target.
- The lifestyle target and one-off expenses remain indexed; only the debt add-on
  is nominal. The debt add-on therefore shrinks in real terms as a fixed loan
  payment ages.
- A mid-year payoff carries only the payments made in that calendar year. The
  lower ongoing target starts in January of the following year.
- There is no step when there is no drawdown debt, the debt clears before
  drawdown begins, or the debt payments are zero.
- If debt remains outstanding through plan end, the add-on applies in every
  drawdown year and the lower phase never starts.
- The debt simulation stops at 360 months. If the balance is still outstanding,
  the configured monthly budget is carried forward for the rest of the plan so
  the target does not falsely step down.
- The phase applies only when `desiredAfterTaxIncome` is greater than zero. A
  plan with no lifestyle target leaves the drawdown target at zero; the debt
  panel still reports its own payoff.
- The debt ordering, minimums, top-up, lump sums, and rollover rules are
  unchanged. The phase is a derived target, not a second debt simulation.

`series.targetNet` carries the stepped target to the timeline, charts, summary,
and print. `DrawdownResult.debtPaymentsByYear` exposes the derived payments for
the capacity report and tests.

### One-off retirement expenses

`scenario.oneOffExpenses` is a separate list from `scenario.events`. Each entry
has a calendar date, a non-negative amount in today's dollars, and an optional
label. The date selects the containing drawdown year; the day does not change
the annual target. A March and a December expense in the same year therefore
produce the same annual numbers.

- The indexed amount is added to `targetNet(Y)`, so the existing sequencing and
  tax/clawback solver funds it from LIF, RRIF, RRSP, or TFSA balances without a
  second withdrawal rule.
- A zero amount is ignored. A date before the first drawdown year, after plan
  end, or in a plan with no drawdown phase is retained, warned about, and not
  applied.
- A large expense can push a year over the OAS clawback threshold or create a
  capacity shortfall. The capacity report reports the year, gap, and the one-off
  amount that contributed to the first shortfall.
- The timeline and print grid tag the affected year with the same marker style
  as a shortfall year. The income chart tooltip repeats the year's one-off
  amount; no separate column or chart series is added. Expense labels stay in
  the form and file and are not listed in the results.

HBP cash repayments follow the same target treatment: the designated repayment
is added to the year's target, the repayment is contributed to the chosen RRSP
before growth, and it is not deductible. HBP shortfalls and the age-71 deemed
amounts are added to taxable income rather than to gross cash income, so they
raise tax without creating spendable cash. A transfer from an FHSA is not a
repayment and is never counted against the HBP balance.

The output includes summary rows and chart series keyed by stable column ids.
Opening balances come from the in-memory projection. For a retired drawdown plan
the first modeled year is January of next year and the first age is the age on
that date, so `startAge` advances past `planStartAge`; `planStartAge` remains the
input retirement age. CRA minimums and LIF maximums above 95 use the existing
caps in `tax-config.ts`.

## 4. Home purchases: HBP and FHSA

`src/model/home.ts`, `src/model/home-config.ts`

Home purchases are **user-asserted behaviour, not a compliance engine**. The
user enters the withdrawal, the repayment choice, and any transfer; the model
computes the balances, the HBP repayment schedule, the taxable shortfalls, and
the FHSA deadline. It does not calculate FHSA participation room or RRSP
deduction room, does not check first-time-buyer status, residency, separation,
prior HBP participation, or whether an FHSA withdrawal is qualifying. Those are
assumptions in the plan, not facts the app can know.

### HBP

- A withdrawal from an RRSP is tax-free in the withdrawal year. It reduces the
  RRSP and opens an HBP balance.
- All HBP events form **one balance per person**. A new 15-year schedule starts
  only when the balance is zero at the event date; otherwise the event adds to
  the existing participation. The first event's repayment settings apply to the
  participation, and a later conflicting event is reported as a note.
- The first withdrawal year determines the repayment start year: the second year
  after the withdrawal, except a first withdrawal in 2022–2028, which starts in
  the fifth year after. The schedule runs for 15 years.
- Each year the minimum is `balance / years remaining`. The user chooses
  **minimum**, a nominal **custom** annual amount, or **none**. The shortfall is
  `max(0, minimum − repayment)` and is added to taxable income in that year.
  The balance falls by `repayment + shortfall`, so a non-repayment is included
  in income rather than silently forgiven.
- Repayments are non-deductible RRSP contributions and do not affect the RRSP
  deduction limit. The model adds the designated repayment to the RRSP before
  growth and includes it in the drawdown target when the repayment falls in
  retirement. A transfer from an FHSA is never treated as an HBP repayment.
- After the year the person turns 71, no further RRSP contribution is possible.
  The model spreads the remaining balance over the remaining years of the
  repayment period as taxable income. The account owner's age sets that year.
  Other age-71 choices are not modelled.
  The deemed amount is taxable income but not spendable cash, so the drawdown
  solver withdraws enough to cover the resulting tax and still meet the
  after-tax target.
- The HBP maximum (`$60,000` for withdrawals after 2024-04-16), the 15-year
  period, and the 2022–2028 relief window are data in `home-config.ts`. The app
  shows the maximum as guidance; it does not enforce it.

### FHSA

- A qualifying withdrawal is tax-free, has no repayment, and has no minimum
  holding period. It reduces the FHSA and starts the close/rollover clock.
- The participation period ends on December 31 of the earliest of: the year
  after the first qualifying withdrawal, the 15th year after the first FHSA was
  opened, or the year the person turns 71. The panel shows the earliest trigger
  for each person, using the account owner's age.
- The FHSA is projection-only. The user must schedule an explicit transfer or
  withdrawal before drawdown; a remaining FHSA balance at drawdown is reported
  as an input problem. The model does not automatically roll the account over.
- The app does not model non-qualifying FHSA withdrawals, excess FHSA amounts,
  the 1% monthly tax, or the FHSA deduction.

### Transfers

Direct transfers are atomic moves, not a withdrawal plus a contribution:

- FHSA → RRSP/RRIF: tax-free, uses no RRSP room, restores no FHSA room.
- RRSP → FHSA: tax-free, not deductible, uses FHSA participation room in
  reality, restores no RRSP room. The app does not calculate that room.
- FHSA → FHSA: tax-free.

Only those directions are modelled. A transfer to a TFSA or from a locked-in
plan is reported as an unsupported direction. A direct transfer never creates
taxable income.

## 5. Canadian tax and clawback

`src/model/tax-config.ts` and `src/model/tax.ts`

Tax rules are data, versioned in `TAX_CONFIG_2026` and stamped with the current
rule version (`2026.1`):

- **Federal:** five progressive brackets from 14% to 33%, a Basic Personal Amount
  phasing from `$16,452` to `$14,829` between `$181,440` and `$258,482`, and
  Quebec's 16.5% federal abatement.
- **Federal age credit:** from age 65, the `$9,208` age amount is reduced by 15%
  of net income above `$46,432` and claimed at the 14% lowest federal rate. The
  reduction uses net income after the OAS clawback (line 23600). The credit is
  non-refundable, cannot reduce income tax below zero, and is applied before the
  Quebec abatement. Provincial age credits are not modelled; the 12-province
  phase-out schedule fails the scope test's long-schedule limit.
- **Provincial/territorial:** full bracket and BPA schedules for all 13
  jurisdictions, including Ontario's two-tier surtax and health premium and
  Manitoba's BPA phaseout above `$200,000`.
- **OAS recovery tax:** 15% of net world income above the 2026 threshold
  (`$95,323`), capped at OAS received and deducted when computing income tax. The
  threshold and rate have one home in `OAS_CLAWBACK_2026`.
- **Indexing:** brackets, BPA phaseout, and the OAS threshold scale by
  `(1 + inflation)^years-from-base`.
- **CRA minimums:** `CRA_MINIMUM_TABLE_2026` and its version are data in the same
  tax-config module.
- **GIS:** `GIS_2026` owns the single, couple-both-OAS, and couple-one-OAS
  maximums, income cutoffs, and version. The assumptions stamp shows the GIS
  year and version.

### Household tax foundation

`src/model/household-tax.ts` computes one return per person and a household
total for a supplied set of incomes. Pension splitting is an explicit direction
and a 0–50% share of eligible pension income; the caller supplies the eligible
amount after the age rules. The engine is wired into drawdown for one- and
two-person scenarios, including staggered retirement starts and the survivor
transition. The editor and JSON import accept one or two people. Pension
splitting and survivor percentages are always explicit inputs; the engine never
chooses them.

Drawdown supplies the income for each return after spousal attribution. The
attributed share and the owner share are never both counted: the attributed
amount moves to the contributor's return, the remainder stays with the owner,
and the combined income used by GIS is unchanged for the same gross withdrawal.
Pension splitting is applied after that routing.

#### Guaranteed Income Supplement

`src/model/gis.ts` computes the federal GIS for a single person or a couple. GIS
is non-taxable: it counts toward the after-tax target but not toward taxable
income or the OAS clawback.

- **Single:** the published 2026 maximum and income cutoff, with a linear
  phase-out between them. A survivor is tested as a single person.
- **Couple, both receiving OAS:** the combined maximum is twice the published
  per-person maximum, tested against combined countable income and split
  equally.
- **Couple, one receiving OAS:** the OAS recipient receives the single-scale
  maximum against combined countable income; the other person receives no GIS.
- **Countable income:** current-year taxable income minus OAS. It includes CPP,
  DB, registered withdrawals, and other taxable income; it excludes TFSA
  withdrawals and GIS.
- GIS begins at 65 while OAS is in pay. The model does not use prior-year income;
  current-year income is a planning approximation.
- The published maximum includes the internal top-up; the model uses one linear
  phase-out between the maximum and cutoff. The separate top-up phase, earnings
  exemption, Allowance, and provincial supplements are not modelled.

## 6. Validation and identity

- A scenario stores a household. The engine supports one or two people; the
  editor starts with one and can add a partner. Every account and pension
  carries an `owner` that must reference a stored person. An RRSP may also carry
  a `contributor`; absence means the owner, and an unknown person is a warning.
  Two-person results allow staggered retirement starts and require explicit
  survivor settings.
- Account `type` is a required legal enum; the engine never inspects a name.
- `entersDrawdown()` is the only membership rule: RRSP/RRIF/LIRA/LIF/DC always;
  TFSA only when `retirement` is true; FHSA and Non-Registered never. An FHSA
  must be transferred or withdrawn before drawdown.
- Missing birthdate, invalid calendar dates, unknown references, and impossible
  ages are validation problems, not silent repairs. `planStartAge` is 50–109 and
  `planEndAge` is 55–110; the plan start must be before the plan end. A retiree
  already past `planEndAge` still needs a separate review rather than a silent
  clamp.
- CPP/QPP start ages are 60–70 and OAS start ages are 65–70. A value outside
  the range is a validation problem, including on import, and is never clamped.
- The schema persists inputs only. Results are always recomputed.

## 7. Scope and known simplifications

### Scope test for tax and benefit rules

Tax is not an optional extra: the model works in after-tax dollars, and the
rules in §5 — brackets, the Basic Personal Amount, surtax, health premium, the
Quebec abatement, and the OAS clawback — are in scope because without them the
answer is wrong. The question for every additional tax or benefit rule is
whether it earns its maintenance cost.

A rule is admitted only when all three conditions hold:

1. **Computable from the scenario.** The engine can derive it from inputs the
   app already collects. It does not interrogate a tax return, choose an
   election on the user's behalf, or test eligibility. A user-asserted election
   is an input, not a calculation.
2. **Broad and material.** It applies to a recognized class of retirees, not one
   taxpayer's specific circumstances, and moves after-tax or sustainable income
   enough to change a planning decision: whether the target is met, when the
   plan first runs short, or the sustainable income it reports. A rule that
   changes the displayed tax but never the plan is documented, not modelled.
3. **One rule, one home.** It is one documented rule with one data home —
   normally one table — and boundary tests in the proof suite. A rule that needs
   a long schedule of provincial phase-outs, carry-forwards, or an optimisation
   is out of scope.

An elective rule, such as pension income splitting, enters only as an explicit
scenario input or a documented default. The model never solves for the
tax-minimising choice; that is tax planning, not retirement modelling.

A rule that fails any condition is recorded in the list below, not implemented.
The user-facing scope list must say so; the model never claims completeness it
does not have.

- The editor starts with one person and can add a partner. Two-person results
  are supported, including staggered retirement starts and the survivor
  transition.
- Survivor modelling uses one plan-level spending percentage and one plan-level
  CPP survivor percentage. The CPP combined-benefit cap, DB survivor bridge
  benefits, and plan-specific survivor eligibility rules are not modelled.
- Spousal RRSP attribution is modelled for an RRSP with an explicit contributor,
  using contributions recorded from the projection start. General attribution
  under ITA 74.1–74.5, joint accounts, joint tenancy and survivorship,
  non-registered attribution, the living-apart exception, RRSP deduction room,
  and mixed personal and spousal contributions in one account are not modelled.
  Enter mixed contributions as separate accounts. A standalone RRIF has no
  contributor field.
- Drawdown covers registered retirement accounts, TFSAs, DC pension accounts,
  and DB pensions. Non-Registered accounts and FHSAs are projection-only; capital
  gains, dividends, and interest sequencing are a future modelling feature.
- A retirement allocation is a two-point blend with annual rebalancing. There is
  no glide path, age schedule, sleeve balance, tax lot, ACB, capital-gains tax
  on a rebalance, or asset location. The moved share is not a transfer, so it
  does not affect contribution room or tax.
- A DC pension converts at drawdown start. Locked DC balances use the LIF
  jurisdiction and LIRA unlock percentage; unlocked DC balances follow RRSP
  treatment until the RRSP conversion age. Direct DC-to-RRIF transfers with a
  zero first-year minimum, annuity purchases, contribution room and the pension
  adjustment, vesting, and per-DC conversion settings are not modelled. The
  employer annual cap is applied to monthly-equivalent contributions; a cap that
  lands within a pay period is not prorated per paycheque (#132).
- Mortgage interest compounds monthly. Semi-annual mortgage compounding is not
  modelled (#131); the displayed payoff month is smoothed for non-monthly
  cadences.
- Recurring transfers and recurring expenses are not modelled. Use dated
  transfers and one-off expenses, or the account contribution fields for regular
  saving.
- Home purchases are modelled before drawdown only. The home is not an asset, so
  the portfolio balance falls at purchase; the chart is labelled **Portfolio
  balance** rather than net worth.
- HBP and FHSA eligibility, contribution room, and the statutory caps are user
  assertions. The app does not calculate FHSA participation room, RRSP deduction
  room, or first-time-buyer status.
- Non-qualifying FHSA withdrawals, excess FHSA amounts, the 1% monthly tax, early
  HBP repayments, and per-year custom repayment schedules are not modelled. The
  age-71 HBP rule uses the spread-over-remaining-years option only.
- Ontario Health Premium thresholds are nominal and not inflation-indexed.
- Global RRSP/LIRA conversion ages; no partial conversions or per-account
  maturity dates. Split accounts if different dates are required.
- LIRA unlocking is modelled as a tax-deferred RRSP transfer. Cash unlocking,
  small-balance, hardship, and shortened-life-expectancy routes are not modelled.
- The conversion year is a full calendar year; first-year LIF maximums are not
  prorated for a mid-year conversion.
- LIF maximum schedules and CRA factors use fixed tables; verify against the
  applicable jurisdiction.
- Provincial income supplements, provincial age credits, the pension income
  credit, and provincial low-income reductions are not modelled. The size and
  direction of the omission depend on income and province.
- GIS uses one linear phase-out between the published maximum and income cutoff.
  The separate top-up phase, GIS earnings exemption, Allowance, prior-year income
  test, and provincial supplements are not modelled.

## 8. Verification

The rules above are checked at several levels: hand-calculated specification
tests, generated-input property invariants, and the mathematical proof suite in
`test/proof/`. The proof suite derives expected values from this document rather
than from frozen outputs and is the numeric gate. See [TESTING.md](TESTING.md)
and [`test/proof/README.md`](../test/proof/README.md) for the coverage matrix and
tolerance policy.

## 9. Income capacity and shortfall flags

`src/model/capacity.ts`

The summary's income reality check is derived output over the existing
projection and drawdown. The criterion is the documented target in every
drawdown year: a year is met when
`summary.netIncome + $0.50 >= series.targetNet`. A plan meets the target only
when every drawdown year is met, which is stricter than the first-year card.
When a debt-funded phase applies, `series.targetNet` is the stepped target, so
the same criterion checks the higher debt years and the lower ongoing years.

- **Sustainable income:** the largest constant ongoing lifestyle target, in
  today's dollars, that still meets the stepped criterion. The debt add-on stays
  fixed by the schedule while the solver varies only the lifestyle target.
  Bisection runs on `[0, upper]`, where `upper` is
  `(opening drawdown balances + first-year government and DB income) /
  first-year inflation factor + $1`. That bound is infeasible because no year
  can withdraw more than its opening balance and tax is non-negative. The solve
  stops within `$1` or 60 iterations and reports the floor. The base projection
  is reused because the target does not affect accumulation.
- **Contributions:** every eligible account's active employee contribution is
  scaled by the same factor, preserving the mix: `contributionAmount` for a
  dollar plan and `employeeContributionPercent` for a percentage DC plan. Employer shares
  and the employer cap stay fixed. Bisection runs on the total monthly
  contribution from `current` to `100 × current` with `$1` precision. If the plan
  has no monthly employee contributions, there is no contribution mix to scale,
  so the report says none are entered and points to the editor instead of
  inventing an allocation. If the cap does not meet the criterion, the report
  says scaling current contributions within the modelled cap does not close the
  gap.
- **Return:** one nominal delta is added to every account's `annualReturn` and
  to `retirementAllocation.annualReturn` when present, capped at `+10`
  percentage points and at the schema maximum of 100% for the higher leg.
  Bisection runs on `[0, cap]` with `0.01` percentage-point precision. The same
  delta applies before and after retirement, so the reported change stays
  uniform. If the cap does not meet the criterion, the target is not reachable
  within modelled returns at the current contributions.
- **Shortfalls:** every drawdown year below its target is listed with its age and
  the gap converted to today's dollars by that year's inflation factor. The first
  entry is the first shortfall age. The terminal balance is also reported in
  today's dollars. The timeline, mobile cards, and print grid mark these years;
  the mark is textual as well as coloured, and the print grid adds a legend.
- **LIF exception:** the boundary of the sustainable solve is where the criterion
  first fails. When a LIF maximum caps withdrawals, the terminal balance can
  remain positive at that boundary; the report states that balance rather than
  lowering capacity to a spend-down point that the withdrawal cap makes
  unreachable.
- With no target, the income solve still runs and the contribution and return
  solves are skipped. The debt-funded phase is not added because there is no
  lifestyle target to extend. A plan with no drawdown has no report.

These are derived figures only. The capacity copy describes mechanics and
carries the project's not-advice framing; it names no vehicle, product,
provider, or allocation. The retirement allocation note repeats the user's own
labels and states the modelled blend; it is not advice.
