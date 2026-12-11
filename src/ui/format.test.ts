import { describe, expect, it } from "vitest";

import { formattersFor } from "./format";

function plain(value: string): string {
  return value.replace(/\u00a0/g, " ").replace(/\u202f/g, " ");
}

describe("fr-CA formatters", () => {
  const fr = formattersFor("fr-CA");

  it("formats currency with the French grouping and suffix", () => {
    expect(plain(fr.money(1234))).toBe("1 234 $");
    expect(plain(fr.money(1234567))).toBe("1 234 567 $");
    expect(plain(fr.moneyExact(1083.333))).toBe("1 083,33 $");
    expect(fr.value(1234, "money")).toBe(fr.money(1234));
  });

  it("formats percent with a comma and a preceding space", () => {
    expect(plain(fr.percent(0.0456))).toBe("4,56 %");
  });

  it("formats month labels through Intl", () => {
    expect(fr.yearMonth("2026-02")).toBe("févr. 2026");
    expect(fr.period("2026-02")).toBe("février 2026");
    expect(fr.period("2027")).toBe("2027");
  });

  it("formats timestamps in French without a timezone shift", () => {
    expect(fr.timestamp("2027-01-15T14:30:00Z")).toContain("janv.");
  });

  it("keeps the English formatters unchanged", () => {
    const en = formattersFor("en-CA");
    expect(en.money(1234)).toBe("$1,234");
    expect(en.moneyExact(2166.666)).toBe("$2,166.67");
    expect(en.percent(0.0456)).toBe("4.56%");
    expect(en.yearMonth("2026-02")).toBe("Feb 2026");
    expect(en.period("2026-02")).toBe("February 2026");
  });
});
