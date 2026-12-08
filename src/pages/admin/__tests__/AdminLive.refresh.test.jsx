// AdminLive keeps a live bid through a page refresh: the bid and its undo
// history are saved in live_state and put back when the page loads again.
// Firebase is replaced by a small in-memory database so the whole page runs.
import { describe, it, expect, beforeEach, vi } from "vitest";
import { render, screen, fireEvent, waitFor, act } from "@testing-library/react";
import { MemoryRouter, Routes, Route } from "react-router-dom";

const fakeDb = vi.hoisted(() => {
  let tree = {};
  const listeners = new Set();
  const clone = (v) => (v === undefined ? undefined : JSON.parse(JSON.stringify(v)));
  const parts = (path) => path.split("/").filter(Boolean);
  const read = (path) =>
    parts(path).reduce((node, key) => (node == null ? undefined : node[key]), tree);
  const write = (path, value) => {
    const keys = parts(path);
    let node = tree;
    keys.slice(0, -1).forEach((key) => {
      if (node[key] == null || typeof node[key] !== "object") node[key] = {};
      node = node[key];
    });
    const last = keys[keys.length - 1];
    if (value === null || value === undefined) delete node[last];
    else node[last] = clone(value);
  };
  const notify = () => {
    listeners.forEach((l) => {
      const v = read(l.path);
      l.cb({ exists: () => v !== undefined, val: () => clone(v) });
    });
  };
  return {
    reset: (seed) => {
      tree = clone(seed);
      listeners.clear();
    },
    get: (path) => clone(read(path)),
    write,
    notify,
    listeners,
  };
});

vi.mock("../../../utils/firebaseConfig", () => ({ db: {}, auth: {}, storage: {} }));

vi.mock("firebase/database", () => ({
  ref: (_db, path) => ({ path }),
  onValue: (r, cb) => {
    const l = { path: r.path, cb };
    fakeDb.listeners.add(l);
    const v = fakeDb.get(r.path);
    cb({ exists: () => v !== undefined, val: () => v });
    return () => fakeDb.listeners.delete(l);
  },
  update: async (r, values) => {
    Object.entries(values).forEach(([k, v]) => fakeDb.write(`${r.path}/${k}`, v));
    fakeDb.notify();
  },
  set: async (r, v) => {
    fakeDb.write(r.path, v);
    fakeDb.notify();
  },
  get: async (r) => {
    const v = fakeDb.get(r.path);
    return { exists: () => v !== undefined, val: () => v };
  },
  push: vi.fn(),
  runTransaction: async (r, fn) => {
    const next = fn(fakeDb.get(r.path));
    if (next !== undefined) {
      fakeDb.write(r.path, next);
      fakeDb.notify();
    }
    return { committed: next !== undefined };
  },
}));

vi.mock("../../../hooks/useAuth", () => ({
  useAuth: () => ({ user: { uid: "admin" }, isAdmin: true, loading: false }),
}));

vi.mock("../../../hooks/useSound", () => ({
  useSound: () => ({ play: () => {}, isMuted: true, toggleMute: () => {} }),
}));

vi.mock("canvas-confetti", () => ({ default: () => {} }));

import { AdminLive } from "../AdminLive";

const AUCTION = "a1";
const seed = () => ({
  auctions: {
    [AUCTION]: {
      name: "Test auction",
      auction_mode: "sequential",
      groups: {
        g1: {
          id: "g1",
          group_name: "A",
          base_price: 100,
          increment_value: 50,
          min_per_team: 1,
          max_per_team: 2,
        },
      },
      teams: {
        t1: { id: "t1", team_name: "Mock Tigers", budget_remaining: 5000, squad: [] },
        t2: { id: "t2", team_name: "Mock Lions", budget_remaining: 5000, squad: [] },
      },
      players: {
        p1: { id: "p1", player_name: "Test Player One", group_id: "g1" },
        p2: { id: "p2", player_name: "Test Player Two", group_id: "g1" },
      },
      live_state: { currentPlayerId: "p1" },
    },
  },
});

