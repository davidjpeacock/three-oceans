# User Guide

This is the reference for the scenario fields, the plan builder, and the results
view. The form uses the same schema and engine as JSON import, so a field means
the same thing whichever way it enters the app.

The editor starts with one person. An individual plan has one birthdate, one
province, and one set of accounts, debts, pensions, and disability income. A
second person is optional: **Add a partner** in the You section adds a partner
identity, separate CPP/OAS, CPP/QPP disability fields, account, pension, and
provincial-support owners, an explicit pension split, and the survivor settings.
The engine computes separate returns for a two-person plan, including when the
two people retire in different years, and continues the plan for the survivor
after the earlier plan end. Joint accounts, general income attribution, and tax
optimisation are not modelled.

## Language and formatting

The header has an **EN / FR** control. The first visit follows the browser's
preferred language; a choice is remembered in this browser. Switching language
translates the shell, form, validation, results, charts, mobile cards, print
report, the sample gallery, and the **What the model does** dialog. It does not
change the plan, its numbers, or the exported JSON.

French money, percent, month, and timestamp formats come from `Intl` with
`fr-CA`, for example `2 386 632 $`, `4,56 %`, and `févr. 2026`. The document
`lang`, title, and description follow the active language. The generated legal
pages stay in English and say so; the footer repeats that in the active language.
The glossary and translation review rules are in [I18N.md](I18N.md).

## Starting a plan

The app opens on the **Public-sector pension** sample results, so the summary
cards, timeline, and charts are visible immediately. The gallery also includes
an **Already retired** sample with a RRIF, CPP, and OAS already in force, which
starts the drawdown from today's balances. The **First home purchase** sample
combines an FHSA qualifying withdrawal, an RRSP Home Buyers' Plan withdrawal, a
small FHSA rollover, and the 15-year HBP repayment schedule. The **First home
near retirement** sample uses a larger RRSP/TFSA portfolio and an early
retirement, so the HBP repayments overlap the drawdown. The **Workplace DC
pension** sample shows percentage-based employee and employer contributions, a
salary-based employer cap, a locked LIF conversion, and a partial unlock.

Three lower-income or bridge samples fill out the gallery: **Modest-income
renter** shows a small RRSP/TFSA meeting a frugal target, **TFSA-only saver**
retires at 60 with a TFSA-only portfolio, and **Early-retirement bridge** retires
at 58 and bridges to CPP and OAS. **Saver only** holds a taxable index fund and
a TFSA that is not earmarked for retirement, so it never enters drawdown: the
projection length sets the accumulation timeline. The public-sector sample
includes a dated roof expense, and the mortgage sample includes a debt lump sum,
so the current one-off and lump-sum surfaces are visible without adding a field.
**Visa, car, and mortgage** adds a three-debt Snowball path with a small
remaining mortgage; toggling the mortgage payment changes how fast the card and
car clear. **LIRA across a job change**, **Late starter, catch-up saver**, and
**First home near retirement** intentionally fall short; their results show the
gap and what would close it. **Quebec QPP retirement** uses the QPP label and
Quebec tax with a small RRSP/TFSA, QPP, and OAS. **RDSP and disability income**
shows an RDSP with grants and bonds, CPP/QPP disability, and provincial
disability support bridging to retirement at 60. **Couple retiring together**
demonstrates two
separate returns, a DB pension, and an explicit 50% pension split. **Couple
retiring apart** shows the
first retirement starting the household target while the second person keeps
working and contributing. **Staggered growth to income** shows the same timing
rule for retirement allocations: each RRSP moves part of its balance to a
lower-return mix at its own drawdown start. Use **Edit plan** to change either
person.

## One person or a partner

A plan starts as an individual. The You section holds one person, and the
results use one age and the usual household totals. Nothing in the form or
results calls the plan a household.

Choose **Add a partner** at the bottom of You to add a second person. The section
becomes **You & partner**; each person gets a birthdate, LIF jurisdiction, plan
start and end ages, conversion ages, and CPP/OAS. Accounts and pensions gain an
owner selector. Pension splitting is available as an explicit direction and a
0–50% share of eligible pension income; the model does not choose it for you.

The **Survivor** block sets **Survivor spending (%)** and **CPP/QPP survivor
(%)**. The earlier plan end is treated as the first death; the survivor
transition starts January 1 of the next year, and the later plan end sets the
household horizon. Survivor spending applies to the lifestyle target; debt
payments, HBP repayments, and one-off expenses keep their own rules. DB pensions
also carry a per-pension **Survivor benefit (%)**. A deceased person's RDSP ends
rather than rolling to the survivor; their CPP/QPP disability and provincial
disability support also stop, while the survivor's own continue.

Remove an empty partner from the partner card. A partner who owns an account or
pension must have those items reassigned or removed first.

Two-person results add **Your** and **Partner** CPP/QPP, OAS, tax, and after-tax
income columns, plus a partner age. They are desktop columns, available in the
mobile card details, and the partner age also prints; the per-person amounts are
omitted from print in favour of the household totals. After the survivor
transition, the deceased person’s per-person financial columns are zero and the
survivor columns carry the rolled-over income.

The header is the main navigation:

- **Plans** opens the plan menu: **New plan**, **Edit plan**, **Your saved
  plan** when one exists, then the **Sample scenarios** list and **Browse all
  samples**.
- **New plan** is the first item in **Plans**. It starts a blank plan at every
  width.
- **Edit plan** is the second item in **Plans**. On a saved plan it opens the
  editor; on a sample it copies the sample into your plan and opens the editor.
  If the draft has errors, **Edit plan** says **Fix the outstanding fields**.
- **Your saved plan** returns to the saved plan's results. It is hidden while
  the draft has validation errors.
