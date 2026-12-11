import { PerspectiveType, TeamType } from "../individual/characters.ts";
import { EffectName } from "./effects.ts";
import { ActionCtx } from "../events/actionCtx.ts";
import { defineTeamNames } from "./teamNames.ts";

export type DamageType = "blunt" | "bladed" | "elemental" | "psychic";

export const ManeuverNames = defineTeamNames(
  [
    "ache",
    "combustion",
    "deluge",
    "gossamer",
    "headbutt",
    "lacerate",
    "pummel",
    "quicksilver",
    "siphon",
    "soothe",
  ],
  ["bonk", "pass"],
);
export type ManeuverName = (typeof ManeuverNames.all)[number];
export type TargetMethodType = "select" | "self" | "all" | "random" | "special";

export type TagType =
  | "attack" // Damages life
  | "defend" // In response to losing life
  | "pure" // Only deals one type of damage
  | "mixed" // Deals multiple types of damage
  | "single" // One hit
  | "multi" // Multiple hits
  | "dot" // Damage over time
  | "heal" // Increases life actively
  | "regeneration" // Restores life passively
  | "leech" // Heals based on damage dealt
  | "favor" // Applies favor
  | "burden" // Applies burden
  | DamageType;

type StepBase = {
  targetOverride?: TargetMethodType;
};

export type HitStep = StepBase & {
  type: "hit";
  accuracy: number;
  damageType: DamageType;
  strength: number;
  hitFn?: (ctx: ActionCtx) => ActionCtx;
};

export type HealStep = StepBase & {
  type: "heal";
  healType: DamageType;
  strength: number;
  healFn?: (ctx: ActionCtx) => ActionCtx;
};

export type EffectStep = StepBase & {
  type: "effect";
  effect: EffectName;
  stacks?: number;
};

export type StepType = HitStep | HealStep | EffectStep;

export type ManeuverType = {
  name: ManeuverName;
  team: TeamType;
  description: string;
  speedCost: number;
  perspective: PerspectiveType;
  targetMethod: TargetMethodType;
  maxTargets: number;
  steps: StepType[];
  tags: TagType[];
};
