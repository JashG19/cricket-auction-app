import { describe, it, expect } from "vitest";
import { jsPDF } from "jspdf";
import {
  buildTeamSheets,
  createTeamSheetsPdf,
  pdfSafeText,
  TEAMS_PER_PAGE,
} from "../teamSheetsPdf";

const groups = [
  { id: "gB", group_name: "B", order: 2 },
  { id: "gA", group_name: "A", order: 1 },
  { id: "gC", group_name: "C", order: 3 },
];

const team = (id, extra = {}) => ({
  id,
  team_name: `Team ${id}`,
  owner_name: `Owner ${id}`,
  team_logo: null,
  budget_total: 6000,
  budget_remaining: 6000,
  ...extra,
});

const player = (id, group_id, soldTo, soldPrice, extra = {}) => ({
  id,
  player_name: `Player ${id}`,
  group_id,
  soldTo,
  soldPrice,
  ...extra,
});

describe("buildTeamSheets", () => {
  it("puts each sold player in the team that bought them", () => {
    const sheets = buildTeamSheets(
      [team("t1", { budget_remaining: 4900 }), team("t2")],
      [
        player("p1", "gA", "t1", 700),
        player("p2", "gB", "t2", 400),
        player("p3", "gB", "t1", 400),
        player("p4", "gC", null, null), // not auctioned yet
        player("p5", "gC", undefined, undefined, { unsold: true }),
      ],
      groups,
    );
    expect(sheets.map((s) => s.players.map((p) => p.id))).toEqual([
      ["p1", "p3"],
      ["p2"],
    ]);
    expect(sheets[0]).toMatchObject({
      teamName: "Team t1",
      ownerName: "Owner t1",
      spent: 1100,
      remaining: 4900,
    });
  });

  it("sorts a squad by group order, then price, then name", () => {
    const [sheet] = buildTeamSheets(
      [team("t1")],
      [
        player("c", "gC", "t1", 300),
        player("b-low", "gB", "t1", 400),
        player("b-high", "gB", "t1", 900),
        player("a", "gA", "t1", 1300),
        player("b-tie-z", "gB", "t1", 400, { player_name: "Zed" }),
        player("b-tie-a", "gB", "t1", 400, { player_name: "Adi" }),
      ],
      groups,
    );
    expect(sheet.players.map((p) => p.id)).toEqual([
      "a",
      "b-high",
      "b-tie-a",
      "b-low",
      "b-tie-z",
      "c",
    ]);
    expect(sheet.players.map((p) => p.group)).toEqual([
      "A",
      "B",
      "B",
      "B",
      "B",
      "C",
    ]);
  });

  it("keeps the teams in their own order and keeps empty teams", () => {
    const sheets = buildTeamSheets(
      [team("z"), team("a"), team("m")],
      [player("p1", "gA", "m", 700)],
      groups,
    );
    expect(sheets.map((s) => s.teamId)).toEqual(["z", "a", "m"]);
    expect(sheets[0].players).toEqual([]);
    expect(sheets[0].spent).toBe(0);
  });

  it("matches team ids whether they are numbers or text", () => {
    const [sheet] = buildTeamSheets(
      [team(3)],
      [player("p1", "gA", "3", 700), player("p2", "gA", 3, 800)],
      groups,
    );
    expect(sheet.players).toHaveLength(2);
  });

  it("lists a player once even if the team's squad list repeats them", () => {
    // Old double-sell data: the squad array has the id twice
    const [sheet] = buildTeamSheets(
      [team("t1", { squad: ["p1", "p1"], budget_remaining: 4400 })],
      [player("p1", "gA", "t1", 800)],
      groups,
    );
    expect(sheet.players).toHaveLength(1);
    expect(sheet.spent).toBe(800);
  });

  it("copes with a free player, text prices and an unknown group", () => {
    const [sheet] = buildTeamSheets(
      [team("t1", { budget_remaining: "5,x" })],
      [
        player("free", "gA", "t1", 0),
        player("text", "gB", "t1", "450"),
        player("lost", "gone", "t1", 100),
      ],
      groups,
    );
    expect(sheet.players.map((p) => [p.id, p.price, p.group])).toEqual([
      ["free", 0, "A"],
      ["text", 450, "B"],
      ["lost", 100, ""],
    ]);
    expect(sheet.spent).toBe(550);
    expect(sheet.remaining).toBe(0);
  });

  it("handles no data at all", () => {
    expect(buildTeamSheets()).toEqual([]);
    expect(buildTeamSheets([team("t1")])[0].players).toEqual([]);
  });
});

