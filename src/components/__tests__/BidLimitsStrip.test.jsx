import { describe, it, expect, afterEach, vi } from "vitest";
import { render, screen, cleanup, act } from "@testing-library/react";
import { BidLimitsStrip } from "../BidLimitsStrip";
import { BID_LIMIT_STATUS as S } from "../../utils/bidLimits";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const t = (teamId, status, maxBid = 450) => ({
  teamId,
  teamName: teamId,
  teamLogo: null,
  status,
  maxBid,
});

const tiles = () =>
  [...screen.getByTestId("bid-limits-strip").querySelectorAll(".bid-tile")].map(
    (li) => li.getAttribute("aria-label"),
  );

// Banner text without the logos' fallback initials
const banner = () =>
  [...screen.getByRole("status").querySelectorAll("p")]
    .map((p) => p.textContent)
    .join(" | ");

describe("BidLimitsStrip", () => {
  it("tags every state for the audience", () => {
    render(
      <BidLimitsStrip
        playerId="p1"
        bid={400}
        limits={[
          t("Spurs", S.IN, 1200),
          t("Titans", S.LAST, 450),
          t("Kings", S.LIMIT, 400),
          t("Royals", S.OUT, 350),
          t("Giants", S.OUT, null),
          t("Lions", S.SQUAD_FULL, null),
          t("Hawks", S.GROUP_FULL, null),
        ]}
      />,
    );
    expect(tiles()).toEqual([
      "Spurs",
      "Titans – Last bid",
      "Kings – At max",
      "Royals – Out",
      "Giants – Out",
      "Lions – Full",
      "Hawks – Full",
    ]);
    const strip = screen.getByTestId("bid-limits-strip");
    // Only teams that are out get the red cross
    expect(strip.querySelectorAll(".bid-tile-cross")).toHaveLength(2);
    expect(strip.querySelector(".bid-tile-limit")).toBeTruthy();
    expect(strip.querySelector(".bid-tile-last")).toBeTruthy();
  });

  it("counts the teams still in the race", () => {
    render(
      <BidLimitsStrip
        playerId="p1"
        bid={400}
        limits={[t("a", S.IN), t("b", S.LIMIT), t("c", S.OUT), t("d", S.SQUAD_FULL)]}
      />,
    );
    const counter = screen.getByTestId("bid-counter");
    expect(counter.firstChild.textContent).toBe("2");
    expect(counter.lastChild.textContent).toBe("Head to head");
  });

  it("names the counter for many, two and one team left", () => {
    const { rerender } = render(
      <BidLimitsStrip playerId="p1" bid={400} limits={[t("a", S.IN), t("b", S.IN), t("c", S.IN)]} />,
    );
    const label = () => screen.getByTestId("bid-counter").lastChild.textContent;
    expect(label()).toBe("Teams left");
    rerender(<BidLimitsStrip playerId="p1" bid={400} limits={[t("a", S.IN), t("b", S.OUT), t("c", S.OUT)]} />);
    expect(label()).toBe("Last team");
    rerender(<BidLimitsStrip playerId="p1" bid={400} limits={[t("a", S.OUT), t("b", S.OUT), t("c", S.OUT)]} />);
    expect(label()).toBe("Teams left");
    expect(screen.getByTestId("bid-counter").firstChild.textContent).toBe("0");
    // A two-team auction isn't a "head to head" moment
    rerender(<BidLimitsStrip playerId="p1" bid={400} limits={[t("a", S.IN), t("b", S.IN)]} />);
    expect(label()).toBe("Teams left");
  });

  it("keeps every team in its own place so fans can find their logo", () => {
    render(
      <BidLimitsStrip
        playerId="p1"
        bid={400}
        limits={[t("a", S.OUT), t("b", S.IN), t("c", S.GROUP_FULL), t("d", S.LAST)]}
      />,
    );
    expect(tiles().map((x) => x[0])).toEqual(["a", "b", "c", "d"]);
  });

  it("calls out a team the moment it drops out, then hides the callout", () => {
    vi.useFakeTimers();
    const { rerender } = render(
      <BidLimitsStrip playerId="p1" bid={450} limits={[t("Spurs", S.LIMIT, 450)]} />,
    );
    expect(screen.queryByRole("status")).toBeNull();

    rerender(
      <BidLimitsStrip playerId="p1" bid={500} limits={[t("Spurs", S.OUT, 450)]} />,
    );
    expect(banner()).toBe("Spurs | Out · max ₹450");

    act(() => vi.advanceTimersByTime(2900));
    expect(screen.getByRole("status")).toBeTruthy();
    act(() => vi.advanceTimersByTime(200));
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("calls out every team that drops on the same bid", () => {
    const { rerender } = render(
      <BidLimitsStrip
        playerId="p1"
        bid={400}
        limits={[t("a", S.LAST, 450), t("b", S.LIMIT, 400), t("c", S.IN, 900)]}
      />,
    );
    rerender(
      <BidLimitsStrip
        playerId="p1"
        bid={500}
        limits={[t("a", S.OUT, 450), t("b", S.OUT, 400), t("c", S.IN, 900)]}
      />,
    );
    expect(banner()).toBe("2 teams out | a | max ₹450 | b | max ₹400");
  });

  it("adds to the callout on quick raises instead of replacing it", () => {
    vi.useFakeTimers();
    const { rerender } = render(
      <BidLimitsStrip
        playerId="p1"
        bid={400}
        limits={[t("a", S.LIMIT, 400), t("b", S.LIMIT, 450), t("c", S.IN, 900)]}
      />,
    );
    rerender(
      <BidLimitsStrip
        playerId="p1"
        bid={450}
        limits={[t("a", S.OUT, 400), t("b", S.LIMIT, 450), t("c", S.IN, 900)]}
      />,
    );
    act(() => vi.advanceTimersByTime(500));
    rerender(
      <BidLimitsStrip
        playerId="p1"
        bid={500}
        limits={[t("a", S.OUT, 400), t("b", S.OUT, 450), t("c", S.IN, 900)]}
      />,
    );
    expect(banner()).toBe("2 teams out | a | max ₹400 | b | max ₹450");
    // The timer restarts from the last drop-out
    act(() => vi.advanceTimersByTime(2900));
    expect(screen.getByRole("status")).toBeTruthy();
    act(() => vi.advanceTimersByTime(200));
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("names a team once if it drops, comes back on undo, and drops again", () => {
    const { rerender } = render(
      <BidLimitsStrip playerId="p1" bid={450} limits={[t("a", S.LIMIT, 450)]} />,
    );
    rerender(<BidLimitsStrip playerId="p1" bid={500} limits={[t("a", S.OUT, 450)]} />);
    rerender(<BidLimitsStrip playerId="p1" bid={450} limits={[t("a", S.LIMIT, 450)]} />);
    rerender(<BidLimitsStrip playerId="p1" bid={500} limits={[t("a", S.OUT, 450)]} />);
    expect(banner()).toBe("a | Out · max ₹450");
  });

  it("stays quiet on the first render (projector opened mid-bid)", () => {
    render(<BidLimitsStrip playerId="p1" bid={900} limits={[t("Spurs", S.OUT)]} />);
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("stays quiet when a new player comes up", () => {
    const { rerender } = render(
      <BidLimitsStrip playerId="p1" bid={450} limits={[t("Spurs", S.IN)]} />,
    );
    rerender(<BidLimitsStrip playerId="p2" bid={900} limits={[t("Spurs", S.OUT)]} />);
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("stays quiet when the bid is undone", () => {
    const { rerender } = render(
      <BidLimitsStrip playerId="p1" bid={500} limits={[t("Spurs", S.IN)]} />,
    );
    rerender(<BidLimitsStrip playerId="p1" bid={450} limits={[t("Spurs", S.OUT)]} />);
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("clears a callout when the next player comes up", () => {
    const { rerender } = render(
      <BidLimitsStrip playerId="p1" bid={450} limits={[t("Spurs", S.LIMIT)]} />,
    );
    rerender(<BidLimitsStrip playerId="p1" bid={500} limits={[t("Spurs", S.OUT)]} />);
    expect(screen.getByRole("status")).toBeTruthy();
    rerender(<BidLimitsStrip playerId="p2" bid={200} limits={[t("Spurs", S.IN)]} />);
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("shows a team logo when there is one, with the initial behind it", () => {
    render(
      <BidLimitsStrip
        playerId="p1"
        bid={400}
        limits={[{ ...t("Spurs", S.IN), teamLogo: "spurs.png" }]}
      />,
    );
    const li = screen.getByTestId("bid-limits-strip").querySelector(".bid-tile");
    expect(li.querySelector("img").getAttribute("src")).toContain("spurs.png");
    expect(li.querySelector(".bid-logo-initial").textContent).toBe("S");
  });
});
