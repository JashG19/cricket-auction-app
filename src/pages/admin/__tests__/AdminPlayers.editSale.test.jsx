// Edit Sale on the Players page is how a wrong sale gets fixed during or
// after a live auction. Unselling must hand the money back and take the
// player out of the squad; moving a sale must refund one team and charge
// the other. Runs against an in-memory database with made-up data.
import { describe, it, expect, vi, afterEach } from "vitest";
import "@testing-library/jest-dom/vitest";
import {
  render,
  screen,
  fireEvent,
  waitFor,
  within,
  cleanup,
} from "@testing-library/react";
import { MemoryRouter, Routes, Route } from "react-router-dom";

vi.mock("firebase/database", () => import("../../../test/fakeRealtimeDb"));
vi.mock("firebase/auth", () => ({
  onAuthStateChanged: (_auth, cb) => {
    cb(null);
    return () => {};
  },
  signInWithEmailAndPassword: vi.fn(),
  signOut: vi.fn(),
}));
vi.mock("../../../utils/firebaseConfig", () => ({
  db: { fake: true },
  auth: { fake: true },
  storage: { fake: true },
  default: {},
}));

import { AdminPlayers } from "../AdminPlayers";
import { resetDb, readDb } from "../../../test/fakeRealtimeDb";
import { AUCTION_ID, buildMockDb } from "../../../test/mockAuction";

const auctionPath = `auctions/${AUCTION_ID}`;

// Test Batter was sold to Mock Lions for 300; Test Keeper to Mock Tigers for 80
const seedWithSales = () =>
  resetDb(
    buildMockDb({
      players: {
        p1: {
          player_name: "Test Batter",
          group_id: "g1",
          soldTo: "t1",
          soldPrice: 300,
        },
        p2: { player_name: "Test Bowler", group_id: "g1", unsold: true },
        p3: {
          player_name: "Test Keeper",
          group_id: "g2",
          soldTo: "t2",
          soldPrice: 80,
        },
        p4: { player_name: "Test Allrounder", group_id: "g2" },
      },
      teams: {
        t1: {
          team_name: "Mock Lions",
          owner_name: "Owner One",
          budget_total: 2000,
          budget_remaining: 1700,
          squad: ["p1"],
        },
        t2: {
          team_name: "Mock Tigers",
          owner_name: "Owner Two",
          budget_total: 2000,
          budget_remaining: 1920,
          squad: ["p3"],
        },
      },
    }),
  );

const renderPlayers = () =>
  render(
    <MemoryRouter initialEntries={[`/admin/players/${AUCTION_ID}`]}>
      <Routes>
        <Route path="/admin/players/:auctionId" element={<AdminPlayers />} />
      </Routes>
    </MemoryRouter>,
  );

const openEditSale = async (playerName) => {
  const nameCell = (await screen.findAllByText(playerName))[0];
  const row = nameCell.closest("tr");
  fireEvent.click(within(row).getByTitle("Edit sale"));
  return screen.findByText(`Edit Sale: ${playerName}`);
};

const saleModal = () =>
  screen.getByText(/^Edit Sale:/).closest("div.bg-white");

const chooseTeam = (value) =>
  fireEvent.change(within(saleModal()).getByRole("combobox"), {
    target: { value },
  });

