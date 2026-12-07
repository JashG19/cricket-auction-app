import {
  getTeamGroupCounts,
  checkTeamEligibilityWithMode,
  AUCTION_MODES,
} from "./auctionUtils";

/**
 * Where each team stands against the bid on screen, for the projector's
 * "In the race" strip. Built on checkTeamEligibilityWithMode, the same rule
 * the auctioneer's red/green team list uses, so both screens always agree.
 */
export const BID_LIMIT_STATUS = {
  IN: "in", // can keep raising
  LAST: "last", // can make one more raise, to maxBid
  LIMIT: "limit", // can hold the bid on screen but can't raise it
  OUT: "out", // can't afford the bid on screen
  SQUAD_FULL: "squad_full",
  GROUP_FULL: "group_full",
};

// Still bidding (or still able to win at the bid on screen)
export const isActiveBidLimitStatus = (status) =>
  status === BID_LIMIT_STATUS.IN ||
  status === BID_LIMIT_STATUS.LAST ||
  status === BID_LIMIT_STATUS.LIMIT;

// Highest bid on the ladder base, base+inc, base+2·inc, ... that is <= ceiling
const topOfLadder = (ceiling, base, inc) => {
  if (ceiling < base) return null;
  if (inc <= 0) return ceiling;
  return base + Math.floor((ceiling - base) / inc) * inc;
};

/**
 * @param {Object} params
 * @param {Array} params.teams - Teams (with budget_remaining, squad)
 * @param {Array} params.players - All players (group lookup for squads)
 * @param {Array} params.groups - All groups
 * @param {Object} params.currentGroup - Group of the player being auctioned
 * @param {number} params.currentBid - Bid on screen
 * @param {string} params.auctionMode
 * @param {Object} params.groupRules
 * @param {Array} params.groupOrder
 * @param {number} params.maxSquadSize
 * @returns {Array<{teamId, teamName, teamLogo, status, maxBid}>} in team order
 */
export const getTeamBidLimits = ({
  teams = [],
  players = [],
  groups = [],
  currentGroup,
  currentBid = 0,
  auctionMode = AUCTION_MODES.OPEN_AFTER_APLUS,
  groupRules,
  groupOrder,
  maxSquadSize,
}) => {
  if (!currentGroup) return [];

  const base = Number(currentGroup.base_price) || 0;
  const inc = Number(currentGroup.increment_value) || 0;
  const cap = Number(currentGroup.max_bid_cap) || 0;
  // Bidding never starts below the base price
  const bid = Math.max(Number(currentBid) || 0, base);
  // Nobody can bid past the group's cap, so a team whose budget reaches the
  // cap is never "limited" by its budget
  const capTop = cap > 0 ? topOfLadder(cap, base, inc) : null;

  return teams.map((team) => {
    const groupCounts = getTeamGroupCounts(
      team.squad,
      players,
      groups,
      groupRules,
    );
    const checkAt = (amount) =>
      checkTeamEligibilityWithMode(
        team,
        amount,
        currentGroup.group_name,
        groupCounts,
        auctionMode,
        groups,
        players,
        maxSquadSize,
        groupOrder,
        groupRules,
      );

    const result = {
      teamId: team.id,
      teamName: team.team_name,
      teamLogo: team.team_logo,
      status: BID_LIMIT_STATUS.IN,
      maxBid: null,
    };

    const atBase = checkAt(base);
    if (atBase.squadFull) {
      return { ...result, status: BID_LIMIT_STATUS.SQUAD_FULL };
    }
    if (atBase.groupFull) {
      return { ...result, status: BID_LIMIT_STATUS.GROUP_FULL };
    }

    // The reserve for unfilled group minimums doesn't depend on the bid, so
    // the most a team can bid is what's left after setting it aside
    const budget = Number(team.budget_remaining) || 0;
    const budgetTop = topOfLadder(
      Math.min(budget, budget - atBase.minReserveNeeded),
      base,
      inc,
    );
    if (budgetTop === null) {
      // Can't afford even the base price
      return { ...result, status: BID_LIMIT_STATUS.OUT };
    }

    const cappedByGroup = capTop !== null && budgetTop >= capTop;
    const maxBid = cappedByGroup ? capTop : budgetTop;

    let status;
    if (cappedByGroup) {
      // Only the budget can knock a capped team out. (The bid can't pass the
      // cap from the Live page, but the cap could be lowered in Setup.)
      status = bid > budgetTop ? BID_LIMIT_STATUS.OUT : BID_LIMIT_STATUS.IN;
    } else if (bid > maxBid) status = BID_LIMIT_STATUS.OUT;
    else if (bid + inc > maxBid) status = BID_LIMIT_STATUS.LIMIT;
    else if (bid + 2 * inc > maxBid) status = BID_LIMIT_STATUS.LAST;
    else status = BID_LIMIT_STATUS.IN;

    return { ...result, status, maxBid };
  });
};

// Teams still in first, then teams that are out, then full squads/groups.
// Each block keeps the original team order so logos don't jump around.
export const sortBidLimitsForDisplay = (limits) => {
  const rank = (s) =>
    isActiveBidLimitStatus(s) ? 0 : s === BID_LIMIT_STATUS.OUT ? 1 : 2;
  return limits
    .map((l, i) => ({ l, i }))
    .sort((a, b) => rank(a.l.status) - rank(b.l.status) || a.i - b.i)
    .map(({ l }) => l);
};

/**
 * Teams that dropped out between two evaluations of the same player while
 * the bid went up. Used for the "X can't go beyond ₹Y" callout.
 */
export const findNewlyOutTeams = (prev, next) => {
  if (!prev || !next) return [];
  if (String(prev.playerId) !== String(next.playerId)) return [];
  if (!(next.bid > prev.bid)) return [];
  const before = new Map(prev.limits.map((l) => [String(l.teamId), l.status]));
  return next.limits.filter(
    (l) =>
      l.status === BID_LIMIT_STATUS.OUT &&
      l.maxBid !== null &&
      isActiveBidLimitStatus(before.get(String(l.teamId))),
  );
};
