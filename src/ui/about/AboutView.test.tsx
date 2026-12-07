import { fireEvent, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { renderWithI18n } from "../i18n/test-support";
import { AboutView } from "./AboutView";

describe("AboutView", () => {
  it("renders the model scope and glossary and focuses the title", () => {
    renderWithI18n(<AboutView onBack={vi.fn()} />);

    const title = screen.getByRole("heading", {
      level: 1,
      name: "What Three Oceans does — and doesn't do",
    });
    expect(title).toHaveFocus();
    expect(
      screen.getByRole("heading", { name: "What it does not model" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Words on the results screen" }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Single-individual model/),
    ).toBeInTheDocument();
    expect(screen.getByText("OAS clawback")).toBeInTheDocument();
  });

  it("returns to the previous view from the back control", () => {
    const onBack = vi.fn();
    renderWithI18n(<AboutView onBack={onBack} />);

    fireEvent.click(screen.getByRole("button", { name: "Back" }));
    expect(onBack).toHaveBeenCalledOnce();
  });

  it("renders in French through the same catalogue", () => {
    renderWithI18n(<AboutView onBack={vi.fn()} />, { locale: "fr-CA" });

    expect(
      screen.getByRole("heading", {
        level: 1,
        name: "Ce que Three Oceans fait — et ne fait pas",
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Ce que le modèle ne fait pas" }),
    ).toBeInTheDocument();
    expect(screen.getByText("REER / FERR")).toBeInTheDocument();
    expect(screen.getByText("Récupération de la SV")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Retour" }),
    ).toBeInTheDocument();
  });
});
