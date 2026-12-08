import { useMemo } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { useRealtimeData } from "../../hooks/useRealtimeData";
import { firebaseObjectToArray } from "../../utils/dataTransformUtils";
import { ROUTES } from "../../constants/routes";
import { ViewerShell } from "../../components/viewer/ViewerShell";
import {
  PlayerPhoto,
  TeamBadge,
  rupees,
} from "../../components/viewer/ViewerBits";

const squadIds = (team) =>
  Array.isArray(team?.squad) ? team.squad : Object.values(team?.squad || {});

const shortGroup = (name) => String(name || "–").replace(/^Group\s+/i, "");

const Stat = ({ value, label, small }) => (
  <span className="flex flex-col gap-0.5">
    <span
      className={`bbv-num tracking-tight ${small ? "text-base" : "text-[22px]"}`}
    >
      {value}
    </span>
    <span className="text-[13px] text-bb-muted">{label}</span>
  </span>
);

export const TeamDetails = () => {
  const { auctionId } = useParams();
  const [params, setParams] = useSearchParams();
  const base = `auctions/${auctionId}`;
  const { data: teamsData, loading } = useRealtimeData(`${base}/teams`);
  const { data: playersData } = useRealtimeData(`${base}/players`);
  const { data: groupsData } = useRealtimeData(`${base}/groups`);
  const { data: maxPlayers } = useRealtimeData(`${base}/max_players_per_team`);

  const teams = useMemo(
    () =>
      firebaseObjectToArray(teamsData).sort((a, b) =>
        String(a.team_name || "").localeCompare(
          String(b.team_name || ""),
          undefined,
          { numeric: true },
        ),
      ),
    [teamsData],
  );
  const playersById = useMemo(
    () =>
      new Map(firebaseObjectToArray(playersData).map((p) => [String(p.id), p])),
    [playersData],
  );
  const groups = useMemo(
    () =>
      firebaseObjectToArray(groupsData).sort(
        (a, b) => (a.order || 0) - (b.order || 0),
      ),
    [groupsData],
  );
  const groupsById = useMemo(
    () => new Map(groups.map((g) => [String(g.id), g])),
    [groups],
  );
  const groupSlots = groups.reduce(
    (s, g) => s + (Number(g.max_per_team) || 0),
    0,
  );
  const squadSize = Number(maxPlayers) || groupSlots || 9;

  const selectedId = params.get("team");
  const team =
    teams.find((t) => String(t.id) === String(selectedId)) || teams[0] || null;

  const squad = useMemo(
    () =>
      squadIds(team)
        .map((id) => playersById.get(String(id)))
        .filter(Boolean),
    [team, playersById],
  );
  const spent = squad.reduce((s, p) => s + Number(p.soldPrice || 0), 0);
  const left = Number(team?.budget_remaining || 0);

  const byGroup = groups.map((g) => {
    const have = squad.filter(
      (p) => String(p.group_id) === String(g.id),
    ).length;
    const max = Math.max(Number(g.max_per_team) || 0, have);
    return { g, have, max };
  });
  const openSlots = Math.max(0, squadSize - squad.length);
  const openText = byGroup
    .filter((x) => x.max > x.have)
    .map((x) => `${shortGroup(x.g.group_name)} ${x.max - x.have}`)
    .join(", ");

  const pick = (id) => {
    const next = new URLSearchParams(params);
    if (isPhone() && String(selectedId) === String(id)) next.delete("team");
    else next.set("team", id);
    setParams(next, { replace: true });
  };

  // Phones: tapping the open team closes it again (desktop always shows one)
  const isPhone = () =>
    typeof window !== "undefined" &&
    window.matchMedia?.("(max-width: 767px)").matches;
  const openOnPhone =
    selectedId != null && team && String(team.id) === String(selectedId);

  // The squad panel: right-hand column on desktop, opened inside the team's card on phones
  const renderPanel = (inline) => (
    <section
      aria-label={team.team_name}
      className={
        inline
          ? "flex flex-col gap-4 rounded-2xl border border-bb-line bg-[rgba(7,9,15,0.55)] p-3.5"
          : "bbv-card flex flex-col gap-5 rounded-[28px] p-[26px]"
      }
    >
      <div className="flex items-center gap-4">
        {!inline && (
          <TeamBadge team={team} size={62} className="!rounded-2xl" />
        )}
        <span className="flex min-w-0 flex-grow flex-col">
          {!inline && (
            <h2 className="truncate text-[28px] font-extrabold tracking-tight">
              {team.team_name}
            </h2>
          )}
          {!inline && team.owner_name && (
            <span className="text-[15px] text-bb-muted">{team.owner_name}</span>
          )}
        </span>
        <Link
          to={ROUTES.TEAM_OWNER(auctionId, team.id)}
          className="inline-flex min-h-[42px] items-center rounded-full border border-bb-line px-4 text-sm font-semibold text-bb-txt no-underline hover:border-white/20"
        >
          Owner view
        </Link>
      </div>

      <div
        className={`grid gap-4 border-bb-line ${inline ? "grid-cols-2" : "grid-cols-4 border-y py-5"}`}
      >
        <Stat value={rupees(left)} label="Purse left" small={inline} />
        <Stat value={rupees(spent)} label="Spent" small={inline} />
        <Stat
          value={`${squad.length} / ${squadSize}`}
          label="Players"
          small={inline}
        />
        <Stat
          value={squad.length ? rupees(Math.round(spent / squad.length)) : "–"}
          label="Average price"
          small={inline}
        />
      </div>

      {byGroup.length > 0 && (
        <div className="flex flex-col gap-2">
          <span className="bbv-label">Squad slots by group</span>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            {byGroup.map(({ g, have, max }) => (
              <span
                key={g.id}
                className="flex items-center gap-2 text-xs text-bb-muted"
              >
                {shortGroup(g.group_name)}
                <span
                  className="flex gap-1"
                  aria-label={`${have} of ${max} filled`}
                >
                  {Array.from({ length: max }).map((_, i) => (
                    <span
                      key={i}
                      className={`h-2 w-2 rounded-full ${i < have ? "bg-bb-gold" : "border border-bb-faint/60"}`}
                    />
                  ))}
                </span>
              </span>
            ))}
          </div>
        </div>
      )}

      <table className="w-full border-collapse text-left">
        <thead>
          <tr className="border-b border-bb-line">
            {(inline
              ? ["#", "Player", "Group", "Price"]
              : ["#", "Player", "Group", "Role", "Price"]
            ).map((h, i, all) => (
              <th
                key={h}
                scope="col"
                className={`bbv-label py-2.5 font-bold ${i === all.length - 1 ? "text-right" : ""}`}
              >
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {squad.map((p, i) => (
            <tr key={p.id} className="border-t border-bb-line first:border-t-0">
              <td
                className={`${inline ? "w-7" : "w-14"} py-2.5 text-sm text-bb-faint`}
              >
                {i + 1}
              </td>
              <td className="py-2.5">
                <span className="flex items-center gap-3">
                  <PlayerPhoto
                    player={p}
                    width={inline ? 28 : 34}
                    height={inline ? 28 : 34}
                    radius={999}
                  />
                  <span
                    className={`font-bold ${inline ? "text-sm" : "text-[15px]"}`}
                  >
                    {p.player_name}
                  </span>
                </span>
              </td>
              <td className="text-[15px]">
                {shortGroup(groupsById.get(String(p.group_id))?.group_name)}
              </td>
              {!inline && (
                <td className="text-sm text-bb-muted">
                  {p.stats?.profile?.playingRole || "–"}
                </td>
              )}
              <td className="bbv-num text-right text-[15px]">
                {rupees(p.soldPrice)}
              </td>
            </tr>
          ))}
          {openSlots > 0 && (
            <tr className="border-t border-dashed border-bb-line">
              <td className="py-4 text-sm text-bb-faint">
                {squad.length + 1 === squadSize
                  ? squadSize
                  : `${squad.length + 1}–${squadSize}`}
              </td>
              <td
                colSpan={inline ? 3 : 4}
                className="py-4 text-sm text-bb-muted"
              >
                {openSlots} open {openSlots === 1 ? "slot" : "slots"}
                {openText ? ` · room left by group: ${openText}` : ""}
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </section>
  );

  return (
    <ViewerShell auctionId={auctionId} active="teams" fitDesktop>
      <div className="mb-4 flex flex-wrap items-baseline gap-x-3 gap-y-1 md:mb-6">
        <h1 className="text-[22px] font-extrabold tracking-tight md:text-[28px]">
          Teams
        </h1>
        <span className="text-[13px] text-bb-muted md:text-[15px]">
          {teams.length} teams · pick one to see its squad
        </span>
      </div>

      <div className="bbv-fd-fill grid grid-cols-1 items-start gap-6 md:grid-cols-[300px_minmax(0,1fr)] lg:grid-cols-[346px_minmax(0,1fr)]">
        <nav
          aria-label="Teams"
          className="bbv-card bbv-fd-scroll bbv-scroll flex flex-col gap-1 rounded-[22px] p-2"
        >
          {loading && <p className="p-4 text-bb-muted">Loading teams…</p>}
          {teams.map((t) => {
            const on = team && String(t.id) === String(team.id);
            const count = squadIds(t).length;
            const openHere = on && openOnPhone;
            return (
              <div key={t.id} className="flex flex-col gap-1">
                <button
                  type="button"
                  onClick={() => pick(t.id)}
                  aria-current={on ? "true" : undefined}
                  aria-expanded={openHere ? true : undefined}
                  className={`relative flex items-center gap-3 rounded-2xl px-3.5 py-3 text-left transition ${
                    on
                      ? openHere
                        ? "bg-bb-surf2"
                        : "hover:bg-white/[0.03] md:bg-bb-surf2"
                      : "hover:bg-white/[0.03]"
                  }`}
                >
                  {on && (
                    <span
                      className={`absolute inset-y-2 left-0 w-0.5 rounded bg-bb-gold ${openHere ? "" : "hidden md:block"}`}
                      aria-hidden="true"
                    />
                  )}
                  <TeamBadge team={t} size={40} />
                  <span className="flex min-w-0 flex-grow flex-col">
                    <span className="truncate text-[15px] font-bold">
                      {t.team_name}
                    </span>
                    <span className="truncate text-[13px] text-bb-muted">
                      {t.owner_name ? `${t.owner_name} · ` : ""}
                      {count} of {squadSize}
                    </span>
                  </span>
                  <span className="flex flex-col items-end">
                    <span className="bbv-num text-[15px]">
                      {rupees(t.budget_remaining)}
                    </span>
                    <span className="text-[11px] text-bb-faint">left</span>
                  </span>
                </button>
                {openHere && (
                  <div className="px-1 pb-2 md:hidden">{renderPanel(true)}</div>
                )}
              </div>
            );
          })}
        </nav>

        <div className="bbv-fd-scroll bbv-scroll hidden min-w-0 rounded-[28px] md:block">
          {team
            ? renderPanel(false)
            : !loading && <p className="text-bb-muted">No teams yet.</p>}
        </div>
      </div>
    </ViewerShell>
  );
};

export default TeamDetails;
