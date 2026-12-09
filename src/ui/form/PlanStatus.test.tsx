import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { createBlankDraft } from "./draft";
import { renderWithI18n } from "../i18n/test-support";
import { PlanStatus } from "./PlanStatus";

const NOW = "2026-12-03T15:04:05.000Z";

describe("PlanStatus", () => {
  it("names the next field instead of only counting errors", () => {
    const draft = createBlankDraft(NOW);
    renderWithI18n(
      <PlanStatus
        autosave={{ status: "idle" }}
        lastFile={null}
        draft={draft}
        errors={[
          {
            path: "household.persons.0.birthDate",
            message: "Birth date: Use a YYYY-MM-DD date.",
          },
          {
            path: "household.province",
            message: "Province: choose a valid option.",
          },
        ]}
        exportDisabled
        onExport={() => undefined}
      />,
    );

    expect(screen.getByText(/Next:/)).toHaveTextContent("Next: Birth date");
    expect(screen.getByText(/Next:/)).toHaveTextContent(
      "Use a YYYY-MM-DD date.",
    );
    expect(screen.getByText(/Next:/)).toHaveTextContent(
      "2 fields need attention",
    );
  });
});
