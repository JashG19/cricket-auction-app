import { useMemo } from "react";
import { Link } from "react-router-dom";
import {
  IoArrowForward,
  IoCalendarOutline,
  IoChevronForward,
  IoLockClosedOutline,
  IoTrophyOutline,
  IoSettingsOutline,
} from "react-icons/io5";
import { useAuth } from "../hooks/useAuth";
import { useRealtimeData } from "../hooks/useRealtimeData";
import { firebaseObjectToArray } from "../utils/dataTransformUtils";
import { ROUTES } from "../constants/routes";
import { BrandLogo } from "../components/BrandLogo";
import {
  LivePill,
  PlayerPhoto,
  rupees,
  rupeesShort,
} from "../components/viewer/ViewerBits";

const countOf = (obj) =>
  obj && typeof obj === "object" ? Object.keys(obj).length : 0;

const DAY = 24 * 60 * 60 * 1000;

const startOfDay = (d) => {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
};

/** Whole days from today until the auction date (0 = today), or null. */
export const daysUntil = (date, now = new Date()) => {
  if (!date) return null;
  const d = new Date(date);
  if (Number.isNaN(d.getTime())) return null;
  return Math.round((startOfDay(d) - startOfDay(now)) / DAY);
};

const formatDate = (date) => {
  if (!date) return null;
  const d = new Date(date);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleDateString("en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
  });
};

const isLiveAuction = (a) => Boolean(a.live_state) && !a.live_state.isComplete;
const isFinished = (a) => Boolean(a.live_state?.isComplete);

/**
 * Picks what the home page features:
 * a live auction first, then the next upcoming one, then the latest finished one.
 */
export const pickFeatured = (auctions, now = new Date()) => {
  const live = auctions.filter(isLiveAuction);
  if (live.length) return { kind: "live", auction: live[0] };
  const upcoming = auctions
    .filter((a) => !a.live_state)
    .sort((a, b) => {
      const da = daysUntil(a.date, now);
      const dbb = daysUntil(b.date, now);
      const ka = da == null || da < 0 ? Infinity : da;
      const kb = dbb == null || dbb < 0 ? Infinity : dbb;
      if (ka !== kb) return ka - kb;
      return new Date(b.createdAt || 0) - new Date(a.createdAt || 0);
    });
  if (upcoming.length) return { kind: "upcoming", auction: upcoming[0] };
  const done = auctions.filter(isFinished);
  if (done.length) return { kind: "finished", auction: done[0] };
  return { kind: "none", auction: null };
};

const Stat = ({ value, label }) => (
  <span className="flex flex-col gap-0.5">
    <span className="bbv-num text-xl">{value}</span>
    <span className="text-xs text-bb-muted">{label}</span>
  </span>
);

const GoldButton = ({ to, children }) => (
  <Link
    to={to}
    className="bbv-btn-gold flex min-h-[54px] items-center justify-center gap-2 rounded-2xl text-base no-underline transition hover:brightness-105"
  >
    {children} <IoArrowForward size={18} aria-hidden="true" />
  </Link>
);

const LiveCard = ({ auction }) => {
  const live = auction.live_state || {};
  const players = auction.players || {};
  const player =
    live.currentPlayerId != null && players[live.currentPlayerId]
      ? players[live.currentPlayerId]
      : null;
  const group = player ? auction.groups?.[player.group_id] : null;
  const bid = Number(live.bid ?? live.currentBid ?? 0);
  const list = Object.values(players);
  const sold = list.filter((p) => p.soldTo).length;
  const unsold = list.filter((p) => p.unsold && !p.soldTo).length;
  const spent = Object.values(auction.teams || {}).reduce(
    (s, t) =>
      s +
      Math.max(
        0,
        Number(t.budget_total || 0) - Number(t.budget_remaining || 0),
      ),
    0,
  );
  return (
    <>
      <div className="flex items-center justify-between">
        <LivePill label={live.isPaused ? "PAUSED" : "LIVE"} />
        <span className="text-[13px] text-bb-muted">
          {countOf(auction.teams)} teams · {list.length} players
        </span>
      </div>
      <h2 className="text-[26px] font-extrabold tracking-tight">
        {auction.name}
      </h2>
      <div className="flex items-center gap-3 rounded-[18px] border border-bb-line bg-[rgba(7,9,15,0.55)] p-3 sm:gap-4 sm:p-3.5">
        <PlayerPhoto player={player} width={52} height={62} radius={14} />
        <span className="flex min-w-0 flex-grow flex-col gap-0.5">
          <span className="bbv-label">On the block</span>
          <span className="truncate text-base font-bold sm:text-lg">
            {player ? player.player_name : "Next player coming up"}
          </span>
          {group?.group_name && (
            <span className="text-[13px] text-bb-muted">
              {group.group_name}
            </span>
          )}
        </span>
        {player && (
          <span className="bbv-num bbv-goldtxt flex-shrink-0 text-[26px] tracking-tight sm:text-4xl">
            {rupees(bid)}
          </span>
        )}
      </div>
      <div className="flex gap-6 sm:gap-8">
        <Stat value={sold} label="Sold" />
        <Stat
          value={Math.max(0, list.length - sold - unsold)}
          label="Still to go"
        />
        <Stat value={rupeesShort(spent)} label="Spent so far" />
      </div>
      <GoldButton to={ROUTES.AUCTION_DASHBOARD(auction.id)}>
        Watch live
      </GoldButton>
    </>
  );
};

