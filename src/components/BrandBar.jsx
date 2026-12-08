import { Link } from "react-router-dom";
import { BrandLogo } from "./BrandLogo";

/**
 * Slim BidBlitz strip for the top of viewer pages (dashboard, teams,
 * players, owner view). Sits edge to edge above the page content.
 * className: pass negative margins that cancel the page's own padding.
 */
export const BrandBar = ({ className = "", right = null }) => (
  <div className={`bb-header px-4 py-2.5 flex items-center justify-between gap-3 ${className}`}>
    <Link to="/" className="no-underline hover:opacity-90 transition-opacity" aria-label="BidBlitz home">
      <BrandLogo size="sm" />
    </Link>
    {right || (
      <span className="bb-eyebrow hidden sm:inline">Live cricket player auctions</span>
    )}
  </div>
);

export default BrandBar;
