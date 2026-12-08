import { useMemo, useState } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import { IoSearch } from "react-icons/io5";
import { useRealtimeData } from "../../hooks/useRealtimeData";
import { firebaseObjectToArray } from "../../utils/dataTransformUtils";
import { ViewerShell } from "../../components/viewer/ViewerShell";
import {
  LivePill,
  PlayerPhoto,
  TeamBadge,
  UnsoldTag,
  rupees,
} from "../../components/viewer/ViewerBits";

const STATUSES = [
  { key: "all", label: "All" },
  { key: "pending", label: "Available" },
  { key: "sold", label: "Sold" },
  { key: "unsold", label: "Unsold" },
];

const SORTS = [
  { key: "group", label: "Group" },
  { key: "price", label: "Price" },
  { key: "name", label: "Name" },
];

export const playerStatus = (p) => (p.soldTo ? "sold" : p.unsold ? "unsold" : "pending");

const Chip = ({ on, onClick, children }) => (
  <button
    type="button"
    onClick={onClick}
    aria-pressed={on}
    className={`min-h-[38px] rounded-full border px-3.5 text-sm font-semibold transition ${
      on
        ? "border-bb-gold/60 bg-bb-gold/10 text-bb-gold"
        : "border-bb-line bg-transparent text-bb-txt hover:border-white/20"
    }`}
  >
    {children}
  </button>
);

