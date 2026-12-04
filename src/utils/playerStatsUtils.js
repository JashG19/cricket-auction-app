// Turns a player's saved `stats` object (from the Stats CSV import) into
// display-ready data for the auction stat cards.

const num = (value) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
};

// "180.0" -> "180", 159.034 -> "159.0" (with digits=1)
const fmt = (value, digits = 0) => {
  const n = num(value);
  if (digits === 0) return Math.round(n).toLocaleString("en-IN");
  return n.toFixed(digits);
};

const fmtText = (value) => {
  if (value === null || value === undefined || value === "" || value === 0)
    return "–";
  return String(value).replace(/\.0$/, "");
};

/**
 * Pick which discipline to show first: "bat" or "bowl".
 * Uses the CricHeroes playing role when present, otherwise the numbers.
 */
export const getPrimaryDiscipline = (stats) => {
  const role = String(stats?.profile?.playingRole || "").toLowerCase();
  if (role.includes("bowler")) return "bowl";
  if (role.includes("batter") || role.includes("keeper")) return "bat";

  const matches = num(stats?.batting?.matches) || 1;
  const runsPerMatch = num(stats?.batting?.runs) / matches;
  const wicketsPerMatch = num(stats?.bowling?.wickets) / matches;
  // ~20 runs per match is worth about one wicket per match in local T20
  return wicketsPerMatch * 20 > runsPerMatch ? "bowl" : "bat";
};

/**
 * Short, earned labels that summarise a player at a glance (max 3).
 */
export const getPlayerBadges = (stats) => {
  if (!stats) return [];
  const bat = stats.batting || {};
  const bowl = stats.bowling || {};
  const field = stats.fielding || {};
  const matches = num(bat.matches);
  const innings = num(bat.innings);
  const balls = num(bowl.balls) || Math.round(parseFloat(bowl.overs || 0) * 6);
  const wickets = num(bowl.wickets);

  const badges = [];
  if (num(field.stumpings) > 0 || num(field.caughtBehind) > 0)
    badges.push({ key: "keeper", label: "Wicket-keeper" });
  if (innings >= 10 && num(bat.strikeRate) >= 150)
    badges.push({ key: "power", label: "Power hitter" });
  if (innings >= 10 && num(bat.average) >= 30)
    badges.push({ key: "consistent", label: "Consistent scorer" });
  if (innings >= 10 && num(bat.sixes) / innings >= 1)
    badges.push({ key: "sixes", label: "Six hitter" });
  if (wickets >= 15 && balls / wickets <= 16)
    badges.push({ key: "strike", label: "Wicket taker" });
  if (balls >= 120 && num(bowl.economy) > 0 && num(bowl.economy) <= 7.5)
    badges.push({ key: "economy", label: "Economical" });
  if (matches >= 20 && num(field.catches) / matches >= 0.4)
    badges.push({ key: "hands", label: "Safe hands" });

  return badges.slice(0, 3);
};

/**
 * Build the view model used by PlayerStatsCard.
 * Rows are ordered by importance so smaller layouts can just slice them.
 * `tone` marks numbers that beat common T20 benchmarks.
 */
export const buildStatsView = (stats) => {
  if (!stats) return null;

  const bat = stats.batting || {};
  const bowl = stats.bowling || {};
  const field = stats.fielding || {};
  const profile = stats.profile || {};
  const matches = num(bat.matches ?? bowl.matches ?? field.matches);
  const wickets = num(bowl.wickets ?? stats.highlights?.bowlingWickets);
  const balls = num(bowl.balls) || Math.round(parseFloat(bowl.overs || 0) * 6);
  const strikeRate = num(bat.strikeRate ?? stats.highlights?.battingStrikeRate);
  const average = num(bat.average ?? stats.highlights?.battingAverage);
  const economy = num(bowl.economy ?? stats.highlights?.bowlingEconomy);
  const ballsPerWicket = wickets ? balls / wickets : 0;

  const tags = [
    profile.playingRole,
    profile.battingStyle,
    profile.bowlingStyle,
  ].filter(Boolean);

  return {
    hasData: matches > 0,
    tags,
    badges: getPlayerBadges(stats),
    primary: getPrimaryDiscipline(stats),
    headline: [
      { label: "Matches", value: fmt(matches) },
      { label: "Runs", value: fmt(bat.runs) },
      { label: "Wickets", value: fmt(wickets) },
      { label: "Catches", value: fmt(field.catches) },
    ],
    batting: [
      {
        label: "Strike rate",
        value: strikeRate ? fmt(strikeRate, 1) : "–",
        tone: strikeRate >= 140 ? "good" : null,
      },
      {
        label: "Average",
        value: average ? fmt(average, 1) : "–",
        tone: average >= 30 ? "good" : null,
      },
      { label: "Highest", value: fmtText(bat.highest) },
      { label: "4s / 6s", value: `${fmt(bat.fours)} / ${fmt(bat.sixes)}` },
      {
        label: "50s / 100s",
        value: `${fmt(bat.fifties)} / ${fmt(bat.hundreds)}`,
      },
      { label: "Innings", value: fmt(bat.innings) },
    ],
    bowling: [
      {
        label: "Economy",
        value: economy ? fmt(economy, 2) : "–",
        tone: economy > 0 && economy <= 7.5 ? "good" : null,
      },
      { label: "Best", value: fmtText(bowl.best) },
      {
        label: "Average",
        value: wickets ? fmt(bowl.average, 1) : "–",
        tone: wickets && num(bowl.average) <= 20 ? "good" : null,
      },
      {
        label: "Balls / wkt",
        value: ballsPerWicket ? fmt(ballsPerWicket, 1) : "–",
        tone: ballsPerWicket && ballsPerWicket <= 16 ? "good" : null,
      },
      { label: "Overs", value: fmtText(bowl.overs) },
      {
        label: "3W / 5W",
        value: `${fmt(bowl.threeWickets)} / ${fmt(bowl.fiveWickets)}`,
      },
    ],
    // Only the extras that actually happened; catches are in the headline
    fielding: [
      { label: "Stumpings", value: num(field.stumpings) },
      { label: "Run outs", value: num(field.runOuts) },
      { label: "Caught behind", value: num(field.caughtBehind) },
    ]
      .filter((item) => item.value > 0)
      .map((item) => ({ ...item, value: fmt(item.value) })),
  };
};