const UpcomingCard = ({ auction }) => {
  const days = daysUntil(auction.date);
  const when = formatDate(auction.date);
  return (
    <>
      <div className="flex items-center justify-between">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-bb-surf2 px-2.5 py-1 text-[11px] font-bold tracking-[0.1em]">
          <IoCalendarOutline size={13} aria-hidden="true" /> NEXT AUCTION
        </span>
        <span className="text-[13px] text-bb-muted">
          {countOf(auction.teams)} teams · {countOf(auction.players)} players
        </span>
      </div>
      <h2 className="text-[26px] font-extrabold tracking-tight">
        {auction.name}
      </h2>
      <div className="flex items-center justify-between gap-4 rounded-[18px] border border-bb-line bg-[rgba(7,9,15,0.55)] px-[18px] py-4">
        <span className="flex flex-col gap-0.5">
          <span className="bbv-label">Starts</span>
          <span className="text-lg font-bold">
            {when || "Date to be announced"}
          </span>
        </span>
        {days != null && days >= 0 && (
          <span className="flex flex-col items-center gap-0.5">
            <span className="bbv-num bbv-goldtxt text-3xl tracking-tight">
              {days === 0 ? "Today" : days}
            </span>
            {days > 0 && (
              <span className="text-[11px] text-bb-muted">
                {days === 1 ? "day to go" : "days to go"}
              </span>
            )}
          </span>
        )}
      </div>
      <p className="text-sm leading-relaxed text-bb-muted">
        The player list and teams are already up. This card turns into the live
        bid as soon as the auction starts.
      </p>
      <GoldButton to={ROUTES.PLAYER_POOL(auction.id)}>
        See the players
      </GoldButton>
    </>
  );
};

const FinishedCard = ({ auction }) => {
  const list = Object.values(auction.players || {});
  const sold = list.filter((p) => p.soldTo).length;
  return (
    <>
      <div className="flex items-center justify-between">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-bb-surf2 px-2.5 py-1 text-[11px] font-bold tracking-[0.1em]">
          <IoTrophyOutline size={13} aria-hidden="true" /> LATEST RESULTS
        </span>
        <span className="text-[13px] text-bb-muted">
          {countOf(auction.teams)} teams
        </span>
      </div>
      <h2 className="text-[26px] font-extrabold tracking-tight">
        {auction.name}
      </h2>
      <p className="text-sm leading-relaxed text-bb-muted">
        This auction is finished. {sold} players were bought. See every
        team&apos;s final squad.
      </p>
      <GoldButton to={ROUTES.TEAM_DETAILS(auction.id)}>
        See final squads
      </GoldButton>
    </>
  );
};

const AuctionRow = ({ auction }) => {
  const finished = isFinished(auction);
  const live = isLiveAuction(auction);
  const when = formatDate(auction.date);
  const sub = live
    ? "Live now"
    : finished
      ? "Finished · see squads and results"
      : `Coming up${when ? ` · ${when}` : ""}`;
  return (
    <CardLink
      to={
        finished
          ? ROUTES.TEAM_DETAILS(auction.id)
          : ROUTES.AUCTION_DASHBOARD(auction.id)
      }
      icon={
        finished ? (
          <IoTrophyOutline size={20} />
        ) : (
          <IoCalendarOutline size={20} />
        )
      }
      title={auction.name}
      sub={sub}
    />
  );
};

/** One tappable row card: icon, title, line under it, chevron. */
const CardLink = ({ to, icon, title, sub }) => (
  <Link
    to={to}
    className="bbv-card flex min-h-[64px] w-full max-w-[520px] items-center gap-3 rounded-2xl px-3.5 py-3 text-bb-txt no-underline transition hover:border-white/15 sm:gap-3.5 sm:px-[18px]"
  >
    <span
      className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl bg-bb-surf2 text-bb-muted"
      aria-hidden="true"
    >
      {icon}
    </span>
    <span className="flex min-w-0 flex-grow flex-col gap-0.5">
      <span className="line-clamp-2 text-[15px] font-bold leading-snug">{title}</span>
      <span className="truncate text-[13px] text-bb-muted">{sub}</span>
    </span>
    <IoChevronForward size={18} className="text-bb-faint" aria-hidden="true" />
  </Link>
);

