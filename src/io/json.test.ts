import { describe, expect, it } from "vitest";

import { ENGINE_VERSION } from "../model/version";
import { SAMPLE_SCENARIO } from "../schema/samples";
import { parseScenarioText, serializeScenario } from "./json";

function serializedFile(): Record<string, unknown> {
  return JSON.parse(serializeScenario(SAMPLE_SCENARIO)) as Record<
    string,
    unknown
  >;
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
});
