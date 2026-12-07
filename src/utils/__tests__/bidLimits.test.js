import { describe, it, expect } from "vitest";
import {
  BID_LIMIT_STATUS as S,
  getTeamBidLimits,
  sortBidLimitsForDisplay,
  findNewlyOutTeams,
  isActiveBidLimitStatus,
} from "../bidLimits";
import {
  getTeamGroupCounts,
  checkTeamEligibilityWithMode,
  AUCTION_MODES,
} from "../auctionUtils";

// Season 27 men's rules: every slot is compulsory (min = max)
const RULES = {
  A: { basePrice: 700, minPerTeam: 1, maxPerTeam: 1, order: 1, maxBidCap: 1300 },
  "B+": { basePrice: 500, minPerTeam: 2, maxPerTeam: 2, order: 2, maxBidCap: 1000 },
  B: { basePrice: 400, minPerTeam: 2, maxPerTeam: 2, order: 3, maxBidCap: 0 },
  C: { basePrice: 300, minPerTeam: 1, maxPerTeam: 1, order: 4, maxBidCap: 0 },
  D: { basePrice: 200, minPerTeam: 2, maxPerTeam: 2, order: 5, maxBidCap: 0 },
  E: { basePrice: 100, minPerTeam: 1, maxPerTeam: 1, order: 6, maxBidCap: 0 },
};
const ORDER = ["A", "B+", "B", "C", "D", "E"];
const GROUPS = [
  { id: "gA", group_name: "A", base_price: 700, increment_value: 100, max_bid_cap: 1300 },
  { id: "gBp", group_name: "B+", base_price: 500, increment_value: 50, max_bid_cap: 1000 },
  { id: "gB", group_name: "B", base_price: 400, increment_value: 50 },
  { id: "gC", group_name: "C", base_price: 300, increment_value: 50 },
  { id: "gD", group_name: "D", base_price: 200, increment_value: 50 },
  { id: "gE", group_name: "E", base_price: 100, increment_value: 50 },
];
const group = (name) => GROUPS.find((g) => g.group_name === name);

// Players: a few per group, ids like "A1", "B+2", "D3"
const PLAYERS = GROUPS.flatMap((g) =>
  [1, 2, 3, 4].map((n) => ({ id: `${g.group_name}${n}`, group_id: g.id })),
);

const team = (id, budget, squad = [], name = id) => ({
  id,
  team_name: name,
  team_logo: `${id}.png`,
  budget_remaining: budget,
  squad,
});

// Daya Dandya Devils from the Budget explainer: 1 A + 2 B+ bought, ₹3,250 left
const daya = team("daya", 3250, ["A1", "B+1", "B+2"], "Daya Dandya Devils");

const limitsFor = (teams, groupName, bid, extra = {}) =>
  getTeamBidLimits({
    teams,
    players: PLAYERS,
    groups: GROUPS,
    currentGroup: group(groupName),
    currentBid: bid,
    auctionMode: AUCTION_MODES.OPEN_AFTER_APLUS,
    groupRules: RULES,
    groupOrder: ORDER,
    maxSquadSize: 9,
    ...extra,
  });
const one = (t, groupName, bid, extra) => limitsFor([t], groupName, bid, extra)[0];

