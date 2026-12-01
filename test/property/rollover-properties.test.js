import fc from "fast-check";
import { describe, it } from "vitest";

import { createRuntime } from "../harness/load-gas.js";
import { runProperty, sum } from "./property-helpers.js";

function assertClose(actual, expected, label) {
  const tolerance = 1e-6 * Math.max(1, Math.abs(actual), Math.abs(expected));
  if (!Number.isFinite(actual) || Math.abs(actual - expected) > tolerance) {
    throw new Error(`${label}: expected ${expected}, got ${actual}`);
  }
}

describe("rollover property invariants", () => {
  const { to } = createRuntime();

  const account = fc.record({
    name: fc.constantFrom("RRSP A", "TFSA B", "TFSA C", "Brokerage", "LIF D"),
    vehicle: fc.constantFrom("VEQT", "XEQT", "XBAL"),
    startBal: fc.integer({ min: 0, max: 1000000 })
  });

  const accounts = fc.array(account, { minLength: 1, maxLength: 5 });
  const pool = fc.integer({ min: 0, max: 100000 });
  const targetAccount = fc.constantFrom("Proportional", "RRSP A", "TFSA B", "Missing");
  const targetVehicle = fc.constantFrom("Any", "VEQT", "XEQT", "Missing");

  it("allocates the pool only to valid targets and non-negative amounts", () => {
    runProperty(
      fc.property(accounts, pool, targetAccount, targetVehicle, (generatedAccounts, amount, accountTarget, vehicleTarget) => {
        const target = { account: accountTarget, vehicle: vehicleTarget };
        const match = to.evaluateRolloverMatch_(generatedAccounts, accountTarget, vehicleTarget);
        const allocations = to.allocateDebtRollover_(generatedAccounts, amount, target, match);

        if (allocations.length !== generatedAccounts.length) {
          throw new Error("allocation length does not match account count");
        }
        if (allocations.some((value) => value < -1e-9)) {
          throw new Error("negative allocation");
        }

        const total = sum(allocations);
        if (amount === 0 || (match.isTargeted && !match.isValid)) {
          assertClose(total, 0, "empty allocation");
        } else {
          assertClose(total, amount, "allocated pool");
        }

        if (match.isTargeted && match.isValid) {
          allocations.forEach((value, index) => {
            if (!match.matchedIndices.includes(index)) {
              assertClose(value, 0, "unmatched account allocation");
            }
          });
        }

        return true;
      })
    );
  });

  it("matches accounts consistently with evaluateRolloverMatch_", () => {
    runProperty(
      fc.property(accounts, targetAccount, targetVehicle, (generatedAccounts, accountTarget, vehicleTarget) => {
        const match = to.evaluateRolloverMatch_(generatedAccounts, accountTarget, vehicleTarget);
        const hasExplicitAccount =
          accountTarget !== "" && accountTarget.toLowerCase() !== "proportional";
        const hasExplicitVehicle =
          vehicleTarget !== "" && vehicleTarget.toLowerCase() !== "any";

        if (!hasExplicitAccount && !hasExplicitVehicle) {
          return match.isTargeted === false && match.isValid === true;
        }

        if (match.isTargeted !== true) throw new Error("explicit target was not marked targeted");
        if (match.isValid !== (match.matchedIndices.length > 0)) {
          throw new Error("validity does not match matched indices");
        }

        match.matchedIndices.forEach((index) => {
          const entry = generatedAccounts[index];
          if (
            hasExplicitAccount &&
            entry.name.toLowerCase() !== accountTarget.toLowerCase()
          ) {
            throw new Error("matched account does not match target name");
          }
          if (
            hasExplicitVehicle &&
            entry.vehicle.toLowerCase() !== vehicleTarget.toLowerCase()
          ) {
            throw new Error("matched account does not match target vehicle");
          }
        });

        return true;
      })
    );
  });
});
