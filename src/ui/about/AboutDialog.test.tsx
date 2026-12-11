import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { useState } from "react";
import { describe, expect, it } from "vitest";

import { renderWithI18n } from "../i18n/test-support";
import { AboutDialog } from "./AboutDialog";

function Harness() {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        Open model scope
      </button>
      {open ? <AboutDialog onClose={() => setOpen(false)} /> : null}
    </>
  );
}

function openDialog() {
  const trigger = screen.getByRole("button", {
    name: "Open model scope",
  });
  trigger.focus();
  fireEvent.click(trigger);
  return { trigger, dialog: screen.getByRole("dialog") };
}

describe("AboutDialog", () => {
  it("renders the model scope and glossary and focuses the close control", async () => {
    renderWithI18n(<Harness />);
    const { dialog } = openDialog();

    expect(dialog).toHaveAccessibleName(
      "What Three Oceans does — and doesn't do",
    );
    expect(
      screen.getByRole("heading", { name: "What it models" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "What it does not model" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Words on the results screen" }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Add a partner to compute a two-person plan/),
    ).toBeInTheDocument();
    expect(screen.getByText("OAS clawback")).toBeInTheDocument();
    expect(screen.getByText("GIS")).toBeInTheDocument();
    expect(
      screen.getByText(/projected balances and table figures stay nominal/),
    ).toBeInTheDocument();
    expect(within(dialog).getAllByRole("button")).toHaveLength(1);

    await waitFor(() => {
      expect(
        screen.getByRole("button", { name: "Close the model scope" }),
      ).toHaveFocus();
    });
  });

  it("closes from the close control and restores focus to the trigger", () => {
    renderWithI18n(<Harness />);
    const { trigger } = openDialog();

    fireEvent.click(
      screen.getByRole("button", { name: "Close the model scope" }),
    );

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
  });

  it("closes from Escape and from a backdrop click", () => {
    renderWithI18n(<Harness />);
    const first = openDialog();

    fireEvent(
      first.dialog,
      new Event("cancel", { bubbles: true, cancelable: true }),
    );
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    const second = openDialog();
    fireEvent.click(second.dialog);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("renders in French through the same catalogue", () => {
    renderWithI18n(<Harness />, { locale: "fr-CA" });
    openDialog();

    expect(
      screen.getByRole("heading", {
        level: 2,
        name: "Ce que Three Oceans fait — et ne fait pas",
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Ce que le modèle couvre" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Ce que le modèle ne fait pas" }),
    ).toBeInTheDocument();
    expect(screen.getByText("REER / FERR")).toBeInTheDocument();
    expect(screen.getByText("Récupération de la SV")).toBeInTheDocument();
    expect(screen.getByText("SRG")).toBeInTheDocument();
    expect(
      screen.getByText(/les soldes projetés et les chiffres des tableaux restent nominaux/),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Fermer la portée du modèle" }),
    ).toBeInTheDocument();
  });
});
