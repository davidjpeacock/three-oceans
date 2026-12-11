import { describe, expect, it } from "vitest";

import { buildDrawdown } from "../../src/model/drawdown";
import { buildProjection } from "../../src/model/projection";
import { createEmptyScenario } from "../../src/schema/defaults";
import type {
  Account,
  Pension,
  Person,
  Scenario,
} from "../../src/schema/scenario";

const TODAY = "2026-01-15";

function account(
  id: string,
  type: Account["type"],
  startBalance: number,
  overrides: Record<string, unknown> = {},
): Account {
  const base: Record<string, unknown> = {
    id,
    owner: "person_1",
    name: `Account ${id}`,
    vehicle: "VEQT",
    startBalance,
    contributionAmount: 0,
    contributionFrequency: "Monthly",
    annualReturn: 0,
    type,
    ...overrides,
  };
  if (type === "TFSA" && base["retirement"] === undefined) {
    base["retirement"] = true;
  }
  return base as Account;
}

function pension(id: string, overrides: Partial<Pension> = {}): Pension {
  return {
    id,
    owner: "person_1",
    name: `Pension ${id}`,
    startAge: 65,
    benefitAmount: 30000,
    benefitUnit: "Annual",
    bridgeTo65: 0,
    indexingShare: 1,
    survivorPercent: 1,
    ...overrides,
  };
}

function scenario(options: {
  accounts?: Account[];
  pensions?: Pension[];
  you?: Partial<Person> & {
    province?: Scenario["household"]["province"];
  };
  assumptions?: Partial<Scenario["assumptions"]>;
} = {}): Scenario {
  const base = createEmptyScenario({
    updatedAt: "2026-12-03T15:04:05-05:00",
    birthDate: "1970-06-15",
    province: "ON",
    lifJurisdiction: "ON",
  });
  const person = base.household.persons[0]!;
  const { province, ...personOverrides } = options.you ?? {};
  return {
    ...base,
    household: {
      ...base.household,
      province: province ?? base.household.province,
      persons: [{ ...person, ...personOverrides }],
    },
    assumptions: {
      ...base.assumptions,
      ...options.assumptions,
      horizon: { length: 25, unit: "Years" },
    },
    accounts: options.accounts ?? [],
    pensions: options.pensions ?? [],
  };
}

function drawdown(input: Scenario, today = TODAY) {
  const projection = buildProjection(input, today);
  return buildDrawdown(input, today, projection);
}

describe("drawdown boundary specification", () => {
  it("handles endAge equal to startAge as a one-year schedule", () => {
    const result = drawdown(
      scenario({
        accounts: [account("a_1", "RRSP", 200000)],
        you: { planStartAge: 65, planEndAge: 65 },
        assumptions: { desiredAfterTaxIncome: 30000 },
      }),
    );
    expect(result.rows).toHaveLength(1);
    expect(result.rows[0]?.values["timeline.age"]).toBe(65);
    expect(
      Number(result.rows[0]?.values["summary.totalEndBalance"]),
    ).toBeGreaterThanOrEqual(-0.005);
  });

  it("does not force registered minimums before RRSP conversion", () => {
    const result = drawdown(
      scenario({
        accounts: [
          account("a_1", "RRSP", 500000),
          account("a_2", "TFSA", 200000),
        ],
        you: {
          planStartAge: 70,
          planEndAge: 75,
          rrspConversionAge: 71,
        },
        assumptions: { desiredAfterTaxIncome: 0 },
      }),
    );
    expect(result.rows).toHaveLength(6);
    expect(result.rows[0]?.values["account.a_1.craMin"]).toBe(0);
    expect(
      Number(result.rows[1]?.values["account.a_1.craMin"]),
    ).toBeGreaterThan(0);
    for (const row of result.rows) {
      expect(row.values["account.a_1.extraDraw"]).toBe(0);
      expect(row.values["account.a_1.overflowDraw"]).toBe(0);
      expect(row.values["account.a_2.withdrawal"]).toBe(0);
    }
  });

  it("depletes assets and leaves a shortfall when the target is very high", () => {
    const result = drawdown(
      scenario({
        accounts: [
          account("a_1", "RRSP", 100000),
          account("a_2", "TFSA", 50000),
        ],
        you: { planStartAge: 65, planEndAge: 70 },
        assumptions: { desiredAfterTaxIncome: 1000000 },
      }),
    );
    expect(result.rows).toHaveLength(6);
    for (const row of result.rows) {
      expect(
        Number(row.values["summary.netIncome"]),
      ).toBeLessThan(Number(row.values["series.targetNet"]));
      expect(
        Number(row.values["summary.totalEndBalance"]),
      ).toBeGreaterThanOrEqual(-0.005);
    }
    expect(
      Number(result.rows[0]?.values["account.a_1.extraDraw"]),
    ).toBeGreaterThan(0);
    expect(
      Number(result.rows[0]?.values["account.a_2.withdrawal"]),
    ).toBeGreaterThan(0);
    expect(
      Number(result.rows[result.rows.length - 1]?.values["summary.totalEndBalance"]),
    ).toBeCloseTo(0, 6);
  });
});

