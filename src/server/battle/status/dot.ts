import { ActionCtx } from "../../../types/events/actionCtx.ts";
import { EffectName, EffectType } from "../../../types/equipables/effects.ts";
import { effectMap } from "../../../shared/definitions/effects/sets.ts";
import { EffectStack } from "../../../types/individual/characters.ts";
import { limitToZero } from "../../utils/battle.ts";

export type DotConfig = {
  /* Which `effect.special` this processor reacts to (e.g. "bleed" / "burn"). */
  special: NonNullable<EffectType["special"]>;
  /* Verb used in the generated combat-log message (e.g. "bleeds" / "burns"). */
  verb: string;
  /* Flat + stat-scaled mitigation to subtract from the raw tick, before trunc/floor. */
  mitigation: (ctx: ActionCtx, targetId: string) => number;
  /* Returns the raw (pre-mitigation) damage for a single stack, or `null` to skip the tick. */
  computeRawDamage: (
    ctx: ActionCtx,
    stack: EffectStack,
    flatDamage: number,
    scalingDamage: number,
  ) => number | null;
  /* Optional side effect to run on the stack after a tick is applied (e.g. bookkeeping). */
  afterApply?: (ctx: ActionCtx, stack: EffectStack) => void;
};

/* Shared damage-over-time processor: finds the acting character's active effects
   matching `config.special`, applies per-stack damage (minus mitigation) to their
   life total, and logs a step message. Bleed and burn differ only in how raw
   damage is calculated and mitigated, which `config` captures. */
export const processDotDamage = (
  ctx: ActionCtx,
  config: DotConfig,
): ActionCtx => {
  const targetId = ctx.sourceId;
  const target = ctx.characters[targetId];
  if (!target) return ctx;

  const mitigation = config.mitigation(ctx, targetId);

  Object.entries(target.effects).forEach(([name, state]) => {
    const effectName = name as EffectName;
    const effectDef = effectMap.get(effectName);
    if (!effectDef || effectDef.special !== config.special || !state) return;

    const flatDamage = effectDef.flatDamage ?? 0;
    const scalingDamage = effectDef.scalingDamage ?? 0;

    state.stacks.forEach((stack) => {
      const rawDamage = config.computeRawDamage(
        ctx,
        stack,
        flatDamage,
        scalingDamage,
      );
      if (rawDamage === null) return;

      const actualDamage = limitToZero(rawDamage - mitigation);

      target.stats.core.life = limitToZero(
        target.stats.core.life - actualDamage,
      );
      const ownerName = ctx.characters[stack.owner]?.name ?? "unknown";
      ctx.messages.steps.push(
        `${target.name} ${config.verb} for ${actualDamage} (${rawDamage} - ${mitigation}) from ${effectName} (${ownerName}).`,
      );
      config.afterApply?.(ctx, stack);
    });
  });

  return ctx;
};
