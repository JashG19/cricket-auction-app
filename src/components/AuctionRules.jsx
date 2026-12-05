import {
  IoRepeat,
  IoShuffle,
  IoWallet,
  IoGitCompare,
} from "react-icons/io5";
import { BudgetExplainer } from "./BudgetExplainer";

// Short, glanceable auction rules for team owners
const RuleCard = ({ icon: Icon, title, children }) => (
  <section className="card">
    <div className="flex items-center gap-2 mb-2">
      <span className="w-8 h-8 rounded-lg bg-secondary/20 text-primary flex items-center justify-center flex-shrink-0">
        <Icon size={18} />
      </span>
      <h3 className="text-base font-bold text-primary">{title}</h3>
    </div>
    <div className="text-sm text-text space-y-1.5">{children}</div>
  </section>
);

const Point = ({ children }) => (
  <p className="flex gap-2">
    <span className="text-secondary font-bold">•</span>
    <span>{children}</span>
  </p>
);

export const AuctionRules = ({ auctionOrderText }) => (
  <div className="animate-fade-in-up space-y-4">
    <RuleCard icon={IoRepeat} title="RTM (Right to Match)">
      <Point>Only for registered owners. Registered doesn&apos;t mean retained.</Point>
      <Point>
        You&apos;re auctioned like everyone else. When bidding ends, you can
        choose to match.
      </Point>
      <Point>
        The winning team then gets one last raise (only up to the group&apos;s
        max bid, if it has one).
      </Point>
      <Point>
        <b>You match</b> → you stay in your team. <b>You don&apos;t</b> → you
        join the winning team at that price.
      </Point>
      <Point>
        Don&apos;t retain? You can&apos;t sit at that table. An A+ or other
        group player builds the squad.
      </Point>
      <p className="text-xs text-textLight pt-1">
        e.g. Smit (owner) sold for ₹1,200 → winner raises once → Smit matches =
        stays.
      </p>
    </RuleCard>

    {auctionOrderText && (
      <RuleCard icon={IoShuffle} title="Auction order">
        <p>{auctionOrderText}</p>
      </RuleCard>
    )}

    <RuleCard icon={IoWallet} title="Flexible budget & max bid">
      <BudgetExplainer />
      <p className="mt-2 rounded-md border border-secondary bg-secondary/15 px-3 py-2 text-sm font-bold text-primary">
        ⓘ This is only an example, not your team or the live auction. Your
        real flexible budget and max bid are on the Strategy tab.
      </p>
    </RuleCard>

    <RuleCard icon={IoGitCompare} title="Tie at a group's max bid">
      <Point>
        <b>2 teams</b> → toss.
      </Point>
      <Point>
        <b>3 or more teams</b> → chits.
      </Point>
    </RuleCard>
  </div>
);

export default AuctionRules;