export const Home = () => {
  const { isAdmin, loading: authLoading } = useAuth();
  const { data: auctionsData, loading } = useRealtimeData("auctions");

  const auctions = useMemo(
    () =>
      firebaseObjectToArray(auctionsData)
        .filter((a) => !a.hidden_from_live)
        .sort(
          (a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0),
        ),
    [auctionsData],
  );

  const featured = useMemo(() => pickFeatured(auctions), [auctions]);
  const others = auctions
    .filter((a) => a.id !== featured.auction?.id)
    .slice(0, 3);
  const fa = featured.auction;
  const finished = featured.kind === "finished";

  return (
    <div className="bbv flex flex-col">
      <main className="mx-auto flex w-full max-w-[1280px] flex-grow flex-col justify-between gap-8 px-4 pb-8 pt-[calc(2rem+env(safe-area-inset-top))] sm:gap-10 sm:px-8 sm:pb-10 sm:pt-12">
        {/* Phones: hero, auction card, then the links. Desktop: hero and links
            on the left, the auction card on the right. */}
        <div className="grid flex-grow grid-cols-1 content-center gap-6 sm:gap-9 lg:grid-cols-[minmax(0,1fr)_minmax(0,560px)] lg:gap-x-14">
          <div className="flex min-w-0 flex-col gap-6 sm:gap-9 lg:self-end">
            <Link
              to={ROUTES.HOME}
              aria-label="BidBlitz home"
              className="self-start no-underline"
            >
              <BrandLogo size="hero" />
            </Link>
            <div className="flex flex-col gap-3.5">
              <h1 className="bbv-num text-[34px] leading-[1.08] tracking-[-0.04em] sm:text-5xl">
                Every bid, live.
              </h1>
              <p className="max-w-[460px] text-[15px] leading-relaxed text-bb-muted sm:text-[17px]">
                Follow the auction as it happens: the player on the block, the
                bid, who bought whom and every team&apos;s purse.
              </p>
            </div>
          </div>

          <section
            aria-label={fa ? fa.name : "No auctions yet"}
            className={`flex min-w-0 flex-col gap-4 self-center rounded-[24px] lg:col-start-2 lg:row-span-2 lg:row-start-1 p-4 sm:gap-[18px] sm:rounded-[28px] sm:p-[26px] ${
              featured.kind === "none" ? "bbv-card" : "bbv-livecard"
            }`}
          >
            {loading ? (
              <p className="py-16 text-center text-bb-muted">
                Loading auctions…
              </p>
            ) : featured.kind === "live" ? (
              <LiveCard auction={fa} />
            ) : featured.kind === "upcoming" ? (
              <UpcomingCard auction={fa} />
            ) : finished ? (
              <FinishedCard auction={fa} />
            ) : (
              <div className="flex flex-col gap-2 py-10 text-center">
                <h2 className="text-2xl font-extrabold">No auctions yet</h2>
                <p className="text-sm text-bb-muted">
                  When an auction is set up, it will show here.
                </p>
              </div>
            )}
          </section>

          <div className="flex min-w-0 flex-col gap-6 lg:col-start-1 lg:row-start-2 lg:self-start">
            {fa && !finished && (
              <CardLink
                to={ROUTES.TEAM_PICKER(fa.id)}
                icon={<IoLockClosedOutline size={20} />}
                title={`Team owner for ${fa.name || "this auction"}?`}
                sub="Open your team with your PIN"
              />
            )}
            {!loading && (
              <div className="flex flex-col gap-2.5">
                <span className="bbv-label">More auctions</span>
                {others.length > 0 ? (
                  others.map((a) => <AuctionRow key={a.id} auction={a} />)
                ) : (
                  <p className="text-sm text-bb-faint">
                    No other auctions right now.
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      </main>
      <footer className="flex h-[calc(3rem+env(safe-area-inset-bottom))] flex-shrink-0 pb-[env(safe-area-inset-bottom)] items-center justify-center gap-4 border-t border-bb-line text-[13px] text-bb-faint">
        <span>
          Built by{" "}
          <span className="mx-1 font-bold text-bb-gold">Jash &amp; Tej</span>
        </span>
        {!authLoading && (
          <Link
            to={isAdmin ? ROUTES.ADMIN_SETUP : ROUTES.LOGIN}
            className="inline-flex items-center gap-1 text-bb-faint no-underline hover:text-bb-txt"
          >
            <IoSettingsOutline size={13} aria-hidden="true" />
            {isAdmin ? "Admin panel" : "Admin login"}
          </Link>
        )}
      </footer>
    </div>
  );
};

export default Home;
