import { useEffect, useRef, useState } from "react";
import { getImagePath } from "../utils/dataTransformUtils";
import {
  BID_LIMIT_STATUS,
  isActiveBidLimitStatus,
  sortBidLimitsForDisplay,
  findNewlyOutTeams,
} from "../utils/bidLimits";

const CALLOUT_MS = 2500;
const rupees = (n) => `₹${Number(n).toLocaleString()}`;

const labelFor = ({ status, maxBid }) => {
  switch (status) {
    case BID_LIMIT_STATUS.LAST:
      return `Last bid ${rupees(maxBid)}`;
    case BID_LIMIT_STATUS.LIMIT:
      return `At max ${rupees(maxBid)}`;
    case BID_LIMIT_STATUS.OUT:
      return maxBid === null ? "Out" : `Out · max ${rupees(maxBid)}`;
    case BID_LIMIT_STATUS.SQUAD_FULL:
      return "Squad full";
    case BID_LIMIT_STATUS.GROUP_FULL:
      return "Group full";
    default:
      return `Max ${rupees(maxBid)}`;
  }
};

const STYLES = {
  [BID_LIMIT_STATUS.IN]: {
    tile: "opacity-100",
    logo: "ring-2 ring-white/30",
    label: "text-white/80",
  },
  [BID_LIMIT_STATUS.LAST]: {
    tile: "opacity-100",
    logo: "ring-4 ring-amber-400",
    label: "text-amber-300 font-bold",
  },
  [BID_LIMIT_STATUS.LIMIT]: {
    tile: "opacity-100",
    logo: "ring-4 ring-amber-500 animate-pulse",
    label: "text-amber-400 font-bold",
  },
  [BID_LIMIT_STATUS.OUT]: {
    tile: "opacity-40 grayscale",
    logo: "ring-1 ring-white/10",
    label: "text-white/60 line-through decoration-white/40",
  },
  [BID_LIMIT_STATUS.SQUAD_FULL]: {
    tile: "opacity-30 grayscale",
    logo: "ring-1 ring-white/10",
    label: "text-white/50",
  },
  [BID_LIMIT_STATUS.GROUP_FULL]: {
    tile: "opacity-30 grayscale",
    logo: "ring-1 ring-white/10",
    label: "text-white/50",
  },
};

const TeamLogo = ({ team, className }) => (
  <div
    className={`bid-limits-logo relative w-10 h-10 xl:w-12 xl:h-12 rounded-lg bg-white flex items-center justify-center overflow-hidden ${className}`}
  >
    <span className="text-lg font-bold text-primary/60">
      {team.teamName?.charAt(0)}
    </span>
    {team.teamLogo && (
      <img
        src={getImagePath("team-logo", team.teamLogo)}
        alt=""
        className="absolute inset-0 w-full h-full object-contain p-0.5 bg-white"
        onError={(e) => {
          e.target.style.display = "none";
        }}
      />
    )}
  </div>
);

/**
 * Projector strip: which teams can still bid on the player on screen, and
 * how far each one can go. Fixed to the bottom of the screen so it never
 * moves the rest of the projector layout.
 */
export const BidLimitsStrip = ({ limits, playerId, bid }) => {
  const [callout, setCallout] = useState(null);
  const prevRef = useRef(null);
  const timerRef = useRef(null);

  // "Spurs can't go beyond ₹450" when a team drops out as the bid goes up
  useEffect(() => {
    const next = { playerId, bid, limits };
    const newlyOut = findNewlyOutTeams(prevRef.current, next);
    prevRef.current = next;

    if (newlyOut.length > 0) {
      // Quick raises: add to the callout still showing instead of replacing it
      setCallout((prev) => {
        const kept =
          prev && prev.playerId === playerId
            ? prev.teams.filter(
                (t) => !newlyOut.some((n) => String(n.teamId) === String(t.teamId)),
              )
            : [];
        return { playerId, key: `${playerId}-${bid}`, teams: [...kept, ...newlyOut] };
      });
      clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => setCallout(null), CALLOUT_MS);
    }
  }, [playerId, bid, limits]);

  // A new player clears any callout left from the last one
  useEffect(() => {
    setCallout(null);
  }, [playerId]);

  useEffect(() => () => clearTimeout(timerRef.current), []);

  const ordered = sortBidLimitsForDisplay(limits);
  const activeCount = limits.filter((l) =>
    isActiveBidLimitStatus(l.status),
  ).length;

  return (
    <div
      className="bid-limits-strip fixed bottom-0 left-0 right-0 z-20 pointer-events-none"
      data-testid="bid-limits-strip"
    >
      {callout && (
        <div
          key={callout.key}
          role="status"
          className="flex justify-center mb-3 px-6 animate-fade-in-up"
        >
          <div className="bg-red-600/95 text-white rounded-full shadow-2xl px-6 py-2.5 text-xl xl:text-2xl font-bold flex flex-wrap justify-center gap-x-6 gap-y-1 border-2 border-red-300/60">
            {callout.teams.map((t) => (
              <span key={t.teamId}>
                {t.teamName} can&apos;t go beyond {rupees(t.maxBid)}
              </span>
            ))}
          </div>
        </div>
      )}

      <div className="bid-limits-bar bg-gradient-to-r from-[#0a1628]/95 to-primary/95 backdrop-blur-md border-t-2 border-secondary/60 px-4 xl:px-6 py-2.5 flex items-center gap-4">
        <div className="flex-shrink-0 text-center pr-4 border-r border-white/15">
          <p className="text-white/60 text-[11px] xl:text-xs uppercase tracking-widest">
            In the race
          </p>
          <p className="text-2xl xl:text-3xl font-bold text-secondary leading-tight">
            {activeCount}
            <span className="text-white/50 text-lg xl:text-xl">
              {" "}
              / {limits.length}
            </span>
          </p>
        </div>

        <ul className="flex-1 min-w-0 flex items-start gap-2">
          {ordered.map((team) => {
            const style = STYLES[team.status] || STYLES[BID_LIMIT_STATUS.IN];
            return (
              <li
                key={team.teamId}
                data-status={team.status}
                className={`flex-1 min-w-0 flex flex-col items-center transition-all duration-500 ${style.tile}`}
              >
                <TeamLogo team={team} className={style.logo} />
                <p className="mt-1 w-full text-center text-white text-xs xl:text-sm font-semibold truncate">
                  {team.teamName}
                </p>
                <p
                  className={`w-full text-center text-[11px] xl:text-xs truncate ${style.label}`}
                >
                  {labelFor(team)}
                </p>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
};

export default BidLimitsStrip;
