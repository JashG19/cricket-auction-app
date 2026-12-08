import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { renderHook } from "@testing-library/react";
import { LiveImage } from "../LiveImage";
import { useImagePreload } from "../../hooks/useImagePreload";
import { getAuctionImagesToPreload } from "../../utils/dataTransformUtils";

afterEach(cleanup);

describe("LiveImage", () => {
  it("stays hidden until the picture has loaded", () => {
    render(<LiveImage src="/a.jpg" alt="Player A" />);
    const img = screen.getByAltText("Player A");
    expect(img.className).toContain("opacity-0");
    fireEvent.load(img);
    expect(img.className).toContain("opacity-100");
  });

  it("never shows the previous player's photo while the next one loads", () => {
    const { rerender } = render(<LiveImage src="/a.jpg" alt="photo" />);
    const first = screen.getByAltText("photo");
    fireEvent.load(first);

    rerender(<LiveImage src="/b.jpg" alt="photo" />);
    const second = screen.getByAltText("photo");
    // A fresh element, not the old one with a new src
    expect(second).not.toBe(first);
    expect(second.getAttribute("src")).toBe("/b.jpg");
    expect(second.className).toContain("opacity-0");
  });

  it("a broken photo hides only itself, not the next player's", () => {
    const { rerender, container } = render(<LiveImage src="/broken.jpg" alt="photo" />);
    fireEvent.error(screen.getByAltText("photo"));
    expect(container.querySelector("img")).toBeNull();

    rerender(<LiveImage src="/b.jpg" alt="photo" />);
    expect(screen.getByAltText("photo").getAttribute("src")).toBe("/b.jpg");
  });

  it("renders nothing without a src", () => {
    const { container } = render(<LiveImage src={null} alt="" />);
    expect(container.querySelector("img")).toBeNull();
  });
});

describe("useImagePreload", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("fetches URLs a few at a time, in order, and never twice", () => {
    const created = [];
    class FakeImage {
      constructor() {
        created.push(this);
      }
    }
    vi.stubGlobal("Image", FakeImage);

    const { rerender } = renderHook(({ urls }) => useImagePreload(urls), {
      initialProps: { urls: ["/1.png", "/2.png", "/3.png"] },
    });
    expect(created.map((img) => img.src)).toEqual(["/1.png", "/2.png"]);

    created[0].onload();
    expect(created.map((img) => img.src)).toEqual(["/1.png", "/2.png", "/3.png"]);

    rerender({ urls: ["/1.png", "/3.png", "/4.png"] });
    created[1].onerror();
    expect(created.map((img) => img.src)).toEqual([
      "/1.png",
      "/2.png",
      "/3.png",
      "/4.png",
    ]);
  });
});

describe("getAuctionImagesToPreload", () => {
  it("lists team logos first, then unsold players' photos, skipping sold ones", () => {
    const teams = [{ team_logo: "red.png" }, { team_logo: "" }];
    const players = [
      { player_name: "Sold Guy", photo_url: "https://x.test/sold.jpg", soldTo: "t1" },
      { player_name: "Was Unsold", photo_url: "https://x.test/u.jpg", unsold: true },
      { player_name: "Fresh", photo_url: "https://x.test/f.jpg" },
      { player_name: "No Photo Anywhere 123" },
    ];
    expect(getAuctionImagesToPreload(teams, players)).toEqual([
      "/images/team-logos/red.png",
      "https://x.test/f.jpg",
      "https://x.test/u.jpg",
    ]);
  });
});
