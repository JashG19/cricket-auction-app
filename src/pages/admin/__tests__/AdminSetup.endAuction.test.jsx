// End Auction on the setup page stops a live auction early; Resume undoes
// it. Ending must never touch sold players or budgets. Runs against an
// in-memory database with made-up data.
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
import { MemoryRouter } from "react-router-dom";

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

import { AdminSetup } from "../AdminSetup";
import { resetDb, readDb } from "../../../test/fakeRealtimeDb";
import { AUCTION_ID, buildMockDb } from "../../../test/mockAuction";

const auctionPath = `auctions/${AUCTION_ID}`;

const liveAuctionWithSales = (extra = {}) =>
  buildMockDb({
    createdAt: "2026-12-01T09:00:00.000Z",
    live_state: { isComplete: false, currentPlayerId: "p3" },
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
        budget_remaining: 2000,
      },
    },
    ...extra,
  });

const renderSetup = () =>
  render(
    <MemoryRouter>
      <AdminSetup />
    </MemoryRouter>,
  );

const endModal = () =>
  screen.getByText(/You are about to end/).closest("div.bg-white");

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("End Auction early", () => {
  it("needs the auction name typed before it will end", async () => {
    resetDb(liveAuctionWithSales());
    renderSetup();

    fireEvent.click(await screen.findByTitle(/End this auction now/));
    await screen.findByText(/You are about to end/);
    const confirm = within(endModal()).getByRole("button", {
      name: "End Auction",
    });
    expect(confirm).toBeDisabled();

    // Says what will happen: 1 sold kept, 2 not yet auctioned
    expect(within(endModal()).getByText(/1 sold player and team/)).toBeInTheDocument();
    expect(
      within(endModal()).getByText(/2 players not yet auctioned/),
    ).toBeInTheDocument();

    const input = within(endModal()).getByPlaceholderText("Mock Cup");
    fireEvent.change(input, { target: { value: "Mock" } });
    expect(confirm).toBeDisabled();
    fireEvent.click(confirm);
    // Enter in the box goes round the disabled button, so check it too
    fireEvent.keyDown(input, { key: "Enter" });
    await new Promise((r) => setTimeout(r, 0));
    expect(readDb(`${auctionPath}/ended_early_at`)).toBeNull();

    fireEvent.change(input, { target: { value: "Mock Cup" } });
    expect(confirm).not.toBeDisabled();
  });

  it("marks the auction ended and complete, keeping sales and budgets", async () => {
    resetDb(liveAuctionWithSales());
    const before = readDb(auctionPath);
    renderSetup();

    fireEvent.click(await screen.findByTitle(/End this auction now/));
    await screen.findByText(/You are about to end/);
    fireEvent.change(within(endModal()).getByPlaceholderText("Mock Cup"), {
      target: { value: "Mock Cup" },
    });
    fireEvent.click(
      within(endModal()).getByRole("button", { name: "End Auction" }),
    );

    await waitFor(() =>
      expect(readDb(`${auctionPath}/ended_early_at`)).toEqual(
        expect.any(String),
      ),
    );
    expect(readDb(`${auctionPath}/live_state`)).toMatchObject({
      isComplete: true,
      isPaused: false,
      // The rest of live_state is left alone
      currentPlayerId: "p3",
    });
    expect(readDb(`${auctionPath}/players`)).toEqual(before.players);
    expect(readDb(`${auctionPath}/teams`)).toEqual(before.teams);

    // The row now offers Resume instead of End
    expect(
      await screen.findByTitle(/Undo End Auction and make it live again/),
    ).toBeInTheDocument();
    expect(screen.queryByTitle(/End this auction now/)).toBeNull();
  });

  it("resume clears the ended flag and makes the auction live again", async () => {
    resetDb(
      liveAuctionWithSales({
        ended_early_at: "2026-12-01T10:00:00.000Z",
        live_state: { isComplete: true, currentPlayerId: "p3" },
      }),
    );
    const before = readDb(auctionPath);
    renderSetup();

    fireEvent.click(
      await screen.findByTitle(/Undo End Auction and make it live again/),
    );
    const title = await screen.findByText("Resume Auction?");
    const modal = title.closest("div.bg-white");
    fireEvent.click(within(modal).getByRole("button", { name: "Resume Auction" }));

    await waitFor(() =>
      expect(readDb(`${auctionPath}/ended_early_at`)).toBeNull(),
    );
    expect(readDb(`${auctionPath}/live_state/isComplete`)).toBe(false);
    expect(readDb(`${auctionPath}/players`)).toEqual(before.players);
    expect(readDb(`${auctionPath}/teams`)).toEqual(before.teams);
  });
});
