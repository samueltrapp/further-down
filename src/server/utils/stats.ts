import { ArmorType } from "../../types/equipables/armors.ts";
import { StatsType } from "../../types/individual/stats.ts";
import { StatCategory } from "../../types/events/skill.ts";
import { trunc } from "./battle.ts";

export const speedMultiplier = (finesse: number) => finesse * 0.12 + 0.6;
export const lifeMultiplier = (protection: number) => protection * 0.36 + 3.6;

/* Updates protection, finesse, and all derived life/speed stats from the equipped armor. */
export function deriveArmorStats(
  stats: StatsType,
  armor: ArmorType | null,
): StatsType {
  if (!armor) return stats;

  const maxLife = trunc(stats.core.vitality * lifeMultiplier(armor.protection));
  const currentLife = trunc((stats.core.life / stats.core.maxLife) * maxLife);

  const maxSpeed = trunc(
    stats.core.initiative * speedMultiplier(armor.finesse),
  );

  stats.core.life = currentLife;
  stats.core.maxLife = maxLife;
  stats.core.speed = maxSpeed;
  stats.core.maxSpeed = maxSpeed;

  return stats;
}

/**
 * Validates a client-submitted stat allocation: only the targeted category
 * may change, every change within it must be a non-negative whole point, and
 * the total points spent can't exceed what the character has pending for
 * that category. Prevents a client from granting itself arbitrary stats.
 */
export function validateStatAllocation(
  currentStats: StatsType,
  proposedStats: unknown,
  category: StatCategory,
  pendingPoints: number,
): boolean {
  if (
    pendingPoints <= 0 ||
    !proposedStats ||
    typeof proposedStats !== "object" ||
    Array.isArray(proposedStats)
  ) {
    return false;
  }

  const categories = Object.keys(currentStats) as StatCategory[];
  if (!categories.includes(category)) return false;
  const proposed = proposedStats as Record<string, unknown>;

  return categories.every((key) => {
    const currentGroup = currentStats[key] as unknown as Record<string, number>;
    const group = proposed[key];
    if (!group || typeof group !== "object" || Array.isArray(group)) {
      return false;
    }
    const proposedGroup = group as Record<string, unknown>;

    if (key !== category) {
      /* Stats outside the allocated category must be left untouched. */
      return Object.keys(currentGroup).every(
        (statKey) => currentGroup[statKey] === proposedGroup[statKey],
      );
    }

    let pointsSpent = 0;
    for (const statKey of Object.keys(currentGroup)) {
      const value = proposedGroup[statKey];
      if (typeof value !== "number") return false;
      if (
        key === "core" &&
        statKey !== "vitality" &&
        statKey !== "initiative" &&
        value !== currentGroup[statKey]
      ) {
        return false;
      }
      const delta = value - currentGroup[statKey];
      if (!Number.isInteger(delta) || delta < 0) {
        return false;
      }
      pointsSpent += delta;
    }

    return pointsSpent <= pendingPoints;
  });
}
