import { ActionCtx } from "../../../types/events/actionCtx.ts";
import { armorMap } from "../../../shared/definitions/armors/sets.ts";
import { trunc } from "../../utils/battle.ts";
import { getModifiedMitigation } from "../resolution/mitigation.ts";
import { processDotDamage } from "./dot.ts";

const calcElementalMitigation = (ctx: ActionCtx, targetId: string): number => {
  const character = ctx.characters[targetId];
  if (!character?.stats || !character.equipped.armor) return 0;

  const armor = armorMap.get(character.equipped.armor);
  if (!armor) return 0;
  return trunc(
    armor.block + getModifiedMitigation(armor, "elemental", character.stats),
  );
};

export const processBurnDamage = (ctx: ActionCtx): ActionCtx =>
  processDotDamage(ctx, {
    special: "burn",
    verb: "burns",
    mitigation: calcElementalMitigation,
    computeRawDamage: (ctx, stack, flatDamage, scalingDamage) => {
      const elapsed = ctx.speedElapsed - (stack.lastSpeedElapsed ?? 0);
      if (elapsed <= 0) return null;

      const ownerElemental =
        ctx.characters[stack.owner]?.stats.mastery.elemental ?? 0;
      return trunc(
        (flatDamage + ownerElemental * scalingDamage) * stack.value * elapsed,
      );
    },
    afterApply: (ctx, stack) => {
      stack.lastSpeedElapsed = ctx.speedElapsed;
    },
  });
