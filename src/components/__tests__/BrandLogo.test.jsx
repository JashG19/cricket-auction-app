import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { BrandLogo } from "../BrandLogo";

describe("BrandLogo", () => {
  it("shows the BidBlitz wordmark by default", () => {
    render(<BrandLogo />);
    expect(screen.getByTestId("bidblitz-logo").textContent).toBe("BidBlitz");
  });

  it("icon-only mode keeps an accessible BidBlitz name", () => {
    render(<BrandLogo showWordmark={false} />);
    expect(screen.getByAltText("BidBlitz")).toBeTruthy();
    expect(screen.getByTestId("bidblitz-logo").textContent).toBe("");
  });
});
