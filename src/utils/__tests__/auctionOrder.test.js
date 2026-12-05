import { describe, it, expect } from "vitest";
import {
  getPhase1Groups,
  isPhase1Complete,
  getNextAplusPlayer,
  getRandomPlayer,
  describeAuctionOrder,
  AUCTION_MODES,
} from "../auctionUtils";

// Season 27 men's groups
const menGroups = ["A", "B+", "B", "C", "D", "E"].map((name, i) => ({
  id: `g${i}`,
  group_name: name,
  order: i + 1,
}));
const menOrder = ["A", "B+", "B", "C", "D", "E"];
const names = (groups) => groups.map((g) => g.group_name);

describe("getPhase1Groups with the open auction setting", () => {
  it("keeps the old behaviour (first two groups) when not set", () => {
    expect(names(getPhase1Groups(menGroups, menOrder))).toEqual(["A", "B+"]);
    expect(names(getPhase1Groups(menGroups, menOrder, null))).toEqual(["A", "B+"]);
  });

  it("uses only the first group when set to it", () => {
    expect(names(getPhase1Groups(menGroups, menOrder, "A"))).toEqual(["A"]);
  });

  it("includes every group up to and including the chosen one", () => {
    expect(names(getPhase1Groups(menGroups, menOrder, "B"))).toEqual(["A", "B+", "B"]);
  });

  it("accepts 'Group X' style names and any case", () => {
    expect(names(getPhase1Groups(menGroups, menOrder, "group b+"))).toEqual(["A", "B+"]);
  });

  it("can pick a group the saved order list forgot (it goes last)", () => {
    const withExtra = [...menGroups, { id: "gX", group_name: "X", order: 7 }];
    expect(names(getPhase1Groups(withExtra, menOrder))).toEqual(["A", "B+"]);
    expect(names(getPhase1Groups(withExtra, menOrder, "X"))).toEqual([...menOrder, "X"]);
    expect(
      describeAuctionOrder(AUCTION_MODES.OPEN_AFTER_APLUS, withExtra, menOrder, "A"),
    ).toBe("A players go first. After that, all B+, B, C, D, E and X players come up in random order.");
  });

  it("falls back to the default for an unknown group", () => {
    expect(names(getPhase1Groups(menGroups, menOrder, "Z"))).toEqual(["A", "B+"]);
  });
});

describe("player order follows the setting", () => {
  const players = [
    { id: "a1", group_id: "g0" },
    { id: "b1", group_id: "g1" },
    { id: "c1", group_id: "g3" },
  ];

  it("phase 1 is just group A when set to A", () => {
    expect(getNextAplusPlayer(players, menGroups, [], menOrder, "A").id).toBe("a1");
    const afterA = [{ ...players[0], soldTo: "t" }, players[1], players[2]];
    expect(getNextAplusPlayer(afterA, menGroups, [], menOrder, "A")).toBeNull();
    expect(isPhase1Complete(afterA, menGroups, menOrder, "A")).toBe(true);
  });

  it("the random round then includes B+ players", () => {
    const afterA = [{ ...players[0], soldTo: "t" }, players[1], players[2]];
    const seen = new Set();
    for (let i = 0; i < 50; i++) seen.add(getRandomPlayer(afterA, menGroups, menOrder, "A").id);
    expect([...seen].sort()).toEqual(["b1", "c1"]);
  });

  it("with the default, B+ stays out of the random round", () => {
    const afterAB = [{ ...players[0], soldTo: "t" }, { ...players[1], soldTo: "t" }, players[2]];
    for (let i = 0; i < 20; i++) expect(getRandomPlayer(afterAB, menGroups, menOrder).id).toBe("c1");
  });
});

describe("describeAuctionOrder", () => {
  it("one first group", () => {
    expect(describeAuctionOrder(AUCTION_MODES.OPEN_AFTER_APLUS, menGroups, menOrder, "A")).toBe(
      "A players go first. After that, all B+, B, C, D and E players come up in random order.",
    );
  });

  it("several first groups", () => {
    expect(describeAuctionOrder(AUCTION_MODES.OPEN_AFTER_APLUS, menGroups, menOrder, null)).toBe(
      "A and B+ players go first, in that order. After that, all B, C, D and E players come up in random order.",
    );
  });

  it("last group chosen means no random round", () => {
    expect(describeAuctionOrder(AUCTION_MODES.OPEN_AFTER_APLUS, menGroups, menOrder, "E")).toBe(
      "A, B+, B, C, D and E players go first, in that order.",
    );
  });

  it("sequential mode lists the group order", () => {
    const divas = ["A+", "A", "B+", "B", "C+", "C", "D"].map((name, i) => ({ id: `d${i}`, group_name: name, order: i + 1 }));
    expect(describeAuctionOrder(AUCTION_MODES.SEQUENTIAL, divas, ["A+", "A", "B+", "B", "C+", "C", "D", "X"])).toBe(
      "Players come up group by group: A+ → A → B+ → B → C+ → C → D.",
    );
  });
});