describe("getTeamBidLimits — max bid", () => {
  it("matches the Budget explainer's ₹1,850 for Daya on a D player", () => {
    expect(one(daya, "D", 200).maxBid).toBe(1850);
  });

  it("returns the team's id, name and logo for the strip", () => {
    expect(one(daya, "D", 200)).toMatchObject({
      teamId: "daya",
      teamName: "Daya Dandya Devils",
      teamLogo: "daya.png",
    });
  });

  it("rounds the max down to a bid the auctioneer can actually reach", () => {
    // ₹3,275 left → ₹1,875 spare after reserve; bids go up in ₹50 → ₹1,850
    const t = team("t", 3275, ["A1", "B+1", "B+2"]);
    expect(one(t, "D", 200).maxBid).toBe(1850);
  });

  it("keeps the max at the group's cap when the budget goes further", () => {
    // Fresh team, ₹6,000: plenty of budget, but A is capped at ₹1,300
    const fresh = team("f", 6000);
    const r = one(fresh, "A", 700);
    expect(r.maxBid).toBe(1300);
    expect(r.status).toBe(S.IN);
  });

  it("never warns a capped team as 'last bid' or 'at max' (no one can go higher)", () => {
    const fresh = team("f", 6000);
    expect(one(fresh, "A", 1200).status).toBe(S.IN);
    expect(one(fresh, "A", 1300).status).toBe(S.IN);
  });

  it("uses the budget when it is below the cap", () => {
    // ₹3,700 for a fresh team; reserve for everything except one A =
    // B+ 1,000 + B 800 + C 300 + D 400 + E 100 = ₹2,600 → max ₹1,100 (< cap 1,300)
    const t = team("t", 3700);
    const r = one(t, "A", 700);
    expect(r.maxBid).toBe(1100);
    expect(one(t, "A", 1000).status).toBe(S.LAST);
    expect(one(t, "A", 1100).status).toBe(S.LIMIT);
    expect(one(t, "A", 1200).status).toBe(S.OUT);
  });

  it("marks a team that can't afford even the base price as out with no max", () => {
    const broke = team("b", 1500, ["A1", "B+1", "B+2"]); // reserve 1,400 → 100 spare
    const r = one(broke, "D", 200);
    expect(r.status).toBe(S.OUT);
    expect(r.maxBid).toBeNull();
  });

  it("treats a bid below the base price as the base price", () => {
    expect(one(daya, "D", 0).status).toBe(S.IN);
    expect(one(daya, "D", undefined).status).toBe(S.IN);
  });

  it("returns nothing without a current group", () => {
    expect(limitsFor([daya], "D", 200, { currentGroup: null })).toEqual([]);
  });
});

describe("getTeamBidLimits — status as the bid climbs (Daya, max ₹1,850, +₹50)", () => {
  it.each([
    [200, S.IN],
    [1750, S.IN],
    [1800, S.LAST], // one raise left: to ₹1,850
    [1850, S.LIMIT], // holding ₹1,850, can't raise
    [1900, S.OUT],
    [5000, S.OUT],
  ])("at ₹%i → %s", (bid, status) => {
    expect(one(daya, "D", bid).status).toBe(status);
  });

  it("without an increment, only shows in or out", () => {
    const noInc = { ...group("D"), increment_value: 0 };
    const r = (bid) => limitsFor([daya], "D", bid, { currentGroup: noInc })[0];
    expect(r(1849).status).toBe(S.IN);
    expect(r(1850).status).toBe(S.IN);
    expect(r(1851).status).toBe(S.OUT);
    expect(r(1850).maxBid).toBe(1850);
  });
});

describe("getTeamBidLimits — teams that can't take this player", () => {
  it("squad full", () => {
    const full = team("full", 900, ["A1", "B+1", "B+2", "B1", "B2", "C1", "D1", "D2", "E1"]);
    const r = one(full, "E", 100);
    expect(r.status).toBe(S.SQUAD_FULL);
    expect(r.maxBid).toBeNull();
  });

  it("group full (already has its A player)", () => {
    const r = one(daya, "A", 700);
    expect(r.status).toBe(S.GROUP_FULL);
    expect(r.maxBid).toBeNull();
  });

  it("uses the auction's max squad size", () => {
    const r = one(daya, "D", 200, { maxSquadSize: 3 });
    expect(r.status).toBe(S.SQUAD_FULL);
  });

  it("reads a Firebase-object squad for group counts", () => {
    const objSquad = team("o", 3250, { a: "A1", b: "B+1", c: "B+2" });
    expect(one(objSquad, "A", 700).status).toBe(S.GROUP_FULL);
  });
});

describe("getTeamBidLimits — sequential mode", () => {
  it("only reserves for the current and later groups", () => {
    // Every A and B+ player sold, so D is reached with A/B+ groups complete.
    const players = PLAYERS.map((p) =>
      p.group_id === "gA" || p.group_id === "gBp" ? { ...p, soldTo: "x" } : p,
    );
    // Team has no A, so open mode keeps ₹700 aside for it; sequential doesn't
    // (A's turn has passed). Current sequential group is B (first unsold).
    const t = team("s", 2500, []);
    const open = getTeamBidLimits({
      teams: [t], players, groups: GROUPS, currentGroup: group("B"), currentBid: 400,
      auctionMode: AUCTION_MODES.OPEN_AFTER_APLUS, groupRules: RULES, groupOrder: ORDER, maxSquadSize: 9,
    })[0];
    const seq = getTeamBidLimits({
      teams: [t], players, groups: GROUPS, currentGroup: group("B"), currentBid: 400,
      auctionMode: AUCTION_MODES.SEQUENTIAL, groupRules: RULES, groupOrder: ORDER, maxSquadSize: 9,
    })[0];
    // open: reserve A700 + B+1000 + B400 + C300 + D400 + E100 = 2,900 > 2,500 → out
    expect(open.status).toBe(S.OUT);
    // sequential: reserve B400 + C300 + D400 + E100 = 1,200 → max 1,300
    expect(seq.maxBid).toBe(1300);
    expect(seq.status).toBe(S.IN);
  });
});

