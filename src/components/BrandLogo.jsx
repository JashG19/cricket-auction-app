import bidblitzIcon from "/brand/bidblitz-icon.svg";

/**
 * BidBlitz brand mark: lightning icon + "BidBlitz" wordmark.
 *
 * This is the one place the BidBlitz logo is drawn. To switch to a
 * designed logo file, drop it in public/brand/ and change this component.
 *
 * size: "sm" (header on phones), "md" (site header), "xl" (projector / LED wall)
 * showWordmark: false shows the icon only
 */
const SIZES = {
  sm: { icon: "w-8 h-8", text: "text-lg" },
  md: { icon: "w-10 h-10", text: "text-2xl" },
  xl: { icon: "w-16 h-16", text: "text-5xl" },
};

export const BrandLogo = ({ size = "md", showWordmark = true, className = "" }) => {
  const s = SIZES[size] || SIZES.md;
  return (
    <span
      className={`inline-flex items-center gap-2 select-none ${className}`}
      data-testid="bidblitz-logo"
    >
      <img
        src={bidblitzIcon}
        alt={showWordmark ? "" : "BidBlitz"}
        aria-hidden={showWordmark ? "true" : undefined}
        className={`${s.icon} flex-shrink-0 drop-shadow`}
      />
      {showWordmark && (
        <span
          className={`${s.text} font-black tracking-tight leading-none whitespace-nowrap`}
        >
          <span className="text-white">Bid</span>
          <span className="text-secondary">Blitz</span>
        </span>
      )}
    </span>
  );
};

export default BrandLogo;
