import { Link } from "react-router-dom";
import { IoSettings } from "react-icons/io5";
import { useAuth } from "../hooks/useAuth";
import { ROUTES } from "../constants/routes";
import pcLogo from "/PCL_Logo.png";
import { BrandLogo } from "./BrandLogo";

export const Header = ({ showBranding = true }) => {
  const { user, isAdmin, loading } = useAuth();

  return (
    <nav className="bg-darkBg bg-opacity-95 backdrop-blur-sm p-4 sm:p-5 border-b-2 border-secondary border-opacity-40 shadow-lg">
      <div className="max-w-6xl mx-auto flex justify-between items-center gap-4">
        {/* Logo & Branding — clickable to home */}
        <Link to="/" className="flex items-center gap-4 no-underline hover:opacity-90 transition-opacity">
          <div className="w-14 h-14 sm:w-16 sm:h-16 flex-shrink-0 bg-white rounded-lg p-1 shadow-md">
            <img
              src={pcLogo}
              alt="PCL 26"
              className="w-full h-full object-contain"
            />
          </div>
          {showBranding && (
            <div className="flex flex-col">
              <h1 className="text-xl sm:text-3xl font-bold text-secondary">
                PCL 26
              </h1>
              <p className="text-xs sm:text-sm text-gray-300 font-semibold">
                Panchsheel Cricket League
              </p>
            </div>
          )}
          {/* BidBlitz app branding, next to the league branding */}
          <span className="hidden sm:block h-10 w-px bg-white/20" aria-hidden="true" />
          <BrandLogo size="md" className="hidden sm:inline-flex" />
          <BrandLogo size="sm" showWordmark={false} className="sm:hidden" />
        </Link>

        {/* Right side - User Info */}
        <div className="flex items-center gap-3 sm:gap-4">
          {/* User Info */}
          {user && (
            <>
              <span className="hidden sm:inline text-sm sm:text-base text-gray-300 text-right">
                {user.email}
              </span>
              {isAdmin && (
                <span className="bg-secondary text-primary px-2 sm:px-3 py-1 rounded text-xs sm:text-sm font-bold whitespace-nowrap">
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
              className="inline-flex items-center gap-1.5 bg-white/10 hover:bg-white/20 text-white font-semibold py-1.5 px-3 rounded-lg transition text-xs sm:text-sm border border-white/20 whitespace-nowrap no-underline"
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
