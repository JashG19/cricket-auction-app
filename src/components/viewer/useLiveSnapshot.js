import { useMemo } from "react";
import { useRealtimeData } from "../../hooks/useRealtimeData";

/**
 * Small, read-only view of what is happening live in an auction:
 * the player on the block, their group, the bid and the auction state.
 * Only reads data; never writes.
 */
export const useLiveSnapshot = (auctionId) => {
  const base = auctionId ? `auctions/${auctionId}` : null;
  const { data: liveState } = useRealtimeData(base && `${base}/live_state`);
  const playerId = liveState?.currentPlayerId;
  const hasPlayer = playerId !== null && playerId !== undefined && playerId !== "";
  const { data: player } = useRealtimeData(
    base && hasPlayer ? `${base}/players/${playerId}` : null,
  );
  const { data: group } = useRealtimeData(
    base && player?.group_id != null ? `${base}/groups/${player.group_id}` : null,
  );

  return useMemo(() => {
    const isComplete = Boolean(liveState?.isComplete);
    const isPaused = Boolean(liveState?.isPaused);
    const bid = Number(liveState?.bid ?? liveState?.currentBid ?? 0);
    const current = hasPlayer && player ? { id: playerId, ...player } : null;
    return {
      liveState,
      isComplete,
      isPaused,
      isLive: Boolean(liveState) && !isComplete,
      player: current,
      group: group || null,
      bid,
    };
  }, [liveState, hasPlayer, player, playerId, group]);
};

export default useLiveSnapshot;
