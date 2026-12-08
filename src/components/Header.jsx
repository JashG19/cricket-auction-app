import { Link } from "react-router-dom";
import { IoSettings } from "react-icons/io5";
import { useAuth } from "../hooks/useAuth";
import { ROUTES } from "../constants/routes";
import pcLogo from "/PCL_Logo.png";
import { BrandLogo } from "./BrandLogo";

export const Header = ({ showBranding = true }) => {
  const { user, isAdmin, loading } = useAuth();

  return (
    <nav className="bb-header px-4 py-3 sm:px-5 sm:py-4 shadow-lg">
      <div className="max-w-6xl mx-auto flex justify-between items-center gap-4">
        {/* BidBlitz app branding + league branding, clickable to home */}
        <Link to="/" className="flex items-center gap-3 sm:gap-4 no-underline hover:opacity-90 transition-opacity min-w-0">
          <BrandLogo size="md" className="hidden sm:inline-flex" />
          <BrandLogo size="sm" showWordmark={false} className="sm:hidden" />
          <span className="h-9 w-px bg-white/20" aria-hidden="true" />
          <div className="w-10 h-10 sm:w-11 sm:h-11 flex-shrink-0 bg-white rounded-lg p-1 shadow-md">
            <img
              src={pcLogo}
              alt="PCL 26"
              className="w-full h-full object-contain"
            />
          </div>
          {showBranding && (
            <div className="flex flex-col min-w-0">
              <h1 className="text-base sm:text-xl font-extrabold tracking-tight text-secondary leading-tight">
                PCL 26
              </h1>
              <p className="text-[11px] sm:text-xs text-gray-300 font-semibold truncate">
                Panchsheel Cricket League
              </p>
            </div>
          )}
        </Link>

        {/* Right side - User Info */}
        <div className="flex items-center gap-3 sm:gap-4">
          {/* User Info */}
          {user && (
            <>
              <span className="hidden md:inline text-sm text-gray-300 text-right">
                {user.email}
              </span>
              {isAdmin && (
                <span className="bg-secondary text-ink px-2 sm:px-3 py-1 rounded-full text-xs sm:text-sm font-bold whitespace-nowrap">
                  Admin
                </span>
              )}
            </>
          )}

          {/* Always offer a way in: the Home page only shows its Admin Panel
              button once an admin session has loaded */}
          {!loading && (
            <Link
              to={isAdmin ? ROUTES.ADMIN_SETUP : ROUTES.LOGIN}
              className="inline-flex items-center gap-1.5 bg-white/10 hover:bg-white/20 text-white font-semibold py-1.5 px-3 rounded-full transition text-xs sm:text-sm border border-white/20 whitespace-nowrap no-underline"
            >
              <IoSettings size={14} />
              {isAdmin ? "Admin Panel" : "Admin Login"}
            </Link>
          )}
        </div>
      </div>
    </nav>
  );
};

export default Header;
