/**
 * Declares an equipable category's full name list as two team-partitioned
 * groups (entries only ever used by players vs. only ever used by enemies).
 * Replaces the hand-duplicated `Player<X>Name`/`Enemy<X>Name` const-array +
 * type-alias + union boilerplate that `armors.ts`, `weapons.ts`, and
 * `maneuvers.ts` each used to repeat.
 */
export function defineTeamNames<
  const Player extends readonly string[],
  const Enemy extends readonly string[],
>(player: Player, enemy: Enemy) {
  return {
    player,
    enemy,
    all: [...player, ...enemy] as [...Player, ...Enemy],
  };
}
