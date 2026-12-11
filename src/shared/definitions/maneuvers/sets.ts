import {
  ManeuverName,
  ManeuverType,
} from "../../../types/equipables/maneuvers.ts";
import { createCollectionMap, filterByTeam } from "../registry.ts";
import { quicksilver } from "./collection/quicksilver.ts";
import { bonk } from "./collection/bonk.ts";
import { deluge } from "./collection/deluge.ts";
import { pummel } from "./collection/pummel.ts";
import { ache } from "./collection/ache.ts";
import { pass } from "./collection/pass.ts";
import { headbutt } from "./collection/headbutt.ts";
import { combustion } from "./collection/combustion.ts";
import { lacerate } from "./collection/lacerate.ts";
import { gossamer } from "./collection/gossamer.ts";
import { soothe } from "./collection/soothe.ts";
import { siphon } from "./collection/siphon.ts";

const maneuvers: ManeuverType[] = [
  ache,
  bonk,
  combustion,
  deluge,
  gossamer,
  headbutt,
  lacerate,
  pummel,
  quicksilver,
  siphon,
  soothe,
  pass,
];

export const maneuverMap = createCollectionMap<ManeuverName, ManeuverType>(
  maneuvers,
);
export const maneuverCollection = filterByTeam(maneuverMap, "player");
