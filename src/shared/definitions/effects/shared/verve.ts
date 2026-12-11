import { EffectType } from "../../../../types/equipables/effects.ts";

export const verve: EffectType = {
  name: "verve",
  type: "favor",
  durationType: "battle",
  stackType: "independent",
  tooltip: "",
  onApply: (ctx) => ({ ctx, value: 1 }),
  onRemove: (ctx) => ctx,
};