- **Back to results** appears on the sample chooser when there is a current
  sample or saved plan to return to.
- **View results** is the editor's primary action. It sits on the right of the
  sticky plan-form bar, beside **Back to samples**. It is not a header tab.
- **More** appears when the header is compact and holds Download, Import, and
  Print.

When the header is compact it has two rows: the controls, then the brand
tagline tucked under **Three Oceans**. It scrolls out of view as you read down
the results and returns when you scroll up, move focus into it, or open a menu.
It stays sticky on desktop. Section links land below the header.

If a valid saved draft exists, the app opens on that plan's results instead. If
the saved draft has validation errors, it opens in the editor. Browser
back/forward moves between these views; it does not undo individual field edits.

On a phone, a first visit without a saved draft also shows a short **New here?**
note in the hero. It links to **What the model does**, which lists what the model
leaves out and defines the terms used on the results screen. **Dismiss** hides
the note and remembers the choice in this browser; clearing browser storage
brings it back. The sample statement remains visible either way.

Starting a sample or a blank plan replaces the current draft after an in-app
confirmation that offers **Keep my plan**. Download the JSON first if the current
plan matters. The same dialog appears when an import, a discard, or a sample's
payoff strategy would replace the saved draft. **Start from scratch** opens the
existing form at the You section, focuses Birth date, and names the first
missing field in the plan status strip. It is not a separate wizard.

## Scenario identity

| Field | Meaning |
| :--- | :--- |
| **Plan name** | Optional. Shown as the title on the results screen, saved-plan card, Plans menu, and print report. Blank uses the generic **Your retirement plan** or **Your debt payoff plan** title. |
| **Tagline** | Optional. A short line under the title. Blank omits the description instead of repeating the province, retirement age, plan end, and account count shown above the title. |
| **Birth date** | `YYYY-MM-DD`. Required. Drives age turns, drawdown start, and CRA minimums. |
| **Province** | Province/territory of residence; selects tax rules. |
| **LIF jurisdiction** | Jurisdiction for LIF maximums and LIRA unlocking. Can be federal even when residence is provincial. |
| **Plan start age** | Age at which retirement begins. When your age today has reached this value, the plan is already retired: drawdown starts January 1 of next year from today's balances, and no monthly accumulation rows are shown. |
| **Plan end age** | Last age in the drawdown schedule. In a two-person plan the earlier end is treated as the first death and the later end sets the household horizon. |
| **RRSP conversion age** | Age at which RRSPs are treated as RRIF income. |
| **LIRA conversion age** | Age at which LIRAs mature into LIF/RRSP treatment. |
| **LIRA unlock %** | Optional one-time unlock at conversion, capped by jurisdiction. |

With a partner, the birthdate, LIF jurisdiction, plan ages, conversion ages, and
LIRA unlock are repeated for each person. The province is shared across the
household. The CPP/QPP and OAS fields remain in Assumptions and are repeated for
each person.

Invalid dates, missing identity fields, and inconsistent ages are validation
errors, not silent defaults. The plan name and tagline are optional user data:
they are stored in the scenario and do not change with the interface language.
Samples use catalogue text until they are copied into your plan, at which point
the sample name and description become the starting name and tagline.

## Assumptions

| Field | Meaning |
| :--- | :--- |
| **Inflation rate** | Annual CPI assumption used to index tax brackets, benefits, targets, and the OAS clawback threshold. |
| **Projection length** | Length and unit (`Years` or `Months`) for a projection-only plan with no drawdown accounts or DB pensions. It also bounds which dated contributions and withdrawals are applied. A drawdown plan always runs from today to the drawdown start, so the field is not used and the form replaces it with a note once an account or DB pension enters drawdown; the stored value is kept for switching back. An already-retired drawdown plan ignores it. |
| **Desired after-tax income** | Annual ongoing after-tax target in today's dollars. Enter it per month or per year; the scenario stores the amount and unit and the model derives the annual target. The drawdown engine indexes it over time and adds modelled debt payments while a loan remains outstanding during drawdown. Use 0 for no target; the summary then shows the sustainable income instead. |
| **CPP/QPP base at 65** | Benefit at age 65, adjusted for the selected start age. A new plan prefills the 2026 maximum of $18,091.80 a year ($1,507.65 a month). Enter it per year (the default) or per month; the scenario stores the amount and unit and the model derives the annual benefit. The prefill is a reference maximum, not an estimate; most people receive less. When CPP/QPP disability is present, CPP/QPP retirement starts at 65 unless a later start age is selected; an earlier selected start age is warned and treated as 65. |
| **CPP/QPP start age** | Start age used for the actuarial adjustment (60–70 in the form). |
| **CPP/QPP disability benefit** | Optional, per person. Enter a monthly or annual amount and the age it begins (18–64). It is taxable, indexed with the plan inflation rate, and stops at 65; CPP/QPP retirement then starts at 65 unless a later age is selected. Leave the amount blank to omit it. Eligibility and medical adjudication are not modelled. |
| **CPP/QPP disability amount unit** | Per month or per year. Changing the unit converts the entered amount without changing its annual value. |
| **CPP/QPP disability start age** | Age the disability benefit begins, from 18 to 64. It stops in the year you turn 65. |
| **OAS base at 65** | OAS at age 65, adjusted for start age and the age-75 increase. A new plan prefills the 2026 maximum of $9,150.00 a year ($762.50 a month) at 65–74. Enter it per year (the default) or per month; the scenario stores the amount and unit and the model derives the annual benefit. The full amount requires 40 years of residence in Canada. |
| **OAS start age** | OAS start age (65–70 in the form). |

## Accounts