describe("DC pension specification", () => {
  it("converts a locked DC balance at drawdown start and defers the first LIF minimum", () => {
    const result = drawdown(
      scenario({
        accounts: [
          account("a_dc", "DC", 100000, {
            conversion: "LIF",
            employerContributionAmount: 0,
          }),
        ],
        you: {
          planStartAge: 60,
          planEndAge: 70,
          liraConversionAge: 65,
          liraUnlockPercent: 0,
        },
        assumptions: { desiredAfterTaxIncome: 0 },
      }),
    );

    expect(result.accounts).toHaveLength(1);
    const dc = result.accounts[0];
    expect(dc?.sourceType).toBe("DC");
    expect(dc?.sourceAccountId).toBe("a_dc");
    expect(dc?.type).toBe("LIRA");
    expect(dc?.conversionTurnAge).toBe(61);
    expect(dc?.availableFromTurnAge).toBe(61);
    expect(Number(result.rows[0]?.values["account.a_dc.minDraw"])).toBe(0);
    expect(
      Number(result.rows[1]?.values["account.a_dc.minDraw"]),
    ).toBeGreaterThan(0);
  });

  it("splits a locked DC balance into locked and unlocked shares", () => {
    const result = drawdown(
      scenario({
        accounts: [
          account("a_dc", "DC", 100000, {
            conversion: "LIF",
            employerContributionAmount: 0,
          }),
        ],
        you: {
          planStartAge: 60,
          planEndAge: 70,
          liraConversionAge: 65,
          liraUnlockPercent: 0.5,
        },
        assumptions: { desiredAfterTaxIncome: 0 },
      }),
    );

    expect(result.accounts).toHaveLength(2);
    const locked = result.accounts.find((entry) => entry.key === "a_dc.locked");
    const unlocked = result.accounts.find(
      (entry) => entry.key === "a_dc.unlocked",
    );
    expect(locked?.type).toBe("LIRA");
    expect(locked?.sourceType).toBe("DC");
    expect(locked?.qualifier).toBeNull();
    expect(locked?.initialBalance).toBeCloseTo(50000, 6);
    expect(unlocked?.type).toBe("RRSP");
    expect(unlocked?.sourceType).toBe("DC");
    expect(unlocked?.qualifier).toBeNull();
    expect(unlocked?.initialBalance).toBeCloseTo(50000, 6);
  });

  it("treats an unlocked DC conversion as RRSP income until the RRSP conversion age", () => {
    const result = drawdown(
      scenario({
        accounts: [
          account("a_dc", "DC", 100000, {
            conversion: "RRSP",
            employerContributionAmount: 0,
          }),
        ],
        you: {
          planStartAge: 60,
          planEndAge: 80,
          rrspConversionAge: 71,
          liraUnlockPercent: 0,
        },
        assumptions: { desiredAfterTaxIncome: 0 },
      }),
    );

    expect(result.accounts).toHaveLength(1);
    const dc = result.accounts[0];
    expect(dc?.sourceType).toBe("DC");
    expect(dc?.type).toBe("RRSP");
    expect(dc?.conversionTurnAge).toBe(71);
    expect(dc?.availableFromTurnAge).toBe(61);
    expect(Number(result.rows[0]?.values["account.a_dc.craMin"])).toBe(0);
    expect(
      Number(result.rows[10]?.values["account.a_dc.craMin"]),
    ).toBe(0);
    expect(
      Number(result.rows[11]?.values["account.a_dc.craMin"]),
    ).toBeGreaterThan(0);
  });
});

