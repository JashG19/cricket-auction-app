import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { PlayerSearch } from "../PlayerSearch";

const groupsById = new Map([
  ["g1", { id: "g1", group_name: "A" }],
  ["g2", { id: "g2", group_name: "D" }],
]);
const teamsById = new Map([["t1", { id: "t1", team_name: "7 Wide Maaf" }]]);
const players = [
  { id: "1", player_name: "Smit Oza", group_id: "g1", soldTo: "t1" },
  { id: "2", player_name: "Malay Oza", group_id: "g2" },
  { id: "3", player_name: "Sajil Shah", group_id: "g1", unsold: true },
  { id: "4", player_name: "Jeet Dave", group_id: "g2" },
];

const setup = (props = {}) => {
  const onSelect = vi.fn();
  render(
    <PlayerSearch
      players={players}
      groupsById={groupsById}
      teamsById={teamsById}
      currentPlayerId="4"
      onSelect={onSelect}
      {...props}
    />,
  );
  const input = screen.getByLabelText("Search player to bring up for auction");
  return { onSelect, input };
};

afterEach(cleanup);

describe("PlayerSearch", () => {
  it("shows nothing until something is typed", () => {
    setup();
    expect(screen.queryByRole("list")).toBeNull();
  });

  it("matches names case-insensitively and shows status", () => {
    const { input } = setup();
    fireEvent.change(input, { target: { value: "OZA" } });
    expect(screen.getByText("Malay Oza")).toBeTruthy();
    expect(screen.getByText("Smit Oza")).toBeTruthy();
    expect(screen.getByText("Sold · 7 Wide Maaf")).toBeTruthy();
  });

  it("brings up the first player that can be auctioned on Enter, skipping sold ones", () => {
    const { input, onSelect } = setup();
    fireEvent.change(input, { target: { value: "oza" } });
    fireEvent.keyDown(input, { key: "Enter" });
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(onSelect.mock.calls[0][0].player_name).toBe("Malay Oza");
    expect(input.value).toBe("");
  });

  it("never selects a sold player, even when clicked", () => {
    const { input, onSelect } = setup();
    fireEvent.change(input, { target: { value: "smit" } });
    fireEvent.click(screen.getByText("Smit Oza"));
    fireEvent.keyDown(input, { key: "Enter" });
    expect(onSelect).not.toHaveBeenCalled();
  });

  it("lets an unsold player be picked for re-auction", () => {
    const { input, onSelect } = setup();
    fireEvent.change(input, { target: { value: "sajil" } });
    expect(screen.getByText("Unsold")).toBeTruthy();
    fireEvent.keyDown(input, { key: "Enter" });
    expect(onSelect.mock.calls[0][0].id).toBe("3");
  });

  it("matches several words in any order", () => {
    const { input, onSelect } = setup();
    fireEvent.change(input, { target: { value: "dave jeet" } });
    expect(screen.getByText("On screen")).toBeTruthy();
    fireEvent.keyDown(input, { key: "Enter" });
    expect(onSelect.mock.calls[0][0].id).toBe("4");
  });

  it("does nothing on Enter when there is no match", () => {
    const { input, onSelect } = setup();
    fireEvent.change(input, { target: { value: "zzz" } });
    expect(screen.getByText("No player found")).toBeTruthy();
    fireEvent.keyDown(input, { key: "Enter" });
    expect(onSelect).not.toHaveBeenCalled();
  });

  it("clears on Escape", () => {
    const { input } = setup();
    fireEvent.change(input, { target: { value: "oza" } });
    fireEvent.keyDown(input, { key: "Escape" });
    expect(input.value).toBe("");
  });
});
