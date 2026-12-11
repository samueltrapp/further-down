import { ActionCtx } from "../../../types/events/actionCtx.ts";
import { armorMap } from "../../../shared/definitions/armors/sets.ts";
import { trunc } from "../../utils/battle.ts";
import { getModifiedMitigation } from "../resolution/mitigation.ts";
import { processDotDamage } from "./dot.ts";

const calcBladedMitigation = (ctx: ActionCtx, targetId: string): number => {
  const character = ctx.characters[targetId];
  if (!character?.stats || !character.equipped.armor) return 0;
  const armor = armorMap.get(character.equipped.armor);
  if (!armor) return 0;
  return trunc(
    armor.block + getModifiedMitigation(armor, "bladed", character.stats),
  );
};

export const processBleedDamage = (ctx: ActionCtx): ActionCtx =>
  processDotDamage(ctx, {
    special: "bleed",
    verb: "bleeds",
    mitigation: calcBladedMitigation,
    computeRawDamage: (ctx, stack, flatDamage, scalingDamage) => {
      const ownerBladed =
        ctx.characters[stack.owner]?.stats.mastery.bladed ?? 0;
      return trunc((flatDamage + ownerBladed * scalingDamage) * stack.value);
    },
  });