describe("getTeamBidLimits agrees with the auctioneer's red/green list", () => {
  // AdminLive turns a team red when it can't take the NEXT bid:
  // !checkTeamEligibilityWithMode(team, bid + increment).eligible
  const adminRed = (t, groupName, bid) => {
    const g = group(groupName);
    const counts = getTeamGroupCounts(t.squad, PLAYERS, GROUPS, RULES);
    return !checkTeamEligibilityWithMode(
      t, bid + g.increment_value, g.group_name, counts,
      AUCTION_MODES.OPEN_AFTER_APLUS, GROUPS, PLAYERS, 9, ORDER, RULES,
    ).eligible;
  };
  const canHold = (t, groupName, amount) => {
    const g = group(groupName);
    const counts = getTeamGroupCounts(t.squad, PLAYERS, GROUPS, RULES);
    return checkTeamEligibilityWithMode(
      t, amount, g.group_name, counts,
      AUCTION_MODES.OPEN_AFTER_APLUS, GROUPS, PLAYERS, 9, ORDER, RULES,
    ).eligible;
  };

  const squads = [
    [],
    ["A1"],
    ["A1", "B+1", "B+2"],
    ["A1", "B+1", "B+2", "B1", "B2"],
    ["A1", "B+1", "B+2", "B1", "B2", "C1", "D1"],
  ];
  const budgets = [0, 150, 900, 1400, 1850, 2345, 3250, 4000, 6000];

  for (const groupName of ["B", "C", "D", "E"]) {
    it(`group ${groupName}: every team, every bid on the ladder`, () => {
      const g = group(groupName);
      let checked = 0;
      for (const squad of squads) {
        for (const budget of budgets) {
          const t = team("t", budget, squad);
          for (let bid = g.base_price; bid <= 3000; bid += g.increment_value) {
            const r = one(t, groupName, bid);
            const projectorRed = !(r.status === S.IN || r.status === S.LAST);
            expect({ budget, squad, bid, red: projectorRed }).toEqual({
              budget, squad, bid, red: adminRed(t, groupName, bid),
            });
            // "Out" means the team can't even hold the bid on screen
            expect(r.status === S.OUT || !isActiveBidLimitStatus(r.status))
              .toBe(!canHold(t, groupName, bid));
            checked++;
          }
        }
      }
      expect(checked).toBeGreaterThan(100);
    });
  }

  it("max bid is always allowed and one step more never is", () => {
    for (const squad of squads) {
      for (const budget of budgets) {
        for (const groupName of ["B", "C", "D", "E"]) {
          const t = team("t", budget, squad);
          const r = one(t, groupName, 0);
          if (r.maxBid === null) continue;
          const inc = group(groupName).increment_value;
          expect(canHold(t, groupName, r.maxBid)).toBe(true);
          expect(canHold(t, groupName, r.maxBid + inc)).toBe(false);
        }
      }
    }
  });
});

describe("sortBidLimitsForDisplay", () => {
  it("puts teams still in first, then out, then full — keeping team order", () => {
    const list = [
      { teamId: 1, status: S.OUT },
      { teamId: 2, status: S.IN },
      { teamId: 3, status: S.SQUAD_FULL },
      { teamId: 4, status: S.LIMIT },
      { teamId: 5, status: S.GROUP_FULL },
      { teamId: 6, status: S.LAST },
      { teamId: 7, status: S.OUT },
    ];
    expect(sortBidLimitsForDisplay(list).map((l) => l.teamId)).toEqual([
      2, 4, 6, 1, 7, 3, 5,
    ]);
  });

  it("doesn't change the list it was given", () => {
    const list = [{ teamId: 1, status: S.OUT }, { teamId: 2, status: S.IN }];
    sortBidLimitsForDisplay(list);
    expect(list.map((l) => l.teamId)).toEqual([1, 2]);
  });
});

