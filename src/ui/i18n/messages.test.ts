import { describe, expect, it } from "vitest";

import { SAMPLE_SCENARIOS } from "../../schema/samples";
import { en, type Messages } from "./messages.en";
import { fr } from "./messages.fr";
import { problemDetail } from "./problems";
import { sampleText } from "./samples";

function shape(value: unknown, prefix = ""): string[] {
  if (typeof value === "function") return [`${prefix}:function`];
  if (typeof value === "string") return [`${prefix}:string`];
  if (value && typeof value === "object") {
    return Object.entries(value).flatMap(([key, child]) =>
      shape(child, prefix ? `${prefix}.${key}` : key),
    );
  }
  return [`${prefix}:${typeof value}`];
}

function strings(value: unknown, prefix = ""): Array<[string, string]> {
  if (typeof value === "string") return [[prefix, value]];
  if (value && typeof value === "object") {
    return Object.entries(value).flatMap(([key, child]) =>
      strings(child, prefix ? `${prefix}.${key}` : key),
    );
  }
  return [];
}

describe("message catalogues", () => {
  it("have the same keys and value kinds in both locales", () => {
    expect(shape(fr).sort()).toEqual(shape(en).sort());
  });

  it("never leave a French string empty", () => {
    for (const [key, value] of strings(fr)) {
      expect(value.trim(), key).not.toBe("");
    }
  });

  it("localizes every sample name and description", () => {
    for (const sample of SAMPLE_SCENARIOS) {
      const english = sampleText(sample, en);
      const french = sampleText(sample, fr);
      expect(french.name).not.toBe("");
      expect(french.description).not.toBe("");
      expect(french.name).not.toBe(english.name);
    }
  });

  it("translates coded validation problems", () => {
    const messages: Messages = fr;
    expect(
      problemDetail(
        {
          path: "accounts.0.id",
          message: "Duplicate id \"a_1\".",
          code: "duplicateId",
          params: { id: "a_1" },
        },
        messages,
      ),
    ).toBe("Identifiant en double « a_1 ».");
    expect(
      problemDetail(
        {
          path: "you.planEndAge",
          message: "Plan end age must be later than the plan start age.",
          code: "planEnd",
        },
        messages,
      ),
    ).toContain("postérieur");
    expect(
      problemDetail(
        {
          path: "accounts.0.contributor",
          message: 'Unknown person id "person_9".',
          code: "unknownContributor",
          params: { id: "person_9" },
        },
        messages,
      ),
    ).toBe("Identifiant de personne inconnu « person_9 ».");
    expect(
      problemDetail(
        {
          path: "you.planStartAge",
          message: "Too small",
          code: "tooSmall",
          params: { minimum: 50 },
        },
        messages,
      ),
    ).toBe("doit être au moins 50.");
    expect(
      problemDetail(
        {
          path: "household.persons.0.cpp.startAge",
          message:
            "CPP/QPP retirement starts at 65 when CPP/QPP disability is present.",
          code: "cppDisabilityOverlap",
        },
        messages,
      ),
    ).toContain("65 ans");
    expect(
      problemDetail(
        {
          path: "accounts.0.startingContributionBasis",
          message:
            "Contributions in the starting balance cannot exceed the starting balance.",
          code: "rdspBasisExceedsBalance",
        },
        messages,
      ),
    ).toContain("solde de départ");
  });
});
