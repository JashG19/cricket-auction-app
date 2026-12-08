import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useRealtimeData } from "../../hooks/useRealtimeData";
import { useAuctionConfig } from "../../hooks/useAuctionConfig";
import { useSettledBid } from "../../hooks/useSettledBid";
import {
  firebaseObjectToArray,
  getAuctionImagesToPreload,
} from "../../utils/dataTransformUtils";
import {
  getTeamBidLimits,
  BID_LIMIT_STATUS,
  isActiveBidLimitStatus,
} from "../../utils/bidLimits";
import { AUCTION_MODES } from "../../utils/auctionUtils";
import { ROUTES } from "../../constants/routes";
import { useImagePreload } from "../../hooks/useImagePreload";
import { LiveStrip, ViewerShell } from "../../components/viewer/ViewerShell";
import {
  LivePill,
  PlayerPhoto,
  TeamBadge,
  UnsoldTag,
  rupees,
} from "../../components/viewer/ViewerBits";

const S = BID_LIMIT_STATUS;

/** "1 min ago", "2 h ago" */
export const timeAgo = (ts, now = Date.now()) => {
  if (!ts) return "";
  const mins = Math.max(0, Math.round((now - Number(ts)) / 60000));
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins} min ago`;
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return `${hrs} h ago`;
  return `${Math.round(hrs / 24)} d ago`;
};

/** Sold players, newest sale first. Sales from before sale times were saved come last. */
export const recentSales = (players, limit = 5) =>
  players
    .filter((p) => p.soldTo)
    .sort((a, b) => Number(b.soldAt || 0) - Number(a.soldAt || 0))
    .slice(0, limit);

const limitText = (l) => {
  switch (l.status) {
    case S.IN:
      return l.maxBid ? `up to ${rupees(l.maxBid)}` : "can bid";
    case S.LAST:
      return `last raise, up to ${rupees(l.maxBid)}`;
    case S.LIMIT:
      return "at their limit";
    case S.OUT:
      return "can't afford this";
    case S.SQUAD_FULL:
      return "squad full";
    case S.GROUP_FULL:
      return "group full";
    default:
      return "";
  }
};

const CardHead = ({ title, link, to }) => (
  <div className="flex items-center justify-between pb-1.5">
    <span className="bbv-label">{title}</span>
    {link && (
      <Link
        to={to}
        className="text-[13px] font-bold text-bb-gold no-underline hover:underline"
      >
        {link}
      </Link>
    )}
  </div>
);

const StatBox = ({ value, label, last }) => (
  <span
    className={`flex flex-col items-center gap-0.5 md:items-start ${last ? "" : "border-r border-bb-line md:mr-[22px] md:pr-[22px]"}`}
  >
    <span className="bbv-num text-[15px] md:text-xl">{value}</span>
    <span className="text-xs text-bb-muted">{label}</span>
  </span>
);

export const AuctionDashboard = () => {
  const { auctionId } = useParams();
  const base = `auctions/${auctionId}`;
  const { data: auctionName, loading } = useRealtimeData(`${base}/name`);
  const { data: auctionMode } = useRealtimeData(`${base}/auction_mode`);
  const { data: maxPlayers } = useRealtimeData(`${base}/max_players_per_team`);
  const { data: playersData } = useRealtimeData(`${base}/players`);
  const { data: teamsData } = useRealtimeData(`${base}/teams`);
  const { data: groupsData } = useRealtimeData(`${base}/groups`);
  const { data: liveState } = useRealtimeData(`${base}/live_state`);

  const players = useMemo(
    () => firebaseObjectToArray(playersData),
    [playersData],
  );
  const teams = useMemo(() => firebaseObjectToArray(teamsData), [teamsData]);
  const groups = useMemo(() => firebaseObjectToArray(groupsData), [groupsData]);
  const teamsById = useMemo(
    () => new Map(teams.map((t) => [String(t.id), t])),
    [teams],
  );
  const groupsById = useMemo(
    () => new Map(groups.map((g) => [String(g.id), g])),
    [groups],
  );

  const { groupRules, groupOrder, totalPlayersPerTeam } = useAuctionConfig(
    auctionId,
    groups,
  );

  const currentId = liveState?.currentPlayerId;
  const player = useMemo(
    () =>
      currentId !== null && currentId !== undefined
        ? players.find((p) => String(p.id) === String(currentId)) || null
        : null,
    [players, currentId],
  );
  const group = player ? groupsById.get(String(player.group_id)) : null;
  const liveBid = Number(liveState?.bid ?? liveState?.currentBid ?? 0);
  const settledBid = useSettledBid(
    player?.id ?? null,
    liveBid,
    Number(group?.base_price) || 0,
  );
  const isComplete = Boolean(liveState?.isComplete);
  const isPaused = Boolean(liveState?.isPaused);
  const onBlock = player && !player.soldTo && !player.unsold && !isComplete;
  const squadSize = Number(maxPlayers) || totalPlayersPerTeam || 9;

  const limits = useMemo(
    () =>
      onBlock && group && liveState?.showBidLimits !== false
        ? getTeamBidLimits({
            teams,
            players,
            groups,
            currentGroup: group,
            currentBid: settledBid,
            auctionMode: auctionMode || AUCTION_MODES.OPEN_AFTER_APLUS,
            groupRules,
            groupOrder,
            maxSquadSize: squadSize,
          })
        : [],
    [
      onBlock,
      group,
      liveState?.showBidLimits,
      teams,
      players,
      groups,
      settledBid,
      auctionMode,
      groupRules,
      groupOrder,
      squadSize,
    ],
  );

  // Team logos are few and shown everywhere, so fetch them all up front.
  // (Player photos are not preloaded: viewers are often on mobile data.)
  useImagePreload(useMemo(() => getAuctionImagesToPreload(teams, []), [teams]));
  // Phones: once the big bid has scrolled up out of view, pin the slim
  // live-bid strip under the header (as on the other tabs)
  const [bidEl, setBidEl] = useState(null);
  const [bidOutOfView, setBidOutOfView] = useState(false);
  useEffect(() => {
    if (!bidEl || typeof IntersectionObserver === "undefined") {
      setBidOutOfView(false);
      return undefined;
    }
    const io = new IntersectionObserver(
      ([entry]) =>
        setBidOutOfView(
          !entry.isIntersecting && entry.boundingClientRect.top < 80,
        ),
      { rootMargin: "-56px 0px 0px 0px" },
    );
    io.observe(bidEl);
    return () => io.disconnect();
  }, [bidEl]);

  const sales = useMemo(() => recentSales(players, 40), [players]);
  const purses = useMemo(
    () =>
      [...teams].sort(
        (a, b) =>
          Number(b.budget_remaining || 0) - Number(a.budget_remaining || 0),
      ),
    [teams],
  );
  const now = Date.now();

  if (!loading && !auctionName) {
    return (
      <div className="bbv flex flex-col items-center justify-center gap-4 p-8 text-center">
        <h1 className="text-2xl font-extrabold">Auction not found</h1>
        <p className="text-bb-muted">
          This auction does not exist or may have been deleted.
        </p>
        <Link
          to={ROUTES.HOME}
          className="bbv-btn-gold rounded-2xl px-6 py-3 no-underline"
        >
          Back to home
        </Link>
      </div>
    );
  }

  const stats = player?.stats || {};
  const statItems = [
    ["Matches", stats.batting?.matches],
    ["Runs", stats.batting?.runs],
    ["Wickets", stats.bowling?.wickets],
    [
      "Strike rate",
      stats.batting?.strikeRate != null
        ? Math.round(stats.batting.strikeRate)
        : null,
    ],
  ].filter(([, v]) => v !== null && v !== undefined && v !== "");
  const facts = [
    stats.profile?.playingRole,
    stats.profile?.battingStyle,
    player?.age ? `Age ${player.age}` : null,
  ]
    .filter(Boolean)
    .join(" · ");
  const soldTeam = player?.soldTo ? teamsById.get(String(player.soldTo)) : null;

  return (
    <ViewerShell auctionId={auctionId} active="live" showStrip={false}>
      {onBlock && bidOutOfView && (
        <div className="fixed inset-x-0 top-[calc(3.5rem+env(safe-area-inset-top))] z-20 bg-[#080b14]/95 backdrop-blur md:hidden">
          <LiveStrip auctionId={auctionId} />
        </div>
      )}
      <div className="grid grid-cols-1 items-start gap-4 md:gap-5 min-[1100px]:grid-cols-[minmax(0,1fr)_430px]">
        <section
          aria-label="Player on the block"
          className={`flex min-w-0 flex-col gap-5 rounded-[24px] p-4 md:gap-6 md:rounded-[28px] md:p-[26px] ${onBlock ? "bbv-livecard" : "bbv-card"}`}
        >
          {player ? (
            // Phones: small photo beside the name, stats and bid full width below.
            // Desktop: big photo on the left spanning both rows.
            <div className="grid grid-cols-[78px_minmax(0,1fr)] items-center gap-x-4 gap-y-4 md:grid-cols-[220px_minmax(0,1fr)] md:items-start md:gap-x-7 md:gap-y-3">
              <PlayerPhoto
                player={player}
                width={78}
                height={92}
                radius={16}
                className="md:!hidden"
              />
              <PlayerPhoto
                player={player}
                width={220}
                height={270}
                radius={22}
                className="!hidden md:row-span-2 md:!flex"
              />
              <div className="flex min-w-0 flex-col gap-1.5 md:gap-3">
                <div className="flex items-center gap-3">
                  {onBlock && <LivePill label={isPaused ? "PAUSED" : "LIVE"} />}
                  <span className="bbv-label !text-bb-gold">
                    {player.soldTo
                      ? "Sold"
                      : player.unsold
                        ? "Not sold"
                        : "On the block"}
                  </span>
                </div>
                <h1 className="text-[22px] font-extrabold leading-tight tracking-[-0.02em] md:text-[42px] md:tracking-[-0.03em]">
                  {player.player_name}
                </h1>
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[13px] text-bb-muted md:text-[15px]">
                  {group?.group_name && (
                    <span className="rounded-lg bg-bb-surf2 px-2.5 py-1 text-sm font-bold text-bb-txt">
                      {group.group_name}
                    </span>
                  )}
                  {facts}
                </div>
              </div>
              <div className="col-span-2 flex min-w-0 flex-col gap-4 md:col-span-1 md:col-start-2 md:gap-3">
                {statItems.length > 0 && (
                  <div className="grid grid-cols-4 border-y border-bb-line py-2.5 md:flex md:flex-wrap md:border-0 md:py-0">
                    {statItems.map(([k, v], i) => (
                      <StatBox
                        key={k}
                        value={v}
                        label={k}
                        last={i === statItems.length - 1}
                      />
                    ))}
                  </div>
                )}
                {onBlock ? (
                  <div
                    ref={setBidEl}
                    className="mt-1 flex flex-wrap items-end gap-x-8 gap-y-2"
                  >
                    <span className="flex flex-col">
                      <span className="bbv-label">Current bid</span>
                      <span className="bbv-num bbv-goldtxt text-[46px] leading-none tracking-[-0.04em] md:text-[76px]">
                        {rupees(liveBid)}
                      </span>
                    </span>
                    <span className="flex flex-col gap-0.5 pb-2 text-sm text-bb-muted">
                      <span>
                        Base {rupees(group?.base_price)}
                        {Number(group?.max_bid_cap) > 0
                          ? ` · Max ${rupees(group.max_bid_cap)}`
                          : ""}
                      </span>
                    </span>
                  </div>
                ) : player.soldTo ? (
                  <div className="mt-1 flex items-center gap-4">
                    <TeamBadge team={soldTeam} size={48} />
                    <span className="flex flex-col">
                      <span className="bbv-label">
                        Sold to {soldTeam?.team_name || "a team"} for
                      </span>
                      <span className="bbv-num bbv-goldtxt text-4xl leading-none tracking-tight md:text-5xl">
                        {rupees(player.soldPrice)}
                      </span>
                    </span>
                  </div>
                ) : (
                  <div className="mt-1 flex items-center gap-3 text-bb-muted">
                    <UnsoldTag /> No team bought this player.
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-2 py-12 text-center md:py-20">
              <h1 className="text-2xl font-extrabold md:text-3xl">
                {isComplete
                  ? "This auction is finished"
                  : "Waiting for the next player"}
              </h1>
              <p className="text-bb-muted">
                {isComplete
                  ? "See every team's final squad on the Teams tab."
                  : "The next player will show up here as soon as the auctioneer brings them up."}
              </p>
              {isComplete && (
                <Link
                  to={ROUTES.TEAM_DETAILS(auctionId)}
                  className="bbv-btn-gold mt-3 rounded-2xl px-6 py-3 no-underline"
                >
                  See final squads
                </Link>
              )}
            </div>
          )}

          {limits.length > 0 && (
            <div className="flex flex-col gap-3 border-t border-bb-line pt-5">
              <span className="bbv-label">Who can still bid</span>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:gap-2.5 xl:grid-cols-4">
                {limits.map((l) => {
                  const active = isActiveBidLimitStatus(l.status);
                  return (
                    <span
                      key={l.teamId}
                      className={`flex items-center gap-2.5 rounded-[14px] bg-bb-surf2/70 px-3 py-2.5 ${active ? "" : "opacity-55"}`}
                    >
                      <TeamBadge
                        team={teamsById.get(String(l.teamId))}
                        size={32}
                      />
                      <span className="flex min-w-0 flex-col">
                        <span className="truncate text-sm font-bold">
                          {l.teamName}
                        </span>
                        <span className="truncate text-xs text-bb-muted md:text-[13px]">
                          {limitText(l)}
                        </span>
                      </span>
                    </span>
                  );
                })}
              </div>
            </div>
          )}
        </section>

        <div className="flex min-w-0 flex-col gap-4 md:gap-5">
          <section
            className="bbv-card rounded-[20px] px-4 py-4 md:rounded-[22px] md:px-[22px] md:py-5"
            aria-label="Just sold"
          >
            <CardHead
              title="Just sold"
              link="All sales"
              to={`${ROUTES.PLAYER_POOL(auctionId)}?status=sold`}
            />
            {sales.length === 0 && (
              <p className="py-3 text-sm text-bb-muted">
                No one has been sold yet.
              </p>
            )}
            {/* Scrolls inside the card so Purse left below never moves.
                Height follows the screen: about 4 rows on a laptop, 5 on a 1080p screen. */}
            <div
              className="bbv-scroll bbv-cap-sold md:-mr-3 md:pr-3"
              tabIndex={sales.length > 4 ? 0 : undefined}
              aria-label={
                sales.length > 4 ? "Recent sales, scroll for more" : undefined
              }
            >
              {sales.map((p, i) => {
                const t = teamsById.get(String(p.soldTo));
                const g = groupsById.get(String(p.group_id));
                return (
                  <div
                    key={p.id}
                    className={`flex items-center gap-3 py-[11px] ${i ? "border-t border-bb-line" : ""} ${i >= 5 ? "max-md:hidden" : ""}`}
                  >
                    <TeamBadge team={t} size={34} />
                    <span className="flex min-w-0 flex-grow flex-col">
                      <span className="truncate text-sm font-bold">
                        {p.player_name}
                      </span>
                      <span className="truncate text-xs text-bb-muted">
                        {g?.group_name ? `${g.group_name} · ` : ""}to{" "}
                        {t?.team_name || "a team"}
                      </span>
                    </span>
                    <span className="flex flex-col items-end">
                      <span className="bbv-num text-[15px]">
                        {rupees(p.soldPrice)}
                      </span>
                      {p.soldAt && (
                        <span className="text-[11px] text-bb-faint">
                          {timeAgo(p.soldAt, now)}
                        </span>
                      )}
                    </span>
                  </div>
                );
              })}
            </div>
          </section>

          <section
            className="bbv-card rounded-[20px] px-4 py-4 md:rounded-[22px] md:px-[22px] md:py-5"
            aria-label="Purse left"
          >
            <CardHead
              title="Purse left"
              link="Team details"
              to={ROUTES.TEAM_DETAILS(auctionId)}
            />
            {/* Scrolls inside the card too, so a long team list never pushes the page down. */}
            <div
              className="bbv-scroll bbv-cap-purse md:-mr-3 md:pr-3"
              tabIndex={purses.length > 6 ? 0 : undefined}
              aria-label={
                purses.length > 6
                  ? "Purse left, scroll for more teams"
                  : undefined
              }
            >
              {purses.map((t, i) => {
                const total = Number(t.budget_total) || 0;
                const left = Number(t.budget_remaining) || 0;
                const pct =
                  total > 0
                    ? Math.max(0, Math.min(100, (left / total) * 100))
                    : 0;
                const count = Array.isArray(t.squad)
                  ? t.squad.length
                  : Object.keys(t.squad || {}).length;
                return (
                  <div
                    key={t.id}
                    className={`grid grid-cols-[minmax(0,1fr)_44px_78px_30px] items-center gap-2 py-2 md:grid-cols-[minmax(0,130px)_minmax(0,1fr)_92px_38px] md:gap-3 md:py-[7px] ${i ? "border-t border-bb-line" : ""}`}
                  >
                    <span className="flex min-w-0 items-center gap-2 text-[13px] font-semibold">
                      <TeamBadge team={t} size={22} />
                      <span className="truncate">{t.team_name}</span>
                    </span>
                    <span
                      className="flex h-1 rounded-full bg-bb-surf2"
                      aria-hidden="true"
                    >
                      <span
                        className="rounded-full bg-bb-txt/50"
                        style={{ width: `${pct}%` }}
                      />
                    </span>
                    <span className="bbv-num text-right text-[13px]">
                      {rupees(left)}
                    </span>
                    <span className="text-right text-xs text-bb-muted">
                      {count}/{squadSize}
                    </span>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      </div>
    </ViewerShell>
  );
};

export default AuctionDashboard;
