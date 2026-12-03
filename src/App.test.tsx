import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { App } from "./App";

describe("App", () => {
  it("introduces the product and its privacy promise", () => {
    render(<App />);
    expect(
      screen.getByRole("heading", { name: "Three Oceans" }),
    ).toBeInTheDocument();
    expect(screen.getByText(/nothing is uploaded/i)).toBeInTheDocument();
  });
});
