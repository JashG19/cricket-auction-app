import { describe, it, expect } from "vitest";
import {
  buildStatsView,
  getPlayerBadges,
  getPrimaryDiscipline,
} from "../playerStatsUtils";

const allRounder = {
  profile: { playingRole: "All-Rounder", battingStyle: "RHB", bowlingStyle: "Right-arm fast" },
  batting: { matches: 120, innings: 100, runs: 3200, strikeRate: 158.4, average: 36.2, highest: "112.0", fours: 300, sixes: 140, fifties: 18, hundreds: 1 },
  bowling: { matches: 120, overs: "200.0", balls: 1200, wickets: 90, economy: 7.1, average: 15.8, best: "5/19", threeWickets: 6, fiveWickets: 1 },
  fielding: { matches: 120, catches: 55, stumpings: 0, runOuts: 7, caughtBehind: 0 },
};

describe("buildStatsView", () => {
  it("returns null when a player has no stats", () => {
    expect(buildStatsView(undefined)).toBeNull();
  });

  it("formats headline numbers and drops trailing .0", () => {
    const view = buildStatsView(allRounder);
    expect(view.hasData).toBe(true);
    expect(view.headline.map((h) => h.value)).toEqual(["120", "3,200", "90", "55"]);
    expect(view.batting.find((r) => r.label === "Highest").value).toBe("112");
    expect(view.tags).toEqual(["All-Rounder", "RHB", "Right-arm fast"]);
  });

  it("marks numbers that beat T20 benchmarks", () => {
    const view = buildStatsView(allRounder);
    expect(view.batting.find((r) => r.label === "Strike rate").tone).toBe("good");
    expect(view.bowling.find((r) => r.label === "Economy").tone).toBe("good");
  });

  it("only lists fielding extras that happened", () => {
    const view = buildStatsView(allRounder);
    expect(view.fielding).toEqual([{ label: "Run outs", value: "7" }]);
  });

  it("flags players with no matches", () => {
    const view = buildStatsView({ batting: { matches: 0 }, bowling: {}, fielding: {} });
    expect(view.hasData).toBe(false);
    expect(view.bowling.find((r) => r.label === "Economy").value).toBe("–");
  });

  it("still reads stats imported in the old scraper format", () => {
    const view = buildStatsView({ batting: { matches: 10, runs: 200 }, highlights: { bowlingWickets: 4, bowlingEconomy: 8 } });
    expect(view.headline[2].value).toBe("4");
    expect(view.bowling[0].value).toBe("8.00");
  });
});

describe("getPrimaryDiscipline", () => {
  it("uses the CricHeroes role when present", () => {
    expect(getPrimaryDiscipline({ profile: { playingRole: "Bowler" } })).toBe("bowl");
    expect(getPrimaryDiscipline({ profile: { playingRole: "Top-order batter" } })).toBe("bat");
  });

  it("falls back to the numbers", () => {
    const bowlerNumbers = { batting: { matches: 50, runs: 300 }, bowling: { wickets: 70 } };
    expect(getPrimaryDiscipline(bowlerNumbers)).toBe("bowl");
  });
});

describe("getPlayerBadges", () => {
  it("awards at most three badges", () => {
    const badges = getPlayerBadges(allRounder);
    expect(badges.length).toBeLessThanOrEqual(3);
    expect(badges.map((b) => b.key)).toEqual(["power", "consistent", "sixes"]);
  });

  it("gives no badges to a newcomer", () => {
    expect(getPlayerBadges({ batting: { matches: 0 } })).toEqual([]);
  });
});
