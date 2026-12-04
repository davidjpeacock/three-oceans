import {
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { serializeScenario } from "./io/json";
import { SAMPLE_SCENARIO } from "./schema/samples";
import { App } from "./App";

const NOW = "2026-12-03T15:04:05.000Z";

function renderApp() {
  return render(<App today="2026-12-03" now={() => NOW} />);
}

describe("App", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("lands on the sample gallery", () => {
    renderApp();

    expect(
      screen.getByRole("heading", {
        level: 1,
        name: /start with a plan/i,
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Public-sector pension" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Single renter with a car loan" }),
    ).toBeInTheDocument();
    expect(screen.getByText(/nothing is uploaded/i)).toBeInTheDocument();
  });

  it("opens a sample in the editor and then the results view", () => {
    renderApp();

    fireEvent.click(
      screen.getAllByRole("button", { name: "Use this sample" })[0]!,
    );

    expect(
      screen.getByRole("heading", { level: 1, name: "Build your plan" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "You", level: 2 }),
    ).toBeInTheDocument();

    fireEvent.click(
      screen.getAllByRole("button", { name: "View results" })[0]!,
    );

    expect(
      screen.getByRole("heading", {
        level: 1,
        name: "Your retirement plan",
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: /the whole plan, in one line/i }),
    ).toBeInTheDocument();
  });

  it("blocks results and explains the missing identity fields", () => {
    renderApp();

    fireEvent.click(
      screen.getByRole("button", { name: "Start from scratch" }),
    );
    fireEvent.click(
      screen.getAllByRole("button", { name: "View results" })[0]!,
    );

    expect(
      screen.getByRole("heading", { name: /fix .* fields before viewing/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /Birth date.*YYYY-MM-DD/i }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("heading", { name: "Your retirement plan" }),
    ).not.toBeInTheDocument();
  });

  it("restores an autosaved draft after a reload", async () => {
    const first = renderApp();

    fireEvent.click(
      screen.getAllByRole("button", { name: "Use this sample" })[0]!,
    );

    await waitFor(() => {
      expect(screen.getByText(/Autosaved in this browser/i)).toBeInTheDocument();
    });

    first.unmount();

    renderApp();
    expect(
      screen.getByRole("heading", { name: "Continue your saved plan" }),
    ).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole("button", { name: "Continue planning" }),
    );

    expect(
      screen.getByRole("heading", { level: 1, name: "Build your plan" }),
    ).toBeInTheDocument();
  });

  it("imports a scenario file without a result payload", async () => {
    renderApp();

    const input = screen.getByLabelText(
      "Import a Three Oceans JSON file",
    ) as HTMLInputElement;
    const file = new File(
      [serializeScenario(SAMPLE_SCENARIO)],
      "three-oceans-plan.json",
      { type: "application/json" },
    );

    fireEvent.change(input, { target: { files: [file] } });

    await waitFor(() => {
      expect(
        screen.getByRole("heading", { level: 1, name: "Build your plan" }),
      ).toBeInTheDocument();
    });
    expect(screen.getByText("Plan imported")).toBeInTheDocument();
    expect(screen.getByText(/Loaded from file/)).toBeInTheDocument();
  });

  it("surfaces an import failure on the results view without leaving it", async () => {
    renderApp();
    fireEvent.click(
      screen.getAllByRole("button", { name: "Use this sample" })[0]!,
    );
    fireEvent.click(
      screen.getAllByRole("button", { name: "View results" })[0]!,
    );

    const input = screen.getByLabelText(
      "Import a Three Oceans JSON file",
    ) as HTMLInputElement;
    const file = new File(["{oops"], "broken.json", {
      type: "application/json",
    });
    fireEvent.change(input, { target: { files: [file] } });

    await waitFor(() => {
      expect(
        screen.getByText("This file is not valid JSON"),
      ).toBeInTheDocument();
    });
    expect(
      screen.getByRole("heading", {
        level: 1,
        name: "Your retirement plan",
      }),
    ).toBeInTheDocument();
  });

  it("updates the file indicator after a download", async () => {
    const createObjectURL = vi.fn(() => "blob:test");
    const revokeObjectURL = vi.fn();
    Object.defineProperty(URL, "createObjectURL", {
      value: createObjectURL,
      configurable: true,
    });
    Object.defineProperty(URL, "revokeObjectURL", {
      value: revokeObjectURL,
      configurable: true,
    });
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => {});

    renderApp();
    fireEvent.click(
      screen.getAllByRole("button", { name: "Use this sample" })[0]!,
    );
    fireEvent.click(screen.getByRole("button", { name: "Download JSON" }));

    expect(screen.getByText(/Last saved to file/)).toBeInTheDocument();
    expect(createObjectURL).toHaveBeenCalledOnce();
    expect(revokeObjectURL).toHaveBeenCalledOnce();

    click.mockRestore();
  });
});
