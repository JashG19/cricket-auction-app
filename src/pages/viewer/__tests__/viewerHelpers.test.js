import { describe, it, expect, vi } from "vitest";

// The pages import Firebase; these tests only use their pure helpers
vi.mock("../../../utils/firebaseConfig", () => ({ db: {}, auth: {}, storage: {} }));
vi.mock("firebase/auth", () => ({ onAuthStateChanged: vi.fn(() => () => {}), signOut: vi.fn() }));
import { pickFeatured, daysUntil } from "../../Home";
import { recentSales, timeAgo } from "../AuctionDashboard";
import { playerStatus } from "../PlayerPool";

const NOW = new Date("2026-12-08T12:00:00");

describe("home page: which auction to feature", () => {
  it("prefers a live auction", () => {
    const list = [
      { id: "up", date: "2026-12-10" },
      { id: "live", live_state: { currentPlayerId: "p1" } },
      { id: "done", live_state: { isComplete: true } },
    ];
    expect(pickFeatured(list, NOW)).toMatchObject({ kind: "live", auction: { id: "live" } });
  });

  it("then the soonest upcoming auction, ignoring past dates", () => {
    const list = [
      { id: "later", date: "2026-12-20" },
      { id: "soon", date: "2026-12-14" },
      { id: "stale", date: "2026-11-01" },
    ];
    expect(pickFeatured(list, NOW).auction.id).toBe("soon");
  });

  it("then the latest finished one, then nothing", () => {
    expect(pickFeatured([{ id: "done", live_state: { isComplete: true } }], NOW).kind).toBe("finished");
    expect(pickFeatured([], NOW)).toEqual({ kind: "none", auction: null });
  });

  it("counts whole days to the auction date", () => {
    expect(daysUntil("2026-12-14", NOW)).toBe(6);
    expect(daysUntil("2026-12-08", NOW)).toBe(0);
    expect(daysUntil(null, NOW)).toBeNull();
    expect(daysUntil("not a date", NOW)).toBeNull();
  });
});

describe("live page: just sold", () => {
  it("lists newest sales first, with sales that have no time last", () => {
    const players = [
      { id: "a", soldTo: "t1", soldAt: 100 },
      { id: "b", soldTo: "t2" },
      { id: "c", soldTo: "t1", soldAt: 300 },
      { id: "d", unsold: true },
      { id: "e" },
    ];
    expect(recentSales(players).map((p) => p.id)).toEqual(["c", "a", "b"]);
    expect(recentSales(players, 1).map((p) => p.id)).toEqual(["c"]);
  });

  it("says how long ago", () => {
    const now = 10 * 60 * 60 * 1000;
    expect(timeAgo(now - 20 * 1000, now)).toBe("just now");
    expect(timeAgo(now - 4 * 60 * 1000, now)).toBe("4 min ago");
    expect(timeAgo(now - 2 * 60 * 60 * 1000, now)).toBe("2 h ago");
    expect(timeAgo(undefined, now)).toBe("");
  });
});

describe("players page: status", () => {
  it("treats sold before unsold", () => {
    expect(playerStatus({ soldTo: "t1", unsold: true })).toBe("sold");
    expect(playerStatus({ unsold: true })).toBe("unsold");
    expect(playerStatus({})).toBe("pending");
  });
});
