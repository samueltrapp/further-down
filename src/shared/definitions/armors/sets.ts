import { ArmorName, ArmorType } from "../../../types/equipables/armors.ts";
import { createCollectionMap, filterByTeam } from "../registry.ts";
import { leather } from "./collection/leather.ts";
import { platemail } from "./collection/platemail.ts";
import { robe } from "./collection/robe.ts";
import { tunic } from "./collection/tunic.ts";
import { porousBody } from "./collection/porousBody.ts";

const armors: ArmorType[] = [leather, platemail, porousBody, robe, tunic];

export const armorMap = createCollectionMap<ArmorName, ArmorType>(armors);
export const playerArmorCollection = filterByTeam(armorMap, "player");
