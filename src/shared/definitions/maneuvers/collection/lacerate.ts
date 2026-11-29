import { ManeuverType } from "../../../../types/equipables/maneuvers.ts";
import { createDotEffect } from "../../effects/effectFactories.ts";

/* Effect applied by the lacerate maneuver's "effect" step. */
export const lacerateFx = createDotEffect({
  name: "lacerate",
  special: "bleed",
  stackType: "independent",
  flatDamage: 5,
  scalingDamage: 1,
  tooltip: "Bleeds for bladed damage each turn. Stacks increase damage.",
});

export const lacerate: ManeuverType = {
  name: "lacerate",
  team: "player",
  description: "Cut an enemy, causing them to bleed",
  speedCost: 4,
  perspective: "other",
  targetMethod: "select",
  maxTargets: 1,
  steps: [
    {
      type: "effect",
      effect: "lacerate",
      stacks: 1,
    },
  ],
  tags: ["burden", "bladed", "dot", "single"],
};