describe("pdfSafeText", () => {
  it("swaps characters the PDF font can't draw", () => {
    expect(pdfSafeText("LED Review – PCL 27 Men’s")).toBe(
      "LED Review - PCL 27 Men's",
    );
    expect(pdfSafeText("“Kings” … ₹500")).toBe('"Kings" ... Rs.500');
    expect(pdfSafeText("  Jay   Shah \n")).toBe("Jay Shah");
    expect(pdfSafeText("José 🏏 पटेल")).toBe("José");
    expect(pdfSafeText(null)).toBe("");
    expect(pdfSafeText(42)).toBe("42");
  });
});

describe("createTeamSheetsPdf", () => {
  const make = (teamCount, squadSize = 9, logo = null) => {
    const teams = Array.from({ length: teamCount }, (_, i) =>
      team(`t${i + 1}`, { team_logo: logo, budget_remaining: 100 }),
    );
    const players = teams.flatMap((t) =>
      Array.from({ length: squadSize }, (_, j) =>
        player(`${t.id}-p${j + 1}`, groups[j % 3].id, t.id, 100 * (j + 1)),
      ),
    );
    return { teams, players };
  };
  const build = (data, extra = {}) =>
    createTeamSheetsPdf({
      jsPDF,
      auctionData: { name: "PCL 27 Men's", date: "2026-04-26" },
      groups,
      loadLogo: async () => null,
      ...data,
      ...extra,
    });

  it("puts six teams on a page", async () => {
    expect(TEAMS_PER_PAGE).toBe(6);
    const pages = async (n) => (await build(make(n))).getNumberOfPages();
    expect(await pages(0)).toBe(1);
    expect(await pages(4)).toBe(1);
    expect(await pages(6)).toBe(1);
    expect(await pages(7)).toBe(2);
    expect(await pages(12)).toBe(2);
    expect(await pages(13)).toBe(3);
  });

  it("is A4 portrait and prints every team, player, group and price", async () => {
    const data = make(12);
    const doc = await build(data);
    expect(Math.round(doc.internal.pageSize.getWidth())).toBe(210);
    expect(Math.round(doc.internal.pageSize.getHeight())).toBe(297);
    const text = doc.output();
    expect(text).toContain("(PCL 27 Men's)");
    expect(text).toContain("(Team Squads)");
    data.teams.forEach((t) => {
      expect(text).toContain(`(${t.team_name})`);
      expect(text).toContain(`(${t.owner_name})`);
    });
    data.players.forEach((p) => expect(text).toContain(`(${p.player_name})`));
    expect(text).toContain("(Spent: Rs. 4,500)");
    expect(text).toContain("(9 players   |   Left: Rs. 100)");
    expect(text).toContain("(Page 2 of 2)");
  });

  it("still builds with a big squad, long names and no players", async () => {
    const data = make(3, 25);
    data.players[0].player_name = "A".repeat(80);
    data.teams[0].team_name = "The Extraordinarily Long Named Cricket Club XI";
    data.teams[0].owner_name = "Owner One, Owner Two, Owner Three & Owner Four of Many";
    data.teams.push(team("empty"));
    const doc = await build(data);
    expect(doc.getNumberOfPages()).toBe(1);
    const text = doc.output();
    expect(text).toContain("(No players yet)");
    expect(text).toContain("...)"); // the 80-letter name was shortened
  });

  it("falls back to the team's initial when a logo can't be loaded", async () => {
    const data = make(2, 1, "missing.png");
    const asked = [];
    const doc = await build(data, {
      loadLogo: async (src) => {
        asked.push(src);
        if (asked.length === 1) throw new Error("network");
        return { dataUrl: "not-an-image", format: "PNG" };
      },
    });
    expect(asked).toEqual([
      "/images/team-logos/missing.png",
      "/images/team-logos/missing.png",
    ]);
    expect(doc.getNumberOfPages()).toBe(1);
    expect(doc.output()).toContain("(Team t2)");
  });
});
