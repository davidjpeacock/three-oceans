import { describe, expect, it } from "vitest";

import { columnGroupKey } from "../../src/model/columns";
import { buildDebtModel } from "../../src/model/debt";
import { buildDrawdown } from "../../src/model/drawdown";
import { buildProjection } from "../../src/model/projection";
import { buildTimeline } from "../../src/model/timeline";
import { SAMPLE_SCENARIO } from "../../src/schema/samples";
import { columnGroupLabel, columnLabel } from "../../src/ui/i18n/columns";

const TODAY = "2026-01-15";

function sampleTimeline() {
  const debt = buildDebtModel(SAMPLE_SCENARIO, TODAY);
  const projection = buildProjection(
    SAMPLE_SCENARIO,
    TODAY,
    debt.rollover.projection,
  );
  const drawdown = buildDrawdown(SAMPLE_SCENARIO, TODAY, projection);
  return buildTimeline({
    scenario: SAMPLE_SCENARIO,
    projection,
    drawdown,
    debt,
  });
}

describe("column registry labels", () => {
  const columns = sampleTimeline().columns;

  it("resolves every column label and group without leaking keys", () => {
    for (const column of columns) {
      const label = columnLabel(column);
      expect(label.length).toBeGreaterThan(0);
      expect(label).not.toContain("undefined");
      expect(columnGroupLabel(column.group).length).toBeGreaterThan(0);
    }
  });

  it("keeps group identity independent from the displayed group name", () => {
    for (const column of columns) {
      const key = columnGroupKey(column.group);
      expect(key).not.toBe(columnGroupLabel(column.group));
      expect(key).not.toMatch(/\s/);
    }
  });

  it("gives every account and loan column a name prefix", () => {
    for (const column of columns) {
      if (column.label.kind === "core") continue;
      expect(columnLabel(column).startsWith(column.label.name)).toBe(true);
    }
  });
});
