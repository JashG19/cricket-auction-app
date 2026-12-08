import bidblitzIcon from "/brand/bidblitz-logo.svg";

/**
 * BidBlitz brand mark: gavel-and-bolt app icon + italic "BidBlitz" wordmark,
 * matching the BidBlitz trailer.
 *
 * This is the one place the BidBlitz logo is drawn. To switch to a
 * designed logo file, drop it in public/brand/ and change this component.
 *
 * size: "sm" (header on phones), "md" (site header), "lg" (login, footers),
 *       "xl" (projector / LED wall), "hero" (home page)
 * showWordmark: false shows the icon only
 * stacked: icon above the wordmark
 */
const SIZES = {
  sm: { icon: "w-8 h-8", text: "text-lg" },
  md: { icon: "w-10 h-10", text: "text-2xl" },
  lg: { icon: "w-14 h-14", text: "text-4xl" },
  xl: { icon: "w-16 h-16", text: "text-5xl" },
  hero: { icon: "w-20 h-20 sm:w-24 sm:h-24", text: "text-5xl sm:text-7xl" },
};

export const BrandLogo = ({
  size = "md",
  showWordmark = true,
  stacked = false,
  className = "",
}) => {
  const s = SIZES[size] || SIZES.md;
  return (
    <span
      className={`inline-flex select-none ${
        stacked ? "flex-col items-start gap-4" : "items-center gap-2.5"
      } ${className}`}
      data-testid="bidblitz-logo"
    >
      <img
        src={bidblitzIcon}
        alt={showWordmark ? "" : "BidBlitz"}
        aria-hidden={showWordmark ? "true" : undefined}
        className={`${s.icon} flex-shrink-0 drop-shadow-lg`}
      />
      {showWordmark && (
        <span className={`${s.text} bb-wordmark`}>
          <span className="text-white">Bid</span>
          <span className="text-secondary">Blitz</span>
        </span>
      )}
    </span>
  );
};

export default BrandLogo;
