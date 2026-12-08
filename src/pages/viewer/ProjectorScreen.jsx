import { useState, useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { useParams } from "react-router-dom";
import { useRealtimeData } from "../../hooks/useRealtimeData";
import { useAuctionConfig } from "../../hooks/useAuctionConfig";
import { useSettledBid } from "../../hooks/useSettledBid";
import {
  firebaseObjectToArray,
  createLookupMap,
  getImagePath,
  getPlayerPhotoPosition,
  getAuctionImagesToPreload,
} from "../../utils/dataTransformUtils";
import { AnimatedNumber } from "../../components/AnimatedNumber";
import { PlayerStatsCard } from "../../components/PlayerStatsCard";
import { BidLimitsStrip } from "../../components/BidLimitsStrip";
import { getTeamBidLimits } from "../../utils/bidLimits";
import { AUCTION_MODES } from "../../utils/auctionUtils";
import confetti from "canvas-confetti";
import pcLogo from "/images/PCL Logo.png";
import { BrandLogo } from "../../components/BrandLogo";
import { LiveImage } from "../../components/LiveImage";
import { useImagePreload } from "../../hooks/useImagePreload";

export const ProjectorScreen = () => {
  const { auctionId } = useParams();
  const [soldPopup, setSoldPopup] = useState(null);
  const [showTeamBalances, setShowTeamBalances] = useState(false);
  const popupTimerRef = useRef(null);
  const fitBoxRef = useRef(null);
  const playerViewRef = useRef(null);

  // Real-time data
  const { data: playersData } = useRealtimeData(
    `auctions/${auctionId}/players`,
  );
  const { data: teamsData } = useRealtimeData(`auctions/${auctionId}/teams`);
  const { data: groupsData } = useRealtimeData(`auctions/${auctionId}/groups`);
  const { data: liveState } = useRealtimeData(
    `auctions/${auctionId}/live_state`,
  );
  const { data: liveBidData } = useRealtimeData(
    `auctions/${auctionId}/live_state/bid`,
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
  const groupsById = useMemo(() => createLookupMap(groupsList), [groupsList]);
  const teamsById = useMemo(() => createLookupMap(teamsList), [teamsList]);
  const sortedTeamsByBalance = useMemo(
    () =>
      [...teamsList].sort(
        (a, b) => (b.budget_remaining || 0) - (a.budget_remaining || 0),
      ),
    [teamsList],
  );

  // Resolve current player
  const currentPlayer = useMemo(() => {
    if (liveState?.currentPlayerId) {
      return (
        playersList.find(
          (p) => String(p.id) === String(liveState.currentPlayerId),
        ) || null
      );
    }
    return null;
  }, [liveState?.currentPlayerId, playersList]);

  const currentGroup = currentPlayer
    ? groupsById.get(String(currentPlayer.group_id))
    : null;
  const currentPlayerPhoto = getImagePath(
    "player-photo",
    currentPlayer?.photo_url,
    currentPlayer?.player_name,
  );

  // Fetch every team logo, then the photos of players still to be auctioned,
  // in the background, so they appear at once when they come on screen
  useImagePreload(
    useMemo(
      () => getAuctionImagesToPreload(teamsList, playersList),
      [teamsList, playersList],
    ),
  );

  const liveBid = Number(liveBidData ?? liveState?.bid ?? liveState?.currentBid ?? 0);
  const isPaused = liveState?.isPaused ?? false;
  const isComplete = liveState?.isComplete ?? false;

  // "In the race" strip: how far each team can bid on the player on screen.
  // The auctioneer can switch it off from the Live page (on by default).
  // While it's on, the player view keeps room for it at the bottom even after
  // the player is sold, so the layout doesn't jump.
  const {
    groupRules,
    groupOrder,
    totalPlayersPerTeam,
  } = useAuctionConfig(auctionId, groupsList);
  const settledBid = useSettledBid(
    currentPlayer?.id ?? null,
    liveBid,
    Number(currentGroup?.base_price) || 0,
  );
  const bidLimitsEnabled = liveState?.showBidLimits !== false;
  const showBidLimits =
    bidLimitsEnabled &&
    !showTeamBalances &&
    !isComplete &&
    Boolean(currentPlayer && currentGroup) &&
    !currentPlayer?.soldTo &&
    !currentPlayer?.unsold;

  // Scale the player view (photo, bid, stats) down when it doesn't fit the
  // room left between the header and the bottom bar, in width or height.
  // Needed on small or square screens such as an LED wall. Measured at full
  // size each time, so there's no feedback loop; on big screens it stays 1.
  useLayoutEffect(() => {
    const box = fitBoxRef.current;
    const view = playerViewRef.current;
    if (!box || !view) return undefined;
    const fit = () => {
      view.style.zoom = "";
      const cs = getComputedStyle(box);
      const px = (v) => parseFloat(v) || 0;
      const roomH =
        window.innerHeight - px(cs.paddingTop) - px(cs.paddingBottom);
      const roomW = box.clientWidth - px(cs.paddingLeft) - px(cs.paddingRight);
      const { width, height } = view.getBoundingClientRect();
      if (!width || !height) return;
      const zoom = Math.min(1, roomH / height, roomW / width);
      if (zoom < 1) view.style.zoom = String(Math.max(0.5, zoom));
    };
    fit();
    window.addEventListener("resize", fit);
    // The web font can load after the first fit and make the text taller
    let active = true;
    document.fonts?.ready?.then(() => active && fit());
    return () => {
      active = false;
      window.removeEventListener("resize", fit);
      view.style.zoom = "";
    };
  }, [
    bidLimitsEnabled,
    showTeamBalances,
    currentPlayer?.id,
    currentGroup?.id,
    currentPlayer?.stats,
    currentPlayer?.soldTo,
    currentPlayer?.unsold,
  ]);
  const bidLimits = useMemo(
    () =>
      showBidLimits
        ? getTeamBidLimits({
            teams: teamsList,
            players: playersList,
            groups: groupsList,
            currentGroup,
            currentBid: settledBid,
            auctionMode:
              auctionData?.auction_mode || AUCTION_MODES.OPEN_AFTER_APLUS,
            groupRules,
            groupOrder,
            maxSquadSize:
              Number(auctionData?.max_players_per_team) ||
              totalPlayersPerTeam ||
              9,
          })
        : [],
    [
      showBidLimits,
      teamsList,
      playersList,
      groupsList,
      currentGroup,
      settledBid,
      auctionData?.auction_mode,
      auctionData?.max_players_per_team,
      groupRules,
      groupOrder,
      totalPlayersPerTeam,
    ],
  );

  // Detect when a player gets sold → show popup + confetti
  useEffect(() => {
    if (!currentPlayer?.soldTo) return;

    const team = teamsById.get(String(currentPlayer.soldTo));
    if (!team) return;

    // Only show popup if not already showing for this player
    if (soldPopup?.playerId === currentPlayer.id) return;

    // Clear any existing timer
    if (popupTimerRef.current) {
      clearTimeout(popupTimerRef.current);
    }

    setSoldPopup({
      playerId: currentPlayer.id,
      playerName: currentPlayer.player_name,
      photoUrl: getImagePath(
        "player-photo",
        currentPlayer.photo_url,
        currentPlayer.player_name,
      ),
      soldPrice: currentPlayer.soldPrice || 0,
      teamName: team.team_name,
      teamLogo: team.team_logo,
    });

    confetti({
      particleCount: 150,
      spread: 100,
      origin: { y: 0.5 },
      colors: ["#F2B630", "#FFE3A1", "#F5F3EE"],
    });

    // Auto-dismiss after 6 seconds
    popupTimerRef.current = setTimeout(() => setSoldPopup(null), 6000);
  }, [currentPlayer?.soldTo, currentPlayer?.id]);

  // Detect unsold → show brief popup
  useEffect(() => {
    if (!currentPlayer?.unsold || currentPlayer?.soldTo) return;
    if (soldPopup?.playerId === currentPlayer.id) return;

    // Clear any existing timer
    if (popupTimerRef.current) {
      clearTimeout(popupTimerRef.current);
    }

    setSoldPopup({
      playerId: currentPlayer.id,
      playerName: currentPlayer.player_name,
      photoUrl: getImagePath(
        "player-photo",
        currentPlayer.photo_url,
        currentPlayer.player_name,
      ),
      unsold: true,
    });

    popupTimerRef.current = setTimeout(() => setSoldPopup(null), 4000);
  }, [currentPlayer?.unsold, currentPlayer?.id]);

  // Cleanup timer on unmount
  useEffect(() => {
    return () => {
      if (popupTimerRef.current) {
        clearTimeout(popupTimerRef.current);
      }
    };
  }, []);

  // Full-screen dark background
  return (
    <div className="min-h-screen bb-bg flex flex-col items-center justify-center relative overflow-hidden">
      {/* Auction Name - Top Bar */}
      <div className="absolute top-0 left-0 right-0 bb-header !border-b-2 px-6 py-4 flex items-center justify-between z-10">
        {/* PCL Branding */}
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 bg-white rounded-lg p-1.5 shadow-lg">
            <img
              src={pcLogo}
              alt="PCL 26"
              className="w-full h-full object-contain"
            />
          </div>
          <div className="flex flex-col">
            <p className="text-sm font-bold text-secondary tracking-wider">
              PCL 26
            </p>
            <h1 className="text-lg sm:text-xl font-bold text-white truncate">
              {auctionData?.name || "Cricket Auction"}
            </h1>
          </div>
          {/* BidBlitz branding: large and high-contrast for the LED wall */}
          <span className="h-12 w-0.5 bg-white/25 mx-2" aria-hidden="true" />
          <BrandLogo size="xl" />
        </div>

        {/* Status Badges + Team Balances Button */}
        <div className="flex items-center gap-3">
          <button
            onClick={() => setShowTeamBalances(!showTeamBalances)}
            className={`px-4 py-2 rounded-full text-sm font-bold shadow-lg transition-all ${
              showTeamBalances
                ? "bg-secondary text-primary"
                : "bg-white/20 text-white hover:bg-white/30"
            }`}
          >
            {showTeamBalances ? "← Back to Auction" : "Team Balances"}
          </button>
          {!isPaused && !isComplete && currentPlayer && (
            <span className="bg-green-500 text-white px-4 py-2 rounded-full text-sm font-bold flex items-center gap-2 shadow-lg">
              <span className="w-2 h-2 bg-white rounded-full animate-pulse"></span>
              LIVE
            </span>
          )}
          {isPaused && !isComplete && (
            <span className="bg-yellow-400 text-yellow-900 px-4 py-2 rounded-full text-sm font-bold animate-pulse shadow-lg">
              PAUSED
            </span>
          )}
          {isComplete && (
            <span className="bg-green-500 text-white px-4 py-2 rounded-full text-sm font-bold shadow-lg">
              COMPLETE
            </span>
          )}
        </div>
      </div>

      {/* Team Balances View */}
      {showTeamBalances ? (
        <div className="w-full max-w-6xl mx-auto px-6 pt-28 pb-8">
          <h2 className="text-3xl sm:text-4xl font-bold text-white mb-8 text-center">
            Team Balances
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6">
            {sortedTeamsByBalance.map((team) => (
                <div
                  key={team.id}
                  className="bg-white/10 backdrop-blur-sm rounded-xl p-4 sm:p-6 border border-white/20 hover:border-secondary/50 transition-all"
                >
                  <div className="flex items-center gap-3 mb-4">
                    {team.team_logo ? (
                      <img
                        src={getImagePath("team-logo", team.team_logo)}
                        alt={team.team_name}
                        className="w-12 h-12 sm:w-14 sm:h-14 object-contain rounded-lg bg-white p-1"
                        onError={(e) => {
                          e.target.style.display = "none";
                        }}
                      />
                    ) : (
                      <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-lg bg-primary flex items-center justify-center">
                        <span className="text-xl font-bold text-white/50">
                          {team.team_name?.charAt(0)}
                        </span>
                      </div>
                    )}
                    <div className="flex-1 min-w-0">
                      <p className="text-white font-bold text-sm sm:text-base truncate">
                        {team.team_name}
                      </p>
                      <p className="text-white/60 text-xs sm:text-sm truncate">
                        {team.owner_name}
                      </p>
                    </div>
                  </div>

                  {/* Budget Bar */}
                  <div className="mb-3">
                    <div className="w-full bg-white/20 rounded-full h-2">
                      <div
                        className="bg-secondary h-2 rounded-full transition-all"
                        style={{
                          width: `${Math.min(100, Math.max(0, ((Number(team.budget_total) - Number(team.budget_remaining)) / Number(team.budget_total)) * 100))}%`,
                        }}
                      ></div>
                    </div>
                  </div>

                  {/* Balance */}
                  <div className="text-center">
                    <p className="text-white/60 text-xs uppercase tracking-wider mb-1">
                      Remaining
                    </p>
                    <p
                      className={`text-2xl sm:text-3xl font-bold ${
                        Number(team.budget_remaining) > 0
                          ? "text-green-400"
                          : "text-red-400"
                      }`}
                    >
                      ₹{Number(team.budget_remaining || 0).toLocaleString()}
                    </p>
                    <p className="text-white/50 text-xs mt-1">
                      of ₹{Number(team.budget_total || 0).toLocaleString()}
                    </p>
                  </div>

                  {/* Players Count */}
                  <div className="mt-3 pt-3 border-t border-white/10 text-center">
                    <span className="text-secondary font-bold text-lg">
                      {team.squad?.length || 0}
                    </span>
                    <span className="text-white/60 text-sm ml-1">players</span>
                  </div>
                </div>
              ))}
          </div>
        </div>
      ) : /* Main Content - Current Player */
      currentPlayer && currentGroup ? (
        <div
          ref={fitBoxRef}
          className={`w-full flex justify-center px-6 pt-28 ${bidLimitsEnabled ? "projector-fit-strip" : "pb-8"}`}
        >
        <div
          ref={playerViewRef}
          className="flex flex-col md:flex-row items-center justify-center gap-8 md:gap-10 lg:gap-16 w-max max-w-none"
        >
          {/* Player Photo - LARGE */}
          <div className="relative flex-shrink-0">
            <div className="w-[320px] h-[420px] sm:w-[400px] sm:h-[520px] lg:w-[480px] lg:h-[620px] rounded-2xl overflow-hidden shadow-2xl border-4 border-white/10 bg-gradient-to-br from-primary to-accent">
              {/* Initial as background fallback */}
              <div className="absolute inset-0 flex items-center justify-center">
                <span className="text-[10rem] font-bold text-white/20">
                  {currentPlayer.player_name?.charAt(0)}
                </span>
              </div>
              {/* Photo overlay (if exists) */}
              <LiveImage
                src={currentPlayerPhoto}
                alt={currentPlayer.player_name}
                style={{ objectPosition: getPlayerPhotoPosition(currentPlayerPhoto) }}
                className="absolute inset-0 w-full h-full object-cover"
              />

              {/* Name Overlay at Bottom */}
              <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/90 via-black/60 to-transparent p-6 sm:p-8">
                <h2 className="text-3xl sm:text-4xl lg:text-5xl font-bold text-white mb-2 leading-tight">
                  {currentPlayer.player_name}
                </h2>
                <div className="flex flex-wrap items-center gap-3 sm:gap-4">
                  <span className="text-white/70 text-lg sm:text-xl">
                    Age: {currentPlayer.age}
                  </span>
                  <span className="bg-secondary text-primary px-3 py-1 rounded-lg text-sm sm:text-base font-bold">
                    {currentGroup.group_name}
                  </span>
                  <span className="bg-white/15 text-white px-3 py-1 rounded-lg text-sm sm:text-base font-bold">
                    Base: ₹{(currentGroup.base_price || 0).toLocaleString()}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Bid + Stats Panel */}
          <div className="flex flex-col items-center md:items-start text-center md:text-left space-y-6 lg:space-y-8">
            {/* Current Bid - HUGE */}
            <div>
              <p className="text-white/60 text-xl sm:text-2xl uppercase tracking-widest mb-2">
                {currentPlayer.soldTo ? "Sold For" : "Current Bid"}
              </p>
              <div className="animate-pulse-bid">
                <AnimatedNumber
                  value={
                    currentPlayer.soldTo
                      ? currentPlayer.soldPrice || 0
                      : liveBid
                  }
                  duration={400}
                  className="text-7xl sm:text-9xl lg:text-[10rem] font-bold text-secondary drop-shadow-lg"
                />
              </div>
            </div>

            {/* Sold Status inline */}
            {currentPlayer.soldTo && (
              <div className="animate-fade-in-up">
                <p className="text-white/50 text-base uppercase tracking-wider mb-2">
                  Sold To
                </p>
                <div className="flex items-center justify-center gap-4">
                  <LiveImage
                    src={getImagePath(
                      "team-logo",
                      teamsById.get(String(currentPlayer.soldTo))?.team_logo,
                    )}
                    alt=""
                    className="w-14 h-14 sm:w-16 sm:h-16 object-contain rounded-lg border-2 border-green-400/50"
                  />
                  <p className="text-3xl sm:text-4xl font-bold text-green-400">
                    {teamsById.get(String(currentPlayer.soldTo))?.team_name ||
                      "Unknown"}
                  </p>
                </div>
              </div>
            )}

            {currentPlayer.unsold && !currentPlayer.soldTo && (
              <div className="animate-fade-in-up">
                <p className="text-4xl sm:text-5xl font-bold text-red-400">
                  UNSOLD
                </p>
              </div>
            )}

            {currentPlayer.stats && (
              <PlayerStatsCard
                key={currentPlayer.id}
                stats={currentPlayer.stats}
                variant="projector"
              />
            )}
          </div>
        </div>
        </div>
      ) : (
        /* No player / Waiting / Complete */
        <div className="text-center page-enter">
          {isComplete ? (
            <>
              <div className="w-24 h-24 bg-white rounded-xl p-2 mx-auto mb-8 shadow-2xl">
                <img
                  src={pcLogo}
                  alt="PCL 26"
                  className="w-full h-full object-contain"
                />
              </div>
              <p className="text-5xl sm:text-7xl font-bold text-secondary mb-4">
                Auction Complete
              </p>
              <p className="text-xl sm:text-2xl text-white/60">
                Thank you for participating in PCL 26!
              </p>
            </>
          ) : (
            <>
              <div className="w-20 h-20 bg-white rounded-xl p-2 mx-auto mb-8 shadow-2xl">
                <img
                  src={pcLogo}
                  alt="PCL 26"
                  className="w-full h-full object-contain"
                />
              </div>
              <div className="w-12 h-12 border-4 border-secondary border-t-transparent rounded-full animate-spin mx-auto mb-6"></div>
              <p className="text-2xl sm:text-3xl font-bold text-white/60">
                Waiting for auction to start...
              </p>
            </>
          )}
        </div>
      )}

      {showBidLimits && bidLimits.length > 0 && (
        <BidLimitsStrip
          limits={bidLimits}
          playerId={currentPlayer.id}
          bid={settledBid}
        />
      )}

      {/* SOLD / UNSOLD Popup Overlay */}
      {soldPopup && (
        <div
          className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50 fade-in"
          onClick={() => setSoldPopup(null)}
        >
          <div className="bbv-livecard font-jakarta text-bb-txt rounded-[32px] max-w-xl w-full mx-4 overflow-hidden animate-fade-in-up">
            {soldPopup.unsold ? (
              /* Unsold Popup */
              <div className="p-10 sm:p-14 text-center flex flex-col items-center">
                {soldPopup.photoUrl ? (
                  <img
                    src={soldPopup.photoUrl}
                    alt={soldPopup.playerName}
                    style={{ objectPosition: getPlayerPhotoPosition(soldPopup.photoUrl) }}
                    className="w-36 h-36 sm:w-44 sm:h-44 rounded-full object-cover mb-6 border border-white/10 grayscale-[35%]"
                  />
                ) : (
                  <div className="w-36 h-36 sm:w-44 sm:h-44 rounded-full bg-bb-surf2 border border-white/10 flex items-center justify-center mb-6">
                    <span className="bbv-num text-5xl text-bb-muted">
                      {soldPopup.playerName?.charAt(0)}
                    </span>
                  </div>
                )}
                <span className="rounded-lg border border-bb-unsold/50 px-3 py-1 text-sm font-bold tracking-[0.16em] text-bb-unsold mb-4">
                  UNSOLD
                </span>
                <h3 className="text-3xl sm:text-4xl font-extrabold tracking-tight">
                  {soldPopup.playerName}
                </h3>
              </div>
            ) : (
              /* Sold Popup */
              <>
                {/* Player Photo */}
                <div className="w-full h-56 sm:h-72 relative bg-bb-surf2">
                  {soldPopup.photoUrl ? (
                    <img
                      src={soldPopup.photoUrl}
                      alt={soldPopup.playerName}
                      style={{ objectPosition: getPlayerPhotoPosition(soldPopup.photoUrl) }}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center">
                      <span className="bbv-num text-7xl text-bb-faint">
                        {soldPopup.playerName?.charAt(0)}
                      </span>
                    </div>
                  )}
                  <div className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-bb-surf to-transparent" />
                  <div className="absolute top-5 right-5 bbv-btn-gold px-5 py-2 rounded-full text-sm tracking-[0.18em] shadow-[0_8px_30px_rgba(242,182,48,0.35)]">
                    SOLD
                  </div>
                </div>

                {/* Sold Details */}
                <div className="px-8 pb-8 sm:px-10 sm:pb-10 -mt-6 relative text-center flex flex-col items-center gap-5">
                  <h3 className="text-3xl sm:text-4xl font-extrabold tracking-tight">
                    {soldPopup.playerName}
                  </h3>

                  <div className="w-full rounded-[22px] border border-white/[0.07] bg-[rgba(7,9,15,0.55)] px-6 py-5">
                    <p className="bbv-label mb-1">Sold for</p>
                    <p className="bbv-num bbv-goldtxt text-5xl sm:text-6xl tracking-tight leading-tight">
                      ₹{soldPopup.soldPrice.toLocaleString()}
                    </p>
                  </div>

                  <div className="flex items-center justify-center gap-4">
                    {soldPopup.teamLogo && (
                      <img
                        src={getImagePath("team-logo", soldPopup.teamLogo)}
                        alt={soldPopup.teamName}
                        className="w-14 h-14 sm:w-16 sm:h-16 object-contain rounded-2xl bg-bb-surf2 border border-white/10 p-1.5"
                        onError={(e) => {
                          e.target.style.display = "none";
                        }}
                      />
                    )}
                    <div className="text-left">
                      <p className="bbv-label mb-0.5">Bought by</p>
                      <p className="text-2xl sm:text-3xl font-extrabold tracking-tight">
                        {soldPopup.teamName}
                      </p>
                    </div>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default ProjectorScreen;
