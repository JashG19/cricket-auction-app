import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { BrandLogo } from "../BrandLogo";

describe("BrandLogo", () => {
  it("shows the full BidBlitz logo by default", () => {
    render(<BrandLogo />);
    const img = screen.getByAltText("BidBlitz");
    expect(img.getAttribute("src")).toContain("bidblitz-logo-on-dark");
  });

  it("icon-only mode shows the B icon with an accessible BidBlitz name", () => {
    render(<BrandLogo showWordmark={false} />);
    const img = screen.getByAltText("BidBlitz");
    expect(img.getAttribute("src")).toContain("bidblitz-icon-on-dark");
  });

  it("light tone uses the logo made for light backgrounds", () => {
    render(<BrandLogo tone="light" />);
    expect(screen.getByAltText("BidBlitz").getAttribute("src")).toContain(
      "bidblitz-logo-on-light",
    );
  });
});
