import { useMemo } from "react";
import { Link, useParams } from "react-router-dom";
import { IoChevronForward, IoLockClosedOutline } from "react-icons/io5";
import { useRealtimeData } from "../../hooks/useRealtimeData";
import { firebaseObjectToArray } from "../../utils/dataTransformUtils";
import { ROUTES } from "../../constants/routes";
import { ViewerShell } from "../../components/viewer/ViewerShell";
import { TeamBadge } from "../../components/viewer/ViewerBits";

/** My team tab before a team is chosen: pick your team, then enter its PIN. */
export const TeamPicker = () => {
  const { auctionId } = useParams();
  const { data: teamsData, loading } = useRealtimeData(`auctions/${auctionId}/teams`);
  const teams = useMemo(
    () =>
      firebaseObjectToArray(teamsData).sort((a, b) =>
        String(a.team_name || "").localeCompare(String(b.team_name || "")),
      ),
    [teamsData],
  );

  return (
    <ViewerShell auctionId={auctionId} active="myteam">
      <div className="mx-auto flex max-w-[640px] flex-col gap-6">
        <div className="flex flex-col gap-2">
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-bb-surf2 text-bb-gold">
            <IoLockClosedOutline size={22} aria-hidden="true" />
          </span>
          <h1 className="text-3xl font-extrabold tracking-tight">Which team is yours?</h1>
          <p className="text-bb-muted">
            Team owners can see their squad, purse and how much they can still bid. Pick your team,
            then enter the PIN the organiser gave you.
          </p>
        </div>
        <div className="bbv-card overflow-hidden rounded-[22px]">
          {loading && <p className="p-6 text-bb-muted">Loading teams…</p>}
          {!loading && teams.length === 0 && <p className="p-6 text-bb-muted">No teams yet.</p>}
          {teams.map((t, i) => (
            <Link
              key={t.id}
              to={ROUTES.TEAM_OWNER(auctionId, t.id)}
              className={`flex items-center gap-3.5 px-5 py-4 text-bb-txt no-underline transition hover:bg-bb-surf2 ${
                i ? "border-t border-bb-line" : ""
              }`}
            >
              <TeamBadge team={t} size={40} />
              <span className="flex min-w-0 flex-grow flex-col">
                <span className="truncate font-bold">{t.team_name}</span>
                {t.owner_name && <span className="truncate text-sm text-bb-muted">{t.owner_name}</span>}
              </span>
              <IoChevronForward size={18} className="text-bb-faint" aria-hidden="true" />
            </Link>
          ))}
        </div>
      </div>
    </ViewerShell>
  );
};

export default TeamPicker;
