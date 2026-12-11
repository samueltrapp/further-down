import { EnchantmentType } from "../../../../types/equipables/enchantments.ts";
import { EffectType } from "../../../../types/equipables/effects.ts";
import { createStatDeltaEffect } from "../../effects/effectFactories.ts";

/* Effect applied by the sharpen the blade enchantment. Gains bladed mastery
   whenever the caster's attack connects. */
export const sharpenTheBladeFx: EffectType = {
  name: "sharpen the blade",
  type: "favor",
  durationType: "rounds",
  stackType: "escalate",
  tooltip: "Gain 1 BLD every time you hit. Lasts until end of round.",
  ...createStatDeltaEffect({
    mutate: "source",
    direction: "increase",
    get: (character) => character.stats.mastery.bladed,
    set: (character, value) => {
      character.stats.mastery.bladed = value;
    },
    computeMagnitude: (ctx) => {
      const hit = Array.from(ctx.instance.values()).some(
        (instanceDtl) => !instanceDtl.evaded,
      );
      return hit ? 1 : 0;
    },
  }),
};

export const sharpenTheBlade: EnchantmentType = {
  name: "sharpen the blade",
  description: "Each hit increases your BLD by 1 until the end of the round.",
  socketType: "weapon",
  selection: "self",
  trigger: "attack",
  priority: 0,
  effect: sharpenTheBladeFx,
};
