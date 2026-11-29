import { TeamType } from "../individual/characters.ts";
import { defineTeamNames } from "./teamNames.ts";

export const WeaponNames = defineTeamNames(
  ["cutlass", "hammer", "periapt", "scepter"],
  ["fungal appendage"],
);
export type WeaponName = (typeof WeaponNames.all)[number];

type OffensiveAffinitiesType = {
  martial: number;
  mystic: number;
  bladed: number;
  blunt: number;
  elemental: number;
  psychic: number;
};

export type WeaponType = {
  name: WeaponName;
  team: TeamType;
  power: number;
  spread: number;
  affinities: OffensiveAffinitiesType;
  tier: number;
  rarity: number;
  socketSize: number;
  description: string;
};
