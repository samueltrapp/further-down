import { TeamType } from "../../types/individual/characters.ts";

/**
 * Builds a `name -> entry` lookup map for equipable collections whose entries
 * carry their own `name` field (armors, weapons, maneuvers, enchantments,
 * blessings, effects). Keeps `sets.ts` files from hand-pairing `[name, entry]`
 * tuples.
 */
export function createCollectionMap<
  Name extends string,
  T extends { name: Name },
>(entries: readonly T[]): Map<Name, T> {
  return new Map(entries.map((entry) => [entry.name, entry]));
}

/** Returns the keys of `map` whose entry belongs to the given `team`. */
export function filterByTeam<Name extends string, T extends { team: TeamType }>(
  map: Map<Name, T>,
  team: TeamType,
): Name[] {
  return Array.from(map.keys()).filter((name) => map.get(name)?.team === team);
}