export const PlayerPool = () => {
  const { auctionId } = useParams();
  const [params, setParams] = useSearchParams();
  const [search, setSearch] = useState("");
  const [group, setGroup] = useState("all");
  const [sort, setSort] = useState("group");
  const status = STATUSES.some((s) => s.key === params.get("status")) ? params.get("status") : "all";
  const setStatus = (key) => {
    const next = new URLSearchParams(params);
    if (key === "all") next.delete("status");
    else next.set("status", key);
    setParams(next, { replace: true });
  };

  const base = `auctions/${auctionId}`;
  const { data: playersData, loading } = useRealtimeData(`${base}/players`);
  const { data: teamsData } = useRealtimeData(`${base}/teams`);
  const { data: groupsData } = useRealtimeData(`${base}/groups`);
  const { data: liveState } = useRealtimeData(`${base}/live_state`);

  const players = useMemo(() => firebaseObjectToArray(playersData), [playersData]);
  const teamsById = useMemo(
    () => new Map(firebaseObjectToArray(teamsData).map((t) => [String(t.id), t])),
    [teamsData],
  );
  const groups = useMemo(
    () => firebaseObjectToArray(groupsData).sort((a, b) => (a.order || 0) - (b.order || 0)),
    [groupsData],
  );
  const groupsById = useMemo(() => new Map(groups.map((g) => [String(g.id), g])), [groups]);
  const groupPos = useMemo(() => new Map(groups.map((g, i) => [String(g.id), i])), [groups]);
  const liveId = liveState && !liveState.isComplete ? liveState.currentPlayerId : null;

  const counts = useMemo(() => {
    const c = { all: players.length, pending: 0, sold: 0, unsold: 0 };
    players.forEach((p) => {
      c[playerStatus(p)] += 1;
    });
    return c;
  }, [players]);

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = players.filter(
      (p) =>
        (!q || p.player_name?.toLowerCase().includes(q)) &&
        (group === "all" || String(p.group_id) === String(group)) &&
        (status === "all" || playerStatus(p) === status),
    );
    const byGroup = (a, b) =>
      (groupPos.get(String(a.group_id)) ?? 999) - (groupPos.get(String(b.group_id)) ?? 999);
    const byName = (a, b) => String(a.player_name || "").localeCompare(String(b.player_name || ""), undefined, { numeric: true });
    const sorted = [...list].sort((a, b) => {
      if (sort === "price") return Number(b.soldPrice || 0) - Number(a.soldPrice || 0) || byGroup(a, b) || byName(a, b);
      if (sort === "name") return byName(a, b);
      return byGroup(a, b) || byName(a, b);
    });
    // Keep the player on the block at the top
    const i = sorted.findIndex((p) => liveId != null && String(p.id) === String(liveId) && playerStatus(p) === "pending");
    if (i > 0) sorted.unshift(sorted.splice(i, 1)[0]);
    return sorted;
  }, [players, search, group, status, sort, groupPos, liveId]);

  return (
    <ViewerShell auctionId={auctionId} active="players">
      <div className="mb-6 flex flex-wrap items-baseline gap-3">
        <h1 className="text-[28px] font-extrabold tracking-tight">Players</h1>
        <span className="text-[15px] text-bb-muted">
          {counts.all} in the pool · {counts.sold} sold · {counts.pending} available
        </span>
      </div>

      <div className="grid grid-cols-[260px_minmax(0,1fr)] items-start gap-7">
        <aside className="sticky top-4 flex flex-col gap-6" aria-label="Filters">
          <label className="bbv-card flex min-h-[50px] items-center gap-2.5 rounded-2xl px-4">
            <IoSearch size={18} className="text-bb-muted" aria-hidden="true" />
            <span className="sr-only">Search players</span>
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search players"
              className="w-full bg-transparent text-[15px] text-bb-txt placeholder:text-bb-faint focus:outline-none"
            />
          </label>

          <div className="flex flex-col gap-2">
            <span className="bbv-label">Status</span>
            <div className="flex flex-col gap-1">
              {STATUSES.map((s) => (
                <button
                  key={s.key}
                  type="button"
                  onClick={() => setStatus(s.key)}
                  aria-pressed={status === s.key}
                  className={`flex min-h-[42px] items-center justify-between rounded-xl px-3 text-[15px] transition ${
                    status === s.key ? "bg-bb-surf2 font-bold text-bb-txt" : "text-bb-muted hover:text-bb-txt"
                  }`}
                >
                  {s.label}
                  <span className="bbv-num text-[13px] text-bb-muted">{counts[s.key]}</span>
                </button>
              ))}
            </div>
          </div>

          {groups.length > 0 && (
            <div className="flex flex-col gap-2">
              <span className="bbv-label">Group</span>
              <div className="flex flex-wrap gap-2">
                <Chip on={group === "all"} onClick={() => setGroup("all")}>
                  All
                </Chip>
                {groups.map((g) => (
                  <Chip key={g.id} on={String(group) === String(g.id)} onClick={() => setGroup(g.id)}>
                    {String(g.group_name || "").replace(/^Group\s+/i, "")}
                  </Chip>
                ))}
              </div>
            </div>
          )}

          <div className="flex flex-col gap-2">
            <span className="bbv-label">Sort by</span>
            <div className="flex flex-wrap gap-2">
              {SORTS.map((s) => (
                <Chip key={s.key} on={sort === s.key} onClick={() => setSort(s.key)}>
                  {s.label}
                </Chip>
              ))}
            </div>
          </div>
        </aside>

        <div className="bbv-card overflow-hidden rounded-[22px]">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-b border-bb-line">
                {["Player", "Group", "Role", "Base", "Status", "Price"].map((h, i) => (
                  <th
                    key={h}
                    scope="col"
                    className={`bbv-label px-5 py-3.5 font-bold ${i === 5 ? "text-right" : ""}`}
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading && (
                <tr>
                  <td colSpan={6} className="px-5 py-10 text-center text-bb-muted">
                    Loading players…
                  </td>
                </tr>
              )}
              {!loading && rows.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-5 py-10 text-center text-bb-muted">
                    No players match these filters.
                  </td>
                </tr>
              )}
              {rows.map((p) => {
                const g = groupsById.get(String(p.group_id));
                const st = playerStatus(p);
                const isLive = st === "pending" && liveId != null && String(p.id) === String(liveId);
                const team = p.soldTo ? teamsById.get(String(p.soldTo)) : null;
                return (
                  <tr key={p.id} className={`border-t border-bb-line first:border-t-0 ${isLive ? "bg-white/[0.03]" : ""}`}>
                    <td className="px-5 py-2.5">
                      <span className="flex items-center gap-3">
                        <PlayerPhoto player={p} width={36} height={36} radius={999} />
                        <span className="text-[15px] font-bold">{p.player_name}</span>
                      </span>
                    </td>
                    <td className="px-5 text-[15px] text-bb-txt">
                      {String(g?.group_name || "–").replace(/^Group\s+/i, "")}
                    </td>
                    <td className="px-5 text-sm text-bb-muted">{p.stats?.profile?.playingRole || "–"}</td>
                    <td className="bbv-num px-5 text-sm">{g?.base_price ? rupees(g.base_price) : "–"}</td>
                    <td className="px-5">
                      {isLive ? (
                        <LivePill />
                      ) : st === "sold" ? (
                        <span className="flex items-center gap-2 text-sm">
                          <TeamBadge team={team} size={28} />
                          {team?.team_name || "Sold"}
                        </span>
                      ) : st === "unsold" ? (
                        <UnsoldTag />
                      ) : (
                        <span className="text-sm text-bb-faint">Available</span>
                      )}
                    </td>
                    <td className="bbv-num px-5 text-right text-[15px]">
                      {st === "sold" ? rupees(p.soldPrice) : <span className="text-bb-faint">–</span>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </ViewerShell>
  );
};

export default PlayerPool;
