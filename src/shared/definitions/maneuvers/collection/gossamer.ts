import { ManeuverType } from "../../../../types/equipables/maneuvers.ts";
import { EffectType } from "../../../../types/equipables/effects.ts";
import { createStatDeltaEffect } from "../../effects/effectFactories.ts";
import { trunc } from "../../../../server/utils/battle.ts";

const DODGE_BASE = 10;
const DODGE_SCALING = 0.25;

/* Effect applied by the gossamer maneuver's "effect" step. Grants the
   target evasion, scaled by the caster's plating mastery at the time of
   application. */
export const gossamerFx: EffectType = {
  name: "gossamer",
  type: "favor",
  durationType: "rounds",
  stackType: "escalate",
  tooltip:
    "Grants 10 + (25% caster's plating) evasion until the end of the round",
  ...createStatDeltaEffect({
    mutate: "target",
    direction: "increase",
    get: (character) => character.stats.discipline.dodge,
    set: (character, value) => {
      character.stats.discipline.dodge = value;
    },
    computeMagnitude: (ctx, sourceId) => {
      const source = ctx.characters[sourceId];
      if (!source) return 0;
      return DODGE_BASE + trunc(source.stats.mastery.plating * DODGE_SCALING);
    },
  }),
};

export const gossamer: ManeuverType = {
  name: "gossamer",
  team: "player",
  description: "Grants an ally evasion until the end of the round",
  speedCost: 8,
  perspective: "own",
  targetMethod: "select",
  maxTargets: 1,
  steps: [
    {
      type: "effect",
      effect: "gossamer",
      stacks: 1,
    },
  ],
  tags: ["favor"],
};
