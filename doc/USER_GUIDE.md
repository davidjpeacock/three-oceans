# User Guide

Three Oceans uses a **single-source-of-truth** design: you only ever edit the
**`Setup`** tab. Tabs for active modules are generated and formatted
automatically whenever you edit `Setup` or run **Three Oceans → Rebuild All
Sheets & Charts**. Tabs for modules with no data are omitted, so a debt-only
plan shows only `Setup`, `Debt Payoff`, and `Debt Charts`.

---

## 1. The `Setup` Tab Layout

The `Setup` tab is organized into four side-by-side column blocks separated by narrow spacer columns (`F`, `J`, and `O`):

| Columns | Section | Purpose |
| :--- | :--- | :--- |
| **`A:E`** | **Investment Accounts** | Your retirement and non-registered investment accounts |
| **`G:I`** | **Projection, Lump Sums & Drawdown Settings** | Accumulation horizon, account lump sums, and Canadian retirement/tax parameters |
| **`K:N`** | **Debts & Debt Settings** | Active loans, Avalanche/Snowball strategy, rollover rules, and debt lump sums |
| **`P:T`** | **Defined Benefit Pensions** | Optional workplace DB pensions and pre-65 bridge benefits |

> **Visual Convention:** Across every table on `Setup`, **pale yellow bold cells** indicate labels or primary row keys, **white cells** hold your editable values, and **light red cells** flag configuration mismatches.

---

## 2. Investment Accounts (`Cols A:E`)

Add as many rows as needed starting at Row 2:

- **Account Name (`Col A`):** Include the account type keyword (`RRSP`, `RRIF`, `LIRA`, `LIF`, or `TFSA`) anywhere in the name or vehicle so the Drawdown engine applies the proper tax and minimum/maximum rules (e.g., `Personal RRSP`, `Locked-In LIRA`, `Spousal RRSP`, `Personal TFSA`).
- **Vehicle / Ticker (`Col B`):** Optional label or ETF ticker (e.g., `VEQT`, `XBAL`). Used for display and optional rollover matching.
- **Starting Balance (`Col C`):** Current market value in CAD.
- **Monthly Contribution (`Col D`):** Ongoing monthly contribution in CAD (`$0` if inactive).
- **Annual Return (`Col E`):** Expected nominal annual return (enter `7%` or `0.07`).

> **Drawdown scope:** Only `RRSP`/`RRIF`, `LIRA`/`LIF`, `TFSA`, and DB pensions enter the Drawdown schedule. Accounts without one of those retirement keywords remain in Projection only; non-registered drawdown is a future feature.

---

## 3. Center Column: Projection, Lump Sums & Drawdown (`Cols G:I`)

### A. Projection Settings (`G1:H3`)
- **Projection Length (`H2`):** Number of years or months to project forward (1–720). *Note: If your retirement start age is further away than this length, the Projection engine automatically extends up to January 1 of your retirement start year so Drawdown has exact starting balances.*
- **Projection Unit (`H3`):** Dropdown (`Years` or `Months`).

### B. Lump Sum Contributions / Withdrawals (`Cols G:I`, Dynamic Rows)
Schedule one-time inflows or outflows for specific investment accounts. Adding an entry automatically appends a new blank row underneath and shifts Drawdown Settings down cleanly:
- **Lump Sum Date (`Col G`):** Date formatted as `yyyy-mm` (e.g., `2028-06`).
- **Amount (`Col H`):** Positive for a contribution (`$15,000`), negative for a pre-retirement withdrawal (`-$10,000`).
- **Account Name (`Col I`):** Dropdown populated from your Investment Accounts in `Col A`.

### C. Drawdown Settings (`Cols G:H`, Dynamic Rows)
- **Province / Territory (`H`):** 2-letter Canadian jurisdiction code (`AB` through `YT`) used for provincial income tax, Ontario surtax/health premium, Manitoba BPA phaseout, and Quebec federal tax abatement.
- **LIF Jurisdiction (`H`):** Dropdown (`Same as Residence`, `FED`, or a supported provincial LIF jurisdiction: `AB`, `BC`, `MB`, `NB`, `NL`, `NS`, `ON`, `QC`, `SK`) governing maximum annual LIF withdrawal percentages.
- **Birth Date (`H`):** Used to determine exact calendar years and January 1 ages.
- **Start Age (Jan 1) / End Age (Jan 1):** Retirement drawdown window (e.g., `65` to `95`).
- **First-Year Zero Min? (`H`):** If `Yes`, sets mandatory CRA RRIF/LIF minimum withdrawals to `0%` in the first drawdown year (reflecting conversion to a RRIF/LIF in the year you turn your start age, where minimums begin the following year).
- **Desired After-Tax (`H`):** Target annual spendable income **expressed in today's dollars**; automatically indexed by your inflation rate each year.
- **CPP @ 65 ($) / CPP Start Age:** Estimated annual CPP (or QPP in Quebec) at age 65 in today's dollars, plus your chosen start age (`60`–`70`). Early/late actuarial adjustments (`-0.6%/mo` before 65, `+0.7%/mo` after 65) are applied automatically.
- **OAS @ 65 ($) / OAS Start Age:** Estimated annual OAS at age 65 in today's dollars, plus start age (`65`–`70`, `+0.6%/mo` deferral bonus). Automatically includes the 10% OAS increase at age 75.
- **Inflation % (`H`):** Annual inflation rate used to index your target after-tax income, tax brackets, OAS clawback threshold, and benefits.

