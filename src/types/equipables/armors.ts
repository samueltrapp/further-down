import { TeamType } from "../individual/characters.ts";
import { defineTeamNames } from "./teamNames.ts";

export const ArmorNames = defineTeamNames(
  ["leather", "platemail", "robe", "tunic"],
  ["porous body"],
);
export type ArmorName = (typeof ArmorNames.all)[number];

type DefensiveAffinitiesType = {
  defense: number;
  resistance: number;
  plating: number;
  padding: number;
  dampening: number;
  warding: number;
};

export type ArmorType = {
  name: ArmorName;
  team: TeamType;
  block: number; // Flat damage block
  protection: number; // Life modifier
  finesse: number; //  Speed modifier
  affinities: DefensiveAffinitiesType;
  tier: number;
  rarity: number;
  socketSize: number;
  description: string;
};
