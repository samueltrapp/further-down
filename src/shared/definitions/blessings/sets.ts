import {
  BlessingName,
  BlessingType,
} from "../../../types/equipables/blessings.ts";
import { createCollectionMap } from "../registry.ts";
import { eternalFlame } from "./collection/eternalFlame.ts";
import { tempest } from "./collection/tempest.ts";

const blessings: BlessingType[] = [eternalFlame, tempest];

export const blessingMap = createCollectionMap<BlessingName, BlessingType>(
  blessings,
);
export const blessingCollection = Array.from(blessingMap.keys());
