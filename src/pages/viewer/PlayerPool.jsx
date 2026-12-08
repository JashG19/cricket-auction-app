import { useMemo, useState } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import { IoClose, IoOptionsOutline, IoSearch } from "react-icons/io5";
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

export const playerStatus = (p) =>
  p.soldTo ? "sold" : p.unsold ? "unsold" : "pending";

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
  // Phones: group and sort live in a bottom sheet behind a Filters button
  const [sheetOpen, setSheetOpen] = useState(false);
  const status = STATUSES.some((s) => s.key === params.get("status"))
    ? params.get("status")
    : "all";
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

  const players = useMemo(
    () => firebaseObjectToArray(playersData),
    [playersData],
  );
  const teamsById = useMemo(
    () =>
      new Map(firebaseObjectToArray(teamsData).map((t) => [String(t.id), t])),
    [teamsData],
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
  const groupPos = useMemo(
    () => new Map(groups.map((g, i) => [String(g.id), i])),
    [groups],
  );
  const liveId =
    liveState && !liveState.isComplete ? liveState.currentPlayerId : null;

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
      (groupPos.get(String(a.group_id)) ?? 999) -
      (groupPos.get(String(b.group_id)) ?? 999);
    const byName = (a, b) =>
      String(a.player_name || "").localeCompare(
        String(b.player_name || ""),
        undefined,
        { numeric: true },
      );
    const sorted = [...list].sort((a, b) => {
      if (sort === "price")
        return (
          Number(b.soldPrice || 0) - Number(a.soldPrice || 0) ||
          byGroup(a, b) ||
          byName(a, b)
        );
      if (sort === "name") return byName(a, b);
      return byGroup(a, b) || byName(a, b);
    });
    // Keep the player on the block at the top
    const i = sorted.findIndex(
      (p) =>
        liveId != null &&
        String(p.id) === String(liveId) &&
        playerStatus(p) === "pending",
    );
    if (i > 0) sorted.unshift(sorted.splice(i, 1)[0]);
    return sorted;
  }, [players, search, group, status, sort, groupPos, liveId]);

  // Same pickers on desktop (sidebar) and phones (bottom sheet)
  const groupPicker = groups.length > 0 && (
    <div className="flex flex-col gap-2">
      <span className="bbv-label">Group</span>
      <div className="flex flex-wrap gap-2">
        <Chip on={group === "all"} onClick={() => setGroup("all")}>
          All
        </Chip>
        {groups.map((g) => (
          <Chip
            key={g.id}
            on={String(group) === String(g.id)}
            onClick={() => setGroup(g.id)}
          >
            {String(g.group_name || "").replace(/^Group\s+/i, "")}
          </Chip>
        ))}
      </div>
    </div>
  );
  const sortPicker = (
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
  );
  const activeExtras = (group !== "all" ? 1 : 0) + (sort !== "group" ? 1 : 0);

  return (
    <ViewerShell auctionId={auctionId} active="players" fitPhone fitDesktop>
      <div className="mb-2.5 flex flex-shrink-0 flex-wrap items-baseline gap-x-3 gap-y-1 md:mb-6">
        <h1 className="text-[20px] font-extrabold tracking-tight md:text-[28px]">
          Players
        </h1>
        <span className="text-xs text-bb-muted md:text-[15px]">
          {counts.all} in the pool · {counts.sold} sold · {counts.pending}{" "}
          available
        </span>
      </div>

      <div className="bbv-fd-fill flex min-h-0 flex-1 flex-col gap-3 md:grid md:flex-none md:grid-cols-[260px_minmax(0,1fr)] md:items-start md:gap-7">
        <aside
          className="bbv-fd-scroll bbv-scroll flex min-w-0 flex-shrink-0 flex-col gap-2.5 md:sticky md:top-4 md:gap-6"
          aria-label="Filters"
        >
          <div className="flex gap-2">
            <label className="bbv-card flex min-h-[44px] flex-1 items-center gap-2.5 rounded-2xl px-3.5 md:min-h-[50px] md:px-4">
              <IoSearch
                size={18}
                className="text-bb-muted"
                aria-hidden="true"
              />
              <span className="sr-only">Search players</span>
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search players"
                className="w-full bg-transparent text-base text-bb-txt placeholder:text-bb-faint focus:outline-none md:text-[15px]"
              />
            </label>
            <button
              type="button"
              onClick={() => setSheetOpen(true)}
              aria-label={`Group and sort${activeExtras ? `, ${activeExtras} changed` : ""}`}
              className={`bbv-card relative flex min-h-[44px] items-center gap-1.5 rounded-2xl px-3.5 text-sm font-semibold md:hidden ${
                activeExtras ? "!border-bb-gold/60 text-bb-gold" : "text-bb-txt"
              }`}
            >
              <IoOptionsOutline size={18} aria-hidden="true" />
              Filter
              {activeExtras > 0 && (
                <span className="bbv-num flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-bb-gold px-1 text-[10px] text-bb-ink">
                  {activeExtras}
                </span>
              )}
            </button>
          </div>

          <div className="flex flex-col gap-2">
            <span className="bbv-label max-md:sr-only">Status</span>
            {/* Phones: one row of chips you can swipe. Desktop: a list. */}
            <div className="-mx-3 flex gap-2 overflow-x-auto px-3 md:mx-0 md:flex-col md:gap-1 md:overflow-visible md:px-0">
              {STATUSES.map((s) => (
                <button
                  key={s.key}
                  type="button"
                  onClick={() => setStatus(s.key)}
                  aria-pressed={status === s.key}
                  className={`flex min-h-[36px] flex-shrink-0 items-center justify-between gap-1.5 whitespace-nowrap rounded-full border px-3 text-[13px] transition md:min-h-[42px] md:rounded-xl md:border-0 md:px-3 md:text-[15px] ${
                    status === s.key
                      ? "border-bb-gold/50 bg-bb-surf2 font-bold text-bb-txt"
                      : "border-bb-line text-bb-muted hover:text-bb-txt"
                  }`}
                >
                  {s.label}
                  <span className="bbv-num text-xs text-bb-muted md:text-[13px]">
                    {counts[s.key]}
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div className="hidden flex-col gap-6 md:flex">
            {groupPicker}
            {sortPicker}
          </div>
        </aside>

        {/* Phones: a simple list, one player per row */}
        <ul
          className="bbv-card bbv-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain rounded-[20px] md:hidden"
          aria-label="Players"
        >
          {loading && (
            <li className="px-4 py-8 text-center text-bb-muted">
              Loading players…
            </li>
          )}
          {!loading && rows.length === 0 && (
            <li className="px-4 py-8 text-center text-bb-muted">
              No players match these filters.
            </li>
          )}
          {rows.map((p) => {
            const g = groupsById.get(String(p.group_id));
            const st = playerStatus(p);
            const isLive =
              st === "pending" &&
              liveId != null &&
              String(p.id) === String(liveId);
            const team = p.soldTo ? teamsById.get(String(p.soldTo)) : null;
            const role = p.stats?.profile?.playingRole;
            return (
              <li
                key={p.id}
                className={`flex items-center gap-3 border-t border-bb-line px-3.5 py-2.5 first:border-t-0 ${isLive ? "bg-white/[0.03]" : ""}`}
              >
                <PlayerPhoto player={p} width={40} height={40} radius={999} />
                <span className="flex min-w-0 flex-grow flex-col">
                  <span className="truncate text-[15px] font-bold">
                    {p.player_name}
                  </span>
                  <span className="truncate text-xs text-bb-muted">
                    {[
                      String(g?.group_name || "").replace(
                        /^Group\s+/i,
                        "Group ",
                      ),
                      role,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </span>
                </span>
                <span className="flex flex-shrink-0 flex-col items-end gap-1">
                  {isLive ? (
                    <LivePill />
                  ) : st === "sold" ? (
                    <>
                      <span className="bbv-num text-sm">
                        {rupees(p.soldPrice)}
                      </span>
                      <span className="flex items-center gap-1.5 text-[11px] text-bb-muted">
                        <TeamBadge team={team} size={18} />
                        <span className="max-w-[90px] truncate">
                          {team?.team_name || "Sold"}
                        </span>
                      </span>
                    </>
                  ) : st === "unsold" ? (
                    <UnsoldTag />
                  ) : (
                    <>
                      <span className="text-xs text-bb-faint">Base</span>
                      <span className="bbv-num text-[13px] text-bb-muted">
                        {g?.base_price ? rupees(g.base_price) : "–"}
                      </span>
                    </>
                  )}
                </span>
              </li>
            );
          })}
        </ul>

        <div className="bbv-card bbv-fd-scroll bbv-scroll hidden overflow-hidden rounded-[22px] md:block">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-b border-bb-line">
                {["Player", "Group", "Role", "Base", "Status", "Price"].map(
                  (h, i) => (
                    <th
                      key={h}
                      scope="col"
                      className={`bbv-label px-5 py-3.5 font-bold ${i === 5 ? "text-right" : ""}`}
                    >
                      {h}
                    </th>
                  ),
                )}
              </tr>
            </thead>
            <tbody>
              {loading && (
                <tr>
                  <td
                    colSpan={6}
                    className="px-5 py-10 text-center text-bb-muted"
                  >
                    Loading players…
                  </td>
                </tr>
              )}
              {!loading && rows.length === 0 && (
                <tr>
                  <td
                    colSpan={6}
                    className="px-5 py-10 text-center text-bb-muted"
                  >
                    No players match these filters.
                  </td>
                </tr>
              )}
              {rows.map((p) => {
                const g = groupsById.get(String(p.group_id));
                const st = playerStatus(p);
                const isLive =
                  st === "pending" &&
                  liveId != null &&
                  String(p.id) === String(liveId);
                const team = p.soldTo ? teamsById.get(String(p.soldTo)) : null;
                return (
                  <tr
                    key={p.id}
                    className={`border-t border-bb-line first:border-t-0 ${isLive ? "bg-white/[0.03]" : ""}`}
                  >
                    <td className="px-5 py-2.5">
                      <span className="flex items-center gap-3">
                        <PlayerPhoto
                          player={p}
                          width={36}
                          height={36}
                          radius={999}
                        />
                        <span className="text-[15px] font-bold">
                          {p.player_name}
                        </span>
                      </span>
                    </td>
                    <td className="px-5 text-[15px] text-bb-txt">
                      {String(g?.group_name || "–").replace(/^Group\s+/i, "")}
                    </td>
                    <td className="px-5 text-sm text-bb-muted">
                      {p.stats?.profile?.playingRole || "–"}
                    </td>
                    <td className="bbv-num px-5 text-sm">
                      {g?.base_price ? rupees(g.base_price) : "–"}
                    </td>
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
                      {st === "sold" ? (
                        rupees(p.soldPrice)
                      ) : (
                        <span className="text-bb-faint">–</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
      {/* Phones: group and sort in a bottom sheet */}
      {sheetOpen && (
        <div
          className="fixed inset-0 z-40 flex flex-col justify-end md:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Group and sort"
        >
          <button
            type="button"
            aria-label="Close"
            className="absolute inset-0 bg-black/60"
            onClick={() => setSheetOpen(false)}
          />
          <div className="relative flex flex-col gap-5 rounded-t-[24px] border-t border-bb-line bg-bb-surf px-4 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-3">
            <span
              className="mx-auto h-1 w-10 rounded-full bg-white/15"
              aria-hidden="true"
            />
            <div className="flex items-center justify-between">
              <span className="text-base font-bold">Group and sort</span>
              <button
                type="button"
                onClick={() => setSheetOpen(false)}
                aria-label="Close"
                className="flex h-9 w-9 items-center justify-center rounded-full border border-bb-line text-bb-muted"
              >
                <IoClose size={18} />
              </button>
            </div>
            {groupPicker}
            {sortPicker}
            <div className="flex gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setGroup("all");
                  setSort("group");
                }}
                className="min-h-[48px] flex-1 rounded-2xl border border-bb-line text-[15px] font-semibold text-bb-txt"
              >
                Reset
              </button>
              <button
                type="button"
                onClick={() => setSheetOpen(false)}
                className="bbv-btn-gold min-h-[48px] flex-[2] rounded-2xl text-[15px]"
              >
                Show {rows.length} players
              </button>
            </div>
          </div>
        </div>
      )}
    </ViewerShell>
  );
};

export default PlayerPool;
