import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { ENGINE_VERSION } from "../../model/version";
import { renderWithI18n } from "../i18n/test-support";
import { SiteFooter } from "./SiteFooter";

describe("SiteFooter", () => {
  it("renders one contentinfo landmark with the educational disclaimer", () => {
    renderWithI18n(<SiteFooter baseUrl="/" />);

    const footer = screen.getByRole("contentinfo");
    expect(footer).toHaveTextContent("Educational modelling only");
    expect(footer).toHaveTextContent("Not financial, tax, or legal advice");
  });

  it("resolves in-site links from the site base path", () => {
    renderWithI18n(<SiteFooter baseUrl="/" />);

    const legal = screen.getByRole("navigation", { name: "Legal" });
    expect(within(legal).getByRole("link", { name: "License" })).toHaveAttribute(
      "href",
      "/legal/license.html",
    );
    expect(within(legal).getByRole("link", { name: "Notice" })).toHaveAttribute(
      "href",
      "/legal/notice.html",
    );
    expect(
      within(legal).getByRole("link", { name: "Third-party notices" }),
    ).toHaveAttribute("href", "/legal/third-party-notices.html");
    expect(
      screen.getByRole("link", { name: "Read the full disclaimer" }),
    ).toHaveAttribute("href", "/legal/disclaimer.html");
    expect(
      screen.getByRole("link", { name: "What the model does" }),
    ).toHaveAttribute("href", "/about.html");
  });

  it("keeps a nested base path and tolerates a missing trailing slash", () => {
    renderWithI18n(<SiteFooter baseUrl="/three-oceans" />);

    expect(screen.getByRole("link", { name: "License" })).toHaveAttribute(
      "href",
      "/three-oceans/legal/license.html",
    );
    expect(
      screen.getByRole("link", { name: "Read the full disclaimer" }),
    ).toHaveAttribute("href", "/three-oceans/legal/disclaimer.html");
    expect(
      screen.getByRole("link", { name: "What the model does" }),
    ).toHaveAttribute("href", "/three-oceans/about.html");
  });

  it("renders the GitHub source link when a source URL exists", () => {
    const { rerender } = renderWithI18n(<SiteFooter baseUrl="/" />);

    expect(
      screen.queryByRole("link", { name: "Source code" }),
    ).not.toBeInTheDocument();

    rerender(
      <SiteFooter baseUrl="/" sourceUrl="https://example.com/three-oceans" />,
    );

    const link = screen.getByRole("link", { name: "Source code" });
    expect(link).toHaveAttribute("href", "https://example.com/three-oceans");
    expect(link).toHaveTextContent("Source code");

    const icon = link.querySelector("svg");
    expect(icon).not.toBeNull();
    expect(icon).toHaveAttribute("aria-hidden", "true");
    expect(icon).toHaveAttribute("focusable", "false");

    expect(
      screen.getByText("Source code: https://example.com/three-oceans"),
    ).toBeInTheDocument();
  });

  it("states the app version, engine version, copyright, and license", () => {
    renderWithI18n(<SiteFooter baseUrl="/" version="1.2.3" />);

    const footer = screen.getByRole("contentinfo");
    expect(footer).toHaveTextContent("Three Oceans v1.2.3");
    expect(footer).toHaveTextContent(`engine ${ENGINE_VERSION}`);
    expect(footer).toHaveTextContent("© 2026 David Peacock and Melanie Burns");
    expect(footer).toHaveTextContent("GPL-3.0-only");
  });
});
