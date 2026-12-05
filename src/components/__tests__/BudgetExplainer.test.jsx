import { describe, it, expect, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { BudgetExplainer } from "../BudgetExplainer";

afterEach(cleanup);

const slider = () => screen.getByLabelText(/Your bid on Jeet Dave/);
const status = () => screen.getByRole("status").textContent;
const setBid = (value) => fireEvent.change(slider(), { target: { value: String(value) } });

describe("BudgetExplainer", () => {
  it("explains the terms without a formula", () => {
    render(<BudgetExplainer />);
    expect(screen.getByText(/spare money/)).toBeTruthy();
    expect(screen.queryByText(/−|=/)).toBeNull();
  });

  it("uses the real max bid for the example team (₹1,850)", () => {
    render(<BudgetExplainer />);
    expect(status()).toContain("₹1,850");
    expect(screen.getByText("₹1,400")).toBeTruthy(); // kept for the other 5 players
  });

  it("shows how much is left vs needed when over the max", () => {
    render(<BudgetExplainer />);
    setBid(1900);
    expect(screen.getByText("₹1,350")).toBeTruthy();
    expect(screen.getByText("need ₹1,400")).toBeTruthy();
  });

  it("says fine below the max bid", () => {
    render(<BudgetExplainer />);
    setBid(1200);
    expect(status()).toMatch(/Fine/);
    expect(screen.getByText("₹650")).toBeTruthy(); // spare = 1,850 - 1,200
  });

  it("marks exactly ₹1,850 as the max bid", () => {
    render(<BudgetExplainer />);
    setBid(1850);
    expect(status()).toMatch(/is your max bid/);
  });

  it("warns one step above the max bid", () => {
    render(<BudgetExplainer />);
    setBid(1900);
    expect(status()).toMatch(/Too high/);
    expect(status()).toContain("₹50 short");
  });

  it("slider starts at the base price and reaches the max bid in ₹50 steps", () => {
    render(<BudgetExplainer />);
    const s = slider();
    expect(s.min).toBe("200");
    expect(s.max).toBe("3250");
    expect((1850 - Number(s.min)) % Number(s.step)).toBe(0);
  });
});
