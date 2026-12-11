import { describe, expect, it, vi } from "vitest";

import { ENGINE_VERSION } from "../model/version";
import { SAMPLE_SCENARIO } from "../schema/samples";
import {
  downloadScenarioFile,
  parseScenarioText,
  scenarioFileName,
  serializeScenario,
} from "./json";

function serializedFile(): Record<string, unknown> {
  return JSON.parse(serializeScenario(SAMPLE_SCENARIO)) as Record<
    string,
    unknown
  >;
}

function legacyV6File(): Record<string, unknown> {
  const file = serializedFile();
  const household = file["household"] as Record<string, unknown>;
  const persons = household["persons"] as Array<Record<string, unknown>>;
  const person = persons[0]!;
  delete file["household"];
  file["schemaVersion"] = 6;
  file["you"] = {
    birthDate: person["birthDate"],
    province: household["province"],
    lifJurisdiction: person["lifJurisdiction"],
    planStartAge: person["planStartAge"],
    planEndAge: person["planEndAge"],
    rrspConversionAge: person["rrspConversionAge"],
    liraConversionAge: person["liraConversionAge"],
    liraUnlockPercent: person["liraUnlockPercent"],
  };
  const assumptions = file["assumptions"] as Record<string, unknown>;
  file["assumptions"] = {
    ...assumptions,
    cpp: person["cpp"],
    oas: { baseAt65: 9150, unit: "Annual", startAge: 72 },
  };
  return file;
}

describe("scenario JSON provenance", () => {
  it("writes the schema and engine versions without derived results", () => {
    const text = serializeScenario(SAMPLE_SCENARIO);
    const file = JSON.parse(text) as Record<string, unknown>;

    expect(file["schemaVersion"]).toBe(SAMPLE_SCENARIO.schemaVersion);
    expect(file["engineVersion"]).toBe(ENGINE_VERSION);
    expect(text).not.toMatch(/results|timeline/i);
  });

  it("round-trips the scenario and strips the provenance key", () => {
    const imported = parseScenarioText(serializeScenario(SAMPLE_SCENARIO));

    expect(imported.ok).toBe(true);
    if (imported.ok) {
      expect(imported.scenario).toEqual(SAMPLE_SCENARIO);
      expect(imported.scenario).not.toHaveProperty("engineVersion");
    }
  });

  it("imports a legacy file that has no provenance", () => {
    const file = serializedFile();
    delete file["engineVersion"];

    const imported = parseScenarioText(JSON.stringify(file));

    expect(imported.ok).toBe(true);
    if (imported.ok) {
      expect(imported.scenario).toEqual(SAMPLE_SCENARIO);
    }
  });

  it("preserves explicit zero benefits on import", () => {
    const scenario = {
      ...SAMPLE_SCENARIO,
      household: {
        ...SAMPLE_SCENARIO.household,
        persons: SAMPLE_SCENARIO.household.persons.map((person) => ({
          ...person,
          cpp: { ...person.cpp, baseAt65: 0 },
          oas: { ...person.oas, baseAt65: 0 },
        })),
      },
    };

    const imported = parseScenarioText(serializeScenario(scenario));

    expect(imported.ok).toBe(true);
    if (imported.ok) {
      expect(imported.scenario.household.persons[0]?.cpp.baseAt65).toBe(0);
      expect(imported.scenario.household.persons[0]?.oas.baseAt65).toBe(0);
    }
  });

  it("ignores malformed provenance instead of rejecting the plan", () => {
    const malformed: unknown[] = [42, null, {}, [], "x".repeat(10_000)];

    for (const value of malformed) {
      const file = serializedFile();
      file["engineVersion"] = value;

      const imported = parseScenarioText(JSON.stringify(file));

      expect(imported.ok).toBe(true);
      if (imported.ok) {
        expect(imported.scenario).toEqual(SAMPLE_SCENARIO);
      }
    }
  });

  it("still rejects a scenario written by a future schema", () => {
    const file = serializedFile();
    file["schemaVersion"] = 99;

    expect(parseScenarioText(JSON.stringify(file))).toMatchObject({
      ok: false,
      kind: "migration",
      migration: { code: "futureVersion" },
    });
  });

  it("rejects a version 6 import with an out-of-range benefit start age", () => {
    const imported = parseScenarioText(JSON.stringify(legacyV6File()));

    expect(imported.ok).toBe(false);
    if (!imported.ok) {
      expect(imported.kind).toBe("validation");
      expect(imported.problems).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            path: "household.persons.0.oas.startAge",
            code: "tooBig",
            params: { maximum: "70" },
          }),
        ]),
      );
    }
  });
});

describe("download file name", () => {
  it("stamps the local date and minute", () => {
    expect(scenarioFileName(new Date(2026, 11, 11, 14, 32))).toBe(
      "three-oceans-plan-2026-12-11-1432.json",
    );
  });

  it("pads single-digit date and time parts", () => {
    expect(scenarioFileName(new Date(2026, 0, 5, 9, 7))).toBe(
      "three-oceans-plan-2026-01-05-0907.json",
    );
  });

  it("keeps midnight on the local date", () => {
    expect(scenarioFileName(new Date(2026, 11, 11, 0, 0))).toBe(
      "three-oceans-plan-2026-12-11-0000.json",
    );
  });

  it("names the download without the plan name", () => {
    const scenario = { ...SAMPLE_SCENARIO, name: "Post-divorce rebuild" };
    const anchor = document.createElement("a");
    const click = vi.spyOn(anchor, "click").mockImplementation(() => {});
    const createElement = vi
      .spyOn(document, "createElement")
      .mockReturnValue(anchor);
    Object.defineProperty(URL, "createObjectURL", {
      value: vi.fn(() => "blob:test"),
      configurable: true,
    });
    Object.defineProperty(URL, "revokeObjectURL", {
      value: vi.fn(),
      configurable: true,
    });

    expect(
      downloadScenarioFile(scenario, new Date(2026, 11, 11, 14, 32)),
    ).toBe("three-oceans-plan-2026-12-11-1432.json");
    expect(anchor.download).toBe("three-oceans-plan-2026-12-11-1432.json");
    expect(anchor.download).not.toMatch(/divorce/i);

    click.mockRestore();
    createElement.mockRestore();
  });
});