Each account has a stable id, a name, an optional vehicle/ticker, a starting
balance, and an annual return. Accounts that accept regular contributions
(`RRSP`, `DC`, `TFSA`, `FHSA`, `RDSP`, and `Non-Registered`) also have a
contribution amount with a contribution frequency. The contribution amount is the amount of
each scheduled contribution: monthly, semi-monthly, bi-weekly, or weekly. The
model uses the monthly equivalent and shows it in the form. `RRIF`, `LIRA`, and
`LIF` accounts have no regular contribution fields; switching an account to one
of those types clears its contribution amount and frequency. A DC pension
account also has pensionable earnings with a pay frequency, one contribution
basis and contribution frequency for both the employee and employer shares, an
optional employer annual cap, and a conversion target. With a partner, each
account also has an **Owner** selector.
The vehicle is display metadata: it labels the portfolio composition series and
is matched by an explicit debt-rollover target. It has no tax meaning and never
replaces the legal type.

Accounts that enter drawdown also offer a **Retirement allocation**. It records
the share moved at the account's drawdown start, the return after the switch,
and an optional vehicle label for the moved share. The drawdown return is the
share-weighted blend of the account's annual return and the return after the
switch, shown live in the editor. The switch applies from the owner's drawdown
entry year: January of the retirement year, or the first modelled year for an
already-retired plan. Accumulation keeps the account's annual return. The mix
is assumed rebalanced each year; the model tracks one balance, one series, and
one vehicle label, not separate sleeve balances. The share and return fields are
hidden for FHSA, RDSP, Non-Registered, and a TFSA without retirement intent. A zero
share is saved as an explicit no-op.

An RRSP in a two-person plan also has a **Contributor** selector. **Same as
owner** is a personal RRSP. Choosing the other person marks a spousal RRSP:
withdrawals are reported on the contributor's return when the contributor made a
contribution in the withdrawal year or either of the two preceding years, up to
those contributions. Amounts beyond that window cap stay with the owner. The
model records monthly-equivalent contributions, positive dated amounts,
debt-rollover inflows, and HBP repayments from the projection start. Recurring
RRSP contributions stop after December of the year the owner turns the RRSP
conversion age. Recurring contributions to other drawdown account types stop at
the owner's plan start; projection-only accounts contribute for the projection
length. Dated or rollover contributions after that stop are not recorded in the
ledger. HBP repayments continue on their repayment schedule. Split mixed personal
and spousal contributions into two accounts. A standalone RRIF has no contributor
field.

An `RDSP` also has **Starting contribution basis**, **Annual grant**, and
**Annual bond**. The basis is the part of the starting balance that came from
your own after-tax contributions; regular after-tax contributions add to it,
while growth, grants, and bonds do not. Withdrawals are split pro-rata between
taxable and non-taxable amounts using the basis at the start of each year.
Grants and bonds are user-asserted annual amounts spread monthly through
December of the year the owner turns 49; the app does not income-test or match
them. Regular RDSP contributions stop after December of the year the owner
turns 59, and RDSP withdrawals can begin in the year the owner turns 60. The
lifetime grant limit is $70,000 and the bond limit is $20,000; the app warns
when projected deposits exceed them but does not block the plan. RDSP
withdrawals are excluded from the OAS clawback base and GIS income test, while
their taxable share is still taxed. An RDSP does not roll to a survivor at the
first death. Pre-60 holdback and AHA rules, grant/bond recapture, eligibility,
and estate treatment are not modelled.

**Account type is required and is the account's legal identity:**

| Type | Retirement question | Enters drawdown |
| :--- | :--- | :--- |
| `RRSP` | **Contributor** in a two-person plan; retirement by definition | Always |
| `RRIF` | None | Always |
| `LIRA` | None | Always |
| `LIF` | None | Always |
| `DC` | **At retirement, convert to** (`LIF` or `RRSP`); pensionable earnings and pay frequency; one contribution basis and contribution frequency for both shares; optional employer annual cap | Always |
| `TFSA` | **Retirement intent** toggle, default on | Only if intent is on |
| `RDSP` | Starting contribution basis, annual grant, annual bond, and contribution frequency | Always; withdrawals available from the year the owner turns 60 |
| `FHSA` | **First FHSA opened** month, optional | Never; projection-only. Transfer or withdraw before drawdown. |
| `Non-Registered` | Not asked | Never; projection-only |

`RRIF`, `LIRA`, and `LIF` accounts do not accept regular contributions. Their
balances grow from the starting balance, returns, transfers, and dated amounts.
An imported plan that stored contributions on one of these types is migrated
with those contributions dropped.

The type is never inferred from the account name or vehicle. A TFSA marked "not
retirement" contributes to portfolio balance during the pre-retirement
projection but has no drawdown columns. Non-Registered accounts and FHSAs do not
enter drawdown. The FHSA opening month is optional; it is used only to show the
15-year participation deadline. The app does not calculate FHSA contribution
room.

A DC pension accumulates employee and employer contributions at the account's
annual return, net of plan fees. Each side can be entered as a fixed dollar
amount per contribution or as a percentage of the account's **Pensionable
earnings**. Dollar amounts use the account's contribution frequency; the model
converts them to a monthly equivalent. A percentage is a share of annual salary,
spread evenly over the year and independent of the contribution frequency.

Pensionable earnings can be entered per pay period: annual, monthly,
semi-monthly, bi-weekly, or weekly. The scenario stores the amount and pay
frequency; the model derives the annual salary and shows the per-paycheque
contribution preview. The salary is used only for this DC plan's percentage
contributions and cap; it does not enter tax, GIS, or the retirement target,
and it is not indexed.

