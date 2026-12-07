import { fireEvent, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { renderWithI18n } from "../i18n/test-support";
import { ConfirmDialog } from "./ConfirmDialog";

function renderDialog(
  overrides: Partial<{
    onConfirm: () => void;
    onCancel: () => void;
  }> = {},
) {
  return renderWithI18n(
    <ConfirmDialog
      title="Replace your current plan?"
      description="This will replace your saved plan with a copy of the sample."
      confirmLabel="Replace my plan"
      cancelLabel="Keep my plan"
      onConfirm={overrides.onConfirm ?? vi.fn()}
      onCancel={overrides.onCancel ?? vi.fn()}
    />,
  );
}

describe("ConfirmDialog", () => {
  it("opens, focuses the keep action, and confirms", async () => {
    const onConfirm = vi.fn();
    renderDialog({ onConfirm });

    const dialog = screen.getByRole("dialog", {
      name: "Replace your current plan?",
    });
    expect(dialog).toBeInTheDocument();
    expect(dialog).toHaveAttribute("open");
    expect(
      screen.getByText(
        "This will replace your saved plan with a copy of the sample.",
      ),
    ).toBeInTheDocument();

    const keep = screen.getByRole("button", { name: "Keep my plan" });
    await waitFor(() => expect(keep).toHaveFocus());

    fireEvent.click(screen.getByRole("button", { name: "Replace my plan" }));
    expect(onConfirm).toHaveBeenCalledOnce();
  });

  it("cancels from the action and the backdrop", () => {
    const onCancel = vi.fn();
    renderDialog({ onCancel });

    fireEvent.click(screen.getByRole("button", { name: "Keep my plan" }));
    expect(onCancel).toHaveBeenCalledTimes(1);

    const dialog = screen.getByRole("dialog");
    fireEvent.click(dialog);
    expect(onCancel).toHaveBeenCalledTimes(2);
  });
});
