import {
  getImagePath,
  getPlayerPhotoPosition,
} from "../../utils/dataTransformUtils";
import { LiveImage } from "../LiveImage";

/** Green-dot LIVE pill. The only place green is used on viewer pages. */
export const LivePill = ({ label = "LIVE", className = "" }) => (
  <span
    className={`inline-flex items-center gap-1.5 rounded-full bg-bb-surf2 px-2.5 py-1 text-[11px] font-bold tracking-[0.1em] text-bb-txt ${className}`}
  >
    <span className="h-1.5 w-1.5 rounded-full bg-bb-live shadow-[0_0_0_3px_rgba(61,220,132,0.2)]" />
    {label}
  </span>
);

/** Small red UNSOLD tag. */
export const UnsoldTag = () => (
  <span className="rounded-md border border-bb-unsold/40 px-1.5 py-0.5 text-[10px] font-bold tracking-[0.08em] text-bb-unsold">
    UNSOLD
  </span>
);

const initials = (name = "") =>
  name
    .replace(/[^A-Za-z0-9 ]/g, " ")
    .split(" ")
    .filter(Boolean)
    .slice(-1)[0]
    ?.slice(0, 2)
    .toUpperCase() || "?";

/** Team logo in a neutral frame; falls back to two letters. No team colours. */
export const TeamBadge = ({ team, size = 36, className = "" }) => {
  const logo = team?.team_logo
    ? getImagePath("team-logo", team.team_logo)
    : null;
  return (
    <span
      className={`inline-flex flex-shrink-0 items-center justify-center overflow-hidden rounded-[10px] border border-bb-line bg-bb-surf2 text-bb-muted ${className}`}
      style={{
        width: size,
        height: size,
        fontSize: Math.max(9, Math.round(size / 3.4)),
      }}
      aria-hidden="true"
    >
      {logo ? (
        // Keyed by src (LiveImage): never shows the previous team's logo
        <LiveImage
          src={logo}
          alt=""
          className="h-full w-full object-contain p-1"
        />
      ) : (
        <span className="bbv-num font-medium">{initials(team?.team_name)}</span>
      )}
    </span>
  );
};

/** Player photo with a neutral silhouette when there is no photo. */
export const PlayerPhoto = ({
  player,
  width = 60,
  height = 70,
  radius = 14,
  className = "",
}) => {
  const src = player
    ? getImagePath("player-photo", player.photo_url, player.player_name)
    : null;
  return (
    <span
      className={`relative flex flex-shrink-0 items-end justify-center overflow-hidden bg-gradient-to-b from-[#1E2533] to-[#121722] ${className}`}
      style={{ width, height, borderRadius: radius }}
    >
      <svg
        width={width * 0.8}
        height={height * 0.85}
        viewBox="0 0 40 44"
        fill="#2A3343"
        aria-hidden="true"
      >
        <circle cx="20" cy="14" r="9" />
        <path d="M2 44c0-11 8-18 18-18s18 7 18 18z" />
      </svg>
      {/* LiveImage is keyed by src: the silhouette shows until the new
          photo has loaded, never the previous player's photo */}
      <LiveImage
        src={src}
        alt={player?.player_name || ""}
        style={{ objectPosition: getPlayerPhotoPosition(src) }}
        className="absolute inset-0 h-full w-full object-cover"
      />
    </span>
  );
};

export const rupees = (n) => `₹${Number(n || 0).toLocaleString("en-IN")}`;

/** Short money: ₹1.6L, ₹45K, ₹900 */
export const rupeesShort = (n) => {
  const v = Number(n || 0);
  if (v >= 100000) return `₹${(v / 100000).toFixed(v % 100000 === 0 ? 0 : 1)}L`;
  if (v >= 1000) return `₹${(v / 1000).toFixed(v % 1000 === 0 ? 0 : 1)}K`;
  return `₹${v}`;
};
