// Keeps the live bid alive across an AdminLive page refresh.
//
// AdminLive holds the bid and its undo history in React state (useBidding).
// It mirrors them to auctions/{id}/live_state so that a reload can pick up
// the bid where it was instead of dropping it back to the base price.

/**
 * Firebase stores arrays as objects with numeric keys and drops empty ones,
 * so turn whatever comes back into a clean array of bid records.
 */
export const normalizeBidHistory = (raw) => {
  if (!raw) return [];
  const list = Array.isArray(raw)
    ? raw
    : Object.keys(raw)
        .sort((a, b) => Number(a) - Number(b))
        .map((key) => raw[key]);
  return list
    .filter((entry) => entry && Number.isFinite(Number(entry.amount)))
    .map((entry) => ({
      amount: Number(entry.amount),
      action: entry.action || "increment",
      timestamp: entry.timestamp || null,
    }));
};

/**
 * The bid saved in live_state for this player, or null when there is
 * nothing to restore (no saved bid, or it belongs to another player).
 */
export const getSavedBid = (liveState, playerId) => {
  if (!liveState || playerId == null) return null;
  if (liveState.bidPlayerId == null) return null;
  if (String(liveState.bidPlayerId) !== String(playerId)) return null;
  const amount = Number(liveState.bid ?? liveState.currentBid);
  if (!Number.isFinite(amount) || amount < 0) return null;
  return { amount, history: normalizeBidHistory(liveState.bidHistory) };
};

/**
 * The live_state fields that save the current bid. Empty history is written
 * as null so Firebase removes the old one instead of keeping it.
 */
export const buildLiveBidUpdate = (bid, bidHistory, bidPlayerId) => ({
  bid,
  currentBid: bid, // Keep legacy field in sync for older clients.
  bidPlayerId: bidPlayerId ?? null,
  bidHistory: bidHistory && bidHistory.length > 0 ? bidHistory : null,
  bidUpdatedAt: new Date().toISOString(),
});
