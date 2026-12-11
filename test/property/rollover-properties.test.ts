import fc from "fast-check";
import { describe, it } from "vitest";

import {
  allocateDebtRollover,
  evaluateRolloverMatch,
} from "../../src/model/debt";
import type { Account } from "../../src/schema/scenario";
import { assertClose, runProperty, sum } from "./property-helpers";

const accountArbitrary = fc
  .array(
    fc.record({
      type: fc.constantFrom("RRSP", "TFSA", "Non-Registered"),
      vehicle: fc.constantFrom("VEQT", "XEQT", "XBAL"),
      startBalance: fc.integer({ min: 0, max: 1000000 }),
    }),
    { minLength: 1, maxLength: 5 },
  )
  .map((entries) =>
    entries.map((entry, index): Account => {
      const base = {
        id: `a_${index + 1}`,
        name: `Account ${index + 1}`,
        vehicle: entry.vehicle,
        startBalance: entry.startBalance,
        contributionAmount: 0,
        contributionFrequency: "Monthly",
        annualReturn: 0.05,
        type: entry.type,
      };
      return (
        entry.type === "TFSA"
          ? { ...base, type: "TFSA" as const, retirement: true }
          : base
      ) as Account;
    }),
  );

const pool = fc.integer({ min: 0, max: 100000 });
const targetAccount = fc.constantFrom("Proportional", "a_1", "a_2", "missing");
const targetVehicle = fc.constantFrom("Any", "VEQT", "XEQT", "missing");

describe("rollover property invariants", () => {
  it("allocates the pool only to valid targets and non-negative amounts", () => {
    runProperty(
      fc.property(
        accountArbitrary,
        pool,
        targetAccount,
        targetVehicle,
        (accounts, amount, accountTarget, vehicleTarget) => {
          const match = evaluateRolloverMatch(
            accounts,
            accountTarget,
            vehicleTarget,
          );
          const allocations = allocateDebtRollover(accounts, amount, match);
          const values = accounts.map(
            (account) => allocations[account.id] ?? 0,
          );

          if (values.some((value) => value < -1e-9)) {
            throw new Error("negative allocation");
          }

          const total = sum(values);
          if (amount === 0 || (match.isTargeted && !match.isValid)) {
            assertClose(total, 0, "empty allocation");
          } else {
            assertClose(total, amount, "allocated pool");
          }

          if (match.isTargeted && match.isValid) {
            accounts.forEach((account) => {
              if (!match.matchedAccountIds.includes(account.id)) {
                assertClose(
                  allocations[account.id] ?? 0,
                  0,
                  "unmatched account allocation",
                );
              }
            });
          }

          return true;
        },
      ),
    );
  });

  it("matches accounts consistently with evaluateRolloverMatch", () => {
    runProperty(
      fc.property(
        accountArbitrary,
        targetAccount,
        targetVehicle,
        (accounts, accountTarget, vehicleTarget) => {
          const match = evaluateRolloverMatch(
            accounts,
            accountTarget,
            vehicleTarget,
          );
          const hasExplicitAccount =
            accountTarget.toLowerCase() !== "proportional";
          const hasExplicitVehicle =
            vehicleTarget.toLowerCase() !== "any";

          if (!hasExplicitAccount && !hasExplicitVehicle) {
            return match.isTargeted === false && match.isValid === true;
          }

          if (match.isTargeted !== true) {
            throw new Error("explicit target was not marked targeted");
          }
          if (match.isValid !== (match.matchedAccountIds.length > 0)) {
            throw new Error("validity does not match matched ids");
          }

          match.matchedAccountIds.forEach((id) => {
            const account = accounts.find((entry) => entry.id === id);
            if (!account) throw new Error("matched id does not exist");
            if (
              hasExplicitAccount &&
              account.id.toLowerCase() !== accountTarget.toLowerCase()
            ) {
              throw new Error("matched account does not match target id");
            }
            if (
              hasExplicitVehicle &&
              (account.vehicle ?? "").toLowerCase() !== vehicleTarget.toLowerCase()
            ) {
              throw new Error("matched account does not match target vehicle");
            }
          });

          return true;
        },
      ),
    );
  });
});
