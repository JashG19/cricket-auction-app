import { describe, it, expect, afterEach, vi } from "vitest";
import { render, screen, cleanup, act, within } from "@testing-library/react";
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
  within(screen.getByTestId("bid-limits-strip"))
    .getAllByRole("listitem")
    // name + label lines (skip the logo's fallback initial)
    .map((li) => [...li.querySelectorAll("p")].map((p) => p.textContent).join(""));

describe("BidLimitsStrip", () => {
  it("labels every state for the audience", () => {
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
      "SpursMax ₹1,200",
      "TitansLast bid ₹450",
      "KingsAt max ₹400",
      "RoyalsOut · max ₹350",
      "GiantsOut",
      "LionsSquad full",
      "HawksGroup full",
    ]);
  });

  it("counts the teams still in the race", () => {
    render(
      <BidLimitsStrip
        playerId="p1"
        bid={400}
        limits={[t("a", S.IN), t("b", S.LIMIT), t("c", S.OUT), t("d", S.SQUAD_FULL)]}
      />,
    );
    expect(screen.getByText(/In the race/).nextSibling.textContent).toBe("2 / 4");
  });

  it("moves teams that are out to the end", () => {
    render(
      <BidLimitsStrip
        playerId="p1"
        bid={400}
        limits={[t("a", S.OUT), t("b", S.IN), t("c", S.GROUP_FULL), t("d", S.LAST)]}
      />,
    );
    expect(tiles().map((x) => x[0])).toEqual(["b", "d", "a", "c"]);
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
    expect(screen.getByRole("status").textContent).toBe(
      "Spurs can't go beyond ₹450",
    );

    act(() => vi.advanceTimersByTime(2600));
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
    const text = screen.getByRole("status").textContent;
    expect(text).toContain("a can't go beyond ₹450");
    expect(text).toContain("b can't go beyond ₹400");
    expect(text).not.toContain("c can't");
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
    const text = screen.getByRole("status").textContent;
    expect(text).toContain("a can't go beyond ₹400");
    expect(text).toContain("b can't go beyond ₹450");
    // The timer restarts from the last drop-out
    act(() => vi.advanceTimersByTime(2400));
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
    expect(screen.getByRole("status").textContent).toBe("a can't go beyond ₹450");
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
    const li = within(screen.getByTestId("bid-limits-strip")).getByRole("listitem");
    expect(li.querySelector("img").getAttribute("src")).toContain("spurs.png");
  });
});
