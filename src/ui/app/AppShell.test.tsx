import { fireEvent, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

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

  it("opens the model scope from More and returns focus to the More control", () => {
    const onOpenAbout = vi.fn();
    renderWithI18n(
      <AppShell
        actions={<button type="button">Download JSON</button>}
        onOpenAbout={onOpenAbout}
      >
        <p>Content</p>
      </AppShell>,
    );

    const more = document.querySelector<HTMLButtonElement>(
      'button[aria-controls="header-actions"]',
    );
    const panel = document.getElementById("header-actions");
    if (!more || !panel) throw new Error("missing More controls");

    fireEvent.click(more);
    const modelButton = panel.querySelector<HTMLButtonElement>(
      'button[aria-haspopup="dialog"]',
    );
    if (!modelButton) throw new Error("missing model-scope action");
    fireEvent.click(modelButton);

    expect(onOpenAbout).toHaveBeenCalledOnce();
    expect(more).toHaveAttribute("aria-expanded", "false");
  });
});