The **Employer annual cap** is optional and caps the employer share in each
calendar year, either as a dollar amount or as a percentage of the annual salary.
It never caps the employee share, and it resets each January. The cap applies to
the monthly equivalent, so changing the contribution frequency does not change
the annual cap; it is not prorated per paycheque. If you start a plan partway
through a year, enter the cap remaining for that year. At drawdown start the
balance converts:

- **LIF** — the locked share uses your LIF jurisdiction and LIRA unlock
  percentage, then follows LIF minimums and maximums. The unlocked share follows
  RRSP treatment and becomes RRIF income at the RRSP conversion age.
- **RRSP** — the balance is treated as an unlocked RRSP from drawdown start and
  becomes RRIF income at the RRSP conversion age.

The conversion target is required. The app does not infer lock-in, calculate
contribution room or the pension adjustment, model vesting, index the salary or
cap, model a true employer match, or price an annuity purchase. A DC plan already
paying an annuity is entered as a pension income instead.

### Dated contributions and withdrawals

The form labels these as **dated amounts**. They are stored as a calendar date
(`YYYY-MM-DD`) with an amount and an account id. Positive amounts are
contributions; negative amounts are withdrawals. The model applies the amount in
the containing month; the day is stored for reference but does not change the
monthly growth calculation. An amount dated before projection starts or after
the accumulation phase is saved, shown as a warning, and not applied. A positive
amount to an RRSP also enters the spousal attribution ledger; a negative amount
does not reduce it.

### Home purchases and transfers

The **Home purchases & FHSA transfers** section models the behaviour you enter.
It does **not** check eligibility, prior participation, the FHSA lifetime or
annual limits, or RRSP deduction room. The app shows the current statutory
numbers as guidance and assumes you have confirmed the CRA conditions.

| Input | What it does |
| :--- | :--- |
| **HBP purchase** | Choose an RRSP, month, and amount. The withdrawal is tax-free. Repayment starts in year + 2, or year + 5 for a first withdrawal in 2022–2028. |
| **HBP repayment** | **Minimum** pays the remaining balance over the years left; **custom** pays a nominal annual amount; **none** includes the minimum as taxable income. A shortfall above the minimum is also taxable income. Repayments go to the source RRSP unless you choose another RRSP. |
| **FHSA qualifying withdrawal** | Choose an FHSA, month, and amount. It is tax-free with no repayment. The first withdrawal starts the close/rollover clock. |
| **Direct transfer** | FHSA → RRSP/RRIF, RRSP → FHSA, or FHSA → FHSA. These are tax-free. An RRSP → FHSA transfer is not deductible and must fit your own FHSA room; the app does not calculate it. |

All home purchases are modelled before drawdown. The FHSA must therefore be
transferred or withdrawn before retirement starts; if it still has a balance, the
results panel reports it. HBP repayments may continue into drawdown. The home is
not counted as an asset, so the **Portfolio balance** series falls at purchase.

## Debts

| Field | Meaning |
| :--- | :--- |
| **Loans** | Name, balance, loan input, payment frequency, annual rate. |
| **Loan input** | Choose **Payment amount** when you know the scheduled payment, or **Loan term** when you know the amortization. Term mode derives the payment from the balance, rate, term, and frequency; the derived payment is shown but not stored. Switching modes solves for the other value so the plan stays the same, and changing the term unit converts the term (25 years becomes 300 months). A term over 360 months, or a payment that does not cover the interest, is an error. |
| **Payment frequency** | Monthly, semi-monthly, bi-weekly, or weekly. In payment mode the payment amount is the amount of each scheduled payment; in term mode it is derived. The model converts it to a monthly equivalent and shows both. Bi-weekly and weekly months are smoothed; the payoff month is approximate within a month. |
| **Strategy** | `Avalanche` (highest rate first) or `Snowball` (smallest balance first). |
| **Top-up amount and frequency** | Extra amount added to the debt payment pool. Enter the amount per top-up and choose monthly, semi-monthly, bi-weekly, or weekly; the model uses the monthly equivalent. |
| **Keep this payment in the debt payoff pool** | Per-loan checkbox on every loan, checked by default. Checked: the payment stays in the monthly debt pool after payoff and follows the Avalanche/Snowball order. Unchecked: the payment is freed. An active loan always pays its monthly-equivalent minimum. |
| **Rollover enabled** | Send the budget in effect after the final payoff to investments once debts are paid off. The debt-pool choice and rollover are separate. |
| **Rollover target** | `Proportional` / `Any` spreads the pool; an account/vehicle target routes it to the match. An explicit unmatched target allocates nothing. |
| **Debt lump sums** | Calendar-dated amount, optionally targeted at a specific loan. The model applies it in the containing month; a sum before the simulation starts or after the loan is repaid is saved, warned about, and not applied. |

Debt is shown in a separate panel and chart. It is not merged into the portfolio
balance line. When a loan remains outstanding during drawdown, the retirement target
includes that year's actual debt payments, so ordinary lifestyle spending can
stay level until the debt is cleared. The target steps down in January after the
debt-free month; a mid-year payoff carries only the payments made in that year.
If debt remains through plan end, the lower phase does not start. The debt
ordering, monthly-equivalent minimums, top-up, recycling, lump sums, and
rollover rules are unchanged by drawdown. When lump sums are entered, the debt
panel shows the scheduled total, the applied amount, and the amount that never
applies because its date falls outside the simulation.

Recycling is the within-debt rule: while at least one loan remains, a paid-off
payment either stays in the monthly debt pool or leaves it, depending on that
loan's own checkbox. The choices are independent. The payoff month's overage
still cascades; an exemption starts the following month. An active loan always
pays its monthly-equivalent minimum; these choices only change what happens
after the loan is cleared. Rollover is the separate investment rule: once every debt is clear, the
remaining budget (`top-up + recycled monthly-equivalent minimums`) goes to the
rollover target. If every loan is exempt, that is the top-up alone. The
minimums-only comparison
uses the same per-loan setting, so `interestSaved` and `monthsSaved` compare like
with like.

