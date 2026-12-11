import fc from "fast-check";
import { describe, expect, it } from "vitest";

import { buildModel, account, baseScenario } from "../fixtures/scenarios";
import { drawdownAnnualReturn } from "../../src/model/drawdown";
import type { Scenario } from "../../src/schema/scenario";
import { runProperty } from "./property-helpers";

function scenario(
  annualReturn: number,
  startBalance: number,
  share: number,
  movedReturn: number,
  target: number,
): Scenario {
  return baseScenario({
    planStartAge: 65,
    planEndAge: 80,
    desiredAfterTaxIncome: target,
    accounts: [
      account("a_1", "RRSP", {
        startBalance,
        annualReturn,
        retirementAllocation: {
          share,
          annualReturn: movedReturn,
          vehicle: "Bond",
        },
      }),
    ],
  });
}

describe("retirement allocation properties", () => {
  it("keeps the blended return between the two legs", () => {
    runProperty(
      fc.property(
        fc.double({ min: -1, max: 1, noNaN: true }),
        fc.double({ min: -1, max: 1, noNaN: true }),
        fc.double({ min: 0, max: 1, noNaN: true }),
        (annualReturn, movedReturn, share) => {
          const entry = account("a_1", "RRSP", {
            annualReturn,
            retirementAllocation: { share, annualReturn: movedReturn },
          });
          const blended = drawdownAnnualReturn(entry);
          expect(blended).toBeGreaterThanOrEqual(
            Math.min(annualReturn, movedReturn) - 1e-12,
          );
          expect(blended).toBeLessThanOrEqual(
            Math.max(annualReturn, movedReturn) + 1e-12,
          );
        },
      ),
    );
  });

  it("matches an absent allocation at share zero", () => {
    runProperty(
      fc.property(
        fc.double({ min: -0.1, max: 0.15, noNaN: true }),
        fc.integer({ min: 10_000, max: 500_000 }),
        fc.double({ min: -1, max: 1, noNaN: true }),
        fc.integer({ min: 20_000, max: 100_000 }),
        (annualReturn, startBalance, movedReturn, target) => {
          const plain = baseScenario({
            planStartAge: 65,
            planEndAge: 80,
            desiredAfterTaxIncome: target,
            accounts: [
              account("a_1", "RRSP", { startBalance, annualReturn }),
            ],
          });
          const zero = scenario(
            annualReturn,
            startBalance,
            0,
            movedReturn,
            target,
          );
          expect(buildModel(zero).drawdown.rows).toEqual(
            buildModel(plain).drawdown.rows,
          );
        },
      ),
    );
  });

  it("keeps account balances non-negative", () => {
    runProperty(
      fc.property(
        fc.double({ min: -0.1, max: 0.15, noNaN: true }),
        fc.integer({ min: 10_000, max: 500_000 }),
        fc.double({ min: 0, max: 1, noNaN: true }),
        fc.double({ min: -1, max: 1, noNaN: true }),
        fc.integer({ min: 20_000, max: 150_000 }),
        (annualReturn, startBalance, share, movedReturn, target) => {
          const model = buildModel(
            scenario(
              annualReturn,
              startBalance,
              share,
              movedReturn,
              target,
            ),
          );
          for (const row of model.drawdown.rows) {
            const end = row.values["account.a_1.endBalance"];
            expect(typeof end === "number" ? end : 0).toBeGreaterThanOrEqual(
              -0.005,
            );
          }
        },
      ),
    );
  });
});
