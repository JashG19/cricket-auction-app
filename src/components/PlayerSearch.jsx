import { useMemo, useState } from "react";
import { IoSearch, IoClose } from "react-icons/io5";

const MAX_RESULTS = 8;

const normalize = (value) =>
  String(value || "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();

/**
 * Auctioneer search: type a name, pick a player (Enter / click) to bring him
 * up for auction. Sold players are listed but can't be picked.
 */
export const PlayerSearch = ({
  players,
  groupsById,
  teamsById,
  currentPlayerId,
  onSelect,
}) => {
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);

  const results = useMemo(() => {
    const q = normalize(query);
    if (!q) return [];
    const tokens = q.split(" ");
    return players
      .filter((p) => {
        const name = normalize(p.player_name);
        return tokens.every((t) => name.includes(t));
      })
      .map((p) => {
        const name = normalize(p.player_name);
        // Names starting with the query first, then word starts, then the rest
        const rank = name.startsWith(q)
          ? 0
          : name.split(" ").some((w) => w.startsWith(tokens[0]))
            ? 1
            : 2;
        return { player: p, rank, selectable: !p.soldTo };
      })
      .sort(
        (a, b) =>
          Number(b.selectable) - Number(a.selectable) ||
          a.rank - b.rank ||
          a.player.player_name.localeCompare(b.player.player_name),
      )
      .slice(0, MAX_RESULTS);
  }, [players, query]);

  const clear = () => {
    setQuery("");
    setActiveIndex(0);
  };

  const pick = (result) => {
    if (!result?.selectable) return;
    onSelect(result.player);
    clear();
  };

  const moveActive = (step) => {
    if (results.length === 0) return;
    let next = activeIndex;
    for (let i = 0; i < results.length; i++) {
      next = (next + step + results.length) % results.length;
      if (results[next].selectable) break;
    }
    setActiveIndex(next);
  };

  const handleKeyDown = (e) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      moveActive(1);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      moveActive(-1);
    } else if (e.key === "Enter") {
      e.preventDefault();
      pick(results[activeIndex]?.selectable ? results[activeIndex] : results.find((r) => r.selectable));
    } else if (e.key === "Escape") {
      clear();
    }
  };

  const statusOf = (p) => {
    if (String(p.id) === String(currentPlayerId)) {
      return { label: "On screen", className: "bg-yellow-100 text-yellow-800" };
    }
    if (p.soldTo) {
      const team = teamsById.get(String(p.soldTo));
      return {
        label: `Sold${team ? ` · ${team.team_name}` : ""}`,
        className: "bg-green-100 text-green-700",
      };
    }
    if (p.unsold) {
      return { label: "Unsold", className: "bg-red-100 text-red-700" };
    }
    return { label: "Pending", className: "bg-gray-100 text-gray-600" };
  };

  return (
    <div className="bg-white rounded-lg shadow-xl p-2 sm:p-3 mb-2">
      <div className="relative">
        <IoSearch
          className="absolute left-2.5 top-1/2 -translate-y-1/2 text-textLight"
          size={16}
        />
        <input
          type="text"
          autoComplete="off"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setActiveIndex(0);
          }}
          onKeyDown={handleKeyDown}
          placeholder="Search player, press Enter to bring up"
          aria-label="Search player to bring up for auction"
          className="w-full pl-8 pr-8 py-2 text-sm border border-border rounded-md focus:outline-none focus:border-primary"
        />
        {query && (
          <button
            type="button"
            onClick={clear}
            className="absolute right-2 top-1/2 -translate-y-1/2 text-textLight hover:text-text"
            aria-label="Clear search"
          >
            <IoClose size={16} />
          </button>
        )}
      </div>

      {query && (
        <ul className="mt-1.5 max-h-64 overflow-y-auto divide-y divide-border">
          {results.length === 0 && (
            <li className="px-2 py-2 text-xs text-textLight">No player found</li>
          )}
          {results.map((result, index) => {
            const p = result.player;
            const status = statusOf(p);
            const group = groupsById.get(String(p.group_id));
            return (
              <li key={p.id}>
                <button
                  type="button"
                  disabled={!result.selectable}
                  onMouseEnter={() => result.selectable && setActiveIndex(index)}
                  onClick={() => pick(result)}
                  className={`w-full flex items-center justify-between gap-2 px-2 py-1.5 text-left rounded ${
                    !result.selectable
                      ? "opacity-60 cursor-not-allowed"
                      : index === activeIndex
                        ? "bg-primary/10"
                        : "hover:bg-gray-50"
                  }`}
                >
                  <span className="flex items-center gap-2 min-w-0">
                    {group && (
                      <span className="bg-secondary text-primary px-1.5 py-0.5 rounded text-[10px] font-bold flex-shrink-0">
                        {group.group_name}
                      </span>
                    )}
                    <span className="text-sm font-semibold text-text truncate">
                      {p.player_name}
                    </span>
                  </span>
                  <span
                    className={`px-1.5 py-0.5 rounded text-[10px] font-semibold whitespace-nowrap ${status.className}`}
                  >
                    {status.label}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
};

export default PlayerSearch;
