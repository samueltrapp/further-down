import { describe, expect, it } from "vitest";
import { ArmorNames } from "../../../types/equipables/armors.ts";
import { WeaponNames } from "../../../types/equipables/weapons.ts";
import { ManeuverNames } from "../../../types/equipables/maneuvers.ts";
import { PlayerEnchantments } from "../../../types/equipables/enchantments.ts";
import { BlessingName } from "../../../types/equipables/blessings.ts";
import { BurdenName, FavorName } from "../../../types/equipables/effects.ts";
import { armorMap } from "../armors/sets.ts";
import { weaponMap } from "../weapons/sets.ts";
import { maneuverMap } from "../maneuvers/sets.ts";
import { enchantmentMap } from "../enchantments/sets.ts";
import { blessingMap } from "../blessings/sets.ts";
import { effectMap } from "../effects/sets.ts";

const sorted = (names: readonly string[]) => [...names].sort();

describe("equipable name/registration sync", () => {
  it("armors: map keys match the declared ArmorName union", () => {
    expect(sorted(Array.from(armorMap.keys()))).toEqual(sorted(ArmorNames.all));
  });

  it("weapons: map keys match the declared WeaponName union", () => {
    expect(sorted(Array.from(weaponMap.keys()))).toEqual(
      sorted(WeaponNames.all),
    );
  });

  it("maneuvers: map keys match the declared ManeuverName union", () => {
    expect(sorted(Array.from(maneuverMap.keys()))).toEqual(
      sorted(ManeuverNames.all),
    );
  });

  it("enchantments: map keys match the declared EnchantmentName union", () => {
    expect(sorted(Array.from(enchantmentMap.keys()))).toEqual(
      sorted(PlayerEnchantments),
    );
  });

  it("blessings: map keys match the declared BlessingName union", () => {
    expect(sorted(Array.from(blessingMap.keys()))).toEqual(
      sorted(BlessingName),
    );
  });

  it("effects: map keys match the declared EffectName union", () => {
    expect(sorted(Array.from(effectMap.keys()))).toEqual(
      sorted([...BurdenName, ...FavorName]),
    );
  });
});
