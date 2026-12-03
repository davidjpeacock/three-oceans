import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { App } from "./App";

describe("App", () => {
  it("renders the sample results view and its privacy promise", () => {
    render(<App today="2026-12-03" />);

    expect(
      screen.getByRole("heading", {
        level: 1,
        name: "Canadian Retirement & Debt Wayfinder",
      }),
    ).toBeInTheDocument();
    expect(screen.getByText(/nothing is uploaded/i)).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: /the whole plan, in one line/i }),
    ).toBeInTheDocument();
  });
});
