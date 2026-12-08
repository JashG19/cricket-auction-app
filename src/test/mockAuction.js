// A small made-up auction for page tests. No real players, teams or owners.
export const AUCTION_ID = "test-auction";

export const buildMockAuction = (overrides = {}) => ({
  name: "Mock Cup",
  auction_mode: "open_after_aplus",
  max_players_per_team: 4,
  groups: {
    g1: {
      group_name: "A",
      base_price: 100,
      increment_value: 50,
      max_bid_cap: 1000,
      min_per_team: 1,
      max_per_team: 2,
      order: 1,
    },
    g2: {
      group_name: "B",
      base_price: 50,
      increment_value: 25,
      max_bid_cap: 500,
      min_per_team: 1,
      max_per_team: 2,
      order: 2,
    },
  },
  teams: {
    t1: {
      team_name: "Mock Lions",
      owner_name: "Owner One",
      budget_total: 2000,
      budget_remaining: 2000,
    },
    t2: {
      team_name: "Mock Tigers",
      owner_name: "Owner Two",
      budget_total: 2000,
      budget_remaining: 2000,
    },
  },
  players: {
    p1: { player_name: "Test Batter", group_id: "g1" },
    p2: { player_name: "Test Bowler", group_id: "g1" },
    p3: { player_name: "Test Keeper", group_id: "g2" },
    p4: { player_name: "Test Allrounder", group_id: "g2" },
  },
  ...overrides,
});

export const buildMockDb = (auctionOverrides = {}) => ({
  auctions: { [AUCTION_ID]: buildMockAuction(auctionOverrides) },
});