For example, a plan with a Visa balance, a car loan, and a small remaining
mortgage under Snowball clears the mortgage first, then the Visa, then the car. If the
mortgage keeps its payment in the pool, its payment accelerates the other
debts; if it is unchecked, the payment is freed and the Visa and car take
longer. Toggling the mortgage changes the debt-free date as well as the
rollover. Switching to Avalanche moves the mortgage last, which changes the
order the pool follows. The **Visa, car, and mortgage** sample is set up this
way.

The panel's loan table lists each loan's starting balance, rate, scheduled
payment and frequency, monthly equivalent, term when one is entered, payoff
date, and interest paid. The
loan card's **Payoff strategy** switch changes Avalanche/Snowball. Changing it while viewing a sample copies the
sample into your plan and keeps you on the results, leaving the original sample
intact. The debt-only sample is deliberately set up so Avalanche and Snowball
clear its two loans in opposite orders. The remaining-debt and cumulative-interest
charts can switch between a **Total** view and a **By loan** view; Total keeps the
minimums-only baseline, and By loan adds a series for each loan while retaining
the aggregate line. Each chart's data table repeats the per-loan values. When a
plan has only one loan, the strategy and chart-view controls are hidden because
they have nothing to compare.

## Pensions

Defined benefit pensions have a start age, annual benefit, optional bridge
benefit to 65, a `% of CPI` indexing share, and, with a partner, a **Survivor
benefit (%)**. The survivor percentage applies to the lifetime pension; the
bridge stops at 65 or the first death. With a partner, each pension also has an
**Owner** selector. DB income is taxable and appears in the drawdown summary.

A DC pension is not a pension entry; it is an account, because it has a balance
and contributions. Use the `DC` account type for a plan in accumulation. Use a
pension entry only for a DC plan already in payout, where you know the annuity
amount.

## Government benefits

CPP/QPP and OAS use the base amounts and start ages in **Assumptions**. A new
plan prefills the 2026 maximums: $18,091.80 a year ($1,507.65 a month) for
CPP/QPP, and $9,150.00 a year ($762.50 a month) for OAS at 65–74. The sample
gallery uses explicit amounts. The prefill is a published reference maximum,
not an estimate; most people receive less, and the full OAS amount requires 40
years of residence in Canada. Replace the prefilled amounts with your Service
Canada estimate for CPP, your Retraite Québec estimate for QPP, or your Service
Canada estimate for OAS. OAS includes the age-75 increase and the recovery tax.

The optional **CPP/QPP disability** fields in Assumptions hold a monthly or
annual benefit and a start age from 18 to 64. It is taxable, indexed with the
plan inflation rate, and stops at 65. When a CPP/QPP disability benefit is
present, CPP/QPP retirement cannot start before 65: an earlier selected start
age is treated as 65 and shown as a warning, while a later selected age is
kept. Eligibility, medical adjudication, child benefits, and retroactive
payments are not modelled.

GIS is calculated, not entered. It is available from 65 while OAS is in pay, is
non-taxable, and counts toward the after-tax target. The test uses current-year
income before OAS and GIS. CPP/QPP retirement, CPP/QPP disability, DB pension,
and taxable registered withdrawals count; TFSA withdrawals, RDSP withdrawals,
and provincial disability support do not count. Single and couple rates are
modelled, and after the first death the survivor is tested as a single person.
The model uses one linear phase-out between the published maximum and income
cutoff; the separate top-up phase, earnings exemption, Allowance, and
prior-year income test are not modelled. The assumptions stamp shows the GIS
table version.

Provincial or territorial disability support is entered as a separate list.
Each entry has a free-text **Program name**, **Benefit amount**, **Benefit
amount unit**, **Start age**, **End age**, **Indexing share (%)**, and, with a
partner, an **Owner**. The support is non-taxable cash, is included in the OAS
recovery tax base, and is excluded from taxable income and the GIS income test.
Its annual amount is indexed by `inflation × indexing share` over the entered
age range. It is province-neutral and user-asserted; eligibility, income and
asset tests, program formulas, and retroactive payments are not modelled.

## Retirement expenses

The **One-off retirement expenses** section models after-tax spending needs that
happen once during drawdown, such as a roof, a car, a medical or care cost, or
help for family.

| Field | Meaning |
| :--- | :--- |
| **Date** | A calendar date. The expense applies to the drawdown year that contains it; the day does not change the annual result. |
| **Amount** | In today's dollars. It is indexed with the retirement target. |
| **Label** | Optional. Kept with the expense in the form and file; results show the year total rather than each label. |

The amount is added to that year's after-tax target, so the normal withdrawal
sequence and the existing tax and OAS clawback calculations fund it. Other years
are unchanged. A zero amount is ignored; a date outside the drawdown years is
saved, warned about, and not applied. The income reality check includes the
expense and names it when it contributes to the first shortfall. Recurring
spending changes are not modelled here; use the target itself for ongoing
changes.

## Results

The unified timeline switches from monthly pre-retirement detail to annual
drawdown at retirement. Contributions are applied at the start of each
projection month using their monthly equivalent; remaining balances earn each
account's drawdown return, which is the configured annual return or the blended
return when a retirement allocation is set. The retirement section lists each
allocation's moved and remaining shares, its switch year, and the blended
return. When retirement has already begun, the timeline starts with
annual drawdown on January 1 of next year; there are no monthly rows. The
portfolio card reads **Portfolio today**, the horizon starts at the age reached
on that date, and the overview legend marks **Drawdown start**. The hero and
print masthead read **Retired at N · modeled from age M**. The line above the
plan title summarizes the plan: province, retirement age, plan age, and, when
the width allows, the number of accounts and loans. The title is the plan name
when one is set; otherwise it is **Your retirement plan** or **Your debt payoff
plan**. The optional tagline appears under the title. A plan with only debts
and no investment or pension timeline shows the debt panel, a debt-free summary,
and the payoff charts.

