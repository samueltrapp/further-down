import { PlayerType, EnemyType } from "../../../types/individual/characters.ts";
import {
  ApplyFnType,
  DurationType,
  EffectName,
  EffectType,
  RemoveFnType,
} from "../../../types/equipables/effects.ts";
import { EffectStep, StepType } from "../../../types/equipables/maneuvers.ts";
import { ActionCtx } from "../../../types/events/actionCtx.ts";

type CharacterLike = PlayerType | EnemyType;

/**
 * Shared shape for damage-over-time burdens (`combustion`, `lacerate`,
 * `eternal flame`): the actual per-tick damage math lives in
 * `server/battle/status/{burn,bleed,dot}.ts`, reading the `flatDamage`/
 * `scalingDamage` fields below, so `onApply` only has to record how many
 * stacks were applied (from the triggering `EffectStep`, defaulting to 1)
 * and `onRemove` is a no-op.
 */
export function createDotEffect(config: {
  name: EffectName;
  special: "burn" | "bleed";
  stackType: EffectType["stackType"];
  durationType?: DurationType;
  flatDamage: number;
  scalingDamage: number;
  tooltip: string;
}): EffectType {
  const onApply: ApplyFnType = (ctx, _sourceId, _targetId, step) => ({
    ctx,
    value: (step as EffectStep | undefined)?.stacks ?? 1,
  });
  const onRemove: RemoveFnType = (ctx) => ctx;

  return {
    name: config.name,
    type: "burden",
    special: config.special,
    stackType: config.stackType,
    durationType: config.durationType ?? "rounds",
    flatDamage: config.flatDamage,
    scalingDamage: config.scalingDamage,
    tooltip: config.tooltip,
    onApply,
    onRemove,
  };
}

/**
 * Shared shape for effects that add or subtract a computed, non-negative
 * magnitude to/from a single numeric stat on application, then reverse the
 * exact same magnitude on removal (`headbutt`, `gossamer`, `tall shadow`,
 * `sharpen the blade`). Callers supply `computeMagnitude` for their own
 * flat/scaling/conditional formula, a `get`/`set` pair for the stat being
 * modified, which character (`source` or `target`) is mutated, and whether
 * applying increases or decreases that stat.
 */
export function createStatDeltaEffect(config: {
  mutate: "source" | "target";
  direction: "increase" | "decrease";
  get: (character: CharacterLike) => number;
  set: (character: CharacterLike, value: number) => void;
  computeMagnitude: (
    ctx: ActionCtx,
    sourceId: string,
    targetId: string,
    step?: StepType,
  ) => number;
}): Pick<EffectType, "onApply" | "onRemove"> {
  const { mutate, direction, get, set, computeMagnitude } = config;
  const sign = direction === "increase" ? 1 : -1;
  const resolveId = (sourceId: string, targetId: string) =>
    mutate === "source" ? sourceId : targetId;

  const onApply: ApplyFnType = (ctx, sourceId, targetId, step) => {
    const character = ctx.characters[resolveId(sourceId, targetId)];
    if (!character) return { ctx, value: 0 };

    const magnitude = computeMagnitude(ctx, sourceId, targetId, step);
    if (magnitude === 0) return { ctx, value: 0 };

    set(character, get(character) + sign * magnitude);
    return { ctx, value: magnitude };
  };

  const onRemove: RemoveFnType = (ctx, sourceId, targetId, value) => {
    const character = ctx.characters[resolveId(sourceId, targetId)];
    if (character) set(character, get(character) - sign * value);
    return ctx;
  };

  return { onApply, onRemove };
}
