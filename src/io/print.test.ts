import { afterEach, describe, expect, it, vi } from "vitest";

import { printReport } from "./print";

describe("printReport", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("opens the browser print dialog", () => {
    const print = vi.spyOn(window, "print").mockImplementation(() => {});

    printReport();

    expect(print).toHaveBeenCalledOnce();
  });
});
