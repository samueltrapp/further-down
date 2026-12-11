import { WeaponName, WeaponType } from "../../../types/equipables/weapons.ts";
import { createCollectionMap, filterByTeam } from "../registry.ts";
import { cutlass } from "./collection/cutlass.ts";
import { hammer } from "./collection/hammer.ts";
import { periapt } from "./collection/periapt.ts";
import { scepter } from "./collection/scepter.ts";
import { fungalAppendage } from "./collection/fungalAppendage.ts";

const weapons: WeaponType[] = [
  cutlass,
  fungalAppendage,
  hammer,
  periapt,
  scepter,
];

export const weaponMap = createCollectionMap<WeaponName, WeaponType>(weapons);
export const weaponCollection = filterByTeam(weaponMap, "player");
