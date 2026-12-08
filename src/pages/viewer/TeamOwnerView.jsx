import { useState, useEffect, useMemo, useRef, useCallback } from "react";
import { useParams, Link } from "react-router-dom";
import { useRealtimeData } from "../../hooks/useRealtimeData";
import { useAuctionConfig } from "../../hooks/useAuctionConfig";
import {
  firebaseObjectToArray,
  createLookupMap,
  calculateSpentBudget,
  getImagePath,
  getPlayerPhotoPosition,
} from "../../utils/dataTransformUtils";
import { ROUTES } from "../../constants/routes";
import {
  IoWarning,
  IoCheckmarkCircle,
  IoAlertCircle,
  IoHeart,
  IoHeartOutline,
  IoSearch,
  IoPeople,
  IoStatsChart,
  IoList,
  IoDocumentText,
  IoClose,
  IoOptionsOutline,
} from "react-icons/io5";
import {
  generateTeamInsights,
  formatCurrency,
  getRiskColorClass,
} from "../../utils/strategyInsights";
import { ViewerShell, lastTeamKey } from "../../components/viewer/ViewerShell";
import { PlayerPhoto, TeamBadge, UnsoldTag, rupees } from "../../components/viewer/ViewerBits";
import { AuctionRules } from "../../components/AuctionRules";
import { describeAuctionOrder, AUCTION_MODES } from "../../utils/auctionUtils";

const WISHLIST_STATUSES = [
  { key: "all", label: "All" },
  { key: "pending", label: "Available" },
  { key: "sold", label: "Sold" },
  { key: "unsold", label: "Unsold" },
];
const groupLabel = (group) =>
  group?.group_name ? `Group ${String(group.group_name).replace(/^Group\s+/i, "")}` : null;

// Tab definitions
const TABS = [
  { key: "myPlayers", label: "My Squad", icon: IoPeople },
  { key: "strategy", label: "Strategy", icon: IoStatsChart },
  { key: "wishlist", label: "Wishlist", icon: IoHeart },
  { key: "allPlayers", label: "All Players", icon: IoList },
  { key: "rules", label: "Rules", icon: IoDocumentText },
];

