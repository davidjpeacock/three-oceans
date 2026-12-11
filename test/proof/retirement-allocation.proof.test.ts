import { describe, it } from "vitest";

import { account, baseScenario, buildModel } from "../fixtures/scenarios";
import { assertProofClose } from "./tolerance";

const CASES = [
  { annualReturn: 0.065, movedReturn: 0.03, share: 0.4 },
  { annualReturn: 0.05, movedReturn: 0.02, share: 0.25 },
  { annualReturn: 0.04, movedReturn: 0.08, share: 0.6 },
  { annualReturn: 0.06, movedReturn: -0.01, share: 0.5 },
] as const;

function value(
  row: { readonly values: Readonly<Record<string, unknown>> } | undefined,
  key: string,
): number {
  if (!row) throw new Error("missing drawdown row");
  return Number(row.values[key]);
}

describe("retirement allocation proof", () => {
  it("derives the first drawdown year from the blended return", () => {
    for (const item of CASES) {
      const start = 100_000;
      const blended =
        item.annualReturn +
        item.share * (item.movedReturn - item.annualReturn);
      const model = buildModel(
        baseScenario({
          planStartAge: 55,
          planEndAge: 56,
          desiredAfterTaxIncome: 0,
          accounts: [
            account("a_1", "RRSP", {
              startBalance: start,
              annualReturn: item.annualReturn,
              retirementAllocation: {
                share: item.share,
                annualReturn: item.movedReturn,
              },
            }),
          ],
        }),
      );

      const row = model.drawdown.rows[0];
      assertProofClose(
        value(row, "account.a_1.startBalance"),
        start,
        "drawdown start balance",
        "identity",
      );
      assertProofClose(
        value(row, "account.a_1.endBalance"),
        start * (1 + blended),
        "blended first-year ending balance",
        "identity",
      );
    }
  });

  it("derives the LIF prior-year earnings cap from the blended return", () => {
    const model = buildModel(
      baseScenario({
        planStartAge: 55,
        planEndAge: 70,
        desiredAfterTaxIncome: 0,
        accounts: [
          account("a_1", "LIF", {
            startBalance: 1_000_000,
            annualReturn: 0.05,
            retirementAllocation: { share: 1, annualReturn: 0.12 },
          }),
        ],
      }),
    );

    const first = model.drawdown.rows[0];
    const second = model.drawdown.rows[1];
    const priorYearEarnings =
      (value(first, "account.a_1.startBalance") -
        value(first, "account.a_1.minDraw")) *
      0.12;
    assertProofClose(
      value(second, "account.a_1.maxDraw"),
      priorYearEarnings,
      "LIF prior-year earnings cap",
      "identity",
    );
  });
});
