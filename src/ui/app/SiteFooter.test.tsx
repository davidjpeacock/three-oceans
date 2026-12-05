import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { ENGINE_VERSION } from "../../model/version";
import { SiteFooter } from "./SiteFooter";

describe("SiteFooter", () => {
  it("renders one contentinfo landmark with the educational disclaimer", () => {
    render(<SiteFooter baseUrl="/" />);

    const footer = screen.getByRole("contentinfo");
    expect(footer).toHaveTextContent("Educational modelling only");
    expect(footer).toHaveTextContent("Not financial, tax, or legal advice");
  });

  it("resolves in-site links from the site base path", () => {
    render(<SiteFooter baseUrl="/" />);

    const legal = screen.getByRole("navigation", { name: "Legal" });
    expect(within(legal).getByRole("link", { name: "License" })).toHaveAttribute(
      "href",
      "/legal/license.html",
    );
    expect(
      within(legal).getByRole("link", { name: "Third-party notices" }),
    ).toHaveAttribute("href", "/legal/third-party-notices.html");
    expect(
      screen.getByRole("link", { name: "Read the full disclaimer" }),
    ).toHaveAttribute("href", "/legal/disclaimer.html");
  });

  it("keeps a nested base path and tolerates a missing trailing slash", () => {
    render(<SiteFooter baseUrl="/three-oceans" />);

    expect(screen.getByRole("link", { name: "License" })).toHaveAttribute(
      "href",
      "/three-oceans/legal/license.html",
    );
    expect(
      screen.getByRole("link", { name: "Read the full disclaimer" }),
    ).toHaveAttribute("href", "/three-oceans/legal/disclaimer.html");
  });

  it("omits the source link until a public source URL exists", () => {
    const { rerender } = render(<SiteFooter baseUrl="/" />);

    expect(
      screen.queryByRole("link", { name: "Source code" }),
    ).not.toBeInTheDocument();

    rerender(
      <SiteFooter baseUrl="/" sourceUrl="https://example.com/three-oceans" />,
    );

    expect(screen.getByRole("link", { name: "Source code" })).toHaveAttribute(
      "href",
      "https://example.com/three-oceans",
    );
  });

  it("states the app version, engine version, copyright, and license", () => {
    render(<SiteFooter baseUrl="/" version="1.2.3" />);

    const footer = screen.getByRole("contentinfo");
    expect(footer).toHaveTextContent("Three Oceans v1.2.3");
    expect(footer).toHaveTextContent(`engine ${ENGINE_VERSION}`);
    expect(footer).toHaveTextContent("© 2026 David Peacock and Melanie Burns");
    expect(footer).toHaveTextContent("GPL-3.0-only");
  });
});
