import { Link, NavLink } from "react-router-dom";
import {
  IoFlashOutline,
  IoPeopleOutline,
  IoShieldOutline,
  IoLockClosedOutline,
} from "react-icons/io5";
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
  return teamId
    ? ROUTES.TEAM_OWNER(auctionId, teamId)
    : ROUTES.TEAM_PICKER(auctionId);
};

const TABS = [
  {
    key: "live",
    label: "Live",
    Icon: IoFlashOutline,
    to: (id) => ROUTES.AUCTION_DASHBOARD(id),
    end: true,
  },
  {
    key: "players",
    label: "Players",
    Icon: IoPeopleOutline,
    to: (id) => ROUTES.PLAYER_POOL(id),
  },
  {
    key: "teams",
    label: "Teams",
    Icon: IoShieldOutline,
    to: (id) => ROUTES.TEAM_DETAILS(id),
  },
  {
    key: "myteam",
    label: "My team",
    Icon: IoLockClosedOutline,
    to: (id) => myTeamPath(id),
  },
];

/** Thin strip under the top bar showing the live player and bid. */
export const LiveStrip = ({ auctionId }) => {
  const { player, group, bid, isPaused, isLive } = useLiveSnapshot(auctionId);
  if (!isLive || !player || player.soldTo || player.unsold) return null;
  return (
    <div className="border-b border-bb-line bg-[radial-gradient(40%_160%_at_100%_50%,rgba(242,182,48,0.10),rgba(242,182,48,0)_70%)]">
      <Link
        to={ROUTES.AUCTION_DASHBOARD(auctionId)}
        className="mx-auto flex h-14 max-w-[1280px] items-center gap-3 px-4 text-bb-txt no-underline md:px-8"
        aria-label={`Live now: ${player.player_name}, bid ${rupees(bid)}. Open Live`}
      >
        <LivePill
          label={isPaused ? "PAUSED" : "LIVE"}
          className="hidden sm:inline-flex"
        />
        <PlayerPhoto player={player} width={34} height={34} radius={10} />
        <span className="flex min-w-0 flex-col">
          <span className="bbv-label !text-bb-gold">
            {isPaused ? "Paused" : "On the block"}
          </span>
          <span className="truncate text-sm font-bold">
            {player.player_name}
            {group?.group_name ? (
              <span className="font-medium text-bb-muted">
                {" "}
                · {group.group_name}
              </span>
            ) : null}
          </span>
        </span>
        <span className="flex-grow" />
        <span className="bbv-num bbv-goldtxt text-[19px] tracking-tight md:text-[22px]">
          {rupees(bid)}
        </span>
      </Link>
    </div>
  );
};

/**
 * Shared frame for the viewer pages: logo, auction name, the four tabs
 * and the live strip. `showStrip` is off on the Live tab.
 */
export const ViewerShell = ({
  auctionId,
  active,
  children,
  showStrip = true,
  // Phones: the page is exactly one screen tall and the page's own list
  // scrolls inside it, so headings and filters stay in view
  fitPhone = false,
  // Desktop: same idea, when the window is tall enough (see .bbv-fitdesk)
  fitDesktop = false,
}) => {
  const { data: name } = useRealtimeData(
    auctionId ? `auctions/${auctionId}/name` : null,
  );
  return (
    <div
      className={`bbv flex flex-col ${fitPhone ? "max-md:h-[100dvh] max-md:min-h-0 max-md:overflow-hidden" : ""} ${fitDesktop ? "bbv-fitdesk" : ""}`}
    >
      <header className="sticky top-0 z-30 border-b border-bb-line bg-[#080b14]/95 pt-[env(safe-area-inset-top)] backdrop-blur md:static md:bg-transparent md:pt-0 md:backdrop-blur-0">
        <div className="mx-auto flex h-14 max-w-[1280px] items-center gap-3 px-4 md:h-16 md:gap-5 md:px-8">
          <Link
            to={ROUTES.HOME}
            aria-label="BidBlitz home"
            className="flex-shrink-0 no-underline"
          >
            <BrandLogo size="sm" showWordmark={false} className="md:hidden" />
            <BrandLogo size="sm" className="hidden md:inline-flex" />
          </Link>
          <span className="h-6 w-px bg-bb-line" aria-hidden="true" />
          <span className="flex min-w-0 flex-grow flex-col md:flex-grow-0">
            <span className="text-[10px] font-bold tracking-[0.1em] text-bb-faint">
              AUCTION
            </span>
            <span className="truncate text-[13px] font-semibold md:max-w-[260px] md:text-sm">
              {name || "…"}
            </span>
          </span>
          <nav
            aria-label="Auction sections"
            className="ml-6 hidden flex-grow gap-7 md:flex"
          >
            {TABS.map(({ key, label, Icon, to, end }) => {
              const on = key === active;
              return (
                <NavLink
                  key={key}
                  to={to(auctionId)}
                  end={end}
                  aria-current={on ? "page" : undefined}
                  className={`relative flex h-16 items-center gap-2 text-[15px] no-underline transition-colors ${
                    on
                      ? "font-bold text-bb-txt"
                      : "font-medium text-bb-muted hover:text-bb-txt"
                  }`}
                >
                  <Icon
                    size={18}
                    className={on ? "text-bb-gold" : ""}
                    aria-hidden="true"
                  />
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
      {showStrip && (
        // Pinned under the header on phones so the bid is always in view
        <div className="sticky top-[calc(3.5rem+env(safe-area-inset-top))] z-20 bg-[#080b14]/95 backdrop-blur md:static md:bg-transparent md:backdrop-blur-0">
          <LiveStrip auctionId={auctionId} />
        </div>
      )}
      <main
        className={`mx-auto w-full min-w-0 max-w-[1280px] flex-grow px-3 pb-6 pt-4 md:px-8 md:py-8 ${fitPhone ? "max-md:flex max-md:min-h-0 max-md:flex-col max-md:pb-3" : ""}`}
      >
        {children}
      </main>
      <footer className="hidden h-12 items-center justify-center border-t border-bb-line text-[13px] text-bb-faint md:flex">
        Built by{" "}
        <span className="mx-1 font-bold text-bb-gold">Jash &amp; Tej</span>
      </footer>
      {/* Phones: the four tabs sit at the bottom, within thumb reach */}
      <nav
        aria-label="Auction sections"
        className="sticky bottom-0 z-30 grid h-[calc(68px+env(safe-area-inset-bottom))] grid-cols-4 border-t border-bb-line bg-[#080b14]/[0.97] pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
      >
        {TABS.map(({ key, label, Icon, to, end }) => {
          const on = key === active;
          return (
            <NavLink
              key={key}
              to={to(auctionId)}
              end={end}
              aria-current={on ? "page" : undefined}
              className={`relative flex flex-col items-center justify-center gap-1 text-[11px] no-underline ${
                on ? "font-bold text-bb-gold" : "font-medium text-bb-faint"
              }`}
            >
              {on && (
                <span
                  className="absolute top-0 h-0.5 w-7 rounded bg-bb-gold shadow-[0_0_12px_#F2B630]"
                  aria-hidden="true"
                />
              )}
              <Icon size={22} aria-hidden="true" />
              {label}
            </NavLink>
          );
        })}
      </nav>
    </div>
  );
};

export default ViewerShell;