- **Summary cards:** debt-free date, projected balance at retirement (or
  **Portfolio today** for an already-retired plan), target vs projected
  first-year after-tax income, and, when the plan ends differ, the **Survivor
  transition** year with the survivor spending percentage. When no after-tax
  target is set, **Sustainable income** replaces the first-year income card and
  names the plan end age. The first-year target includes debt payments when a
  loan is still outstanding.
- **Government benefits:** CPP/QPP, OAS, CPP/QPP disability, and provincial
  disability support appear in the timeline, government totals, income chart,
  and export. GIS is omitted when it is zero. RDSP withdrawals and end balances
  have their own series and account columns, and the income chart includes an
  RDSP series.
- **Income reality check:** in the Overview section, below the portfolio balance chart,
  the plan reports the maximum constant ongoing after-tax income it can sustain
  through plan end, in today's dollars. When a target is set, it states whether
  every drawdown year meets its target, including the higher debt years; when it
  does not, it names the first shortfall age and the ending balance. A note names
  the last debt-phase year and the ongoing target that follows. **What would it
  take?** expands to the extra monthly contributions, the uniform return delta,
  and the income gap, each labelled as an assumption-driven calculation. With no
  target, the block still reports capacity and invites a target; a plan with no
  drawdown shows nothing here.
- **Mobile cover:** the first view leads with the portfolio at retirement and the
  debt-free date, or with the payoff date and starting debt for a debt-only plan.
  A sample is labelled **Sample plan — synthetic figures, not your plan** on
  screen and in the print masthead.
- **Overview chart:** portfolio balance over age with retirement, debt-free, and
  plan-end markers. The home is not counted as an asset. Its data table labels
  each row by period: month and year before retirement, the year in the
  drawdown.
- **Detail charts:** portfolio composition; income by source with the stepped
  target line and a debt-free marker, separating an unlocked LIRA share from the
  RRSP series and including an RDSP series; gross/tax/net; debt remaining vs the
  minimums-only baseline;
  cumulative interest. Each composition series is labelled with the account
  name, the legal type when the name does not already state it, and the vehicle
  when one is set (for example, `Personal RRSP · VEQT`); accounts stay distinct
  by id, never by label. The
  overview and income charts span the full results width; the tax and
  composition charts sit side by side beneath them, and stack on narrow screens.
- **Home purchase panel:** the HBP withdrawal, repayment start, mode, source and
  repayment accounts, the annual required/repayment/shortfall/balance schedule,
  and the ending HBP balance. It also lists FHSA qualifying withdrawals, the
  participation deadline, the remaining FHSA balance, and every modelled
  transfer with its treatment. Notes repeat that eligibility, prior
  participation, and contribution room are not checked. On mobile the panel uses
  one card per HBP repayment year and cards for the FHSA withdrawals and
  transfers; the cards expand to show every remaining table field. The
  participation facts report the retirement years the HBP repayments overlap
  (“Drawdown overlap”), and those cards and table rows carry a **During
  drawdown** tag. The tables are the desktop and printed view.
- **Debt panel:** separate axis and baseline comparison. The loan table reports
  each loan's payoff date and interest, and its **Payoff strategy** switch changes
  Avalanche/Snowball. Changing it on a sample copies that sample into your plan.
  The charts switch between Total and By loan, and the chart data tables include
  the per-loan values.
- **Assumptions stamp:** province, tax year, tax rule version, CRA table
  version, OAS threshold year, engine version, and schema version.

Drawdown years whose after-tax income falls below the indexed target are
highlighted and carry a text marker, so the flag does not depend on colour. The
timeline cards repeat the shortfall amount, and the printed grid adds a legend
for its marker.

The timeline tables scroll inside their own pane when a plan has more columns
than the pane can show: the header and first column stay visible so the period
and columns remain in context. The frozen period or year column is its own
header group, so its vertical rule runs the full height of the header; the age
columns sit with the portfolio and income values under the summary header.
Account columns sit under a group header that names the account, separated by a
vertical rule, and each column header names only its field; the full
account-and-field name remains available to screen readers and in print. The
home purchase panel does not use tables on mobile; its HBP schedule, FHSA
withdrawals, and transfers become cards, while the desktop and printed views
keep the tables.
The mobile cards expand for the remaining detail, and the “During drawdown”
tags make the HBP/drawdown overlap visible. Each chart has an **Expand** control
(and a desktop chart click) that opens a larger chart dialog. Close it with the
close button, Escape, or by clicking outside; desktop users can click the chart
again. On mobile the dialog fills the screen and shows a rotate hint in portrait;
where supported, the Fullscreen button also tries to lock landscape. The chart
data table remains in the original card.

### Print report

**Print report** in the results header opens the browser print dialog. The
browser chooses the destination: a printer, or a virtual "Save as PDF" /
"Print to file" option where the browser offers one. Three Oceans does not
generate a report file itself; JSON remains the durable save. The browser may add
its own date, page title/URL, and page number outside the report; turn off
**Headers and footers** in the print dialog if you want only the Three Oceans
report.

