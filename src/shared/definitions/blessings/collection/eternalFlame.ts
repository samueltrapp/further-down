import { BlessingType } from "../../../../types/equipables/blessings.ts";
import { createDotEffect } from "../../effects/effectFactories.ts";

/* Effect applied by the eternal flame blessing. */
export const eternalFlameFx = createDotEffect({
  name: "eternal flame",
  special: "burn",
  stackType: "escalate",
  flatDamage: 0.05,
  scalingDamage: 0.05,
  tooltip:
    "Burns for elemental damage each turn. Stacks increase damage per speed.",
});

export const eternalFlame: BlessingType = {
  name: "eternal flame",
  description:
    "At the start of each round, sears every enemy with a small, lingering burn.",
  trigger: "round-start",
  selection: "all-enemies",
  effect: eternalFlameFx,
  priority: 0,
};
