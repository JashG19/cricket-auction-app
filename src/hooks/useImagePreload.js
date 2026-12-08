import { useEffect, useRef } from "react";

/**
 * Downloads pictures in the background so they show at once when needed.
 *
 * `urls` are fetched in order, `concurrency` at a time, so the first ones
 * (put the most likely to be needed first) are ready soonest and the venue
 * network is not flooded. Loaded Image objects are kept for the page's life,
 * which keeps them in the browser's memory cache. Already requested URLs are
 * skipped when the list changes.
 */
export function useImagePreload(urls, { concurrency = 2 } = {}) {
  const requestedRef = useRef(new Map());
  const key = (urls || []).filter(Boolean).join("\n");

  useEffect(() => {
    if (typeof Image === "undefined") return undefined;
    const queue = key
      ? key.split("\n").filter((url) => !requestedRef.current.has(url))
      : [];
    let cancelled = false;
    let active = 0;

    const next = () => {
      while (!cancelled && active < concurrency && queue.length > 0) {
        const url = queue.shift();
        if (requestedRef.current.has(url)) continue;
        const img = new Image();
        img.decoding = "async";
        requestedRef.current.set(url, img);
        active += 1;
        const done = () => {
          active -= 1;
          next();
        };
        img.onload = done;
        img.onerror = done;
        img.src = url;
      }
    };
    next();

    return () => {
      cancelled = true;
    };
  }, [key, concurrency]);
}