describe("findNewlyOutTeams", () => {
  const snap = (playerId, bid, statuses) => ({
    playerId,
    bid,
    limits: statuses.map(([teamId, status, maxBid = 450]) => ({
      teamId, teamName: teamId, status, maxBid,
    })),
  });

  it("finds a team that just dropped out as the bid went up", () => {
    const prev = snap("p1", 450, [["spurs", S.LIMIT], ["titans", S.IN]]);
    const next = snap("p1", 500, [["spurs", S.OUT], ["titans", S.IN]]);
    expect(findNewlyOutTeams(prev, next).map((t) => t.teamId)).toEqual(["spurs"]);
  });

  it("reports several teams dropping at once", () => {
    const prev = snap("p1", 400, [["a", S.LAST], ["b", S.IN], ["c", S.IN]]);
    const next = snap("p1", 500, [["a", S.OUT], ["b", S.OUT], ["c", S.IN]]);
    expect(findNewlyOutTeams(prev, next).map((t) => t.teamId)).toEqual(["a", "b"]);
  });

  it("ignores a team that was already out", () => {
    const prev = snap("p1", 500, [["spurs", S.OUT]]);
    const next = snap("p1", 550, [["spurs", S.OUT]]);
    expect(findNewlyOutTeams(prev, next)).toEqual([]);
  });

  it("ignores a new player (statuses reset, not a drop-out)", () => {
    const prev = snap("p1", 450, [["spurs", S.IN]]);
    const next = snap("p2", 500, [["spurs", S.OUT]]);
    expect(findNewlyOutTeams(prev, next)).toEqual([]);
  });

  it("ignores the bid going down or staying the same (undo, data refresh)", () => {
    const prev = snap("p1", 500, [["spurs", S.IN]]);
    expect(findNewlyOutTeams(prev, snap("p1", 450, [["spurs", S.OUT]]))).toEqual([]);
    expect(findNewlyOutTeams(prev, snap("p1", 500, [["spurs", S.OUT]]))).toEqual([]);
  });

  it("ignores full squads/groups and teams with no max", () => {
    const prev = snap("p1", 400, [["a", S.IN], ["b", S.IN]]);
    const next = snap("p1", 450, [["a", S.SQUAD_FULL], ["b", S.OUT, null]]);
    expect(findNewlyOutTeams(prev, next)).toEqual([]);
  });

  it("does nothing on the first evaluation", () => {
    expect(findNewlyOutTeams(null, snap("p1", 400, [["a", S.OUT]]))).toEqual([]);
  });

  it("matches teams by id even when one is a number and one a string", () => {
    const prev = snap("p1", 400, [[7, S.IN]]);
    const next = snap("p1", 450, [["7", S.OUT]]);
    expect(findNewlyOutTeams(prev, next)).toHaveLength(1);
  });
});

describe("getTeamBidLimits — group cap lowered while bidding", () => {
  it("judges a capped team by its budget, not the new cap", () => {
    // A is capped at ₹1,300; the bid is already ₹1,400 (cap lowered in Setup)
    const rich = team("rich", 6000);
    const poor = team("poor", 3700); // max ₹1,100 by budget
    const [r, p] = limitsFor([rich, poor], "A", 1400);
    expect(r.status).toBe(S.IN);
    expect(r.maxBid).toBe(1300);
    expect(p.status).toBe(S.OUT);
  });
});

