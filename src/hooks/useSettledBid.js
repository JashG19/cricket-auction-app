import { useState } from "react";

/**
 * The live bid, ignoring the previous player's last bid while a new player
 * comes up.
 *
 * The Live page publishes the new player first and resets the bid to the
 * base price a moment later, so for one update the projector sees the new
 * player with the old (often much higher) bid. Until the bid changes or
 * reaches the base price, use the base price instead.
 *
 * @param {string|null} playerId - Player on screen
 * @param {number} liveBid - Bid from live_state
 * @param {number} basePrice - Base price of the player's group
 * @returns {number} Bid to show limits against (never below the base price)
 */
export const useSettledBid = (playerId, liveBid, basePrice) => {
  const id = playerId == null ? null : String(playerId);
  const [gate, setGate] = useState({ playerId: id, staleBid: null });

  let staleBid = gate.staleBid;
  if (gate.playerId !== id) {
    // A different player came up. The first player seen after the page
    // loads has nothing stale to ignore.
    staleBid = gate.playerId === null ? null : liveBid;
  }
  if (staleBid !== null && (liveBid !== staleBid || liveBid === basePrice)) {
    staleBid = null;
  }
  if (gate.playerId !== id || gate.staleBid !== staleBid) {
    setGate({ playerId: id, staleBid });
  }

  const bid = staleBid === null ? Number(liveBid) || 0 : basePrice;
  return Math.max(bid, Number(basePrice) || 0);
};
