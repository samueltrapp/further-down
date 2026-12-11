import { StepType } from "../../../types/equipables/maneuvers.ts";
import { ActionCtx } from "../../../types/events/actionCtx.ts";
import { effectMap } from "../../../shared/definitions/effects/sets.ts";
import {
  DurationType,
  EffectName,
  EffectType,
} from "../../../types/equipables/effects.ts";
import {
  EffectStack,
  EffectState,
} from "../../../types/individual/characters.ts";

const createStack = (
  ctx: ActionCtx,
  sourceId: string,
  value: number,
  duration: number,
): EffectStack => ({
  value,
  duration,
  owner: sourceId,
  lastSpeedElapsed: ctx.speedElapsed,
});

type StackStrategy = (
  existingState: EffectState | undefined,
  newStack: EffectStack,
) => EffectState;

/* How a fresh stack is reconciled with any existing stacks of the same effect,
   keyed by the effect's `stackType`. Mirrors the pattern used in sideEffects.ts. */
const stackStrategies: Record<EffectType["stackType"], StackStrategy> = {
  /* Always override with a single fresh stack, ignoring any existing ones. */
  none: (_existingState, newStack) => ({ stacks: [newStack] }),
  /* Reset duration on this owner's existing stack, or add a new one. */
  refresh: (existingState, newStack) => {
    if (!existingState) return { stacks: [newStack] };
    const ownerStack = existingState.stacks.find(
      (stack) => stack.owner === newStack.owner,
    );
    if (ownerStack) {
      ownerStack.duration = newStack.duration;
    } else {
      existingState.stacks.push(newStack);
    }
    return existingState;
  },
  /* Increase the magnitude of this owner's existing stack, or add a new one. */
  escalate: (existingState, newStack) => {
    if (!existingState) return { stacks: [newStack] };
    const ownerStack = existingState.stacks.find(
      (stack) => stack.owner === newStack.owner,
    );
    if (ownerStack) {
      ownerStack.value += newStack.value;
    } else {
      existingState.stacks.push(newStack);
    }
    return existingState;
  },
  /* Always add a new, independently-tracked stack. */
  independent: (existingState, newStack) => {
    if (!existingState) return { stacks: [newStack] };
    existingState.stacks.push(newStack);
    return existingState;
  },
};

export const applyEffect = (
  ctx: ActionCtx,
  sourceId: string,
  targetIds: string[],
  effectName: EffectName,
  step?: StepType,
): ActionCtx => {
  const { characters } = ctx;

  targetIds.forEach((targetId) => {
    const target = characters[targetId];
    const effect = effectMap.get(effectName);
    if (!target || !effect) return;

    const existingState = target.effects[effectName];
    const duration = effect.duration ?? 1;

    const { ctx: newCtx, value } = effect.onApply(
      ctx,
      sourceId,
      targetId,
      step,
    );
    ctx = newCtx;
    if (value === 0) return;

    const newStack = createStack(ctx, sourceId, value, duration);
    target.effects[effectName] = stackStrategies[effect.stackType](
      existingState,
      newStack,
    );
  });

  return ctx;
};

export const removeEffects = (
  ctx: ActionCtx,
  trigger: DurationType,
): ActionCtx => {
  const { characters } = ctx;

  Object.values(characters).forEach((character) => {
    Object.entries(character.effects).forEach(([name, state]) => {
      const effectName = name as EffectName;
      const effectDef = effectMap.get(effectName);

      if (!effectDef || !state) {
        return;
      }

      if (effectDef.durationType !== trigger) {
        return;
      }

      /* battle trigger removes all matching effects immediately */
      if (trigger === "battle") {
        state.stacks.forEach((stack) => {
          effectDef.onRemove(ctx, stack.owner, character.id, stack.value);
        });
        delete character.effects[effectName];
        return;
      }

      /* turns/rounds: decrement each stack's remaining duration, removing
         and reversing each expired stack individually */
      for (let i = state.stacks.length - 1; i >= 0; i--) {
        const stack = state.stacks[i];
        stack.duration -= 1;
        if (stack.duration <= 0) {
          effectDef.onRemove(ctx, stack.owner, character.id, stack.value);
          state.stacks.splice(i, 1);
        }
      }

      if (state.stacks.length === 0) {
        delete character.effects[effectName];
      }
    });
  });

  return ctx;
};
