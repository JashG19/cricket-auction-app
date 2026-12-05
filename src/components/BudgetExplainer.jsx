import { useState } from "react";
import { calculateCurrentPlayerMaxBid } from "../utils/strategyInsights";

// Example team (same numbers owners saw on the Strategy tab): ₹3,250 left,
// a D player is up, and after him the team still needs 5 more players.
// The numbers come from the same calculation the Strategy tab uses.
const EXAMPLE_RULES = {
  A: { basePrice: 700, minPerTeam: 1, maxPerTeam: 1, maxBidCap: 1300 },
  "B+": { basePrice: 500, minPerTeam: 2, maxPerTeam: 2, maxBidCap: 1000 },
  B: { basePrice: 400, minPerTeam: 2, maxPerTeam: 2, maxBidCap: 0 },
  C: { basePrice: 300, minPerTeam: 1, maxPerTeam: 1, maxBidCap: 0 },
  D: { basePrice: 200, minPerTeam: 2, maxPerTeam: 2, maxBidCap: 0 },
  E: { basePrice: 100, minPerTeam: 1, maxPerTeam: 1, maxBidCap: 0 },
};
const EXAMPLE_TEAM = {
  budget_remaining: 3250,
  squad: ["a1", "bp1", "bp2"],
};
const EXAMPLE_COUNTS = { A: 1, "B+": 2, B: 0, C: 0, D: 0, E: 0 };
const PLAYER = "Jeet Dave";
const STEP = 50;

const example = calculateCurrentPlayerMaxBid(
  EXAMPLE_TEAM,
  EXAMPLE_COUNTS,
  "D",
  EXAMPLE_RULES,
  9,
);
const WALLET = EXAMPLE_TEAM.budget_remaining;
const KEPT = example.reserveAfter; // set aside for the other players
const MAX_BID = example.maxBid;
const BASE = example.basePrice;
const OTHERS =
  9 - EXAMPLE_TEAM.squad.length - 1; // players still needed after this one

const rupees = (n) => `₹${Math.round(n).toLocaleString("en-IN")}`;
const pct = (n) => `${Math.max(0, Math.min(100, (n / WALLET) * 100))}%`;

export const BudgetExplainer = () => {
  const [bid, setBid] = useState(800);
  const overBy = Math.max(0, bid - MAX_BID);
  const spare = Math.max(0, MAX_BID - bid);
  const keptLeft = KEPT - overBy;
  const status =
    overBy > 0 ? "over" : bid === MAX_BID ? "max" : "ok";

  return (
    <div className="space-y-3">
      <p>
        <b>Flexible budget</b> is your <b>spare money</b>. The rest of your
        wallet is kept aside so you can always buy every player you still need,
        even at their starting (base) price.
      </p>
      <p>
        <b>Max bid on a player</b> shows while someone is up for auction: the
        most you can bid on him and still complete your team.
      </p>

      {/* Try it */}
      <div className="rounded-lg border border-border bg-lightBg p-3 space-y-3">
        <p className="text-xs font-bold uppercase tracking-wider text-primary">
          Try it (example)
        </p>
        <p className="text-sm">
          Your wallet has <b>{rupees(WALLET)}</b>. <b>{PLAYER}</b> (group D) is
          up. After him you still need <b>{OTHERS} more players</b>.
        </p>

        <div>
          <label
            htmlFor="budget-explainer-bid"
            className="flex justify-between text-sm font-semibold"
          >
            <span>Your bid on {PLAYER}</span>
            <span className="tabular-nums">{rupees(bid)}</span>
          </label>
          <input
            id="budget-explainer-bid"
            type="range"
            min={BASE}
            max={WALLET}
            step={STEP}
            value={bid}
            onChange={(e) => setBid(Number(e.target.value))}
            aria-valuetext={rupees(bid)}
            className="w-full accent-primary mt-1"
          />
        </div>

        {/* Wallet bar: bid | kept aside | spare */}
        <div>
          <div className="flex h-6 w-full overflow-hidden rounded-md bg-gray-200">
            <div
              className={overBy > 0 ? "bg-danger" : "bg-primary"}
              style={{ width: pct(bid) }}
              title="Your bid"
            />
            {keptLeft > 0 && (
              <div
                className="bg-orange-300"
                style={{ width: pct(keptLeft) }}
                title="Kept aside"
              />
            )}
            {spare > 0 && (
              <div
                className="bg-success/60"
                style={{ width: pct(spare) }}
                title="Spare"
              />
            )}
          </div>
          <div className="mt-2 grid grid-cols-3 gap-2 text-xs">
            <div>
              <span className={`inline-block w-2.5 h-2.5 rounded-sm mr-1 align-middle ${overBy > 0 ? "bg-danger" : "bg-primary"}`} />
              Your bid
              <p className="font-bold tabular-nums">{rupees(bid)}</p>
            </div>
            <div>
              <span className="inline-block w-2.5 h-2.5 rounded-sm mr-1 align-middle bg-orange-300" />
              Kept for {OTHERS} players
              <p className="font-bold tabular-nums">
                {rupees(Math.max(0, keptLeft))}
                {overBy > 0 && (
                  <span className="block font-semibold text-danger">
                    need {rupees(KEPT)}
                  </span>
                )}
              </p>
            </div>
            <div>
              <span className="inline-block w-2.5 h-2.5 rounded-sm mr-1 align-middle bg-success/60" />
              Spare
              <p className="font-bold tabular-nums">{rupees(spare)}</p>
            </div>
          </div>
        </div>

        <p
          role="status"
          className={`rounded-md px-3 py-2 text-sm font-semibold ${
            status === "over"
              ? "bg-red-50 text-danger"
              : status === "max"
                ? "bg-yellow-50 text-yellow-800"
                : "bg-green-50 text-green-700"
          }`}
        >
          {status === "over"
            ? `❌ Too high. You'd be ${rupees(overBy)} short for your other ${OTHERS} players.`
            : status === "max"
              ? `✋ ${rupees(MAX_BID)} is your max bid. Any higher and you can't complete your team.`
              : `✅ Fine. You can still buy your other ${OTHERS} players. You can go up to ${rupees(MAX_BID)}.`}
        </p>
      </div>
    </div>
  );
};

export default BudgetExplainer;