const liveState = () => fakeDb.get(`auctions/${AUCTION}/live_state`);

const renderLive = () =>
  render(
    <MemoryRouter initialEntries={[`/admin/live/${AUCTION}`]}>
      <Routes>
        <Route path="/admin/live/:auctionId" element={<AdminLive />} />
      </Routes>
    </MemoryRouter>,
  );

const openPage = async () => {
  const view = renderLive();
  await screen.findAllByText("Test Player One");
  await waitFor(() => expect(liveState().bidPlayerId).toBe("p1"));
  return view;
};

const click = async (name) => {
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name }));
  });
};

const increment = () => click(/Increment/);
const undo = () => click(/^Undo$/);

// Unmount and mount again, like a browser reload. Records every bid value
// written to live_state on the way so we can tell if the projector flickered.
const refresh = async (view) => {
  view.unmount();
  const seen = [];
  const watcher = {
    path: `auctions/${AUCTION}/live_state/bid`,
    cb: (snap) => seen.push(snap.val()),
  };
  fakeDb.listeners.add(watcher);
  const next = await openPage();
  fakeDb.listeners.delete(watcher);
  return { view: next, seen };
};

describe("AdminLive refresh during a live bid", () => {
  beforeEach(() => {
    fakeDb.reset(seed());
    vi.spyOn(window, "confirm").mockReturnValue(true);
  });

  it("starts a fresh player at the base price and saves the bid as it moves", async () => {
    await openPage();
    expect(liveState().bid).toBe(100);
    await increment();
    await increment();
    expect(liveState()).toMatchObject({ bid: 200, currentBid: 200, bidPlayerId: "p1" });
    expect(liveState().bidHistory.map((h) => h.amount)).toEqual([150, 200]);
  });

  it("keeps the bid and undo history after a refresh", async () => {
    let view = await openPage();
    await increment();
    await increment();
    await increment();
    expect(liveState().bid).toBe(250);

    const { view: reloaded, seen } = await refresh(view);
    view = reloaded;
    // The projector never saw the bid drop to 0 or the base price
    expect(seen.every((bid) => bid === 250)).toBe(true);
    expect(liveState().bid).toBe(250);
    expect(liveState().bidHistory.map((h) => h.amount)).toEqual([150, 200, 250]);

    // Undo still works after the refresh, step by step back to base
    await undo();
    expect(liveState().bid).toBe(200);
    await undo();
    await undo();
    expect(liveState().bid).toBe(100);
    expect(liveState().bidHistory).toBeUndefined();

    // And bidding carries on normally
    await increment();
    expect(liveState().bid).toBe(150);
  });

  it("sells at the restored price after a refresh", async () => {
    const view = await openPage();
    await increment();
    await increment();
    await refresh(view);

    await click(/Sold/);
    await click(/Mock Lions/);

    const player = fakeDb.get(`auctions/${AUCTION}/players/p1`);
    const team = fakeDb.get(`auctions/${AUCTION}/teams/t2`);
    expect(player).toMatchObject({ soldTo: "t2", soldPrice: 200 });
    expect(team.budget_remaining).toBe(4800);
    expect(Object.values(team.squad)).toEqual(["p1"]);
  });

  it("does not restore a bid saved for a different player", async () => {
    fakeDb.write(`auctions/${AUCTION}/live_state`, {
      currentPlayerId: "p1",
      bid: 900,
      bidPlayerId: "p2",
      bidHistory: [{ amount: 900, action: "increment" }],
    });
    await openPage();
    expect(liveState().bid).toBe(100);
    expect(liveState().bidHistory).toBeUndefined();
  });

  it("restores a bid saved before bidPlayerId existed as a fresh start", async () => {
    // Old live_state from before this change: bid but no owner. Start fresh.
    fakeDb.write(`auctions/${AUCTION}/live_state`, { currentPlayerId: "p1", bid: 400 });
    await openPage();
    expect(liveState().bid).toBe(100);
  });
});
