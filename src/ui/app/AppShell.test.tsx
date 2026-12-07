import { fireEvent, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { renderWithI18n } from "../i18n/test-support";
import { AppShell } from "./AppShell";

describe("AppShell", () => {
  it("toggles the More actions panel and returns focus on Escape", () => {
    renderWithI18n(
      <AppShell actions={<button type="button">Download JSON</button>}>
        <p>Content</p>
      </AppShell>,
    );

    // CSS hides More on desktop, but the control still owns the disclosure
    // state that the mobile layout uses.
    const more = document.querySelector<HTMLButtonElement>(
      'button[aria-controls="header-actions"]',
    );
    if (!more) throw new Error("missing More control");
    expect(more).toHaveAttribute("aria-expanded", "false");

    fireEvent.click(more);
    expect(more).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByText("Download JSON").closest("[data-open]")).toHaveAttribute(
      "data-open",
      "true",
    );

    fireEvent.keyDown(document, { key: "Escape" });
    expect(more).toHaveAttribute("aria-expanded", "false");
    expect(more).toHaveFocus();
  });
});
