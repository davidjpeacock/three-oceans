import type { Account } from "../../../src/schema/scenario";

export type ReferenceMatch = {
  readonly isTargeted: boolean;
  readonly isValid: boolean;
  readonly matchedAccountIds: readonly string[];
  readonly displayDesc: string;
  readonly mismatchDesc: string;
};

/**
 * Independent expression of the documented rollover target rule. It does not
 * call `evaluateRolloverMatch`.
 */
export function referenceEvaluateRolloverMatch(
  accounts: readonly Account[],
  accountTarget: string,
  vehicleTarget: string,
): ReferenceMatch {
  const account = String(accountTarget || "").trim();
  const vehicle = String(vehicleTarget || "").trim();
  const explicitAccount =
    account !== "" && account.toLowerCase() !== "proportional";
  const explicitVehicle =
    vehicle !== "" && vehicle.toLowerCase() !== "any";

  if (!explicitAccount && !explicitVehicle) {
    return {
      isTargeted: false,
      isValid: true,
      matchedAccountIds: [],
      displayDesc: "Proportional",
      mismatchDesc: "",
    };
  }

  const matched = accounts
    .filter((entry) => {
      const accountOk =
        !explicitAccount ||
        entry.id.trim().toLowerCase() === account.toLowerCase();
      const vehicleOk =
        !explicitVehicle ||
        (entry.vehicle ?? "").trim().toLowerCase() === vehicle.toLowerCase();
      return accountOk && vehicleOk;
    })
    .map((entry) => entry.id);

  const parts: string[] = [];
  if (explicitAccount) parts.push(account);
  if (explicitVehicle) parts.push(vehicle);
  const description = parts.join(" / ");

  return {
    isTargeted: true,
    isValid: matched.length > 0,
    matchedAccountIds: matched,
    displayDesc: description,
    mismatchDesc: matched.length === 0 ? description : "",
  };
}

/**
 * Independent expression of the documented allocation rule. It does not call
 * `allocateDebtRollover`.
 */
export function referenceAllocateDebtRollover(
  accounts: readonly Account[],
  pool: number,
  match: ReferenceMatch,
): Record<string, number> {
  const allocations: Record<string, number> = {};
  if (!(pool > 0) || accounts.length === 0) return allocations;

  if (match.isTargeted) {
    if (!match.isValid) return allocations;
    const matched = accounts.filter((entry) =>
      match.matchedAccountIds.includes(entry.id),
    );
    const totalBalance = matched.reduce(
      (sum, entry) => sum + Math.max(0, entry.startBalance),
      0,
    );
    if (totalBalance > 0) {
      matched.forEach((entry) => {
        allocations[entry.id] =
          pool * (Math.max(0, entry.startBalance) / totalBalance);
      });
    } else {
      const even = pool / matched.length;
      matched.forEach((entry) => {
        allocations[entry.id] = even;
      });
    }
    return allocations;
  }

  const tfsaMonthlyCap = 7000 / 12;
  const tfsas = accounts.filter((entry) => entry.type === "TFSA");
  let remaining = pool;

  if (tfsas.length > 0) {
    if (accounts.length === tfsas.length) {
      const even = remaining / tfsas.length;
      tfsas.forEach((entry) => {
        allocations[entry.id] = even;
      });
      return allocations;
    }

    const cap = tfsaMonthlyCap / tfsas.length;
    tfsas.forEach((entry) => {
      const amount = Math.min(remaining, cap);
      allocations[entry.id] = amount;
      remaining -= amount;
    });
  }

  if (remaining > 0.0001) {
    const totalBalance = accounts.reduce(
      (sum, entry) => sum + Math.max(0, entry.startBalance),
      0,
    );
    if (totalBalance > 0) {
      accounts.forEach((entry) => {
        allocations[entry.id] =
          (allocations[entry.id] ?? 0) +
          remaining * (Math.max(0, entry.startBalance) / totalBalance);
      });
    } else {
      const even = remaining / accounts.length;
      accounts.forEach((entry) => {
        allocations[entry.id] = (allocations[entry.id] ?? 0) + even;
      });
    }
  }

  return allocations;
}
