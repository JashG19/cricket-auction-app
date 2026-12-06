import { describe, it, expect } from "vitest";
import { renderHook } from "@testing-library/react";
import { useSettledBid } from "../useSettledBid";

const setup = (playerId, liveBid, basePrice) =>
  renderHook((p) => useSettledBid(p.playerId, p.liveBid, p.basePrice), {
    initialProps: { playerId, liveBid, basePrice },
  });

describe("useSettledBid", () => {
  it("shows the live bid for the player already on screen when the page opens", () => {
    const { result } = setup("p1", 650, 200);
    expect(result.current).toBe(650);
  });

  it("never goes below the base price", () => {
    const { result, rerender } = setup("p1", 0, 200);
    expect(result.current).toBe(200);
    rerender({ playerId: "p1", liveBid: 150, basePrice: 200 });
    expect(result.current).toBe(200);
  });

  it("ignores the last player's bid until the new player's bid arrives", () => {
    const { result, rerender } = setup("p1", 1200, 700);
    // New player published first, bid still the old ₹1,200
    rerender({ playerId: "p2", liveBid: 1200, basePrice: 200 });
    expect(result.current).toBe(200);
    // Bid reset to the base price arrives
    rerender({ playerId: "p2", liveBid: 200, basePrice: 200 });
    expect(result.current).toBe(200);
    // Bidding goes on as normal
    rerender({ playerId: "p2", liveBid: 250, basePrice: 200 });
    expect(result.current).toBe(250);
  });

  it("follows the bid again after it settles, even back to the old number", () => {
    const { result, rerender } = setup("p1", 1200, 700);
    rerender({ playerId: "p2", liveBid: 1200, basePrice: 700 });
    expect(result.current).toBe(700);
    rerender({ playerId: "p2", liveBid: 700, basePrice: 700 });
    rerender({ playerId: "p2", liveBid: 1100, basePrice: 700 });
    rerender({ playerId: "p2", liveBid: 1200, basePrice: 700 });
    expect(result.current).toBe(1200);
  });

  it("follows the bid if the new player's first bid comes before the reset", () => {
    const { result, rerender } = setup("p1", 1200, 700);
    rerender({ playerId: "p2", liveBid: 1200, basePrice: 200 });
    rerender({ playerId: "p2", liveBid: 300, basePrice: 200 });
    expect(result.current).toBe(300);
  });

  it("is not fooled when the old bid equals the new base price", () => {
    const { result, rerender } = setup("p1", 400, 400);
    rerender({ playerId: "p2", liveBid: 400, basePrice: 400 });
    expect(result.current).toBe(400);
    rerender({ playerId: "p2", liveBid: 450, basePrice: 400 });
    expect(result.current).toBe(450);
  });

  it("takes the first player after loading at face value", () => {
    const { result, rerender } = setup(null, 0, 0);
    rerender({ playerId: "p1", liveBid: 900, basePrice: 700 });
    expect(result.current).toBe(900);
  });

  it("treats numeric and string ids for the same player as the same", () => {
    const { result, rerender } = setup(5, 800, 200);
    rerender({ playerId: "5", liveBid: 800, basePrice: 200 });
    expect(result.current).toBe(800);
  });
});