// Seeded random auctions, compared with the auctioneer's red/green rule
describe("getTeamBidLimits — random auctions match the auctioneer's rule", () => {
  let seed = 20261206;
  const rand = () => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return seed / 2147483648;
  };
  const pick = (xs) => xs[Math.floor(rand() * xs.length)];
  const int = (lo, hi) => lo + Math.floor(rand() * (hi - lo + 1));
  const maybeString = (n) => (rand() < 0.3 ? String(n) : n);

  // Same rule building as useAuctionConfig
  const rulesFrom = (groups) => {
    const rules = {};
    groups.forEach((g, i) => {
      rules[g.group_name] = {
        basePrice: parseInt(g.base_price) || 0,
        minPerTeam: parseInt(g.min_per_team) || 1,
        maxPerTeam: parseInt(g.max_per_team) || 1,
        order: i + 1,
        incrementValue: parseInt(g.increment_value) || 10,
        maxBidCap: parseInt(g.max_bid_cap) || 0,
      };
    });
    return rules;
  };

  const makeAuction = () => {
    const names = ["A+", "A", "B+", "B", "C", "D", "E", "X"].slice(0, int(3, 7));
    const groups = names.map((name, i) => {
      const base = int(1, 16) * 50;
      const inc = pick([0, 25, 50, 50, 100]);
      const capKind = rand();
      const cap =
        capKind < 0.5
          ? pick([0, "", undefined])
          : capKind < 0.8
            ? base + int(1, 12) * (inc || 50) // on the ladder
            : base + int(1, 600); // off the ladder
      const max = int(1, 3);
      return {
        id: `g${i}`,
        group_name: name,
        base_price: maybeString(base),
        increment_value: maybeString(inc),
        max_bid_cap: cap === undefined ? undefined : maybeString(cap),
        min_per_team: maybeString(int(1, max)),
        max_per_team: maybeString(max),
      };
    });
    const players = groups.flatMap((g) =>
      Array.from({ length: 4 }, (_, n) => ({
        id: `${g.id}p${n}`,
        group_id: g.id,
        soldTo: rand() < 0.3 ? "someone" : undefined,
      })),
    );
    const teams = Array.from({ length: int(2, 8) }, (_, i) => ({
      id: `t${i}`,
      team_name: `Team ${i}`,
      budget_remaining: maybeString(int(0, 120) * 50),
      squad: players.filter(() => rand() < 0.12).map((p) => p.id),
    }));
    const rules = rulesFrom(groups);
    const order = Object.keys(rules);
    const total = Object.values(rules).reduce((s, r) => s + r.maxPerTeam, 0);
    return {
      groups, players, teams, rules, order,
      mode: pick([AUCTION_MODES.OPEN_AFTER_APLUS, AUCTION_MODES.SEQUENTIAL]),
      maxSquad: pick([total, total, int(2, total)]),
    };
  };

  it("agrees on every reachable bid for 300 random auctions", () => {
    let checked = 0;
    const mismatches = [];
    for (let n = 0; n < 300; n++) {
      const a = makeAuction();
      for (const g of a.groups) {
        const base = Number(g.base_price);
        const inc = Number(g.increment_value) || 0;
        const cap = Number(g.max_bid_cap) || 0;
        const ceiling = Math.max(...a.teams.map((t) => Number(t.budget_remaining))) + 2 * (inc || 50);
        const bids = inc > 0 ? [] : [base, base + 37, ceiling];
        for (let b = base; inc > 0 && b <= ceiling; b += inc) bids.push(b);

        for (const bid of bids) {
          if (cap > 0 && bid > cap) continue; // the Live page can't go past the cap
          const limits = getTeamBidLimits({
            teams: a.teams, players: a.players, groups: a.groups, currentGroup: g,
            currentBid: bid, auctionMode: a.mode, groupRules: a.rules,
            groupOrder: a.order, maxSquadSize: a.maxSquad,
          });
          a.teams.forEach((t, i) => {
            const r = limits[i];
            const counts = getTeamGroupCounts(t.squad, a.players, a.groups, a.rules);
            const check = (amt) =>
              checkTeamEligibilityWithMode(t, amt, g.group_name, counts, a.mode,
                a.groups, a.players, a.maxSquad, a.order, a.rules);
            const now = check(bid);
            const next = check(bid + inc);
            const full = now.squadFull || now.groupFull;
            const projFull = r.status === S.SQUAD_FULL || r.status === S.GROUP_FULL;
            const atCap = cap > 0 && bid + inc > cap; // nobody can raise
            const ok =
              full === projFull &&
              (projFull ||
                ((r.status === S.OUT) === !now.eligible &&
                  (atCap ||
                    (r.status === S.LIMIT || r.status === S.OUT) === !next.eligible)));
            if (!ok) mismatches.push({ n, group: g.group_name, bid, inc, cap, status: r.status, maxBid: r.maxBid });

            // The max is a bid the team can make, on the ladder, within the cap
            if (r.maxBid !== null) {
              expect(check(r.maxBid).eligible).toBe(true);
              if (inc > 0) expect((r.maxBid - base) % inc).toBe(0);
              if (cap > 0) expect(r.maxBid).toBeLessThanOrEqual(cap);
              const capped = cap > 0 && r.maxBid + inc > cap;
              if (inc > 0 && !capped) expect(check(r.maxBid + inc).eligible).toBe(false);
            }
            checked++;
          });
        }
      }
    }
    expect(mismatches.slice(0, 5)).toEqual([]);
    expect(checked).toBeGreaterThan(10000);
  });
});
