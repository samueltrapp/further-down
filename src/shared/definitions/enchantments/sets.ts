import {
  EnchantmentName,
  EnchantmentType,
} from "../../../types/equipables/enchantments.ts";
import { createCollectionMap } from "../registry.ts";
import { redFang } from "./collection/redFang.ts";
import { sharpenTheBlade } from "./collection/sharpenTheBlade.ts";
import { tallShadow } from "./collection/tallShadow.ts";

const enchantments: EnchantmentType[] = [redFang, sharpenTheBlade, tallShadow];

export const enchantmentMap = createCollectionMap<
  EnchantmentName,
  EnchantmentType
>(enchantments);
export const enchantmentCollection = Array.from(enchantmentMap.keys());