The printed report includes the report masthead, summary cards, the overview
chart, the income reality check with its expanded **What would it take?**
detail, assumptions stamp, the detail charts, the print-grid tables, the debt
panel, the footer legal line, the disclaimer, and the source URL. Shortfall years keep their
text marker, one-off expense years carry the ‡ marker, and the print grid adds
the matching legend. Screen navigation, expand
controls, and the chart data-table disclosures are omitted; the print grid
replaces the screen tables and mobile cards. The home purchase panel prints its
tables and omits its mobile cards. The results arrangement carries into
print: the overview and income charts use the full report width, while the tax,
composition, and debt charts are two-up to save paper. The full-width charts are
sized for the paper rather than the device, so printing from a phone still fills
the report card. The overview and income charts use shorter paper-only heights,
and the tax, composition, and debt charts use a compact paper-only height, so
the retirement detail charts share one page where the paper allows. Chart cards,
summary cards, the debt metrics, and the assumptions stamp stay on one page
where possible; long tables repeat their headers and may continue onto the next
page. A continued bordered surface, such as the loan table card, keeps its
surround on every page fragment. The footer is compact in print and keeps the
disclaimer, version line, and source URL. The print columns keep totals and drop
component columns so the grid fits Letter and A4; the drawdown grid starts with
the calendar year and age, and the pre-retirement grid starts with the period
and age. The print grid carries the only Timeline heading; the screen section
heading is omitted. The debt metric cards fill their row on narrow paper, and
printed text stays at roughly 7pt or larger.

### Mobile and print

On a phone, the results hero opens with the plan-at-a-glance cover above the
**Make it yours** and **Start from scratch** actions, so the model's numbers
appear before the explanation. The same two actions appear on desktop below the
plan description. The header keeps its two rows and hides while scrolling down;
it returns on scroll up or when focused. The results and plan-form section menus
scroll with the page, pin beneath the header, and return to their place under
the opening section when you scroll back to the top. The editor's section bar
keeps the section links on the left and **Back to samples** and **View results**
on the right; on a phone the back label shortens to **Samples** so the section
links keep their room. The bar stays available while the header is hidden. On
saved-plan results, **Edit plan** is in the **Plans** menu at every width.
Desktop shows
the full column set; mobile shows a card per period with period, age, portfolio balance,
after-tax income, and other primary columns. Each mobile card has **View accounts
and debts**, which opens that period's account balances and flows, government and
DB pension income, gross, tax, net income, and debt balances, payments,
principal, and interest. The detail is collapsed by default and rendered only
while open. Print
uses the print column priority (totals kept, component columns dropped) and
includes the assumptions stamp, charts, tables, disclaimer, and page-break
rules.

### Keyboard and accessibility

- The first Tab reaches **Skip to plan summary**, which moves focus to the
  summary instead of only scrolling.
- The **Plans** menu opens with Enter or Space, closes with Escape, and returns
  focus to the menu button.
- On a phone, **More** opens the secondary actions with Enter or Space and closes
  with Escape. Moving focus into the header reveals it if it was hidden.
- **View accounts and debts** on a timeline card is a disclosure button. It
  reports its expanded state and controls the detail region below the card.
- **Expand** opens the chart dialog; Escape, the close button, or a backdrop
  click closes it and restores focus to the chart card.
- The validation summary receives focus after a blocked **View results** action
  from the section bar. Tab to an error link and press Enter to move to the
  field that needs attention.
- **View results** is the section bar's submit action. It validates the plan and
  opens the results view.
- The footer **License**, **Notice**, **Third-party notices**, and **Source code**
  links are keyboard reachable.
- Required fields are announced, and each field points assistive technology at
  its hint and error text. The visual charts are hidden from assistive
  technology; each chart's data table is the accessible alternative.

## Glossary

