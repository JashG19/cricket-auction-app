import { useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";
import { useRealtimeData } from "../hooks/useRealtimeData";
import {
  firebaseObjectToArray,
  getImagePath,
} from "../utils/dataTransformUtils";
import { ROUTES } from "../constants/routes";
import { Header } from "../components/Header";
import { BrandLogo } from "../components/BrandLogo";
import { IoPlay, IoCheckmarkCircle, IoTime, IoSettings } from "react-icons/io5";

const countOf = (obj) =>
  obj && typeof obj === "object" ? Object.keys(obj).length : 0;

// "108 players · 12 teams · Purse: ₹6,000"
const auctionFacts = (auction) => {
  const facts = [];
  const players = countOf(auction.players);
  const teams = countOf(auction.teams);
  if (players) facts.push(`${players} players`);
  if (teams) facts.push(`${teams} teams`);
  if (auction.purse_size)
    facts.push(`Purse: ₹${Number(auction.purse_size).toLocaleString()}`);
  return facts.join(" · ");
};

export const Home = () => {
  const navigate = useNavigate();
  const { isAdmin } = useAuth();
  const { data: auctionsData } = useRealtimeData("auctions");

  const auctionsList = useMemo(
    () =>
      firebaseObjectToArray(auctionsData).sort(
        (a, b) => new Date(b.createdAt) - new Date(a.createdAt),
      ),
    [auctionsData],
  );

  const visibleAuctions = auctionsList.filter((a) => !a.hidden_from_live);

  // Separate live, completed, and upcoming auctions
  const liveAuctions = visibleAuctions.filter(
    (a) => a.live_state && !a.live_state.isComplete,
  );
  const completedAuctions = visibleAuctions.filter(
    (a) => a.live_state?.isComplete,
  );
  const upcomingAuctions = visibleAuctions.filter((a) => !a.live_state);

  const handleAdminClick = () => {
    if (isAdmin) {
      navigate(ROUTES.ADMIN_SETUP);
    } else {
      navigate(ROUTES.LOGIN);
    }
  };

  const hasLive = liveAuctions.length > 0;

  return (
    <div className="min-h-screen bb-bg flex flex-col">
      {/* Header */}
      <Header showBranding={true} />

      <div className="flex-1 w-full max-w-6xl mx-auto px-4 py-8 sm:py-14 page-enter">
        {/* Hero: brand on the left, what is live on the right */}
        <div className="grid lg:grid-cols-2 gap-10 lg:gap-14 items-center mb-12">
          <div>
            <p className="bb-eyebrow mb-5">
              A <span className="text-secondary">Jash</span> ×{" "}
              <span className="text-secondary">Tej</span> production
            </p>
            <BrandLogo size="hero" stacked />
            <p className="mt-5 text-2xl sm:text-3xl bb-headline text-white/90 max-w-md">
              Live cricket player auctions on every screen.
            </p>
            {isAdmin && (
              <button
                onClick={handleAdminClick}
                className="mt-6 inline-flex items-center gap-2 bg-white/10 hover:bg-white/20 text-white font-semibold py-2 px-4 rounded-full transition text-sm border border-white/20"
              >
                <IoSettings size={16} />
                Admin Panel
              </button>
            )}
          </div>

          <div>
            {/* Live Auctions - PRIMARY FOCUS */}
            {hasLive && (
              <>
                <div className="flex items-center gap-3 mb-4">
                  <div className="w-2.5 h-2.5 bg-green-500 rounded-full animate-pulse"></div>
                  <h2 className="text-xl sm:text-2xl bb-headline text-white">
                    Live Auctions
                  </h2>
                </div>
                <div className="grid gap-4">
                  {liveAuctions.map((auction) => (
                    <div
                      key={auction.id}
                      onClick={() =>
                        navigate(ROUTES.AUCTION_DASHBOARD(auction.id))
                      }
                      className="bg-gradient-to-r from-green-500/15 to-green-900/15 backdrop-blur-sm border border-green-500/40 rounded-2xl p-4 sm:p-5 cursor-pointer hover:border-green-400 hover:-translate-y-0.5 transition-all duration-200"
                    >
                      <div className="flex items-center justify-between gap-4">
                        <div className="flex items-center gap-4 min-w-0">
                          {auction.logo && (
                            <img
                              src={getImagePath("auction-logo", auction.logo)}
                              alt={auction.name}
                              className="w-14 h-14 object-contain rounded-xl bg-white/10 p-2 flex-shrink-0"
                              onError={(e) => (e.target.style.display = "none")}
                            />
                          )}
                          <div className="min-w-0">
                            <h3 className="text-lg sm:text-2xl font-extrabold tracking-tight text-white truncate">
                              {auction.name}
                            </h3>
                            <p className="text-green-200/90 text-xs sm:text-sm">
                              {auctionFacts(auction) ||
                                (auction.date
                                  ? new Date(auction.date).toLocaleDateString()
                                  : "")}
                            </p>
                            {auction.live_state?.currentPlayerId && (
                              <p className="text-white/70 text-xs mt-1">
                                Current Bid: ₹
                                {(
                                  auction.live_state.bid ??
                                  auction.live_state.currentBid ??
                                  0
                                ).toLocaleString()}
                              </p>
                            )}
                          </div>
                        </div>
                        <button className="flex items-center gap-2 bg-green-500 hover:bg-green-400 text-white font-bold py-2.5 px-4 sm:px-5 rounded-lg transition flex-shrink-0 whitespace-nowrap text-sm sm:text-base">
                          <IoPlay size={18} />
                          Watch Live
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}

            {/* Nothing live: show what is coming up here instead */}
            {!hasLive && upcomingAuctions.length > 0 && (
              <UpcomingList auctions={upcomingAuctions} navigate={navigate} />
            )}

            {/* No Auctions State */}
            {visibleAuctions.length === 0 && (
              <div className="bb-panel text-center py-10 px-6">
                <div className="w-16 h-16 bg-white/10 rounded-full flex items-center justify-center mx-auto mb-4">
                  <IoTime size={32} className="text-gray-400" />
                </div>
                <p className="text-gray-300 text-lg mb-4">
                  No auctions available yet
                </p>
                {isAdmin && (
                  <button
                    onClick={handleAdminClick}
                    className="bb-cta py-3 px-6"
                  >
                    Create Your First Auction
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Upcoming auctions sit below when something is live */}
        {hasLive && upcomingAuctions.length > 0 && (
          <div className="mb-8">
            <UpcomingList auctions={upcomingAuctions} navigate={navigate} />
          </div>
        )}

        {/* Completed Auctions */}
        {completedAuctions.length > 0 && (
          <div className="mb-8">
            <div className="flex items-center gap-3 mb-4">
              <IoCheckmarkCircle size={22} className="text-gray-400" />
              <h2 className="text-lg sm:text-xl bb-headline text-gray-300">
                Completed Auctions
              </h2>
            </div>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {completedAuctions.map((auction) => (
                <div
                  key={auction.id}
                  onClick={() => navigate(ROUTES.AUCTION_DASHBOARD(auction.id))}
                  className="bg-white/5 backdrop-blur-sm border border-white/10 rounded-xl p-3 cursor-pointer hover:bg-white/10 transition-all duration-200"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <h4 className="text-base font-semibold text-gray-200 truncate">
                        {auction.name}
                      </h4>
                      <p className="text-gray-500 text-xs">
                        {auction.date
                          ? new Date(auction.date).toLocaleDateString()
                          : ""}
                      </p>
                    </div>
                    <span className="bg-white/10 border border-white/15 text-white text-xs px-2.5 py-1 rounded-full font-semibold flex-shrink-0">
                      Results
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* What BidBlitz does - only when nothing is live */}
        {!hasLive && (
          <div className="grid sm:grid-cols-3 gap-4 sm:gap-5 mt-4">
            <div className="bb-panel p-5">
              <h4 className="text-lg bb-headline text-white mb-2">
                Big screen. <span className="text-secondary">Real stats.</span>
              </h4>
              <p className="text-gray-300 text-sm">
                A projector view built for the LED wall, with each player&apos;s
                career numbers beside the live bid.
              </p>
            </div>
            <div className="bb-panel p-5">
              <h4 className="text-lg bb-headline text-white mb-2">
                Every team&apos;s <span className="text-secondary">bid limit</span>,
                live.
              </h4>
              <p className="text-gray-300 text-sm">
                Budgets, squads and who can still bid update on every screen
                the second a player is sold.
              </p>
            </div>
            <div className="bb-panel p-5">
              <h4 className="text-lg bb-headline text-white mb-2">
                A <span className="text-secondary">war room</span> in every
                pocket.
              </h4>
              <p className="text-gray-300 text-sm">
                Owners follow budget, squad, max bid and wishlist from their
                phone.
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Footer */}
      <footer className="py-6 px-4 flex justify-center">
        <p className="bb-pill px-5 py-2 text-xs sm:text-sm text-white">
          <span className="bb-eyebrow !text-[0.65rem]">Built by</span>
          <span className="font-extrabold">
            <span className="text-secondary">Jash</span> &amp;{" "}
            <span className="text-secondary">Tej</span>
          </span>
          <span className="bb-eyebrow !text-[0.65rem] hidden sm:inline">
            · Partnership not out
          </span>
        </p>
      </footer>
    </div>
  );
};

const UpcomingList = ({ auctions, navigate }) => (
  <>
    <div className="flex items-center gap-3 mb-4">
      <IoTime size={22} className="text-secondary" />
      <h2 className="text-xl sm:text-2xl bb-headline text-white">
        Upcoming Auctions
      </h2>
    </div>
    <div className="grid gap-3">
      {auctions.map((auction) => (
        <div
          key={auction.id}
          onClick={() => navigate(ROUTES.AUCTION_DASHBOARD(auction.id))}
          className="bb-panel p-4 cursor-pointer hover:bg-white/10 hover:border-secondary/50 transition-all duration-200"
        >
          <div className="flex items-center gap-3">
            {auction.logo && (
              <img
                src={getImagePath("auction-logo", auction.logo)}
                alt={auction.name}
                className="w-12 h-12 object-contain rounded-lg bg-white/10 p-1"
                onError={(e) => (e.target.style.display = "none")}
              />
            )}
            <div className="flex-1 min-w-0">
              <h4 className="text-lg font-bold text-white truncate">
                {auction.name}
              </h4>
              <p className="text-gray-400 text-sm">
                {auction.date
                  ? new Date(auction.date).toLocaleDateString()
                  : "Date TBD"}
                {auction.purse_size && (
                  <span className="ml-2">
                    | ₹{auction.purse_size.toLocaleString()}
                  </span>
                )}
              </p>
            </div>
            <span className="text-secondary font-bold text-lg">→</span>
          </div>
        </div>
      ))}
    </div>
  </>
);

export default Home;
