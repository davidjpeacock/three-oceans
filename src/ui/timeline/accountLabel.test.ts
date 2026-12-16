import { describe, expect, it } from "vitest";

import { drawdownAccountLabel } from "./accountLabel";

describe("drawdown account label", () => {
  it("appends the vehicle to the account name", () => {
    expect(
      drawdownAccountLabel({
        name: "Personal RRSP",
        type: "RRSP",
        vehicle: "VEQT",
      }),
    ).toBe("Personal RRSP · VEQT");
  });

  it("does not repeat a legal type the name already states", () => {
    expect(
      drawdownAccountLabel({
        name: "TFSA",
        type: "TFSA",
        vehicle: "CASH.TO",
      }),
    ).toBe("TFSA · CASH.TO");
  });

  it("adds the legal type when the name does not state it", () => {
    expect(
      drawdownAccountLabel({
        name: "My savings",
        type: "TFSA",
        vehicle: "CASH.TO",
      }),
    ).toBe("My savings · TFSA · CASH.TO");
  });

  it("adds the legal type when there is no vehicle", () => {
    expect(drawdownAccountLabel({ name: "My savings", type: "TFSA" })).toBe(
      "My savings · TFSA",
    );
  });

  it("renders the name alone when it names the type and has no vehicle", () => {
    expect(drawdownAccountLabel({ name: "TFSA", type: "TFSA" })).toBe("TFSA");
  });

  it("recognises French legal type names", () => {
    expect(
      drawdownAccountLabel({
        name: "REER personnel",
        type: "RRSP",
        vehicle: "VEQT",
      }),
    ).toBe("REER personnel · VEQT");
    expect(
      drawdownAccountLabel({
        name: "CELI familial",
        type: "TFSA",
        vehicle: "VGRO",
      }),
    ).toBe("CELI familial · VGRO");
    expect(
      drawdownAccountLabel({
        name: "CRI de l'employeur",
        type: "LIRA",
        vehicle: "Balanced",
      }),
    ).toBe("CRI de l'employeur · Balanced");
    expect(
      drawdownAccountLabel({ name: "FRV", type: "LIF", vehicle: "GIC" }),
    ).toBe("FRV · GIC");
    expect(
      drawdownAccountLabel({ name: "FERR", type: "RRIF", vehicle: "GIC" }),
    ).toBe("FERR · GIC");
  });

  it("matches legal type names as whole words only", () => {
    expect(
      drawdownAccountLabel({ name: "Carried over", type: "LIRA" }),
    ).toBe("Carried over · LIRA");
  });

  it("keeps the LIRA wrapper for split accounts", () => {
    expect(
      drawdownAccountLabel({
        name: "Former employer LIRA (Locked)",
        type: "LIRA",
        sourceType: "LIRA",
        vehicle: "Balanced",
      }),
    ).toBe("Former employer LIRA (Locked) · Balanced");

    expect(
      drawdownAccountLabel({
        name: "Former employer LIRA (Unlocked)",
        type: "RRSP",
        sourceType: "LIRA",
        vehicle: "Balanced",
      }),
    ).toBe("Former employer LIRA (Unlocked) · Balanced");

    expect(
      drawdownAccountLabel({
        name: "Retirement money (Unlocked)",
        type: "RRSP",
        sourceType: "LIRA",
        vehicle: "Balanced",
      }),
    ).toBe("Retirement money (Unlocked) · LIRA · Balanced");
  });

  it("keeps the DC wrapper after conversion", () => {
    expect(
      drawdownAccountLabel({
        name: "Workplace DC pension",
        type: "RRSP",
        sourceType: "DC",
        vehicle: "VGRO",
      }),
    ).toBe("Workplace DC pension · VGRO");

    expect(
      drawdownAccountLabel({
        name: "Workplace pension",
        type: "LIF",
        sourceType: "DC",
        vehicle: "VGRO",
      }),
    ).toBe("Workplace pension · DC · VGRO");

    expect(
      drawdownAccountLabel({
        name: "Rente CD employeur",
        type: "LIF",
        sourceType: "DC",
        vehicle: "VGRO",
      }),
    ).toBe("Rente CD employeur · VGRO");
  });

  it("recognizes RDSP names in English and French", () => {
    expect(
      drawdownAccountLabel({ name: "My RDSP", type: "RDSP" }),
    ).toBe("My RDSP");
    expect(
      drawdownAccountLabel({ name: "Mon REEI", type: "RDSP" }),
    ).toBe("Mon REEI");
    expect(
      drawdownAccountLabel({ name: "Disability savings", type: "RDSP" }),
    ).toBe("Disability savings · RDSP");
  });

  it("trims the vehicle and ignores an empty one", () => {
    expect(
      drawdownAccountLabel({
        name: "My savings",
        type: "TFSA",
        vehicle: "  CASH.TO  ",
      }),
    ).toBe("My savings · TFSA · CASH.TO");
    expect(
      drawdownAccountLabel({
        name: "My savings",
        type: "TFSA",
        vehicle: "   ",
      }),
    ).toBe("My savings · TFSA");
  });
});