describe("DB pension specification", () => {
  it("indexes lifetime and bridge benefits and stops the bridge at 65", () => {
    const cases = [
      { indexingShare: 0, startAge: 60 },
      { indexingShare: 0.5, startAge: 60 },
      { indexingShare: 1, startAge: 60 },
      { indexingShare: 1, startAge: 62 },
      { indexingShare: 1, startAge: 65 },
    ];

    for (const testCase of cases) {
      const result = drawdown(
        scenario({
          pensions: [
            pension("p_1", {
              startAge: testCase.startAge,
              benefitAmount: 10000,
              benefitUnit: "Annual",
              bridgeTo65: 5000,
              indexingShare: testCase.indexingShare,
            }),
          ],
          you: { birthDate: "1966-06-15", planStartAge: 60, planEndAge: 70 },
          assumptions: { desiredAfterTaxIncome: 0, inflationRate: 0.02 },
        }),
      );
      expect(result.rows).toHaveLength(11);

      for (const row of result.rows) {
        const year = Number(row.values["timeline.year"]);
        const age = Number(row.values["timeline.age"]);
        const factor = Math.pow(
          1 + 0.02 * testCase.indexingShare,
          year - 2026,
        );
        const started = age >= testCase.startAge;
        const expectedLifetime = started ? 10000 * factor : 0;
        const expectedBridge = started && age < 65 ? 5000 * factor : 0;
        expect(Number(row.values["pension.lifetime"])).toBeCloseTo(
          expectedLifetime,
          6,
        );
        expect(Number(row.values["pension.bridge"])).toBeCloseTo(
          expectedBridge,
          6,
        );
        expect(Number(row.values["pension.total"])).toBeCloseTo(
          expectedLifetime + expectedBridge,
          6,
        );
      }
    }
  });

  it("renders a DB-only drawdown without investment accounts", () => {
    const result = drawdown(
      scenario({
        pensions: [pension("p_1", { startAge: 60 })],
        you: { birthDate: "1966-06-15", planStartAge: 60, planEndAge: 70 },
        assumptions: { desiredAfterTaxIncome: 0 },
      }),
    );
    expect(result.empty).toBe(false);
    expect(result.hasDbPensions).toBe(true);
    expect(result.accounts).toHaveLength(0);
    expect(result.rows).toHaveLength(11);
    expect(result.rows[0]?.values).toHaveProperty("pension.total");
  });

  it("returns empty when there are no accounts and no DB pensions", () => {
    const result = drawdown(scenario());
    expect(result.empty).toBe(true);
    expect(result.rows).toEqual([]);
    expect(result.scalars).toEqual({ "drawdown.empty": true });
  });

  it("opens a retired plan at the next January from today's balances", () => {
    const result = drawdown(
      scenario({
        accounts: [account("a_1", "RRIF", 100000)],
        you: {
          birthDate: "1948-03-10",
          planStartAge: 65,
          planEndAge: 80,
        },
        assumptions: {
          desiredAfterTaxIncome: 0,
          desiredIncomeUnit: "Annual",
          inflationRate: 0,
        },
      }),
      "2026-12-07",
    );
    expect(result.retired).toBe(true);
    expect(result.startAge).toBe(78);
    expect(result.endAge).toBe(80);
    expect(result.firstDrawdownCalendarYear).toBe(2027);
    expect(result.drawdownYearCount).toBe(3);
    expect(result.rows).toHaveLength(3);
    expect(result.rows[0]?.values["timeline.year"]).toBe(2027);
    expect(result.rows[0]?.values["timeline.age"]).toBe(78);
    expect(result.rows[0]?.values["account.a_1.startBalance"]).toBe(100000);
    expect(result.rows[0]?.values["account.a_1.craMinRate"]).toBeCloseTo(
      0.0636,
      12,
    );
    expect(result.rows[0]?.values["account.a_1.craMin"]).toBeCloseTo(
      6360,
      6,
    );
    expect(result.rows[0]?.values["account.a_1.endBalance"]).toBeCloseTo(
      93640,
      6,
    );
  });
});

