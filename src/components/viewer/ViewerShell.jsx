import { Link, NavLink } from "react-router-dom";
import { IoFlashOutline, IoPeopleOutline, IoShieldOutline, IoLockClosedOutline } from "react-icons/io5";
import { BrandLogo } from "../BrandLogo";
import { ROUTES } from "../../constants/routes";
import { useRealtimeData } from "../../hooks/useRealtimeData";
import { useLiveSnapshot } from "./useLiveSnapshot";
import { LivePill, PlayerPhoto, rupees } from "./ViewerBits";

export const lastTeamKey = (auctionId) => `bb_last_team_${auctionId}`;

export const myTeamPath = (auctionId) => {
  let teamId = null;
  try {
    teamId = localStorage.getItem(lastTeamKey(auctionId));
  } catch {
    teamId = null;
  }
  return teamId ? ROUTES.TEAM_OWNER(auctionId, teamId) : ROUTES.TEAM_PICKER(auctionId);
};

const TABS = [
  { key: "live", label: "Live", Icon: IoFlashOutline, to: (id) => ROUTES.AUCTION_DASHBOARD(id), end: true },
  { key: "players", label: "Players", Icon: IoPeopleOutline, to: (id) => ROUTES.PLAYER_POOL(id) },
  { key: "teams", label: "Teams", Icon: IoShieldOutline, to: (id) => ROUTES.TEAM_DETAILS(id) },
  { key: "myteam", label: "My team", Icon: IoLockClosedOutline, to: (id) => myTeamPath(id) },
];

/** Thin strip under the top bar showing the live player and bid. */
export const LiveStrip = ({ auctionId }) => {
  const { player, group, bid, isPaused, isLive } = useLiveSnapshot(auctionId);
  if (!isLive || !player || player.soldTo || player.unsold) return null;
  return (
    <div className="border-b border-bb-line bg-[radial-gradient(40%_160%_at_100%_50%,rgba(242,182,48,0.10),rgba(242,182,48,0)_70%)]">
      <Link
        to={ROUTES.AUCTION_DASHBOARD(auctionId)}
        className="mx-auto flex h-14 max-w-[1280px] items-center gap-3 px-8 text-bb-txt no-underline"
        aria-label={`Live now: ${player.player_name}, bid ${rupees(bid)}. Open Live`}
      >
        <LivePill label={isPaused ? "PAUSED" : "LIVE"} />
        <PlayerPhoto player={player} width={34} height={34} radius={10} />
        <span className="flex min-w-0 flex-col">
          <span className="bbv-label !text-bb-gold">On the block</span>
          <span className="truncate text-sm font-bold">
            {player.player_name}
            {group?.group_name ? <span className="font-medium text-bb-muted"> · {group.group_name}</span> : null}
          </span>
        </span>
        <span className="flex-grow" />
        <span className="bbv-num bbv-goldtxt text-[22px] tracking-tight">{rupees(bid)}</span>
      </Link>
    </div>
  );
};

/**
 * Shared frame for the viewer pages: logo, auction name, the four tabs
 * and the live strip. `showStrip` is off on the Live tab.
 */
export const ViewerShell = ({ auctionId, active, children, showStrip = true }) => {
  const { data: name } = useRealtimeData(auctionId ? `auctions/${auctionId}/name` : null);
  return (
    <div className="bbv flex flex-col">
      <header className="border-b border-bb-line">
        <div className="mx-auto flex h-16 max-w-[1280px] flex-wrap items-center gap-5 px-8">
          <Link to={ROUTES.HOME} aria-label="BidBlitz home" className="no-underline">
            <BrandLogo size="sm" />
          </Link>
          <span className="h-6 w-px bg-bb-line" aria-hidden="true" />
          <span className="flex min-w-0 flex-col">
            <span className="text-[10px] font-bold tracking-[0.1em] text-bb-faint">AUCTION</span>
            <span className="max-w-[260px] truncate text-sm font-semibold">{name || "…"}</span>
          </span>
          <nav aria-label="Auction sections" className="ml-6 flex flex-grow gap-7">
            {TABS.map(({ key, label, Icon, to, end }) => {
              const on = key === active;
              return (
                <NavLink
                  key={key}
                  to={to(auctionId)}
                  end={end}
                  aria-current={on ? "page" : undefined}
                  className={`relative flex h-16 items-center gap-2 text-[15px] no-underline transition-colors ${
                    on ? "font-bold text-bb-txt" : "font-medium text-bb-muted hover:text-bb-txt"
                  }`}
                >
                  <Icon size={18} className={on ? "text-bb-gold" : ""} aria-hidden="true" />
                  {label}
                  {on && (
                    <span className="absolute inset-x-0 -bottom-px h-0.5 rounded bg-bb-gold shadow-[0_0_12px_#F2B630]" />
                  )}
                </NavLink>
              );
            })}
          </nav>
        </div>
      </header>
      {showStrip && <LiveStrip auctionId={auctionId} />}
      <main className="mx-auto w-full max-w-[1280px] flex-grow px-8 py-8">{children}</main>
      <footer className="flex h-12 items-center justify-center border-t border-bb-line text-[13px] text-bb-faint">
        Built by <span className="mx-1 font-bold text-bb-gold">Jash &amp; Tej</span>
      </footer>
    </div>
  );
};

export default ViewerShell;
