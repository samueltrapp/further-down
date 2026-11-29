import { ManeuverType } from "../../../../types/equipables/maneuvers.ts";
import { EffectType } from "../../../../types/equipables/effects.ts";
import { createStatDeltaEffect } from "../../effects/effectFactories.ts";

const FIXED_DDG_REDUCTION = 20;
const SCALING_DDG_REDUCTION = 2;

/* Effect applied by the headbutt maneuver's "effect" steps. Reduces the
   target's evasion, scaled by the attacker's blunt mastery at the time of
   application. */
export const headbuttFx: EffectType = {
  name: "headbutt",
  type: "burden",
  durationType: "rounds",
  stackType: "escalate",
  tooltip: "Reduces EVA by 20 + 2.0[BLT]",
  ...createStatDeltaEffect({
    mutate: "target",
    direction: "decrease",
    get: (character) => character.stats.discipline.dodge,
    set: (character, value) => {
      character.stats.discipline.dodge = value;
    },
    computeMagnitude: (ctx, sourceId) => {
      const sourceBlt = ctx.characters[sourceId]?.stats.mastery.blunt ?? 0;
      return FIXED_DDG_REDUCTION + sourceBlt * SCALING_DDG_REDUCTION;
    },
  }),
};

export const headbutt: ManeuverType = {
  name: "headbutt",
  team: "player",
  description: "Significantly reduce the dodge of one target and yourself.",
  speedCost: 3,
  perspective: "other",
  targetMethod: "select",
  maxTargets: 1,
  steps: [
    {
      type: "effect",
      effect: "headbutt",
    },
    {
      type: "effect",
      effect: "headbutt",
      targetOverride: "self",
    },
  ],
  tags: ["burden"],
};
