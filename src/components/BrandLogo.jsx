import logoOnDark from "/brand/bidblitz-logo-on-dark.svg";
import logoOnLight from "/brand/bidblitz-logo-on-light.svg";
import iconOnDark from "/brand/bidblitz-icon-on-dark.svg";
import iconOnLight from "/brand/bidblitz-icon-on-light.svg";

/**
 * BidBlitz brand mark: the approved "B Monogram" (bolt through a B) with the
 * BidBlitz wordmark. Files live in public/brand/ (from the final logo kit).
 *
 * This is the one place the BidBlitz logo is drawn.
 *
 * size: "sm" (headers), "md", "lg" (login, footers), "xl" (projector),
 *       "hero" (home page)
 * showWordmark: false shows the B icon only
 * tone: "dark" (default, for dark backgrounds) or "light"
 */
const SIZES = {
  sm: "h-8",
  md: "h-10",
  lg: "h-14",
  xl: "h-16",
  hero: "h-20 sm:h-28 lg:h-32",
};

export const BrandLogo = ({
  size = "md",
  showWordmark = true,
  tone = "dark",
  className = "",
}) => {
  const light = tone === "light";
  const src = showWordmark
    ? light
      ? logoOnLight
      : logoOnDark
    : light
      ? iconOnLight
      : iconOnDark;
  return (
    <span
      className={`inline-flex select-none items-center ${className}`}
      data-testid="bidblitz-logo"
    >
      <img
        src={src}
        alt="BidBlitz"
        draggable="false"
        className={`${SIZES[size] || SIZES.md} w-auto max-w-full flex-shrink-0`}
      />
    </span>
  );
};

export default BrandLogo;
