import { describe, it, expect } from "vitest";
import {
  calculateCurrentPlayerMaxBid,
  calculateBidLimits,
  generateTeamInsights,
} from "../strategyInsights";

// Season 27 men's rules: every slot is compulsory (min = max)
const RULES = {
  A: { basePrice: 700, minPerTeam: 1, maxPerTeam: 1, order: 1, maxBidCap: 1300 },
  "B+": { basePrice: 500, minPerTeam: 2, maxPerTeam: 2, order: 2, maxBidCap: 1000 },
  B: { basePrice: 400, minPerTeam: 2, maxPerTeam: 2, order: 3, maxBidCap: 0 },
  C: { basePrice: 300, minPerTeam: 1, maxPerTeam: 1, order: 4, maxBidCap: 0 },
  D: { basePrice: 200, minPerTeam: 2, maxPerTeam: 2, order: 5, maxBidCap: 0 },
  E: { basePrice: 100, minPerTeam: 1, maxPerTeam: 1, order: 6, maxBidCap: 0 },
};
const PER_TEAM = 9;
const counts = (c = {}) => ({ A: 0, "B+": 0, B: 0, C: 0, D: 0, E: 0, ...c });
const team = (budget, squadSize) => ({
  id: "t1",
  team_name: "Daya Dandya Devils",
  budget_remaining: budget,
  squad: Array.from({ length: squadSize }, (_, i) => `p${i}`),
});

// Daya Dandya Devils in the test: 1 A + 2 B+ bought, ₹3,250 left
const daya = team(3250, 3);
const dayaCounts = counts({ A: 1, "B+": 2 });

describe("calculateCurrentPlayerMaxBid", () => {
  it("adds the live D player's base price to the flexible budget (screenshot case)", () => {
    const r = calculateCurrentPlayerMaxBid(daya, dayaCounts, "D", RULES, PER_TEAM);
    expect(r.fullReserve).toBe(1600); // 2×400 + 300 + 2×200 + 100
    expect(r.flexibleBudget).toBe(1650);
    expect(r.reserveAfter).toBe(1400);
    expect(r.freedFromReserve).toBe(200);
    expect(r.maxBid).toBe(1850);
    expect(r.status).toBe("ok");
    expect(r.reserveAfter + r.maxBid).toBe(3250);
  });

  it("frees the B base price when a B player is live", () => {
    const r = calculateCurrentPlayerMaxBid(daya, dayaCounts, "B", RULES, PER_TEAM);
    expect(r.reserveAfter).toBe(1200);
    expect(r.maxBid).toBe(2050);
    expect(r.flexibleBudget + r.freedFromReserve).toBe(r.maxBid);
  });

  it("says the team can't bid when that group is already full", () => {
    const r = calculateCurrentPlayerMaxBid(daya, dayaCounts, "A", RULES, PER_TEAM);
    expect(r.status).toBe("group_full");
    expect(r.maxBid).toBe(0);
    expect(r.slotsFilled).toBe(1);
    expect(r.slotsTotal).toBe(1);
  });

  it("says the team can't bid when the squad is complete", () => {
    const full = team(500, 9);
    const r = calculateCurrentPlayerMaxBid(full, counts({ A: 1, "B+": 2, B: 2, C: 1, D: 2, E: 1 }), "E", RULES, PER_TEAM);
    expect(r.status).toBe("squad_full");
    expect(r.maxBid).toBe(0);
  });

  it("limits the max bid to the A group cap", () => {
    const fresh = team(6000, 0);
    const r = calculateCurrentPlayerMaxBid(fresh, counts(), "A", RULES, PER_TEAM);
    expect(r.fullReserve).toBe(3300); // 700 + 1000 + 800 + 300 + 400 + 100
    expect(r.reserveAfter).toBe(2600);
    expect(r.maxBid).toBe(1300); // could afford 3,400
    expect(r.cappedByGroupMax).toBe(true);
  });

  it("limits the max bid to the B+ group cap", () => {
    const r = calculateCurrentPlayerMaxBid(team(6000, 0), counts(), "B+", RULES, PER_TEAM);
    expect(r.reserveAfter).toBe(2800);
    expect(r.maxBid).toBe(1000); // could afford 3,200
    expect(r.cappedByGroupMax).toBe(true);
  });

  it("does not cap when the team can't reach the group cap", () => {
    // Needs A and everything else, ₹3,500 left: 3,500 - 2,600 = 900 < 1,300
    const r = calculateCurrentPlayerMaxBid(team(3500, 0), counts(), "A", RULES, PER_TEAM);
    expect(r.maxBid).toBe(900);
    expect(r.cappedByGroupMax).toBe(false);
  });

  it("flags when the max bid is below the player's base price", () => {
    const r = calculateCurrentPlayerMaxBid(team(1500, 3), dayaCounts, "D", RULES, PER_TEAM);
    expect(r.reserveAfter).toBe(1400);
    expect(r.maxBid).toBe(100);
    expect(r.status).toBe("cannot_afford");
  });

  it("allows bidding exactly the base price for the last slot", () => {
    const lastSlot = calculateCurrentPlayerMaxBid(
      team(100, 8),
      counts({ A: 1, "B+": 2, B: 2, C: 1, D: 2 }),
      "E",
      RULES,
      PER_TEAM,
    );
    expect(lastSlot.reserveAfter).toBe(0);
    expect(lastSlot.maxBid).toBe(100);
    expect(lastSlot.status).toBe("ok");
  });

  it("returns null for an unknown group", () => {
    expect(calculateCurrentPlayerMaxBid(daya, dayaCounts, "Z", RULES, PER_TEAM)).toBeNull();
  });

  it("matches the existing bid limit used for the admin's eligibility warning", () => {
    for (const group of ["B", "C", "D", "E"]) {
      const r = calculateCurrentPlayerMaxBid(daya, dayaCounts, group, RULES, PER_TEAM);
      const limits = calculateBidLimits(daya, dayaCounts, group, RULES, PER_TEAM);
      expect(r.maxBid).toBe(limits.maxSafeBid);
    }
  });
});

