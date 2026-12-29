import type { Group, Position } from "./types";

// What a user may choose when adding or changing people: a user who decides permissions chooses anything; every
// other user chooses only what is below their own level (a group whose default level, or a position whose level,
// is lower than theirs). limit is that level, or null when there is no limit. A limit of 0 means the level is not
// known or the user has none: the list the API sent is then used as it is, because the API already limits it.

/** The level below which a user chooses, or null for a user who decides permissions (no limit). */
export function levelLimit(canTenant: boolean, myRank: number | null): number | null {
  return canTenant ? null : (myRank ?? 0);
}

/** Groups the user may give to others: a default level above 0 and below their own. */
export function groupsBelow(groups: Group[], limit: number | null): Group[] {
  if (limit === null || limit <= 0) return groups;
  return groups.filter((g) => (g.default_rank ?? 0) > 0 && (g.default_rank ?? 0) < limit);
}

/** Positions the user may give to others: a level below their own. */
export function positionsBelow(positions: Position[], limit: number | null): Position[] {
  if (limit === null || limit <= 0) return positions;
  return positions.filter((p) => p.level < limit);
}
