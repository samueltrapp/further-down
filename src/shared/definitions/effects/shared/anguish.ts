import {
  ApplyFnType,
  EffectType,
  RemoveFnType,
} from "../../../../types/equipables/effects.ts";

const applyFn: ApplyFnType = (ctx) => ({ ctx, value: 1 });
const removeFn: RemoveFnType = (ctx) => ctx;

export const anguish: EffectType = {
  name: "anguish",
  type: "burden",
  durationType: "battle",
  stackType: "independent",
  tooltip: "Used by various PSY maneuvers and enchantments.",
  onApply: applyFn,
  onRemove: removeFn,
};
