import { ManeuverType } from "../../../../types/equipables/maneuvers.ts";
import { createDotEffect } from "../../effects/effectFactories.ts";

/* Effect applied by the combustion maneuver's "effect" step. */
export const combustionFx = createDotEffect({
  name: "combustion",
  special: "burn",
  stackType: "independent",
  flatDamage: 0.2,
  scalingDamage: 0.15,
  tooltip:
    "Burns for elemental damage each turn. Stacks increase damage per speed.",
});

export const combustion: ManeuverType = {
  name: "combustion",
  team: "player",
  description: "Set a unit on fire",
  speedCost: 4,
  perspective: "other",
  targetMethod: "select",
  maxTargets: 1,
  steps: [
    {
      type: "effect",
      effect: "combustion",
      stacks: 1,
    },
  ],
  tags: ["burden", "elemental", "dot", "single"],
};
