import { ActionCtx } from "../events/actionCtx.ts";
import { StepType } from "./maneuvers.ts";

export const BurdenName = [
  "anguish",
  "combustion",
  "eternal flame",
  "headbutt",
  "lacerate",
] as const;
export const FavorName = [
  "sharpen the blade",
  "tall shadow",
  "verve",
  "gossamer",
] as const;

export type BurdenName = (typeof BurdenName)[number];
export type FavorName = (typeof FavorName)[number];
export type EffectName = BurdenName | FavorName;

export type DurationType = "turns" | "rounds" | "battle" | "permanent";

export type ApplyFnType = (
  ctx: ActionCtx,
  sourceId: string,
  targetId: string,
  step?: StepType,
) => { ctx: ActionCtx; value: number };
export type RemoveFnType = (
  ctx: ActionCtx,
  sourceId: string,
  targetId: string,
  value: number,
) => ActionCtx;

export type EffectType = {
  name: EffectName;
  type: "burden" | "favor";
  special?: "burn" | "bleed";
  stackType: "independent" | "refresh" | "escalate" | "none";
  durationType: DurationType;
  duration?: number;
  flatDamage?: number;
  scalingDamage?: number;
  tooltip: string;
  onApply: ApplyFnType;
  onRemove: RemoveFnType;
};
