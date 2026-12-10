import { describe, expect, it } from "vitest";

import { SAMPLE_SCENARIO, SAMPLE_SCENARIOS } from "../schema/samples";
import {
  ORIENTATION_STORAGE_KEY,
  PLAN_STORAGE_KEY,
  clearOrientationDismissed,
  clearStoredPlan,
  readOrientationDismissed,
  readStoredPlan,
  writeOrientationDismissed,
  writeStoredPlan,
} from "./storage";

class MemoryStorage implements Storage {
  private data = new Map<string, string>();
  failWrites = false;

  get length(): number {
    return this.data.size;
  }

  clear(): void {
    this.data.clear();
  }

  getItem(key: string): string | null {
    return this.data.get(key) ?? null;
  }

  key(index: number): string | null {
    return [...this.data.keys()][index] ?? null;
  }

  removeItem(key: string): void {
    this.data.delete(key);
  }

  setItem(key: string, value: string): void {
    if (this.failWrites) throw new Error("Quota exceeded");
    this.data.set(key, value);
  }
}

describe("plan storage", () => {
  it("round-trips a draft and file metadata", () => {
    const storage = new MemoryStorage();
    const result = writeStoredPlan(
      {
        draft: { draftVersion: 1 },
        lastFileAt: "2026-12-03T15:04:05.000Z",
        lastFileAction: "exported",
        savedAt: "2026-12-03T15:05:00.000Z",
      },
      storage,
    );

    expect(result.ok).toBe(true);
    const read = readStoredPlan(storage);
    expect(read.status).toBe("ok");
    if (read.status === "ok") {
      expect(read.plan.savedAt).toBe("2026-12-03T15:05:00.000Z");
      expect(read.plan.lastFileAction).toBe("exported");
      expect(read.plan.draft).toEqual({ draftVersion: 1 });
    }
  });

  it("reports malformed and unknown-version envelopes instead of repairing them", () => {
    const storage = new MemoryStorage();
    storage.setItem(PLAN_STORAGE_KEY, "{not json");
    expect(readStoredPlan(storage).status).toBe("error");

    storage.setItem(
      PLAN_STORAGE_KEY,
      JSON.stringify({ storageVersion: 99, savedAt: "x", draft: {} }),
    );
    expect(readStoredPlan(storage).status).toBe("error");
  });

  it("reports unavailable storage without throwing", () => {
    expect(readStoredPlan(null).status).toBe("unavailable");
    expect(
      writeStoredPlan(
        {
          draft: {},
          lastFileAt: null,
          lastFileAction: null,
          savedAt: "2026-12-03T15:05:00.000Z",
        },
        null,
      ).ok,
    ).toBe(false);
  });

  it("reports a failed write without losing the in-memory plan", () => {
    const storage = new MemoryStorage();
    storage.failWrites = true;
    const result = writeStoredPlan(
      {
        draft: {},
        lastFileAt: null,
        lastFileAction: null,
        savedAt: "2026-12-03T15:05:00.000Z",
      },
      storage,
    );
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.message).toMatch(/download/i);
  });

  it("clears the saved plan", () => {
    const storage = new MemoryStorage();
    storage.setItem(PLAN_STORAGE_KEY, "stub");
    clearStoredPlan(storage);
    expect(readStoredPlan(storage).status).toBe("empty");
  });
});

describe("orientation storage", () => {
  it("round-trips the dismissal without touching the plan envelope", () => {
    const storage = new MemoryStorage();
    expect(readOrientationDismissed(storage)).toBe(false);

    expect(
      writeOrientationDismissed("2026-12-03T15:05:00.000Z", storage).ok,
    ).toBe(true);
    expect(readOrientationDismissed(storage)).toBe(true);
    expect(storage.getItem(PLAN_STORAGE_KEY)).toBeNull();

    clearOrientationDismissed(storage);
    expect(readOrientationDismissed(storage)).toBe(false);
  });

  it("treats damaged or unknown-version preferences as not dismissed", () => {
    const storage = new MemoryStorage();
    storage.setItem(ORIENTATION_STORAGE_KEY, "{not json");
    expect(readOrientationDismissed(storage)).toBe(false);

    storage.setItem(
      ORIENTATION_STORAGE_KEY,
      JSON.stringify({ storageVersion: 99, dismissedAt: "x" }),
    );
    expect(readOrientationDismissed(storage)).toBe(false);
  });

  it("shows the note when storage is unavailable", () => {
    expect(readOrientationDismissed(null)).toBe(false);
    expect(
      writeOrientationDismissed("2026-12-03T15:05:00.000Z", null).ok,
    ).toBe(false);
    expect(() => clearOrientationDismissed(null)).not.toThrow();
  });
});

describe("scenario JSON", () => {
  it("round-trips inputs without adding results or changing timestamps", async () => {
    const { parseScenarioText, serializeScenario } = await import("./json");
    const text = serializeScenario(SAMPLE_SCENARIO);
    expect(text).not.toMatch(/results|timeline/i);

    const imported = parseScenarioText(text);
    expect(imported.ok).toBe(true);
    if (imported.ok) {
      expect(imported.scenario).toEqual(SAMPLE_SCENARIO);
    }
  });

  it("preserves a spousal RRSP contributor and warns when it is unknown", async () => {
    const { parseScenarioText, serializeScenario } = await import("./json");
    const couple = SAMPLE_SCENARIOS.find(
      (sample) => sample.id === "couple-retiring-together",
    );
    expect(couple).toBeDefined();
    if (!couple) return;

    const imported = parseScenarioText(
      serializeScenario(couple.scenario),
    );
    expect(imported.ok).toBe(true);
    if (imported.ok) {
      expect(imported.scenario).toEqual(couple.scenario);
    }

    const damaged = JSON.parse(
      serializeScenario(couple.scenario),
    ) as typeof couple.scenario;
    const account = damaged.accounts.find(
      (entry) => entry.type === "RRSP",
    );
    expect(account).toBeDefined();
    if (!account || account.type !== "RRSP") return;
    account.contributor = "person_9";
    const warning = parseScenarioText(JSON.stringify(damaged));
    expect(warning.ok).toBe(true);
    if (warning.ok) {
      expect(warning.warnings).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            path: "accounts.0.contributor",
            code: "unknownContributor",
          }),
        ]),
      );
    }
  });

  it("reports malformed JSON, future versions, and invalid fields", async () => {
    const { parseScenarioText } = await import("./json");

    expect(parseScenarioText("{")).toMatchObject({
      ok: false,
      kind: "json",
    });

    expect(
      parseScenarioText(
        JSON.stringify({ ...SAMPLE_SCENARIO, schemaVersion: 99 }),
      ),
    ).toMatchObject({ ok: false, kind: "migration" });

    const invalid = JSON.parse(JSON.stringify(SAMPLE_SCENARIO)) as Record<
      string,
      unknown
    >;
    delete invalid["household"];
    expect(parseScenarioText(JSON.stringify(invalid))).toMatchObject({
      ok: false,
      kind: "validation",
    });
  });

  it("carries validation warnings into the import result", async () => {
    const { parseScenarioText } = await import("./json");
    const scenario = JSON.parse(JSON.stringify(SAMPLE_SCENARIO)) as typeof SAMPLE_SCENARIO;
    const person = scenario.household.persons[0]!;
    person.planEndAge = person.planStartAge;

    const imported = parseScenarioText(JSON.stringify(scenario));
    expect(imported.ok).toBe(true);
    if (imported.ok) {
      expect(imported.warnings.map((warning) => warning.path)).toContain(
        "household.persons.0.planEndAge",
      );
    }
  });
});
