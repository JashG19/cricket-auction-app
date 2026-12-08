import { useLayoutEffect, useRef, useState } from "react";

/**
 * An <img> for pictures that change in place during the auction (the player
 * on screen, the buying team's logo).
 *
 * A plain <img> whose src changes keeps showing the OLD picture until the new
 * file has downloaded, so the previous player's photo sat next to the next
 * player's name for seconds. Keying by src gives each picture a fresh element:
 * it stays transparent until it has loaded (whatever is behind it, such as the
 * initial-letter placeholder, shows meanwhile) and a failed picture only hides
 * itself, not the next player's photo too.
 */
function LiveImageInner({ src, className = "", onError, ...rest }) {
  const imgRef = useRef(null);
  const [status, setStatus] = useState("loading");

  // A picture already in the browser cache can finish before React's onLoad
  // handler runs, so check once on mount
  useLayoutEffect(() => {
    const img = imgRef.current;
    if (img?.complete && img.naturalWidth > 0) setStatus("loaded");
  }, []);

  if (status === "error") return null;

  return (
    <img
      {...rest}
      ref={imgRef}
      src={src}
      decoding="async"
      data-status={status}
      className={`${className} transition-opacity duration-200 ${
        status === "loaded" ? "opacity-100" : "opacity-0"
      }`}
      onLoad={() => setStatus("loaded")}
      onError={(e) => {
        setStatus("error");
        onError?.(e);
      }}
    />
  );
}

export function LiveImage({ src, ...props }) {
  if (!src) return null;
  return <LiveImageInner key={src} src={src} {...props} />;
}
