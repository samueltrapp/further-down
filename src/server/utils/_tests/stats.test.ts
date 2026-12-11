import { describe, expect, it, vi } from "vitest";
import {
  blankStats,
  makeConnection,
  makeEnemy,
  makeGame,
  makePlayer,
} from "../../../shared/_tests/testUtils.ts";
import { TakeStatsType } from "../../../types/events/skill.ts";
import { takeStats } from "../../events/rewards.ts";
import { validateStatAllocation } from "../stats.ts";

describe("validateStatAllocation", () => {
  it("accepts valid allocations in each category", () => {
    const current = blankStats();
    const proposed = structuredClone(current);
    proposed.core.vitality++;
    proposed.core.initiative++;
    expect(validateStatAllocation(current, proposed, "core", 2)).toBe(true);

    proposed.core = { ...current.core };
    proposed.discipline.martial++;
    expect(validateStatAllocation(current, proposed, "discipline", 1)).toBe(
      true,
    );

    proposed.discipline = { ...current.discipline };
    proposed.mastery.bladed++;
    expect(validateStatAllocation(current, proposed, "mastery", 1)).toBe(true);
  });

  it.each(["life", "maxLife", "speed", "maxSpeed"] as const)(
    "rejects changes to derived core stat %s",
    (stat) => {
      const current = blankStats();
      const proposed = structuredClone(current);
      proposed.core[stat]++;
      expect(validateStatAllocation(current, proposed, "core", 1)).toBe(false);
    },
  );

  it.each([null, undefined, {}, { core: null }, { core: [] }])(
    "rejects malformed stats: %s",
    (proposed) => {
      expect(validateStatAllocation(blankStats(), proposed, "core", 1)).toBe(
        false,
      );
    },
  );

  it.each(["3", null, true, [], {}, NaN, Infinity])(
    "rejects non-numeric or non-finite allocated values: %s",
    (value) => {
      const current = blankStats();
      const proposed = structuredClone(current);
      const stats = {
        ...proposed,
        mastery: { ...proposed.mastery, bladed: value },
      };
      expect(validateStatAllocation(current, stats, "mastery", 1)).toBe(false);
    },
  );

  it("rejects changes outside the category and allocations exceeding the budget", () => {
    const current = blankStats();
    const proposed = structuredClone(current);
    proposed.mastery.bladed++;
    expect(validateStatAllocation(current, proposed, "core", 1)).toBe(false);
    expect(validateStatAllocation(current, proposed, "mastery", 0)).toBe(false);
    proposed.mastery.bladed++;
    expect(validateStatAllocation(current, proposed, "mastery", 1)).toBe(false);
    proposed.mastery.bladed = -1;
    expect(validateStatAllocation(current, proposed, "mastery", 1)).toBe(false);
  });
});

describe("takeStats", () => {
  it.each([null, undefined, {}, { core: null }])(
    "rejects malformed newStats without changing the character",
    (newStats) => {
      const player = makePlayer("player");
      player.pending.core = 1;
      const connection = makeConnection(makeGame(makeEnemy("enemy"), player));
      const emit = vi.spyOn(connection.socket, "emit");

      takeStats(connection, {
        newStats,
        category: "core",
        gameId: "game-1",
        characterId: "player",
      } as unknown as TakeStatsType);

      expect(emit).toHaveBeenCalledWith("error", {
        message: "Invalid stat allocation",
      });
      expect(connection.meta.games.get("game-1")!.characters!.player).toEqual(
        player,
      );
      expect(player.pending.core).toBe(1);
    },
  );

  it("rejects a null payload", () => {
    const connection = makeConnection(
      makeGame(makeEnemy("enemy"), makePlayer("player")),
    );
    const emit = vi.spyOn(connection.socket, "emit");
    takeStats(connection, null as unknown as TakeStatsType);
    expect(emit).toHaveBeenCalledWith("error", {
      message: "Invalid stat allocation",
    });
  });
});