---

## 4. Debts & Debt Settings (`Cols K:N`)

### A. Debts Table (`K1:N...`)
List each active debt starting at Row 2:
- **Debt Name (`Col K`):** Label for the loan (e.g., `Credit Card`, `Line of Credit`, `Auto Loan`).
- **Current Balance (`Col L`):** Current principal balance (`$0` rows are ignored).
- **Minimum Payment (`Col M`):** Required monthly minimum payment.
- **Annual Interest % (`Col N`):** Annual interest rate (APR).

### B. Debt Settings (`Cols K:L`, Dynamic Rows)
- **Payoff Strategy:** `Avalanche` (targets highest interest rate first) or `Snowball` (targets lowest balance first).
- **Monthly Top-Up:** Extra monthly cash above total minimums applied to the active target debt.
- **Rollover to Investments:** `On` or `Off`. When `On`, once all debts reach `$0`, the entire freed monthly debt budget (`Total Minimums + Monthly Top-Up`) automatically flows into your investment accounts on the `Projection` tab.
- **Rollover Account:** `Proportional` (default) or a specific account name from `Col A`.
- **Rollover Vehicle:** `Any` (default) or a specific ticker/vehicle from `Col B`.

### C. Debt Lump Sum Schedule (`Cols K:M`, Dynamic Rows)
Schedule one-time extra debt payments:
- **Lump Sum Date (`Col K`):** `yyyy-mm` date.
- **Lump Sum ($) (`Col L`):** Extra dollar amount applied that month.
- **Target Debt (`Col M`):** Dropdown (`Active Strategy` to follow Avalanche/Snowball order, or a specific debt name from `Col K`).

---

## 5. Defined Benefit Pensions (`Cols P:T`)

Leave blank if not applicable, or enter one or more workplace pensions starting at Row 2:
- **Pension Name (`Col P`):** Plan identifier.
- **Start Age (`Col Q`):** Age pension payments begin (`50`–`85`).
- **Annual Benefit ($) (`Col R`):** Lifetime annual pension in today's dollars.
- **Bridge to 65 ($) (`Col S`):** Optional early-retirement bridge benefit paid only while `Age < 65`.
- **Indexing (% of CPI) (`Col T`):** `100%` for full CPI indexing, `0%` for flat/unindexed pensions, or partial indexing (e.g., `50%`).

---

## 6. Generated Output Tabs

Generated tabs are rebuilt automatically; edit only `Setup`. Tabs are created only when their module has data:

- **Debt tabs** appear when there is at least one active debt.
- **Projection tabs** appear when there is at least one investment account.
- **Drawdown tabs** appear when there is at least one retirement account or DB pension.

Clearing the relevant `Setup` rows removes the associated generated tabs. If you delete rows structurally, run **Three Oceans → Rebuild All Sheets & Charts** to refresh the tab set. `Setup` is always present, so a debt-only plan shows only `Setup`, `Debt Payoff`, and `Debt Charts`.

- **`Projection` & `Projection Charts`:** Month-by-month balances, net cash flows (contributions + lump sums + debt rollovers), and investment growth per account and in total, paired with a trajectory area chart and a stacked contributions-vs.-growth column chart.
- **`Drawdown` & `Drawdown Charts`:** Year-by-year retirement schedule showing CPP/QPP, OAS, DB pensions, CRA minimums, LIF maximums, extra pre-clawback draws, tax-free TFSA draws, overflow draws, estimated provincial/federal tax (including OAS clawback), net after-tax income vs. target, and three stacked/combo charts.
- **`Debt Payoff` & `Debt Charts`:** Summary banner (debt-free date, total interest, interest and months saved vs. minimums only), per-loan monthly amortization columns, minimums-only baseline comparison, payoff trajectory chart, and principal-vs.-interest breakdown chart.
