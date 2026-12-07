import { useEffect, useRef, useState } from "react";
import { getImagePath } from "../utils/dataTransformUtils";
import {
  BID_LIMIT_STATUS,
  isActiveBidLimitStatus,
  findNewlyOutTeams,
} from "../utils/bidLimits";

// Built for a big LED wall seen from far away: team logos and colour carry
// the status, sizes follow the screen (vmin), and text only appears where it
// can be large. The drop-out banner is the one place with words and amounts.

const BANNER_MS = 3000;
const rupees = (n) => `₹${Number(n).toLocaleString()}`;

const S = BID_LIMIT_STATUS;

// Short word under the logo; nothing for teams still comfortably in
const TAG = {
  [S.LAST]: "Last bid",
  [S.LIMIT]: "At max",
  [S.OUT]: "Out",
  [S.SQUAD_FULL]: "Full",
  [S.GROUP_FULL]: "Full",
};

const TILE_CLASS = {
  [S.IN]: "bid-tile-in",
  [S.LAST]: "bid-tile-last",
  [S.LIMIT]: "bid-tile-limit",
  [S.OUT]: "bid-tile-out",
  [S.SQUAD_FULL]: "bid-tile-full",
  [S.GROUP_FULL]: "bid-tile-full",
};

const counterLabel = (active, total) => {
  if (active === 1) return "Last team";
  if (active === 2 && total > 2) return "Head to head";
  return "Teams left";
};

const Logo = ({ team, className = "" }) => (
  <div className={`bid-logo ${className}`}>
    <span className="bid-logo-initial" aria-hidden="true">
      {team.teamName?.charAt(0)}
    </span>
    {team.teamLogo && (
      <img
        src={getImagePath("team-logo", team.teamLogo)}
        alt=""
        onError={(e) => {
          e.target.style.display = "none";
        }}
      />
    )}
  </div>
);

const OutBanner = ({ banner }) => {
  const { teams } = banner;
  const single = teams.length === 1;
  return (
    <div
      key={banner.key}
      role="status"
      className={`bid-out-banner animate-fade-in-up ${single ? "is-single" : "is-many"}`}
    >
      {single ? (
        <div className="bid-out-single">
          <Logo team={teams[0]} className="bid-out-logo" />
          <div className="min-w-0">
            <p className="bid-out-name">{teams[0].teamName}</p>
            <p className="bid-out-detail">
              <span className="bid-out-word">Out</span>
              {" · max "}
              {rupees(teams[0].maxBid)}
            </p>
          </div>
        </div>
      ) : (
        <>
          <p className="bid-out-heading">{teams.length} teams out</p>
          <ul className="bid-out-grid">
            {teams.map((t) => (
              <li key={t.teamId} className="bid-out-item">
                <Logo team={t} className="bid-out-logo-sm" />
                <p className="bid-out-item-name">{t.teamName}</p>
                <p className="bid-out-item-max">max {rupees(t.maxBid)}</p>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
};

/**
 * Projector "who can still bid" bar for the player on screen.
 * - A fixed row of every team's logo along the bottom (teams keep their
 *   place, so fans can find their team): full colour = in, amber ring =
 *   last bid, flashing ring = at their max, grey with a red cross = out.
 * - A big counter of teams still in.
 * - A large banner when a team drops out as the bid goes up.
 */
export const BidLimitsStrip = ({ limits, playerId, bid }) => {
  const [banner, setBanner] = useState(null);
  const prevRef = useRef(null);
  const timerRef = useRef(null);

  // Banner when a team drops out as the bid goes up
  useEffect(() => {
    const next = { playerId, bid, limits };
    const newlyOut = findNewlyOutTeams(prevRef.current, next);
    prevRef.current = next;

    if (newlyOut.length > 0) {
      // Quick raises: add to the banner still showing instead of replacing it
      setBanner((prev) => {
        const kept =
          prev && prev.playerId === playerId
            ? prev.teams.filter(
                (t) =>
                  !newlyOut.some((n) => String(n.teamId) === String(t.teamId)),
              )
            : [];
        return {
          playerId,
          key: `${playerId}-${bid}`,
          teams: [...kept, ...newlyOut],
        };
      });
      clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => setBanner(null), BANNER_MS);
    }
  }, [playerId, bid, limits]);

  // A new player clears any banner left from the last one
  useEffect(() => {
    setBanner(null);
  }, [playerId]);

  useEffect(() => () => clearTimeout(timerRef.current), []);

  const activeCount = limits.filter((l) =>
    isActiveBidLimitStatus(l.status),
  ).length;

  return (
    <div
      className="bid-limits-strip fixed bottom-0 left-0 right-0 z-20 pointer-events-none"
      data-testid="bid-limits-strip"
    >
      {banner && <OutBanner banner={banner} />}

      <div className="bid-limits-bar">
        <div className="bid-counter" data-testid="bid-counter">
          <p className="bid-counter-number">{activeCount}</p>
          <p className="bid-counter-label">
            {counterLabel(activeCount, limits.length)}
          </p>
        </div>

        <ul
          className="bid-tiles"
          style={{
            gridTemplateColumns: `repeat(${limits.length}, minmax(0, 1fr))`,
          }}
        >
          {limits.map((team) => {
            const tag = TAG[team.status];
            return (
              <li
                key={team.teamId}
                data-status={team.status}
                aria-label={`${team.teamName}${tag ? ` – ${tag}` : ""}`}
                className={`bid-tile ${TILE_CLASS[team.status] || TILE_CLASS[S.IN]}`}
              >
                <div className="bid-tile-logo-wrap">
                  <Logo team={team} />
                  {team.status === S.OUT && (
                    <svg
                      className="bid-tile-cross"
                      viewBox="0 0 100 100"
                      aria-hidden="true"
                    >
                      <path d="M18 18 L82 82 M82 18 L18 82" />
                    </svg>
                  )}
                </div>
                <p className="bid-tile-tag">{tag || " "}</p>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
};

export default BidLimitsStrip;
