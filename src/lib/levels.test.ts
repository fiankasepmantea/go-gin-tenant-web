import { describe, expect, it } from "vitest";
import { groupsBelow, levelLimit, positionsBelow } from "./levels";
import type { Group, Position } from "./types";

const group = (name: string, rank: number): Group => ({ group_id: name, name, description: "", default_rank: rank });
const position = (name: string, level: number): Position => ({ position_id: name, name, level, description: "" });

describe("levels", () => {
  const groups = [group("admin", 0), group("kapolsek", 50), group("wakapolsek", 40), group("anggota", 10)];
  const positions = [position("Kapolsek", 50), position("Wakapolsek", 40), position("Anggota", 10)];

  it("has no limit for a user who decides permissions", () => {
    expect(levelLimit(true, 50)).toBeNull();
    expect(groupsBelow(groups, null)).toHaveLength(4);
    expect(positionsBelow(positions, null)).toHaveLength(3);
  });

  it("offers only what is below the own level", () => {
    const limit = levelLimit(false, 50);
    expect(groupsBelow(groups, limit).map((g) => g.name)).toEqual(["wakapolsek", "anggota"]);
    expect(positionsBelow(positions, limit).map((p) => p.name)).toEqual(["Wakapolsek", "Anggota"]);
  });

  it("keeps the list of the API when the level is not known", () => {
    expect(levelLimit(false, null)).toBe(0);
    expect(groupsBelow(groups, 0)).toHaveLength(4);
    expect(positionsBelow(positions, 0)).toHaveLength(3);
  });
});
