// AdminLive is what the auctioneer drives on auction day, with real budgets
// on the projector. These tests run the page against an in-memory database
// and check what each button writes: sell, unsold, undo, and ended-early.
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import "@testing-library/jest-dom/vitest";
import {
  render,
  screen,
  fireEvent,
  waitFor,
  within,
  act,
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
vi.mock("canvas-confetti", () => ({ default: vi.fn() }));
vi.mock("../../../hooks/useSound", () => ({
  useSound: () => ({ isMuted: true, toggleMute: vi.fn(), play: vi.fn() }),
}));

import { AdminLive } from "../AdminLive";
import { resetDb, readDb, getWrites } from "../../../test/fakeRealtimeDb";
import { AUCTION_ID, buildMockDb } from "../../../test/mockAuction";

const auctionPath = `auctions/${AUCTION_ID}`;

const renderLive = () =>
  render(
    <MemoryRouter initialEntries={[`/admin/live/${AUCTION_ID}`]}>
      <Routes>
        <Route path="/admin/live/:auctionId" element={<AdminLive />} />
      </Routes>
    </MemoryRouter>,
  );

// Put a player on the projector before the page opens, the way a reload
// mid-auction would find it
const seedWithPlayerOnScreen = (playerId, overrides = {}) =>
  resetDb(
    buildMockDb({
      live_state: { currentPlayerId: playerId },
      ...overrides,
    }),
  );

const button = (name) => screen.getByRole("button", { name });

const searchAndPick = (text) => {
  const search = screen.getByPlaceholderText(/Search player/);
  fireEvent.change(search, { target: { value: text } });
  fireEvent.keyDown(search, { key: "Enter" });
};

const increment = () => fireEvent.click(button(/Increment/));

// The current bid shows in the Sold pop-up, so read it from there
const openSoldModal = async () => {
  fireEvent.click(button(/^Sold$/));
  return screen.findByText(/Who bought/);
};

const soldModal = () =>
  screen.getByText(/Who bought/).closest("div.bg-white");

const pickTeam = (teamName) =>
  within(soldModal())
    .getByText(teamName)
    .closest("button");

beforeEach(() => {
  vi.spyOn(window, "confirm").mockReturnValue(true);
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("AdminLive: selling a player", () => {
  it("sells at the bid on screen, charges the team and adds the player to its squad", async () => {
    seedWithPlayerOnScreen("p1");
    renderLive();

    expect(await screen.findByText("Test Batter")).toBeInTheDocument();

    // Base 100, increment 50: two bids take it to 200
    increment();
    increment();

    await openSoldModal();
    expect(within(soldModal()).getByText("₹200")).toBeInTheDocument();

    fireEvent.click(pickTeam("Mock Lions"));

    await waitFor(() =>
      expect(readDb(`${auctionPath}/players/p1`)).toMatchObject({
        soldTo: "t1",
        soldPrice: 200,
      }),
    );
    expect(readDb(`${auctionPath}/players/p1/unsold`)).toBeNull();
    expect(readDb(`${auctionPath}/teams/t1`)).toMatchObject({
      budget_remaining: 1800,
      squad: ["p1"],
    });
    // The other team is untouched
    expect(readDb(`${auctionPath}/teams/t2/budget_remaining`)).toBe(2000);
    expect(readDb(`${auctionPath}/teams/t2/squad`)).toBeNull();

    // The pop-up closes once the sale is saved
    await waitFor(() =>
      expect(screen.queryByText(/Who bought/)).not.toBeInTheDocument(),
    );
  });

  it("sells at base price when nobody raised the bid", async () => {
    seedWithPlayerOnScreen("p3");
    renderLive();
    await screen.findByText("Test Keeper");

    await openSoldModal();
    fireEvent.click(pickTeam("Mock Tigers"));

    await waitFor(() =>
      expect(readDb(`${auctionPath}/players/p3/soldPrice`)).toBe(50),
    );
    expect(readDb(`${auctionPath}/teams/t2/budget_remaining`)).toBe(1950);
  });

  it("does not charge twice when the team button is double-clicked", async () => {
    seedWithPlayerOnScreen("p1");
    renderLive();
    await screen.findByText("Test Batter");
    increment();

    await openSoldModal();
    const lions = pickTeam("Mock Lions");
    await act(async () => {
      fireEvent.click(lions);
      fireEvent.click(lions);
    });

    await waitFor(() =>
      expect(readDb(`${auctionPath}/players/p1/soldTo`)).toBe("t1"),
    );
    expect(readDb(`${auctionPath}/teams/t1`)).toMatchObject({
      budget_remaining: 1850,
      squad: ["p1"],
    });
    const playerWrites = getWrites().filter(
      (w) => w.path === `${auctionPath}/players/p1`,
    );
    expect(playerWrites).toHaveLength(1);
  });

  it("never adds the same player to a squad twice, even if the team already has them", async () => {
    // e.g. a second Live tab sold them a moment earlier
    seedWithPlayerOnScreen("p1", {
      teams: {
        t1: {
          team_name: "Mock Lions",
          owner_name: "Owner One",
          budget_total: 2000,
          budget_remaining: 1900,
          squad: ["p1"],
        },
        t2: {
          team_name: "Mock Tigers",
          owner_name: "Owner Two",
          budget_total: 2000,
          budget_remaining: 2000,
        },
      },
    });
    renderLive();
    await screen.findByText("Test Batter");

    await openSoldModal();
    fireEvent.click(pickTeam("Mock Lions"));

    await waitFor(() =>
      expect(readDb(`${auctionPath}/players/p1/soldTo`)).toBe("t1"),
    );
    expect(readDb(`${auctionPath}/teams/t1`)).toMatchObject({
      budget_remaining: 1900,
      squad: ["p1"],
    });
  });

  it("locks the bidding controls once the player is sold", async () => {
    seedWithPlayerOnScreen("p1");
    renderLive();
    await screen.findByText("Test Batter");
    increment();
    await openSoldModal();
    fireEvent.click(pickTeam("Mock Lions"));

    await waitFor(() =>
      expect(screen.queryByRole("button", { name: /Increment/ })).toBeNull(),
    );
    expect(button("Undo")).toBeDisabled();
  });

  it("will not let a team that can't afford the bid buy the player", async () => {
    seedWithPlayerOnScreen("p1", {
      teams: {
        t1: {
          team_name: "Mock Lions",
          owner_name: "Owner One",
          budget_total: 2000,
          budget_remaining: 120,
        },
        t2: {
          team_name: "Mock Tigers",
          owner_name: "Owner Two",
          budget_total: 2000,
          budget_remaining: 2000,
        },
      },
    });
    renderLive();
    await screen.findByText("Test Batter");
    increment(); // 150, more than Mock Lions has left

    await openSoldModal();
    const lions = pickTeam("Mock Lions");
    expect(lions).toBeDisabled();
    fireEvent.click(lions);

    expect(readDb(`${auctionPath}/players/p1/soldTo`)).toBeNull();
    expect(readDb(`${auctionPath}/teams/t1/budget_remaining`)).toBe(120);
  });
});

describe("AdminLive: marking a player unsold", () => {
  it("flags the player unsold and leaves every team's budget and squad alone", async () => {
    seedWithPlayerOnScreen("p2");
    renderLive();
    await screen.findByText("Test Bowler");
    increment();

    fireEvent.click(button(/^Unsold$/));

    await waitFor(() =>
      expect(readDb(`${auctionPath}/players/p2/unsold`)).toBe(true),
    );
    expect(readDb(`${auctionPath}/players/p2/soldTo`)).toBeNull();
    expect(readDb(`${auctionPath}/players/p2/soldPrice`)).toBeNull();
    expect(readDb(`${auctionPath}/teams`)).toEqual(
      buildMockDb().auctions[AUCTION_ID].teams,
    );
    // Bidding stops for an unsold player
    await waitFor(() =>
      expect(screen.queryByRole("button", { name: /Increment/ })).toBeNull(),
    );
  });

  it("can bring an unsold player back from search and sell them", async () => {
    seedWithPlayerOnScreen("p4");
    renderLive();
    await screen.findByText("Test Allrounder");

    fireEvent.click(button(/^Unsold$/));
    await waitFor(() =>
      expect(readDb(`${auctionPath}/players/p4/unsold`)).toBe(true),
    );

    // Later in the auction: bring another player up, then search for the
    // unsold one to put them back into the auction
    searchAndPick("Keeper");
    await screen.findByText("Test Keeper");
    searchAndPick("Allrounder");

    await waitFor(() =>
      expect(readDb(`${auctionPath}/players/p4/unsold`)).toBeNull(),
    );
    increment(); // 50 + 25
    await openSoldModal();
    fireEvent.click(pickTeam("Mock Tigers"));

    await waitFor(() =>
      expect(readDb(`${auctionPath}/players/p4`)).toMatchObject({
        soldTo: "t2",
        soldPrice: 75,
      }),
    );
    expect(readDb(`${auctionPath}/players/p4/unsold`)).toBeNull();
    expect(readDb(`${auctionPath}/teams/t2/budget_remaining`)).toBe(1925);
  });
});

describe("AdminLive: undo", () => {
  it("steps the bid back one bid at a time, down to base price", async () => {
    seedWithPlayerOnScreen("p1");
    renderLive();
    await screen.findByText("Test Batter");

    const undo = button("Undo");
    expect(undo).toBeDisabled(); // nothing to undo yet

    increment(); // 150
    increment(); // 200
    increment(); // 250
    await waitFor(() => expect(undo).not.toBeDisabled());

    fireEvent.click(undo); // back to 200
    await openSoldModal();
    expect(within(soldModal()).getByText("₹200")).toBeInTheDocument();
    fireEvent.click(within(soldModal()).getAllByRole("button")[0]); // close

    fireEvent.click(button("Undo")); // 150
    fireEvent.click(button("Undo")); // base price
    await waitFor(() => expect(button("Undo")).toBeDisabled());

    await openSoldModal();
    expect(within(soldModal()).getByText("₹100")).toBeInTheDocument();
  });

  it("sells at the undone bid, not the bid before undo", async () => {
    seedWithPlayerOnScreen("p1");
    renderLive();
    await screen.findByText("Test Batter");

    increment(); // 150
    increment(); // 200 (a mistaken extra bid)
    fireEvent.click(button("Undo")); // 150

    await openSoldModal();
    fireEvent.click(pickTeam("Mock Lions"));

    await waitFor(() =>
      expect(readDb(`${auctionPath}/players/p1/soldPrice`)).toBe(150),
    );
    expect(readDb(`${auctionPath}/teams/t1/budget_remaining`)).toBe(1850);
  });

  it("publishes the undone bid to the projector", async () => {
    seedWithPlayerOnScreen("p1");
    renderLive();
    await screen.findByText("Test Batter");

    increment(); // 150
    increment(); // 200
    await waitFor(() =>
      expect(readDb(`${auctionPath}/live_state/bid`)).toBe(200),
    );

    fireEvent.click(button("Undo"));
    await waitFor(() =>
      expect(readDb(`${auctionPath}/live_state/bid`)).toBe(150),
    );
    expect(readDb(`${auctionPath}/live_state/currentBid`)).toBe(150);
  });

  it("does not touch players or teams", async () => {
    seedWithPlayerOnScreen("p1");
    renderLive();
    await screen.findByText("Test Batter");
    increment();
    const before = readDb(auctionPath);

    fireEvent.click(button("Undo"));
    await waitFor(() =>
      expect(readDb(`${auctionPath}/live_state/bid`)).toBe(100),
    );

    expect(readDb(`${auctionPath}/players`)).toEqual(before.players);
    expect(readDb(`${auctionPath}/teams`)).toEqual(before.teams);
  });
});

describe("AdminLive: an auction ended early", () => {
  it("shows Auction Ended with the number of players left, not the bidding screen", async () => {
    resetDb(
      buildMockDb({
        ended_early_at: "2026-12-01T10:00:00.000Z",
        live_state: { currentPlayerId: "p1", isComplete: true },
        players: {
          p1: {
            player_name: "Test Batter",
            group_id: "g1",
            soldTo: "t1",
            soldPrice: 300,
          },
          p2: { player_name: "Test Bowler", group_id: "g1", unsold: true },
          p3: { player_name: "Test Keeper", group_id: "g2" },
          p4: { player_name: "Test Allrounder", group_id: "g2" },
        },
      }),
    );
    renderLive();

    expect(await screen.findByText("Auction Ended")).toBeInTheDocument();
    expect(
      screen.getByText(/ended early with 2 players not yet auctioned/),
    ).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^Sold$/ })).toBeNull();
    expect(screen.queryByRole("button", { name: /Increment/ })).toBeNull();
  });

  it("keeps telling viewers the auction is complete", async () => {
    resetDb(
      buildMockDb({
        ended_early_at: "2026-12-01T10:00:00.000Z",
        live_state: { isComplete: true },
      }),
    );
    renderLive();
    await screen.findByText("Auction Ended");

    await waitFor(() =>
      expect(readDb(`${auctionPath}/live_state/isComplete`)).toBe(true),
    );
  });

  it("shows the normal Auction Complete screen when every player is done", async () => {
    resetDb(
      buildMockDb({
        players: {
          p1: { player_name: "Test Batter", group_id: "g1", soldTo: "t1", soldPrice: 100 },
          p2: { player_name: "Test Bowler", group_id: "g1", unsold: true },
        },
      }),
    );
    renderLive();

    expect(await screen.findByText("Auction Complete!")).toBeInTheDocument();
    expect(screen.getByText(/All 2 players have been processed/)).toBeInTheDocument();
  });

  it("goes back to bidding when the auction is resumed", async () => {
    resetDb(
      buildMockDb({
        ended_early_at: "2026-12-01T10:00:00.000Z",
        live_state: { currentPlayerId: "p3", isComplete: true },
      }),
    );
    renderLive();
    await screen.findByText("Auction Ended");

    // Resume from the setup page clears ended_early_at
    const { update, ref } = await import("../../../test/fakeRealtimeDb");
    await act(async () => {
      await update(ref(null, auctionPath), {
        ended_early_at: null,
        "live_state/isComplete": false,
      });
    });

    expect(await screen.findByRole("button", { name: /^Sold$/ })).toBeInTheDocument();
    expect(screen.queryByText("Auction Ended")).toBeNull();
  });
});