const save = () =>
  fireEvent.click(within(saleModal()).getByRole("button", { name: "Save" }));

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("Edit Sale: unsell", () => {
  it("refunds the team, removes the player from its squad and puts the player back to pending", async () => {
    seedWithSales();
    renderPlayers();
    await openEditSale("Test Batter");

    chooseTeam(""); // Not Sold (move to pending)
    save();

    await waitFor(() =>
      expect(readDb(`${auctionPath}/players/p1/soldTo`)).toBeNull(),
    );
    expect(readDb(`${auctionPath}/players/p1`)).toEqual({
      player_name: "Test Batter",
      group_id: "g1",
    });
    expect(readDb(`${auctionPath}/teams/t1/budget_remaining`)).toBe(2000);
    expect(readDb(`${auctionPath}/teams/t1/squad`)).toBeNull();
    // The other team is untouched
    expect(readDb(`${auctionPath}/teams/t2`)).toMatchObject({
      budget_remaining: 1920,
      squad: ["p3"],
    });
  });

  it("only removes that player when the team has others", async () => {
    seedWithSales();
    // Mock Lions also bought Test Allrounder for 60
    const { update, ref } = await import("../../../test/fakeRealtimeDb");
    await update(ref(null, auctionPath), {
      "players/p4/soldTo": "t1",
      "players/p4/soldPrice": 60,
      "teams/t1/squad": ["p1", "p4"],
      "teams/t1/budget_remaining": 1640,
    });
    renderPlayers();
    await openEditSale("Test Batter");

    chooseTeam("");
    save();

    await waitFor(() =>
      expect(readDb(`${auctionPath}/teams/t1/squad`)).toEqual(["p4"]),
    );
    expect(readDb(`${auctionPath}/teams/t1/budget_remaining`)).toBe(1940);
    expect(readDb(`${auctionPath}/players/p4/soldTo`)).toBe("t1");
  });

  it("can sell the player again afterwards", async () => {
    seedWithSales();
    renderPlayers();
    await openEditSale("Test Batter");
    chooseTeam("");
    save();
    await waitFor(() =>
      expect(readDb(`${auctionPath}/players/p1/soldTo`)).toBeNull(),
    );
    await waitFor(() =>
      expect(screen.queryByText(/^Edit Sale:/)).not.toBeInTheDocument(),
    );

    await openEditSale("Test Batter");
    chooseTeam("t2");
    fireEvent.change(within(saleModal()).getByRole("spinbutton"), {
      target: { value: "250" },
    });
    save();

    await waitFor(() =>
      expect(readDb(`${auctionPath}/players/p1`)).toMatchObject({
        soldTo: "t2",
        soldPrice: 250,
      }),
    );
    expect(readDb(`${auctionPath}/teams/t2`)).toMatchObject({
      budget_remaining: 1670,
      squad: ["p3", "p1"],
    });
    expect(readDb(`${auctionPath}/teams/t1/budget_remaining`)).toBe(2000);
  });
});

describe("Edit Sale: moving a sale", () => {
  it("refunds the old team and charges the new one", async () => {
    seedWithSales();
    renderPlayers();
    await openEditSale("Test Batter");

    chooseTeam("t2");
    save();

    await waitFor(() =>
      expect(readDb(`${auctionPath}/players/p1/soldTo`)).toBe("t2"),
    );
    expect(readDb(`${auctionPath}/players/p1/soldPrice`)).toBe(300);
    expect(readDb(`${auctionPath}/teams/t1/budget_remaining`)).toBe(2000);
    expect(readDb(`${auctionPath}/teams/t1/squad`)).toBeNull();
    expect(readDb(`${auctionPath}/teams/t2`)).toMatchObject({
      budget_remaining: 1620,
      squad: ["p3", "p1"],
    });
  });

  it("refuses a move the new team can't afford and changes nothing", async () => {
    seedWithSales();
    const { update, ref } = await import("../../../test/fakeRealtimeDb");
    await update(ref(null, auctionPath), { "teams/t2/budget_remaining": 200 });
    renderPlayers();
    await openEditSale("Test Batter");

    chooseTeam("t2");
    save();

    expect(
      await screen.findByText(/Mock Tigers can't afford/),
    ).toBeInTheDocument();
    expect(readDb(`${auctionPath}/players/p1`)).toMatchObject({
      soldTo: "t1",
      soldPrice: 300,
    });
    expect(readDb(`${auctionPath}/teams/t1`)).toMatchObject({
      budget_remaining: 1700,
      squad: ["p1"],
    });
    expect(readDb(`${auctionPath}/teams/t2/budget_remaining`)).toBe(200);
  });

  it("adjusts the budget by the difference when only the price changes", async () => {
    seedWithSales();
    renderPlayers();
    await openEditSale("Test Batter");

    fireEvent.change(within(saleModal()).getByRole("spinbutton"), {
      target: { value: "350" },
    });
    save();

    await waitFor(() =>
      expect(readDb(`${auctionPath}/players/p1/soldPrice`)).toBe(350),
    );
    expect(readDb(`${auctionPath}/teams/t1`)).toMatchObject({
      budget_remaining: 1650,
      squad: ["p1"],
    });
  });
});