describe("calculateBidLimits group cap", () => {
  it("never suggests more than the group's max bid", () => {
    const limits = calculateBidLimits(team(6000, 0), counts(), "A", RULES, PER_TEAM);
    expect(limits.maxSafeBid).toBe(1300);
    expect(limits.balancedBid).toBeLessThanOrEqual(1300);
  });
});

describe("generateTeamInsights currentPlayerBid", () => {
  const groups = Object.keys(RULES).map((g) => ({ id: `g${g}`, group_name: g, base_price: RULES[g].basePrice }));
  const players = [
    { id: "p0", group_id: "gA" },
    { id: "p1", group_id: "gB+" },
    { id: "p2", group_id: "gB+" },
    { id: "jeet", group_id: "gD", player_name: "Jeet Dave" },
  ];
  const dGroup = groups.find((g) => g.group_name === "D");

  it("gives the max bid while the D player is being auctioned", () => {
    const live = players[3];
    const insights = generateTeamInsights(daya, players, groups, live, dGroup, 1850, [], RULES, PER_TEAM);
    expect(insights.currentPlayerBid.maxBid).toBe(1850);
    expect(insights.budgetAnalysis.flexibleBudget).toBe(1650); // overall figure unchanged
  });

  it("has no current-player figure when nobody is live", () => {
    const insights = generateTeamInsights(daya, players, groups, null, null, 0, [], RULES, PER_TEAM);
    expect(insights.currentPlayerBid).toBeNull();
  });

  it("has no current-player figure once the player is sold or unsold", () => {
    const sold = { ...players[3], soldTo: "t2", soldPrice: 900 };
    const unsold = { ...players[3], unsold: true };
    expect(generateTeamInsights(daya, players, groups, sold, dGroup, 0, [], RULES, PER_TEAM).currentPlayerBid).toBeNull();
    expect(generateTeamInsights(daya, players, groups, unsold, dGroup, 0, [], RULES, PER_TEAM).currentPlayerBid).toBeNull();
  });
});