export const TeamOwnerView = () => {
  const { auctionId, teamId } = useParams();
  const [pinInput, setPinInput] = useState("");
  const [authenticated, setAuthenticated] = useState(false);
  const [pinError, setPinError] = useState("");
  const [wishlistIds, setWishlistIds] = useState([]);
  const [activeTab, setActiveTab] = useState("myPlayers");

  // All Players tab state
  const [allPlayersSearch, setAllPlayersSearch] = useState("");
  const [allPlayersStatus, setAllPlayersStatus] = useState("all");
  const [allPlayersGroup, setAllPlayersGroup] = useState("all");
  const [allPlayersQuickFilter, setAllPlayersQuickFilter] = useState("all");

  // Wishlist filter state
  const [wishlistFilter, setWishlistFilter] = useState("all");
  const [wishlistGroupFilter, setWishlistGroupFilter] = useState("all");
  const [wishlistSearch, setWishlistSearch] = useState("");
  const [wishlistSheetOpen, setWishlistSheetOpen] = useState(false);

  // Sale notification popup state
  const [saleNotification, setSaleNotification] = useState(null);
  const prevSoldIdsRef = useRef(new Set());
  const saleTimerRef = useRef(null);

  const wishlistStorageKey = useMemo(
    () => `wishlist_${auctionId}_${teamId}`,
    [auctionId, teamId],
  );

  // Check localStorage for saved auth
  useEffect(() => {
    const stored = localStorage.getItem(`team_pin_${auctionId}_${teamId}`);
    if (stored === "true") {
      setAuthenticated(true);
    }
  }, [auctionId, teamId]);

  // Remember this team so the My team tab opens it next time
  useEffect(() => {
    if (!authenticated) return;
    try {
      localStorage.setItem(lastTeamKey(auctionId), String(teamId));
    } catch {
      // storage can be unavailable (private mode); the tab then shows the picker
    }
  }, [authenticated, auctionId, teamId]);

  useEffect(() => {
    if (!authenticated) return;
    const storedWishlist = localStorage.getItem(wishlistStorageKey);
    if (!storedWishlist) {
      setWishlistIds([]);
      return;
    }
    try {
      const parsed = JSON.parse(storedWishlist);
      setWishlistIds(Array.isArray(parsed) ? parsed : []);
    } catch {
      setWishlistIds([]);
    }
  }, [authenticated, wishlistStorageKey]);

  // Data subscriptions
  const { data: teamData, loading: teamLoading } = useRealtimeData(
    `auctions/${auctionId}/teams/${teamId}`,
  );
  const { data: playersData } = useRealtimeData(
    `auctions/${auctionId}/players`,
  );
  const { data: teamsData } = useRealtimeData(
    `auctions/${auctionId}/teams`,
  );
  const { data: groupsData } = useRealtimeData(`auctions/${auctionId}/groups`);
  const { data: liveCurrentPlayerId } = useRealtimeData(
    `auctions/${auctionId}/live_state/currentPlayerId`,
  );
  const { data: liveIsPaused } = useRealtimeData(
    `auctions/${auctionId}/live_state/isPaused`,
  );
  const { data: liveIsComplete } = useRealtimeData(
    `auctions/${auctionId}/live_state/isComplete`,
  );
  const { data: auctionData } = useRealtimeData(`auctions/${auctionId}`);

  const playersList = useMemo(
    () => firebaseObjectToArray(playersData),
    [playersData],
  );
  const teamsList = useMemo(
    () => firebaseObjectToArray(teamsData),
    [teamsData],
  );
  const groupsList = useMemo(
    () => firebaseObjectToArray(groupsData),
    [groupsData],
  );

  // Load dynamic auction config
  const { groupRules, totalPlayersPerTeam, groupOrder } = useAuctionConfig(
    auctionId,
    groupsList,
  );

  const playersById = useMemo(
    () => createLookupMap(playersList),
    [playersList],
  );
  const groupsById = useMemo(() => createLookupMap(groupsList), [groupsList]);
  const teamsById = useMemo(() => createLookupMap(teamsList), [teamsList]);

  // --- Sale notification detection ---
  const dismissSaleNotification = useCallback(() => {
    setSaleNotification(null);
    if (saleTimerRef.current) {
      clearTimeout(saleTimerRef.current);
      saleTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    if (!authenticated || !playersList.length || !teamsList.length) return;

    const currentSoldIds = new Set(
      playersList.filter((p) => p.soldTo).map((p) => String(p.id)),
    );

    // On first load, just seed the ref without showing notifications
    if (prevSoldIdsRef.current.size === 0 && currentSoldIds.size > 0) {
      prevSoldIdsRef.current = currentSoldIds;
      return;
    }

    // Find newly sold players
    for (const id of currentSoldIds) {
      if (!prevSoldIdsRef.current.has(id)) {
        const player = playersList.find((p) => String(p.id) === id);
        if (player) {
          const soldTeam = teamsById.get(String(player.soldTo));
          const group = groupsById.get(String(player.group_id));
          const isMine = String(player.soldTo) === String(teamId);

          setSaleNotification({
            playerName: player.player_name,
            groupName: group?.group_name || "Unknown",
            price: player.soldPrice || 0,
            teamName: soldTeam?.team_name || "Unknown Team",
            isMine,
            age: player.age,
          });

          // Auto-dismiss after 6 seconds
          if (saleTimerRef.current) clearTimeout(saleTimerRef.current);
          saleTimerRef.current = setTimeout(() => {
            setSaleNotification(null);
            saleTimerRef.current = null;
          }, 6000);
          break; // Only show one at a time
        }
      }
    }

    prevSoldIdsRef.current = currentSoldIds;
  }, [authenticated, playersList, teamsList, teamsById, groupsById, teamId]);

  // Resolve current live player
  const currentLivePlayer =
    liveCurrentPlayerId !== null && liveCurrentPlayerId !== undefined
      ? playersById.get(String(liveCurrentPlayerId))
      : null;
  const currentLiveGroup = currentLivePlayer
    ? groupsById.get(String(currentLivePlayer.group_id))
    : null;
  const currentLiveGroupId = currentLiveGroup?.id ?? null;
  const isAuctionPaused = liveIsPaused ?? false;
  const isAuctionComplete = liveIsComplete ?? false;
  const settledBidForStrategy =
    currentLivePlayer?.soldTo && currentLivePlayer?.soldPrice
      ? Number(currentLivePlayer.soldPrice) || 0
      : 0;

  // Get squad details
  const squad = useMemo(() => {
    if (!teamData?.squad) return [];
    return (teamData.squad || [])
      .map((pid) => playersById.get(String(pid)))
      .filter(Boolean)
      .sort((a, b) => (Number(b.soldPrice) || 0) - (Number(a.soldPrice) || 0));
  }, [teamData?.squad, playersById]);

  // Squad stats
  const squadStats = useMemo(() => {
    if (squad.length === 0)
      return { total: 0, avgPrice: 0, totalSpent: 0, mostExpensive: null };
    const totalSpent = squad.reduce(
      (sum, p) => sum + (Number(p.soldPrice) || 0),
      0,
    );
    const sorted = [...squad].sort(
      (a, b) => (Number(b.soldPrice) || 0) - (Number(a.soldPrice) || 0),
    );
    return {
      total: squad.length,
      avgPrice: Math.round(totalSpent / squad.length),
      totalSpent,
      mostExpensive: sorted[0],
    };
  }, [squad]);

  // Strategy insights for this team
  const teamInsights = useMemo(() => {
    if (!teamData || !groupsList.length || !playersList.length) return null;

    // Build team object with required fields
    const team = {
      id: teamId,
      team_name: teamData.team_name,
      budget_remaining: Number(teamData.budget_remaining) || 0,
      squad: teamData.squad || [],
    };

    // Pass full playersList (not squad) as 2nd argument
    return generateTeamInsights(
      team,
      playersList, // ALL players, not just squad
      groupsList,
      currentLivePlayer, // currentPlayer
      currentLiveGroup, // currentGroup (object with group_name)
      settledBidForStrategy, // Recompute on settled sale state, not each live increment
      [], // teamsList (empty - not needed for single team view)
      groupRules,
      totalPlayersPerTeam,
    );
  }, [
    teamData,
    teamId,
    playersList,
    groupsList,
    currentLivePlayer,
    currentLiveGroup,
    settledBidForStrategy,
    groupRules,
    totalPlayersPerTeam,
  ]);

  // Max bid on the player being auctioned right now (null when nobody is live)
  const liveMaxBid = teamInsights?.currentPlayerBid || null;
  const liveMaxBidFillsSlot =
    liveMaxBid &&
    (liveMaxBid.status === "ok" || liveMaxBid.status === "cannot_afford");

  const spent = teamData ? calculateSpentBudget(teamData) : 0;
  const budgetRemaining = Number(teamData?.budget_remaining) || 0;
  const wishlistSet = useMemo(
    () => new Set(wishlistIds.map((id) => String(id))),
    [wishlistIds],
  );
  const wishlistPlayers = useMemo(
    () => playersList.filter((p) => wishlistSet.has(String(p.id))),
    [playersList, wishlistSet],
  );
  const getPlayerStatus = (player) => {
    if (player?.soldTo) return "sold";
    if (player?.unsold) return "unsold";
    return "pending";
  };

  // Wishlist filtered candidates
  const wishlistCandidates = useMemo(() => playersList, [playersList]);
  const filteredWishlistCandidates = useMemo(() => {
    const q = wishlistSearch.trim().toLowerCase();
    return wishlistCandidates.filter((player) => {
      if (q && !String(player.player_name || "").toLowerCase().includes(q))
        return false;
      if (wishlistFilter !== "all" && getPlayerStatus(player) !== wishlistFilter)
        return false;
      if (
        wishlistGroupFilter !== "all" &&
        String(player.group_id) !== String(wishlistGroupFilter)
      )
        return false;
      return true;
    });
  }, [wishlistCandidates, wishlistFilter, wishlistGroupFilter, wishlistSearch]);
  // Counts for the status chips (follow the search and group, not the status)
  const wishlistStatusCounts = useMemo(() => {
    const q = wishlistSearch.trim().toLowerCase();
    const counts = { all: 0, pending: 0, sold: 0, unsold: 0 };
    wishlistCandidates.forEach((player) => {
      if (q && !String(player.player_name || "").toLowerCase().includes(q)) return;
      if (
        wishlistGroupFilter !== "all" &&
        String(player.group_id) !== String(wishlistGroupFilter)
      )
        return;
      counts.all += 1;
      counts[getPlayerStatus(player)] += 1;
    });
    return counts;
  }, [wishlistCandidates, wishlistGroupFilter, wishlistSearch]);
  // Group chips: inline on desktop, in the Filter sheet on phones
  const wishlistChipClass = (on) =>
    `min-h-[38px] rounded-full border px-3.5 text-sm font-semibold transition ${
      on
        ? "border-bb-gold/60 bg-bb-gold/10 text-bb-gold"
        : "border-bb-line bg-transparent text-bb-txt hover:border-white/20"
    }`;
  const wishlistGroupPicker = groupsList.length > 0 && (
    <div className="flex flex-col gap-2">
      <span className="bbv-label">Group</span>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setWishlistGroupFilter("all")}
          aria-pressed={wishlistGroupFilter === "all"}
          className={wishlistChipClass(wishlistGroupFilter === "all")}
        >
          All
        </button>
        {[...groupsList]
          .sort((a, b) => (a.order || 0) - (b.order || 0))
          .map((group) => (
            <button
              key={group.id}
              type="button"
              onClick={() => setWishlistGroupFilter(group.id)}
              aria-pressed={String(wishlistGroupFilter) === String(group.id)}
              className={wishlistChipClass(
                String(wishlistGroupFilter) === String(group.id),
              )}
            >
              {String(group.group_name || "").replace(/^Group\s+/i, "")}
            </button>
          ))}
      </div>
    </div>
  );

  // All Players tab filtered list
  const filteredAllPlayers = useMemo(() => {
    let list = playersList;

    // Quick filters for mobile-first fast switching
    if (allPlayersQuickFilter === "myTargets") {
      list = list.filter(
        (p) => wishlistSet.has(String(p.id)) && !p.soldTo,
      );
    } else if (
      allPlayersQuickFilter === "currentGroup" &&
      currentLiveGroupId !== null &&
      currentLiveGroupId !== undefined
    ) {
      list = list.filter(
        (p) => String(p.group_id) === String(currentLiveGroupId),
      );
    }

    // Status filter
    if (allPlayersStatus !== "all") {
      list = list.filter((p) => getPlayerStatus(p) === allPlayersStatus);
    }

    // Group filter
    if (allPlayersGroup !== "all") {
      list = list.filter((p) => String(p.group_id) === String(allPlayersGroup));
    }

    // Name search
    if (allPlayersSearch.trim()) {
      const q = allPlayersSearch.trim().toLowerCase();
      list = list.filter((p) =>
        p.player_name?.toLowerCase().includes(q),
      );
    }

    return list;
  }, [
    playersList,
    allPlayersQuickFilter,
    allPlayersStatus,
    allPlayersGroup,
    allPlayersSearch,
    wishlistSet,
    currentLiveGroupId,
  ]);

  const handleAllPlayersQuickFilter = (filterKey) => {
    setAllPlayersQuickFilter(filterKey);
    setAllPlayersSearch("");

    if (filterKey === "all") {
      setAllPlayersStatus("all");
      setAllPlayersGroup("all");
      return;
    }

    if (filterKey === "unsold") {
      setAllPlayersStatus("unsold");
      setAllPlayersGroup("all");
      return;
    }

    if (filterKey === "myTargets") {
      setAllPlayersStatus("all");
      setAllPlayersGroup("all");
      return;
    }

    if (filterKey === "currentGroup") {
      setAllPlayersStatus("all");
      setAllPlayersGroup(
        currentLiveGroupId !== null && currentLiveGroupId !== undefined
          ? String(currentLiveGroupId)
          : "all",
      );
    }
  };

  const updateWishlist = (updater) => {
    setWishlistIds((prevIds) => {
      const nextIds =
        typeof updater === "function" ? updater(prevIds) : updater;
      localStorage.setItem(wishlistStorageKey, JSON.stringify(nextIds));
      return nextIds;
    });
  };

  const handleToggleWishlist = (playerId) => {
    const normalizedId = String(playerId);
    updateWishlist((prevIds) => {
      const prevSet = new Set(prevIds.map((id) => String(id)));
      if (prevSet.has(normalizedId)) {
        return prevIds.filter((id) => String(id) !== normalizedId);
      }
      return [...prevIds, normalizedId];
    });
  };

  const handleClearWishlist = () => {
    updateWishlist([]);
  };

  // Resolve team name for a sold player
  const getSoldTeamName = (player) => {
    if (!player?.soldTo) return null;
    const team = teamsById.get(String(player.soldTo));
    return team?.team_name || "Unknown Team";
  };

  // PIN validation
  const handlePinSubmit = (e) => {
    e.preventDefault();
    if (!teamData) return;

    if (String(pinInput) === String(teamData.pin)) {
      setAuthenticated(true);
      setPinError("");
      localStorage.setItem(`team_pin_${auctionId}_${teamId}`, "true");
    } else {
      setPinError("Incorrect PIN. Please try again.");
    }
  };

  // Loading state
  if (teamLoading || !teamData) {
    return (
      <ViewerShell auctionId={auctionId} active="myteam">
        <p className="py-20 text-center text-bb-muted">
          {teamLoading ? "Loading team…" : "This team was not found."}
        </p>
      </ViewerShell>
    );
  }

  // PIN entry screen
  if (!authenticated) {
    return (
      <ViewerShell auctionId={auctionId} active="myteam">
        <div className="mx-auto flex max-w-sm flex-col items-center gap-5 py-10 text-center">
          <TeamBadge team={teamData} size={72} className="!rounded-[22px]" />
          <div className="flex flex-col gap-1">
            <h1 className="text-2xl font-extrabold tracking-tight">{teamData.team_name}</h1>
            <p className="text-sm text-bb-muted">Enter your team PIN to see your squad, purse and how much you can bid.</p>
          </div>
          <form onSubmit={handlePinSubmit} className="flex w-full flex-col gap-3">
            <label className="sr-only" htmlFor="team-pin">Team PIN</label>
            <input
              id="team-pin"
              type="password"
              inputMode="numeric"
              value={pinInput}
              onChange={(e) => {
                setPinInput(e.target.value);
                setPinError("");
              }}
              placeholder="PIN"
              maxLength={6}
              className="bbv-card bbv-num w-full rounded-2xl px-4 py-3.5 text-center text-2xl tracking-[0.4em] text-bb-txt placeholder:tracking-normal placeholder:text-bb-faint focus:border-bb-gold/60 focus:outline-none"
              autoFocus
            />
            {pinError && <p className="text-sm text-bb-unsold">{pinError}</p>}
            <button type="submit" className="bbv-btn-gold min-h-[52px] rounded-2xl">
              Open my team
            </button>
          </form>
          <Link to={ROUTES.TEAM_PICKER(auctionId)} className="text-sm text-bb-muted no-underline hover:text-bb-txt">
            Not your team? Pick another
          </Link>
        </div>
      </ViewerShell>
    );
  }

  // --- Helper: Status Badge ---
  const StatusBadge = ({ player }) => {
    const status = getPlayerStatus(player);
    const soldTeamName = getSoldTeamName(player);
    const isSoldToMyTeam = player.soldTo && String(player.soldTo) === String(teamId);

    if (status === "sold") {
      return (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="inline-flex items-center gap-1 rounded-md bg-bb-surf2 px-1.5 py-0.5 text-[10px] font-bold tracking-[0.08em] text-bb-muted">
            SOLD
          </span>
          <span className={`text-xs font-semibold ${isSoldToMyTeam ? "!text-bb-gold" : "text-textLight"}`}>
            → {isSoldToMyTeam ? "Your Team" : soldTeamName}
          </span>
          <span className="bbv-num text-xs !text-bb-txt">
            ₹{(player.soldPrice || 0).toLocaleString()}
          </span>
        </div>
      );
    }
    if (status === "unsold") {
      return (
        <UnsoldTag />
      );
    }
    return (
      <span className="inline-flex text-xs text-bb-faint">
        Available
      </span>
    );
  };

  // Authenticated team dashboard
  const opportunities = teamInsights?.groupOpportunities || [];
  const stillNeeds = opportunities
    .filter((o) => o.needed > 0)
    .map((o) => `${o.needed} from ${o.group}`);
  const maxBidAmount = liveMaxBid?.status === "ok" ? Number(liveMaxBid.maxBid) || 0 : null;
  const maxBidNote = !liveMaxBid
    ? null
    : liveMaxBid.status === "ok"
      ? `on ${currentLivePlayer?.player_name}${liveMaxBid.cappedByGroupMax ? ` · group max` : ""}`
      : liveMaxBid.status === "group_full"
        ? `Your ${liveMaxBid.groupName || "group"} slots are full`
        : liveMaxBid.status === "squad_full"
          ? "Your squad is full"
          : `You can't afford ${currentLivePlayer?.player_name || "this player"}`;

  return (
    <ViewerShell auctionId={auctionId} active="myteam">
      <div className="grid grid-cols-1 items-start gap-4 md:gap-6 lg:grid-cols-[360px_minmax(0,1fr)]">
        <aside aria-label="Your team" className="bbv-card flex min-w-0 flex-col gap-4 rounded-[22px] p-4 md:gap-5 md:rounded-[26px] md:p-[22px] lg:sticky lg:top-4">
          <div className="flex items-center gap-3.5">
            <TeamBadge team={teamData} size={54} className="!rounded-2xl" />
            <span className="flex min-w-0 flex-grow flex-col">
              <span className="bbv-label">Your team</span>
              <span className="truncate text-[22px] font-extrabold tracking-tight">{teamData.team_name}</span>
              {teamData.owner_name && (
                <span className="truncate text-[13px] text-bb-muted">{teamData.owner_name}</span>
              )}
            </span>
            <Link
              to={ROUTES.TEAM_PICKER(auctionId)}
              className="inline-flex min-h-[36px] items-center rounded-full border border-bb-line px-3.5 text-sm font-semibold text-bb-txt no-underline hover:border-white/20"
            >
              Switch
            </Link>
          </div>

          {isAuctionComplete ? (
            <div className="rounded-[18px] border border-bb-line p-4 text-sm text-bb-muted">
              The auction is finished. This is your final squad.
            </div>
          ) : liveMaxBid ? (
            <div className="bbv-livecard flex flex-col gap-1 rounded-[18px] p-4">
              <span className="bbv-label !text-bb-gold">
                {maxBidAmount != null ? "You can bid up to" : "Right now"}
              </span>
              {maxBidAmount != null ? (
                <span className="bbv-num bbv-goldtxt text-[40px] leading-tight tracking-tight">
                  {rupees(maxBidAmount)}
                </span>
              ) : null}
              <span className={maxBidAmount != null ? "text-[13px] text-bb-muted" : "text-[15px] font-semibold"}>
                {maxBidNote}
              </span>
              {isAuctionPaused && <span className="text-xs text-bb-faint">Auction paused</span>}
            </div>
          ) : (
            <div className="rounded-[18px] border border-bb-line p-4 text-sm text-bb-muted">
              When a player comes up, you&apos;ll see the most you can bid on them here.
            </div>
          )}

          <div className="grid grid-cols-2 gap-x-4 gap-y-3">
            {[
              [rupees(budgetRemaining), "Purse left"],
              [rupees(spent), "Spent"],
              [`${squad.length} / ${Number(auctionData?.max_players_per_team) || totalPlayersPerTeam || "–"}`, "Players"],
              [squadStats.total ? rupees(squadStats.avgPrice) : "–", "Average price"],
            ].map(([v, k]) => (
              <span key={k} className="flex flex-col">
                <span className="bbv-num text-xl tracking-tight">{v}</span>
                <span className="text-xs text-bb-muted">{k}</span>
              </span>
            ))}
          </div>

          {opportunities.length > 0 && (
            <div className="flex flex-col gap-2 border-t border-bb-line pt-4">
              <span className="bbv-label">Squad slots</span>
              <div className="flex flex-wrap gap-x-4 gap-y-2">
                {opportunities.map((o) => (
                  <span key={o.group} className="flex items-center gap-1.5 text-xs text-bb-muted">
                    {o.group}
                    <span className="flex gap-1" aria-label={`${o.current} of ${o.max} filled`}>
                      {Array.from({ length: Math.max(o.max, o.current) }).map((_, i) => (
                        <span
                          key={i}
                          className={`h-2 w-2 rounded-full ${i < o.current ? "bg-bb-gold" : "border border-bb-faint/60"}`}
                        />
                      ))}
                    </span>
                  </span>
                ))}
              </div>
              <span className="text-[13px] text-bb-muted">
                {stillNeeds.length ? `Still needs ${stillNeeds.join(", ")}` : "All group minimums are filled."}
              </span>
            </div>
          )}
        </aside>

        <div className="flex min-w-0 flex-col gap-4">
          <div role="tablist" aria-label="My team sections" className="bbv-card flex max-w-full gap-1 self-start overflow-x-auto rounded-2xl p-1.5 md:flex-wrap">
            {TABS.map((tab) => {
              const isActive = activeTab === tab.key;
              const badgeCount =
                tab.key === "wishlist" ? wishlistSet.size : tab.key === "myPlayers" ? squad.length : null;
              return (
                <button
                  key={tab.key}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setActiveTab(tab.key)}
                  className={`flex min-h-[40px] flex-shrink-0 items-center gap-2 whitespace-nowrap rounded-xl px-3 text-sm transition md:px-4 md:text-[15px] ${
                    isActive ? "bg-bb-surf2 font-bold text-bb-txt" : "font-medium text-bb-muted hover:text-bb-txt"
                  }`}
                >
                  {tab.label}
                  {badgeCount !== null && badgeCount > 0 && (
                    <span className="bbv-num rounded-full bg-bb-surf2 px-1.5 text-[11px] text-bb-muted">{badgeCount}</span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="bbv-owner">


        {/* ---- Rules Tab ---- */}
        {activeTab === "rules" && (
          <AuctionRules
            auctionOrderText={describeAuctionOrder(
              auctionData?.auction_mode || AUCTION_MODES.OPEN_AFTER_APLUS,
              groupsList,
              groupOrder,
              auctionData?.open_after_group || null,
            )}
          />
        )}

        {/* ---- My Players Tab ---- */}
        {activeTab === "myPlayers" && (
          <div className="animate-fade-in-up">
            {/* Squad Table */}
            <div className="card mb-6">
              <h2 className="text-xl sm:text-2xl font-bold text-primary mb-4">
                Your Squad ({squad.length}
                {auctionData?.max_players_per_team
                  ? `/${auctionData.max_players_per_team}`
                  : ""}
                )
              </h2>

              {squad.length === 0 ? (
                <p className="text-textLight py-4">No players acquired yet</p>
              ) : (
                // One row per player (the old wide table scrolled sideways on phones)
                <ul className="flex flex-col" aria-label="Your squad">
                  {squad.map((player, idx) => {
                    const group = groupsById.get(String(player.group_id));
                    const isWishlisted = wishlistSet.has(String(player.id));
                    const groupName = group?.group_name
                      ? `Group ${String(group.group_name).replace(/^Group\s+/i, "")}`
                      : null;
                    return (
                      <li
                        key={player.id}
                        className="flex items-center gap-3 border-t border-bb-line py-2.5 first:border-t-0"
                      >
                        <span className="bbv-num w-5 flex-shrink-0 text-xs text-bb-faint">
                          {idx + 1}
                        </span>
                        <PlayerPhoto player={player} width={40} height={40} radius={999} />
                        <span className="flex min-w-0 flex-grow flex-col">
                          <span className="truncate text-[15px] font-bold text-bb-txt">
                            {player.player_name}
                          </span>
                          <span className="truncate text-xs text-bb-muted">
                            {[groupName, player.age ? `Age ${player.age}` : null]
                              .filter(Boolean)
                              .join(" · ")}
                          </span>
                        </span>
                        <span className="bbv-num flex-shrink-0 text-[15px] text-bb-txt">
                          {rupees(player.soldPrice)}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleToggleWishlist(player.id)}
                          aria-pressed={isWishlisted}
                          aria-label={isWishlisted ? "Remove from wishlist" : "Add to wishlist"}
                          className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full border border-bb-line"
                        >
                          {isWishlisted ? (
                            <IoHeart className="text-bb-gold" size={16} />
                          ) : (
                            <IoHeartOutline className="text-bb-muted" size={16} />
                          )}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            {/* Squad Stats */}
            {squad.length > 0 && (
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4">
                <div className="card card-hover text-center p-4">
                  <p className="text-textLight text-xs sm:text-sm mb-1">
                    Total Players
                  </p>
                  <p className="text-xl sm:text-2xl font-bold text-primary">
                    {squadStats.total}
                  </p>
                </div>
                <div className="card card-hover text-center p-4">
                  <p className="text-textLight text-xs sm:text-sm mb-1">
                    Avg Price
                  </p>
                  <p className="text-xl sm:text-2xl font-bold text-primary">
                    ₹{squadStats.avgPrice.toLocaleString()}
                  </p>
                </div>
                <div className="card card-hover text-center p-4">
                  <p className="text-textLight text-xs sm:text-sm mb-1">
                    Total Spent
                  </p>
                  <p className="text-xl sm:text-2xl font-bold text-secondary">
                    ₹{squadStats.totalSpent.toLocaleString()}
                  </p>
                </div>
                <div className="card card-hover text-center p-4">
                  <p className="text-textLight text-xs sm:text-sm mb-1">
                    Most Expensive
                  </p>
                  <p className="text-sm sm:text-base font-bold text-primary truncate">
                    {squadStats.mostExpensive?.player_name || "-"}
                  </p>
                  {squadStats.mostExpensive && (
                    <p className="text-xs text-success font-bold">
                      ₹{(squadStats.mostExpensive.soldPrice || 0).toLocaleString()}
                    </p>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {/* ---- Strategy Tab ---- */}
        {activeTab === "strategy" && (
          <div className="animate-fade-in-up">
            {teamInsights && !isAuctionComplete ? (
              <div className="card">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-xl font-bold text-primary">
                    Strategy Insights
                  </h2>
                  <span
                    className={`px-3 py-1 rounded-full text-sm font-bold ${getRiskColorClass(teamInsights.budgetAnalysis.riskLevel)}`}
                  >
                    {teamInsights.budgetAnalysis.riskLevel?.level || "UNKNOWN"} Risk
                  </span>
                </div>

                {/* Budget Analysis - while a player is being auctioned, show the
                    most this team can bid on him (his slot's base price is freed) */}
                <div className="grid grid-cols-2 gap-3 mb-4">
                  <div className="bg-gray-50 rounded-lg p-3">
                    <p className="text-xs text-textLight mb-1">Mandatory Reserve</p>
                    {liveMaxBid && liveMaxBidFillsSlot ? (
                      <>
                        <p className="text-lg font-bold text-primary">
                          {formatCurrency(liveMaxBid.reserveAfter)}
                        </p>
                        <p className="text-xs text-textLight">
                          After buying {currentLivePlayer.player_name} (
                          {formatCurrency(liveMaxBid.fullReserve)} before)
                        </p>
                      </>
                    ) : (
                      <>
                        <p className="text-lg font-bold text-primary">
                          {formatCurrency(teamInsights.budgetAnalysis.mandatoryReserve)}
                        </p>
                        <p className="text-xs text-textLight">
                          Min needed for requirements
                        </p>
                      </>
                    )}
                  </div>
                  {liveMaxBid ? (
                    <div className="bg-gray-50 rounded-lg p-3">
                      <p className="text-xs text-textLight mb-1">
                        Max bid on {currentLivePlayer.player_name}
                      </p>
                      {liveMaxBid.status === "ok" ? (
                        <>
                          <p className="text-lg font-bold text-success">
                            {formatCurrency(liveMaxBid.maxBid)}
                          </p>
                          <p className="text-xs text-textLight">
                            {liveMaxBid.cappedByGroupMax
                              ? `Group ${liveMaxBid.groupName} max bid`
                              : `${formatCurrency(liveMaxBid.flexibleBudget)} flexible + ${formatCurrency(liveMaxBid.freedFromReserve)} (fills a ${liveMaxBid.groupName} slot)`}
                          </p>
                        </>
                      ) : (
                        <>
                          <p className="text-lg font-bold text-danger">Can&apos;t bid</p>
                          <p className="text-xs text-textLight">
                            {liveMaxBid.status === "group_full"
                              ? `Your ${liveMaxBid.groupName} slots are full (${liveMaxBid.slotsFilled}/${liveMaxBid.slotsTotal})`
                              : liveMaxBid.status === "squad_full"
                                ? "Squad complete"
                                : `Max ${formatCurrency(liveMaxBid.maxBid)} is below the ${liveMaxBid.groupName} base price ${formatCurrency(liveMaxBid.basePrice)}`}
                          </p>
                        </>
                      )}
                    </div>
                  ) : (
                    <div className="bg-gray-50 rounded-lg p-3">
                      <p className="text-xs text-textLight mb-1">Flexible Budget</p>
                      <p
                        className={`text-lg font-bold ${teamInsights.budgetAnalysis.flexibleBudget >= 0 ? "text-success" : "text-danger"}`}
                      >
                        {formatCurrency(teamInsights.budgetAnalysis.flexibleBudget)}
                      </p>
                      <p className="text-xs text-textLight">Available for bidding</p>
                    </div>
                  )}
                </div>

                {/* Group Requirements */}
                {teamInsights.groupOpportunities &&
                  teamInsights.groupOpportunities.length > 0 && (
                    <div className="mb-4">
                      <p className="text-sm font-semibold text-text mb-2">
                        Group Requirements
                      </p>
                      {/* Compact tiles: 3 per row on phones, up to 6 on wide screens */}
                      <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-6">
                        {teamInsights.groupOpportunities.map((opp) => {
                          const done = !(opp.stillNeed > 0) && !(opp.canBuyMore > 0);
                          return (
                            <div
                              key={opp.group}
                              className={`flex flex-col gap-0.5 rounded-xl border px-2.5 py-2 ${
                                opp.stillNeed > 0
                                  ? "border-bb-gold/40 bg-bb-gold/[0.06]"
                                  : "border-bb-line bg-bb-surf2/60"
                              }`}
                            >
                              <span className="flex items-center justify-between">
                                <span className="text-sm font-bold text-bb-txt">{opp.group}</span>
                                {done && (
                                  <IoCheckmarkCircle size={14} className="text-bb-muted" aria-hidden="true" />
                                )}
                              </span>
                              <span
                                className={`text-xs font-semibold ${
                                  opp.stillNeed > 0 ? "text-bb-gold" : "text-bb-muted"
                                }`}
                              >
                                {opp.stillNeed > 0
                                  ? `Need ${opp.stillNeed}`
                                  : opp.canBuyMore > 0
                                    ? `Can buy ${opp.canBuyMore}`
                                    : "Complete"}
                              </span>
                              {groupRules[opp.group]?.basePrice > 0 && (
                                <span className="text-[10px] text-bb-faint">
                                  Base ₹{groupRules[opp.group].basePrice.toLocaleString()}
                                </span>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                {/* Warnings */}
                {teamInsights.warnings && teamInsights.warnings.length > 0 && (
                  <div className="space-y-2">
                    {teamInsights.warnings.map((warning, idx) => (
                      <div
                        key={idx}
                        className={`flex items-start gap-2 p-3 rounded-lg text-sm ${
                          warning.severity === "critical"
                            ? "bg-red-50 text-red-800 border border-red-200"
                            : warning.severity === "high"
                              ? "bg-orange-50 text-orange-800 border border-orange-200"
                              : "bg-yellow-50 text-yellow-800 border border-yellow-200"
                        }`}
                      >
                        {warning.severity === "critical" ? (
                          <IoAlertCircle
                            size={18}
                            className="text-red-600 flex-shrink-0 mt-0.5"
                          />
                        ) : (
                          <IoWarning
                            size={18}
                            className={`flex-shrink-0 mt-0.5 ${
                              warning.severity === "high"
                                ? "text-orange-600"
                                : "text-yellow-600"
                            }`}
                          />
                        )}
                        <span>{warning.message}</span>
                      </div>
                    ))}
                  </div>
                )}

                {/* No warnings - show success */}
                {(!teamInsights.warnings || teamInsights.warnings.length === 0) &&
                  teamInsights.budgetAnalysis.riskLevel?.level === "SAFE" && (
                    <div className="flex items-center gap-2 p-3 rounded-lg bg-green-50 text-green-800 border border-green-200 text-sm">
                      <IoCheckmarkCircle size={18} className="text-green-600" />
                      <span>
                        Budget is healthy. You can bid comfortably on upcoming
                        players.
                      </span>
                    </div>
                  )}
              </div>
            ) : isAuctionComplete ? (
              <div className="card text-center py-12">
                <IoCheckmarkCircle size={48} className="text-success mx-auto mb-3" />
                <p className="text-lg font-bold text-primary mb-1">
                  Auction Complete
                </p>
                <p className="text-textLight text-sm">
                  Strategy insights are available during the live auction.
                  Check the "My Players" tab to review your final squad.
                </p>
              </div>
            ) : (
              <div className="card text-center py-12">
                <IoStatsChart size={48} className="text-textLight mx-auto mb-3" />
                <p className="text-lg font-bold text-primary mb-1">
                  No Insights Available
                </p>
                <p className="text-textLight text-sm">
                  Strategy insights will appear once the auction begins.
                </p>
              </div>
            )}
          </div>
        )}

        {/* ---- Wishlist Tab ---- */}
        {activeTab === "wishlist" && (
          <div className="animate-fade-in-up">
            <div className="card mb-6">
              <div className="mb-3 flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="text-xl sm:text-2xl font-bold text-primary">
                    Private Wishlist ({wishlistSet.size})
                  </h2>
                  <p className="text-xs sm:text-sm text-textLight">
                    Visible only on this owner dashboard for this team.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleClearWishlist}
                  disabled={wishlistSet.size === 0}
                  className="min-h-[36px] flex-shrink-0 rounded-full border border-bb-line px-3 text-[13px] font-semibold text-bb-muted transition hover:text-bb-txt disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Clear all
                </button>
              </div>

              {/* Wishlisted players: one compact row each */}
              {wishlistPlayers.length > 0 && (
                <ul className="mb-4 grid grid-cols-1 gap-x-6 md:grid-cols-2" aria-label="Your wishlist">
                  {wishlistPlayers.map((player) => {
                    const group = groupsById.get(String(player.group_id));
                    const isSoldToMe =
                      player.soldTo && String(player.soldTo) === String(teamId);
                    const soldTeamName = getSoldTeamName(player);
                    return (
                      <li
                        key={`wish-${player.id}`}
                        className="flex items-center gap-3 border-t border-bb-line py-2.5 first:border-t-0 md:[&:nth-child(2)]:border-t-0"
                      >
                        <PlayerPhoto player={player} width={36} height={36} radius={999} />
                        <span className="flex min-w-0 flex-grow flex-col">
                          <span className="truncate text-[15px] font-bold text-bb-txt">
                            {player.player_name}
                          </span>
                          <span className="truncate text-xs text-bb-muted">
                            {[groupLabel(group), player.age ? `Age ${player.age}` : null]
                              .filter(Boolean)
                              .join(" · ")}
                            {player.soldTo &&
                              (isSoldToMe
                                ? ` · In your squad ${rupees(player.soldPrice)}`
                                : ` · Sold to ${soldTeamName} ${rupees(player.soldPrice)}`)}
                          </span>
                        </span>
                        {player.unsold && !player.soldTo && <UnsoldTag />}
                        <button
                          type="button"
                          onClick={() => handleToggleWishlist(player.id)}
                          aria-label="Remove from wishlist"
                          title="Remove from wishlist"
                          className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full border border-bb-line"
                        >
                          <IoHeart className="text-bb-gold" size={16} />
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}

              {/* Browse all to add to wishlist */}
              <div className="border-t border-border pt-4">
                <p className="text-sm font-semibold text-text mb-3">
                  Add players to your wishlist
                </p>

                {/* Search + (phones) Filter button on one row */}
                <div className="mb-2.5 flex gap-2">
                  <label className="flex min-h-[44px] flex-1 items-center gap-2.5 rounded-2xl border border-bb-line bg-bb-surf2 px-3.5">
                    <IoSearch size={18} className="text-bb-muted" aria-hidden="true" />
                    <span className="sr-only">Search players</span>
                    <input
                      type="search"
                      value={wishlistSearch}
                      onChange={(e) => setWishlistSearch(e.target.value)}
                      placeholder="Search players"
                      className="w-full bg-transparent text-base text-bb-txt placeholder:text-bb-faint focus:outline-none md:text-[15px]"
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => setWishlistSheetOpen(true)}
                    aria-label={`Group${wishlistGroupFilter !== "all" ? ", 1 changed" : ""}`}
                    className={`relative flex min-h-[44px] items-center gap-1.5 rounded-2xl border bg-bb-surf2 px-3.5 text-sm font-semibold md:hidden ${
                      wishlistGroupFilter !== "all"
                        ? "border-bb-gold/60 text-bb-gold"
                        : "border-bb-line text-bb-txt"
                    }`}
                  >
                    <IoOptionsOutline size={18} aria-hidden="true" />
                    Filter
                    {wishlistGroupFilter !== "all" && (
                      <span className="bbv-num flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-bb-gold px-1 text-[10px] text-bb-ink">
                        1
                      </span>
                    )}
                  </button>
                </div>

                {/* Status: one row of chips you can swipe */}
                <div className="-mx-1 mb-2.5 flex gap-2 overflow-x-auto px-1">
                  {WISHLIST_STATUSES.map((s) => (
                    <button
                      key={s.key}
                      type="button"
                      onClick={() => setWishlistFilter(s.key)}
                      aria-pressed={wishlistFilter === s.key}
                      className={`flex min-h-[36px] flex-shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-3 text-[13px] transition ${
                        wishlistFilter === s.key
                          ? "border-bb-gold/50 bg-bb-surf2 font-bold text-bb-txt"
                          : "border-bb-line text-bb-muted hover:text-bb-txt"
                      }`}
                    >
                      {s.label}
                      <span className="bbv-num text-xs text-bb-muted">
                        {wishlistStatusCounts[s.key]}
                      </span>
                    </button>
                  ))}
                </div>

                {/* Desktop: group chips inline. Phones: in the Filter sheet. */}
                <div className="mb-3 hidden md:block">{wishlistGroupPicker}</div>

                <div className="max-h-[26rem] overflow-y-auto overscroll-contain rounded-2xl border border-bb-line">
                  {filteredWishlistCandidates.length === 0 ? (
                    <p className="text-textLight text-sm p-4">
                      No players match.
                    </p>
                  ) : (
                    <ul className="divide-y divide-border" aria-label="Players to add">
                      {filteredWishlistCandidates.map((player) => {
                        const group = groupsById.get(String(player.group_id));
                        const isWishlisted = wishlistSet.has(String(player.id));
                        return (
                          <li
                            key={`candidate-${player.id}`}
                            className="flex items-center gap-3 px-3 py-2.5"
                          >
                            <PlayerPhoto player={player} width={36} height={36} radius={999} />
                            <div className="min-w-0 flex-grow">
                              <p className="truncate text-[15px] font-semibold text-text">
                                {player.player_name}
                              </p>
                              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-textLight">
                                <span>
                                  {[groupLabel(group), player.age ? `Age ${player.age}` : null]
                                    .filter(Boolean)
                                    .join(" · ")}
                                </span>
                                <StatusBadge player={player} />
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleToggleWishlist(player.id)}
                              aria-pressed={isWishlisted}
                              aria-label={isWishlisted ? "Remove from wishlist" : "Add to wishlist"}
                              title={isWishlisted ? "Remove from wishlist" : "Add to wishlist"}
                              className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full border border-bb-line"
                            >
                              {isWishlisted ? (
                                <IoHeart className="text-bb-gold" size={16} />
                              ) : (
                                <IoHeartOutline className="text-bb-muted" size={16} />
                              )}
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              </div>
            </div>

            {/* Phones: group filter in a bottom sheet */}
            {wishlistSheetOpen && (
              <div
                className="fixed inset-0 z-40 flex flex-col justify-end md:hidden"
                role="dialog"
                aria-modal="true"
                aria-label="Filter by group"
              >
                <button
                  type="button"
                  aria-label="Close"
                  className="absolute inset-0 bg-black/60"
                  onClick={() => setWishlistSheetOpen(false)}
                />
                <div className="relative flex flex-col gap-5 rounded-t-[24px] border-t border-bb-line bg-bb-surf px-4 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-3">
                  <span className="mx-auto h-1 w-10 rounded-full bg-white/15" aria-hidden="true" />
                  <div className="flex items-center justify-between">
                    <span className="text-base font-bold">Filter by group</span>
                    <button
                      type="button"
                      onClick={() => setWishlistSheetOpen(false)}
                      aria-label="Close"
                      className="flex h-9 w-9 items-center justify-center rounded-full border border-bb-line text-bb-muted"
                    >
                      <IoClose size={18} />
                    </button>
                  </div>
                  {wishlistGroupPicker}
                  <div className="flex gap-2.5">
                    <button
                      type="button"
                      onClick={() => setWishlistGroupFilter("all")}
                      className="min-h-[48px] flex-1 rounded-2xl border border-bb-line text-[15px] font-semibold text-bb-txt"
                    >
                      Reset
                    </button>
                    <button
                      type="button"
                      onClick={() => setWishlistSheetOpen(false)}
                      className="bbv-btn-gold min-h-[48px] flex-[2] rounded-2xl text-[15px]"
                    >
                      Show {filteredWishlistCandidates.length} players
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ---- All Players Tab ---- */}
        {activeTab === "allPlayers" && (
          <div className="animate-fade-in-up">
            <div className="card">
              <h2 className="text-xl sm:text-2xl font-bold text-primary mb-4">
                All Players ({filteredAllPlayers.length})
              </h2>

              {/* Quick Filters */}
              <div className="mb-4 -mx-1 px-1 overflow-x-auto">
                <div className="flex items-center gap-2 min-w-max">
                  {[
                    { key: "all", label: "All" },
                    { key: "unsold", label: "Unsold" },
                    { key: "myTargets", label: "My Targets" },
                    { key: "currentGroup", label: "Current Group" },
                  ].map((chip) => {
                    const isActive = allPlayersQuickFilter === chip.key;
                    const isDisabled =
                      chip.key === "currentGroup" &&
                      (currentLiveGroupId === null ||
                        currentLiveGroupId === undefined);

                    return (
                      <button
                        key={chip.key}
                        type="button"
                        onClick={() => handleAllPlayersQuickFilter(chip.key)}
                        disabled={isDisabled}
                        className={`px-3 py-1.5 rounded-full text-xs sm:text-sm font-semibold border transition whitespace-nowrap ${
                          isActive
                            ? "bg-primary text-white border-primary"
                            : "bg-white text-textLight border-border hover:border-primary/40 hover:text-primary"
                        } ${
                          isDisabled
                            ? "opacity-50 cursor-not-allowed hover:border-border hover:text-textLight"
                            : ""
                        }`}
                      >
                        {chip.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Search & Filters */}
              <div className="flex flex-col sm:flex-row gap-3 mb-4">
                {/* Name search */}
                <div className="relative flex-1">
                  <IoSearch
                    size={18}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-textLight"
                  />
                  <input
                    type="text"
                    value={allPlayersSearch}
                    onChange={(e) => setAllPlayersSearch(e.target.value)}
                    placeholder="Search player name..."
                    className="w-full pl-10 pr-4 py-2 border border-border rounded-lg focus:outline-none focus:border-primary bg-white text-text text-sm"
                  />
                </div>

                {/* Status filter */}
                <select
                  value={allPlayersStatus}
                  onChange={(e) => setAllPlayersStatus(e.target.value)}
                  className="px-3 py-2 border border-border rounded-lg focus:outline-none focus:border-primary bg-white text-text text-sm"
                >
                  <option value="all">All Status</option>
                  <option value="pending">Pending</option>
                  <option value="sold">Sold</option>
                  <option value="unsold">Unsold</option>
                </select>

                {/* Group filter */}
                <select
                  value={allPlayersGroup}
                  onChange={(e) => setAllPlayersGroup(e.target.value)}
                  className="px-3 py-2 border border-border rounded-lg focus:outline-none focus:border-primary bg-white text-text text-sm"
                >
                  <option value="all">All Groups</option>
                  {groupsList.map((group) => (
                    <option key={group.id} value={group.id}>
                      {group.group_name}
                    </option>
                  ))}
                </select>
              </div>

              {/* Player List */}
              {filteredAllPlayers.length === 0 ? (
                <p className="text-textLight py-8 text-center">
                  No players match your filters.
                </p>
              ) : (
                <div className="border border-border rounded-lg overflow-hidden">
                  <div className="max-h-[70vh] overflow-y-auto divide-y divide-border">
                    {filteredAllPlayers.map((player) => {
                      const group = groupsById.get(String(player.group_id));
                      const isWishlisted = wishlistSet.has(String(player.id));
                      const isSoldToMe =
                        player.soldTo && String(player.soldTo) === String(teamId);
                      const playerPhoto = getImagePath(
                        "player-photo",
                        player.photo_url,
                        player.player_name,
                      );
                      return (
                        <div
                          key={`all-${player.id}`}
                          className={`flex items-center justify-between gap-3 p-3 hover:bg-gray-50 transition-colors ${
                            isSoldToMe ? "bg-green-50/50" : ""
                          }`}
                        >
                          <div className="flex items-center gap-3 min-w-0 flex-1">
                            {/* Player Avatar */}
                            {playerPhoto ? (
                              <img
                                src={playerPhoto}
                                alt={player.player_name}
                                style={{ objectPosition: getPlayerPhotoPosition(playerPhoto) }}
                                className="w-10 h-10 rounded-full object-cover flex-shrink-0"
                                onError={(e) => {
                                  e.target.style.display = "none";
                                }}
                              />
                            ) : (
                              <div className="w-10 h-10 rounded-full bg-gray-200 flex items-center justify-center text-sm font-bold text-textLight flex-shrink-0">
                                {player.player_name?.charAt(0)}
                              </div>
                            )}

                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <p className="font-semibold text-text text-sm truncate">
                                  {player.player_name}
                                </p>
                                {isSoldToMe && (
                                  <span className="text-xs bg-accent text-white px-1.5 py-0.5 rounded font-bold flex-shrink-0">
                                    YOUR TEAM
                                  </span>
                                )}
                              </div>
                              <p className="text-xs text-textLight">
                                {group?.group_name || "N/A"} | Age: {player.age || "N/A"}
                              </p>
                              <div className="mt-1">
                                <StatusBadge player={player} />
                              </div>
                            </div>
                          </div>

                          {/* Wishlist Toggle */}
                          <button
                            type="button"
                            onClick={() => handleToggleWishlist(player.id)}
                            className="p-2 rounded-full border border-border hover:scale-105 transition flex-shrink-0"
                            title={
                              isWishlisted
                                ? "Remove from wishlist"
                                : "Add to wishlist"
                            }
                          >
                            {isWishlisted ? (
                              <IoHeart className="text-danger" size={18} />
                            ) : (
                              <IoHeartOutline className="text-textLight" size={18} />
                            )}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
          </div>
        </div>
      </div>

      {/* ===== SALE NOTIFICATION POPUP ===== */}
      {saleNotification && (
        <div className="fixed inset-0 z-50 flex items-start justify-center pointer-events-none pt-6 sm:pt-10">
          <div
            className={`pointer-events-auto w-[90vw] max-w-md rounded-2xl shadow-2xl overflow-hidden sale-popup-enter ${
              saleNotification.isMine
                ? "bbv-livecard !bg-bb-surf"
                : "bbv-card"
            }`}
          >
            {/* Header banner */}
            <div className={`px-4 py-2 text-center text-xs font-bold tracking-widest uppercase ${
              saleNotification.isMine
                ? "bg-bb-gold/15 text-bb-gold"
                : "bg-bb-surf2 text-bb-muted"
            }`}>
              {saleNotification.isMine ? "Sold to your team" : "Player sold"}
            </div>

            {/* Body */}
            <div className="p-5 text-center">
              <p className="text-2xl sm:text-3xl font-bold text-white mb-1">
                {saleNotification.playerName}
              </p>
              <p className="text-white/70 text-sm mb-3">
                {saleNotification.groupName} | Age: {saleNotification.age || "N/A"}
              </p>

              <div className="inline-flex items-center gap-2 bg-white/15 rounded-xl px-5 py-3 mb-3">
                <span className="text-white/80 text-sm">Sold for</span>
                <span className="text-secondary text-2xl sm:text-3xl font-bold">
                  ₹{saleNotification.price.toLocaleString()}
                </span>
              </div>

              <p className="text-white text-base font-semibold">
                → {saleNotification.teamName}
              </p>
            </div>

            {/* Dismiss */}
            <button
              type="button"
              onClick={dismissSaleNotification}
              className="w-full py-2 text-xs text-white/50 hover:text-white/80 transition bg-black/10 cursor-pointer"
            >
              Tap to dismiss
            </button>
          </div>
        </div>
      )}
    </ViewerShell>
  );
};

export default TeamOwnerView;