describe("LIRA split specification", () => {
  it("labels locked and unlocked portions separately", () => {
    const input = scenario({
      accounts: [account("a_1", "LIRA", 500000)],
      you: {
        birthDate: "1960-05-15",
        province: "MB",
        lifJurisdiction: "MB",
        planStartAge: 65,
        planEndAge: 70,
        liraConversionAge: 65,
        liraUnlockPercent: 0.5,
      },
      assumptions: { desiredAfterTaxIncome: 0 },
    });
    const result = drawdown(input);
    expect(result.accounts.map((entry) => entry.key)).toEqual([
      "a_1.locked",
      "a_1.unlocked",
    ]);
    expect(result.scalars["drawdown.accountCount"]).toBe(2);
    expect(result.rows[0]?.values).toHaveProperty(
      "account.a_1.locked.startBalance",
    );
    expect(result.rows[0]?.values).toHaveProperty(
      "account.a_1.unlocked.startBalance",
    );
  });

  it("attributes an unlocked LIRA draw to its own series", () => {
    const input = scenario({
      accounts: [
        account("a_rrsp", "RRSP", 20000),
        account("a_lira", "LIRA", 500000),
      ],
      you: {
        planStartAge: 65,
        planEndAge: 70,
        rrspConversionAge: 71,
        liraConversionAge: 65,
        liraUnlockPercent: 0.5,
      },
      assumptions: {
        desiredAfterTaxIncome: 80000,
        desiredIncomeUnit: "Annual",
        inflationRate: 0,
      },
    });
    const result = drawdown(input);
    const rows = result.rows;
    const depletedIndex = rows.findIndex(
      (row) =>
        Number(row.values["account.a_rrsp.startBalance"] ?? 0) <= 0.005,
    );

    expect(depletedIndex).toBeGreaterThan(0);
    const row = rows[depletedIndex];
    expect(row).toBeDefined();
    expect(Number(row?.values["series.rrspDraw"] ?? 0)).toBeCloseTo(0, 6);
    expect(
      Number(row?.values["series.rrspEndBalance"] ?? 0),
    ).toBeCloseTo(0, 6);
    expect(
      Number(row?.values["series.unlockedLiraDraw"] ?? 0),
    ).toBeGreaterThan(0);
    expect(
      Number(row?.values["series.unlockedLiraEndBalance"] ?? 0),
    ).toBeGreaterThan(0);
    expect(
      Number(row?.values["series.unlockedLiraEndBalance"] ?? 0),
    ).toBeCloseTo(
      Number(row?.values["account.a_lira.unlocked.endBalance"] ?? 0),
      6,
    );
  });

  it("keeps a single LIRA when unlocking is zero", () => {
    const input = scenario({
      accounts: [account("a_1", "LIRA", 500000)],
      you: {
        birthDate: "1960-05-15",
        province: "MB",
        lifJurisdiction: "MB",
        planStartAge: 65,
        planEndAge: 70,
        liraConversionAge: 65,
        liraUnlockPercent: 0,
      },
      assumptions: { desiredAfterTaxIncome: 0 },
    });
    const result = drawdown(input);
    expect(result.accounts.map((entry) => entry.key)).toEqual(["a_1"]);
    expect(result.rows[0]?.values).toHaveProperty(
      "account.a_1.lifMaxRate",
    );
  });
});
