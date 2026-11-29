import { EnchantmentType } from "../../../../types/equipables/enchantments.ts";
import { EffectType } from "../../../../types/equipables/effects.ts";
import { ActionCtx } from "../../../../types/events/actionCtx.ts";
import { createStatDeltaEffect } from "../../effects/effectFactories.ts";

const FLAT_DODGE_PER_STACK = 8;
const SCALING_DODGE_PER_STACK = 0.1;

/* Effect applied by the tall shadow enchantment. Grants evasion, scaled by
   the defender's plating mastery, whenever an attack against them misses. */
export const tallShadowFx: EffectType = {
  name: "tall shadow",
  type: "favor",
  durationType: "rounds",
  stackType: "escalate",
  tooltip: "Gain evasion every time an attack misses you.",
  ...createStatDeltaEffect({
    mutate: "target",
    direction: "increase",
    get: (character) => character.stats.discipline.dodge,
    set: (character, value) => {
      character.stats.discipline.dodge = value;
    },
    computeMagnitude: (ctx, _sourceId, targetId) => {
      const target = ctx.characters[targetId];
      const targetInstance = ctx.instance.get(targetId);
      if (!target || !targetInstance?.evaded) return 0;
      return (
        FLAT_DODGE_PER_STACK +
        target.stats.mastery.plating * SCALING_DODGE_PER_STACK
      );
    },
  }),
};

const onTrigger = (ctx: ActionCtx, selection: string): ActionCtx => {
  const { instance, characters } = ctx;
  const defenderInstance = instance.get(selection);
  if (defenderInstance?.evaded) {
    const defender = characters[selection];
    ctx.messages.steps.push(`${defender.name} // TALL SHADOW`);
  }

  return ctx;
};

export const tallShadow: EnchantmentType = {
  name: "tall shadow",
  description: "Gain dodge whenever you evade an attack.",
  socketType: "armor",
  trigger: "defend",
  selection: "self",
  priority: 15,
  effect: tallShadowFx,
  onTrigger,
};
