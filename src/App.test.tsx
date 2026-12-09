import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { serializeScenario } from "./io/json";
import { ORIENTATION_STORAGE_KEY } from "./io/storage";
import { LOCALE_STORAGE_KEY } from "./ui/i18n/preference";
import { SAMPLE_SCENARIO } from "./schema/samples";
import { App } from "./App";

const NOW = "2026-12-03T15:04:05.000Z";

// Import reads the file through an async `text()`/FileReader path, which can
// exceed the 1 s default wait under CI load.
const IMPORT_TIMEOUT = 5000;

function renderApp() {
  return render(<App today="2026-12-03" now={() => NOW} />);
}

const originalMatchMedia = window.matchMedia;

function useMobileViewport() {
  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    writable: true,
    value: vi.fn((query: string) => ({
      matches: query.includes("760px"),
      media: query,
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  });
}

afterEach(() => {
  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    writable: true,
    value: originalMatchMedia,
  });
});

function openPlansMenu() {
  fireEvent.click(screen.getByRole("button", { name: /^Plans$/ }));
}

function startNewPlan() {
  openPlansMenu();
  fireEvent.click(screen.getByRole("button", { name: /^New plan/ }));
}

describe("App", () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.history.replaceState(null, "", "/");
  });

  it("lands on the default sample results", () => {
    renderApp();

    expect(
      screen.getByRole("heading", {
        level: 1,
        name: "Public-sector pension",
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", {
        name: /Canadian Retirement & Debt Wayfinder/,
      }),
    ).toBeInTheDocument();
    expect(screen.getByText("Sample plan")).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: /the whole plan, in one line/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Make it yours" }),
    ).toBeInTheDocument();
  });

  it("dismisses the first-run note and remembers it", () => {
    useMobileViewport();
    const first = renderApp();

    expect(
      screen.getByRole("region", { name: /New here/ }),
    ).toBeInTheDocument();
    fireEvent.click(
      screen.getByRole("button", { name: "Dismiss introduction" }),
    );
    expect(
      screen.queryByRole("region", { name: /New here/ }),
    ).not.toBeInTheDocument();
    expect(window.localStorage.getItem(ORIENTATION_STORAGE_KEY)).toContain(
      "dismissedAt",
    );

    first.unmount();
    renderApp();
    expect(
      screen.queryByRole("region", { name: /New here/ }),
    ).not.toBeInTheDocument();
  });

  it("switches samples from the header menu", () => {
    renderApp();
    openPlansMenu();
    fireEvent.click(
      screen.getByRole("button", { name: /Single renter with a car loan/ }),
    );

    expect(
      screen.getByRole("heading", {
        level: 1,
        name: "Single renter with a car loan",
      }),
    ).toBeInTheDocument();
  });

  it("customizes a sample into the editor and returns to plan results", () => {
    renderApp();
    fireEvent.click(screen.getByRole("button", { name: "Make it yours" }));

    expect(
      screen.getByRole("heading", { level: 1, name: "Build your plan" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Sample copied into your plan")).toBeInTheDocument();

    fireEvent.click(
      screen.getAllByRole("button", { name: "View results" })[0]!,
    );
    expect(
      screen.getByRole("heading", {
        level: 1,
        name: "Public-sector pension",
      }),
    ).toBeInTheDocument();
    expect(screen.getByText("Saved plan")).toBeInTheDocument();
  });

  it("starts from scratch at You and names Birth date", () => {
    renderApp();
    fireEvent.click(screen.getByText("Start from scratch"));

    expect(
      document.getElementById("field-household-persons-0-birthDate"),
    ).toHaveFocus();
    expect(screen.getByText(/Next:/)).toHaveTextContent("Birth date");
  });

  it("blocks results and explains the missing identity fields", () => {
    renderApp();
    startNewPlan();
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

  it("restores an autosaved draft after a reload and lands on its results", async () => {
    const first = renderApp();

    fireEvent.click(screen.getByRole("button", { name: "Make it yours" }));
    await waitFor(() => {
      expect(screen.getByText(/Autosaved in this browser/i)).toBeInTheDocument();
    });

    first.unmount();

    renderApp();
    expect(
      screen.getByRole("heading", {
        level: 1,
        name: "Public-sector pension",
      }),
    ).toBeInTheDocument();
    expect(screen.getByText("Saved plan")).toBeInTheDocument();

    openPlansMenu();
    fireEvent.click(
      screen.getByRole("button", { name: /Browse all samples/ }),
    );
    expect(
      screen.getByRole("heading", {
        level: 2,
        name: "Public-sector pension",
      }),
    ).toBeInTheDocument();
  });

  it("moves between views with popstate history state", () => {
    renderApp();

    act(() => {
      window.dispatchEvent(
        new PopStateEvent("popstate", {
          state: { view: "gallery", sampleId: null },
        }),
      );
    });
    expect(
      screen.getByRole("heading", { level: 1, name: /start with a plan/i }),
    ).toBeInTheDocument();

    act(() => {
      window.dispatchEvent(
        new PopStateEvent("popstate", {
          state: { view: "results", sampleId: "renter-car-loan" },
        }),
      );
    });
    expect(
      screen.getByRole("heading", {
        level: 1,
        name: "Single renter with a car loan",
      }),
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

    expect(
      await screen.findByRole(
        "heading",
        { level: 1, name: "Build your plan" },
        { timeout: IMPORT_TIMEOUT },
      ),
    ).toBeInTheDocument();
    expect(screen.getByText("Plan imported")).toBeInTheDocument();
    expect(screen.getByText(/Loaded from file/)).toBeInTheDocument();
  });

  it("surfaces an import failure on the results view without leaving it", async () => {
    renderApp();

    const input = screen.getByLabelText(
      "Import a Three Oceans JSON file",
    ) as HTMLInputElement;
    const file = new File(["{oops"], "broken.json", {
      type: "application/json",
    });
    fireEvent.change(input, { target: { files: [file] } });

    expect(
      await screen.findByText(
        "This file is not valid JSON",
        {},
        { timeout: IMPORT_TIMEOUT },
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", {
        level: 1,
        name: "Public-sector pension",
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
    fireEvent.click(screen.getByRole("button", { name: "Make it yours" }));
    fireEvent.click(screen.getByRole("button", { name: "Download JSON" }));

    expect(screen.getByText(/Last saved to file/)).toBeInTheDocument();
    expect(createObjectURL).toHaveBeenCalledOnce();
    expect(revokeObjectURL).toHaveBeenCalledOnce();

    click.mockRestore();
  });

  it("opens the browser print dialog from the results view", () => {
    const print = vi.spyOn(window, "print").mockImplementation(() => {});

    renderApp();
    fireEvent.click(screen.getByRole("button", { name: "Print report" }));

    expect(print).toHaveBeenCalledOnce();
    print.mockRestore();
  });

  it("opens the model scope from the header and keeps the plan underneath", () => {
    renderApp();

    fireEvent.click(
      screen.getAllByRole("button", { name: "What the model does" })[0]!,
    );

    expect(
      screen.getByRole("dialog", {
        name: "What Three Oceans does — and doesn't do",
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", {
        level: 2,
        name: "What Three Oceans does — and doesn't do",
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "What it does not model" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { level: 1, name: "Public-sector pension" }),
    ).toBeInTheDocument();
    expect(screen.getAllByRole("contentinfo")).toHaveLength(1);

    fireEvent.click(
      screen.getByRole("button", { name: "Close the model scope" }),
    );
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(
      screen.getByRole("heading", { level: 1, name: "Public-sector pension" }),
    ).toBeInTheDocument();
  });

  it("opens the model scope from the mobile More panel", () => {
    useMobileViewport();
    renderApp();

    const more = document.querySelector<HTMLButtonElement>(
      'button[aria-controls="header-actions"]',
    );
    const panel = document.getElementById("header-actions");
    if (!more || !panel) throw new Error("missing More panel");
    fireEvent.click(more);
    const modelButton = panel.querySelector<HTMLButtonElement>(
      'button[aria-haspopup="dialog"]',
    );
    if (!modelButton) throw new Error("missing model-scope action");
    fireEvent.click(modelButton);

    expect(
      screen.getByRole("dialog", {
        name: "What Three Oceans does — and doesn't do",
      }),
    ).toBeInTheDocument();
    fireEvent.click(
      screen.getByRole("button", { name: "Close the model scope" }),
    );
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("opens the model scope from the footer", () => {
    renderApp();

    fireEvent.click(
      within(screen.getByRole("contentinfo")).getByRole("button", {
        name: "What the model does",
      }),
    );

    expect(
      screen.getByRole("dialog", {
        name: "What Three Oceans does — and doesn't do",
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "What it does not model" }),
    ).toBeInTheDocument();
  });

  it("opens the model scope from the first-run note", () => {
    useMobileViewport();
    renderApp();

    const note = screen.getByRole("region", { name: /New here/ });
    fireEvent.click(
      within(note).getByRole("button", { name: "What the model does" }),
    );

    expect(
      screen.getByRole("dialog", {
        name: "What Three Oceans does — and doesn't do",
      }),
    ).toBeInTheDocument();
  });

  it("renders the shared footer once on results, editor, and gallery", () => {
    renderApp();

    expect(screen.getAllByRole("contentinfo")).toHaveLength(1);

    fireEvent.click(screen.getByRole("button", { name: "Make it yours" }));
    expect(screen.getAllByRole("contentinfo")).toHaveLength(1);

    openPlansMenu();
    fireEvent.click(screen.getByRole("button", { name: /Browse all samples/ }));
    expect(screen.getAllByRole("contentinfo")).toHaveLength(1);

    expect(screen.getByRole("link", { name: "License" })).toHaveAttribute(
      "href",
      `${import.meta.env.BASE_URL}legal/license.html`,
    );
    expect(screen.getByRole("link", { name: "Notice" })).toHaveAttribute(
      "href",
      `${import.meta.env.BASE_URL}legal/notice.html`,
    );
    expect(screen.getByRole("link", { name: "Source code" })).toHaveAttribute(
      "href",
      "https://github.com/davidjpeacock/three-oceans",
    );
  });
  it("persists a language change and updates the document language", () => {
    renderApp();

    fireEvent.click(screen.getByRole("button", { name: "Français" }));

    expect(window.localStorage.getItem(LOCALE_STORAGE_KEY)).toBe("fr-CA");
    expect(document.documentElement.lang).toBe("fr-CA");
  });

  it("renders the shell in French and updates the document metadata", () => {
    render(<App today="2026-12-03" now={() => NOW} locale="fr-CA" />);

    expect(document.documentElement.lang).toBe("fr-CA");
    expect(document.title).toContain("Guide canadien");
    expect(
      screen.getByRole("link", { name: "Passer au sommaire du plan" }),
    ).toBeInTheDocument();
  });

  it("restores a persisted language after a reload", () => {
    const first = renderApp();
    fireEvent.click(screen.getByRole("button", { name: "Français" }));
    first.unmount();

    renderApp();

    expect(document.documentElement.lang).toBe("fr-CA");
    expect(
      screen.getByRole("button", { name: "Français" }),
    ).toHaveAttribute("aria-pressed", "true");
  });

});
