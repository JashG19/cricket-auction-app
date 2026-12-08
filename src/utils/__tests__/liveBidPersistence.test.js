import { describe, it, expect } from "vitest";
import {
  normalizeBidHistory,
  getSavedBid,
  buildLiveBidUpdate,
} from "../liveBidPersistence";

describe("normalizeBidHistory", () => {
  it("handles missing history", () => {
    expect(normalizeBidHistory(undefined)).toEqual([]);
    expect(normalizeBidHistory(null)).toEqual([]);
  });

  it("turns a Firebase numeric-key object back into an ordered array", () => {
    const raw = {
      10: { amount: 600, action: "increment", timestamp: "t10" },
      2: { amount: 200, action: "increment", timestamp: "t2" },
      0: { amount: 150, action: "increment", timestamp: "t0" },
    };
    expect(normalizeBidHistory(raw).map((h) => h.amount)).toEqual([150, 200, 600]);
  });

  it("drops broken entries", () => {
    const raw = [{ amount: 150 }, null, { amount: "x" }, { amount: "250" }];
    expect(normalizeBidHistory(raw)).toEqual([
      { amount: 150, action: "increment", timestamp: null },
      { amount: 250, action: "increment", timestamp: null },
    ]);
  });
});

describe("getSavedBid", () => {
  const live = {
    currentPlayerId: "p1",
    bid: 300,
    bidPlayerId: "p1",
    bidHistory: [{ amount: 300, action: "increment", timestamp: "t" }],
  };

  it("returns the saved bid for the same player", () => {
    expect(getSavedBid(live, "p1")).toEqual({
      amount: 300,
      history: [{ amount: 300, action: "increment", timestamp: "t" }],
    });
  });

  it("matches player ids as strings", () => {
    expect(getSavedBid({ ...live, bidPlayerId: 7 }, "7")).not.toBeNull();
  });

  it("ignores a bid that belongs to another player", () => {
    expect(getSavedBid(live, "p2")).toBeNull();
  });

  it("ignores old live_state without bidPlayerId", () => {
    expect(getSavedBid({ bid: 300 }, "p1")).toBeNull();
    expect(getSavedBid(null, "p1")).toBeNull();
  });

  it("falls back to the legacy currentBid field", () => {
    expect(getSavedBid({ currentBid: 450, bidPlayerId: "p1" }, "p1").amount).toBe(450);
  });
});

describe("buildLiveBidUpdate", () => {
  it("writes bid, legacy field, owner and history", () => {
    const u = buildLiveBidUpdate(200, [{ amount: 200 }], "p1");
    expect(u).toMatchObject({ bid: 200, currentBid: 200, bidPlayerId: "p1" });
    expect(u.bidHistory).toEqual([{ amount: 200 }]);
    expect(typeof u.bidUpdatedAt).toBe("string");
  });

  it("clears history when empty", () => {
    expect(buildLiveBidUpdate(100, [], "p1").bidHistory).toBeNull();
    expect(buildLiveBidUpdate(100, [], undefined).bidPlayerId).toBeNull();
  });
});