- **RRSP / RRIF:** A registered retirement savings plan, and the registered retirement income fund it can become. RRIF withdrawals have an annual CRA minimum.
- **Spousal RRSP / contributor:** An RRSP whose contributor is the other partner. Withdrawals are reported on the contributor's return when the contributor contributed in the withdrawal year or either of the two preceding years, up to those contributions; the rest stays with the owner. Choose **Same as owner** for a personal RRSP and split mixed contributions into two accounts.
- **LIRA / LIF:** A locked-in retirement account, and the life income fund it can become. LIF withdrawals have annual minimums and jurisdiction-specific maximums; the share unlocked at conversion follows RRSP treatment.
- **DC pension:** A defined-contribution pension. Employee and employer contributions accumulate, then convert to a LIF or an unlocked RRSP path at drawdown start.
- **DB pension:** A defined-benefit pension that pays a set annual benefit, with an optional bridge to 65 and CPI indexing.
- **TFSA:** A tax-free savings account. Contributions and withdrawals are not taxable income; the retirement-intent flag controls whether it enters drawdown.
- **FHSA:** A first-home savings account. A qualifying withdrawal is tax-free; the account is projection-only and must be transferred or withdrawn before drawdown.
- **Non-Registered:** A taxable account. It is projected before retirement but is not part of drawdown, and its capital gains, dividends, and interest are not taxed.
- **RDSP:** A Registered Disability Savings Plan. After-tax contributions stop after the year you turn 59, and withdrawals begin at 60 with the LDAP minimum and conservative maximum. Grants and bonds are user-asserted and are added through age 49. Withdrawals are split pro-rata between taxable and non-taxable amounts using the tracked contribution basis, are excluded from the OAS clawback base and GIS income test, and the account does not roll to a survivor.
- **CPP/QPP disability:** An optional taxable benefit from a personal start age through 64, indexed with the plan, included in tax, OAS recovery, and GIS income. When present, CPP/QPP retirement starts at 65 unless a later start age is selected.
- **Provincial disability support:** User-asserted, province-neutral non-taxable disability income over a start-to-end age range, with optional indexing. It counts toward net income and the OAS recovery base, is excluded from taxable income and GIS income, and does not test eligibility, income, or assets.
- **HBP:** The Home Buyers' Plan. An RRSP withdrawal for a first home, repaid over 15 years; a missed repayment becomes taxable income. After 71, the remaining balance is taxable income but not spendable cash; the drawdown covers the resulting tax.
- **Qualifying withdrawal:** An FHSA withdrawal that meets the home-purchase conditions. The app treats the entered withdrawal as qualifying; it does not test eligibility.
- **Repayment and taxable shortfall:** The HBP repayment, and the part of the required minimum that is not repaid and is added to taxable income.
- **Drawdown:** The retirement years when the plan spends portfolio and pension income.
- **Projection:** The pre-retirement growth path before drawdown begins.
- **After-tax target:** The annual spending target after income tax, indexed to inflation. It is checked against projected after-tax income in every drawdown year, with debt payments and one-off expenses added while they apply.
- **Sustainable income:** The largest constant ongoing after-tax target, in today's dollars, that the plan can sustain through plan end.
- **Shortfall:** A drawdown year whose projected after-tax income is below the target. The report lists the year, age, and gap in today's dollars.
- **One-off expense:** A dated retirement cost entered in today's dollars. It is indexed into the target for the drawdown year that contains it and is not an ongoing expense.
- **CPP / QPP:** Canada Pension Plan or Quebec Pension Plan income. The entered base at 65 is adjusted for the selected start age and indexed.
- **OAS:** Old Age Security. The entered base at 65 is adjusted for the selected start age, indexed, increased at age 75, and reduced by the recovery tax.
- **GIS:** The non-taxable Guaranteed Income Supplement for low-income OAS recipients. Modelled at single, couple-both-OAS, and couple-one-OAS rates using current-year income before OAS and GIS; TFSA withdrawals, RDSP withdrawals, and provincial disability support do not count, while CPP/QPP disability does. The model uses one linear phase-out between the published maximum and cutoff; the separate top-up phase, earnings exemption, Allowance, and prior-year income test are not modelled.
- **OAS clawback:** The OAS recovery tax: 15% of income above the indexed annual threshold, capped at OAS received.
- **Age credit:** A federal non-refundable credit for people 65 and older. The age amount is reduced by 15% of net income above the 2026 threshold and claimed at the lowest federal rate. Provincial age credits are not modelled.
- **Portfolio balance:** The projected investment balance shown in the overview chart. Debt and the home are tracked separately and are not subtracted from it.
- **Debt strategy:** Avalanche pays the highest rate first; snowball pays the smallest balance first. A top-up at the chosen cadence adds to the monthly-equivalent minimum payments. A loan's payment amount is per scheduled payment; the model converts it to a monthly equivalent.
- **Lump sum, paid-off payments, and rollover:** A lump sum is a dated extra debt payment. A paid-off loan's payment can go to the remaining loans or leave the monthly total; rollover sends what remains to investments once every debt is paid.
- **Today's dollars and indexing:** Indexed amounts are adjusted by the inflation assumption so they can be compared with today's spending; projected balances and table figures stay nominal. Indexing applies to tax brackets, benefits, the target, and the OAS threshold.
- **Nominal return:** The annual investment return before inflation. The model compounds it monthly and indexes targets and benefits separately.

## Saving and sharing

- **JSON is canonical.** The file stores the scenario inputs plus the engine and
  schema versions that wrote it; results are recomputed. The engine version
  identifies the code that produced the file for support. It is re-importable,
  but a file written by a newer release may not open in an older one. A saved
  plan can contain personal financial information, so share it carefully.
- **Print** is a report, not a portable save format.
- **Local autosave** is a convenience cache, not a backup. The status strip shows
  when the draft was last autosaved and when it was last saved to a file.
- **Import errors** distinguish malformed JSON, an unsupported schema version,
  and field validation problems. A failed import does not change the current
  plan.
- URL-encoded scenarios are not supported; financial data does not belong in
  browser history or an email thread by accident.

A JSON download is the durable save. Clearing site data, private browsing, or a
profile reset can remove the autosave without warning. The browser may offer a
best-effort warning when leaving with an unsaved draft, but mobile browsers often
suppress that prompt.

## Validation

Errors appear beside the field. Warnings appear in a summary panel; examples
include an unmatched rollover target, a LIRA unlock above the jurisdiction cap,
inconsistent plan ages, a CPP/QPP retirement start below 65 while CPP/QPP
disability is present, or projected RDSP grants or bonds above their lifetime
limits. Fix errors before relying on the results. Every editable field can be
reached from the error or warning summary, including on a phone.

See [METHODOLOGY.md](METHODOLOGY.md) for the financial rules and
[TESTING.md](TESTING.md) for how the engine is verified.

## Legal footer

Every view ends with one shared footer:

- a short educational disclaimer with a link to the full disclaimer page;
- **What the model does** in the header on desktop and inside **More** on mobile,
  plus the same action in the footer, which opens the in-app scope and glossary
  as a dialog over the current view;
- **License**, **Notice**, and **Third-party notices** links;
- a **Source code** link to the project's GitHub repository;
- the app version, engine version, copyright, and `GPL-3.0-only`.

The **What the model does** dialog summarizes `METHODOLOGY.md` section 7 and the
glossary in this guide, and follows the active language like the rest of the app.
It opens over the current view, closes with the close control, Escape, or a
backdrop click, and returns focus to the control that opened it. The dialog is
screen-only; the print report keeps the footer disclaimer but not the scope text.
The license, notice, disclaimer, and third-party notice pages are generated from
the canonical files at the repository root. The build also
copies `LICENSE`, `NOTICE`, `DISCLAIMER.md`, `THIRD_PARTY_NOTICES.md`, and the
Mulish OFL into the served artifact, so the legal text is available without
JavaScript and can be downloaded exactly as it exists in the repository.
