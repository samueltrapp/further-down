import { EffectName, EffectType } from "../../../types/equipables/effects.ts";
import { createCollectionMap } from "../registry.ts";
import { anguish } from "./shared/anguish.ts";
import { verve } from "./shared/verve.ts";
import { combustionFx } from "../maneuvers/collection/combustion.ts";
import { lacerateFx } from "../maneuvers/collection/lacerate.ts";
import { gossamerFx } from "../maneuvers/collection/gossamer.ts";
import { headbuttFx } from "../maneuvers/collection/headbutt.ts";
import { eternalFlameFx } from "../blessings/collection/eternalFlame.ts";
import { sharpenTheBladeFx } from "../enchantments/collection/sharpenTheBlade.ts";
import { tallShadowFx } from "../enchantments/collection/tallShadow.ts";

/*
 * Most entries are owned by, and defined alongside, a single equipable
 * (maneuver/enchantment/blessing) — see that file for the `*Fx` export.
 * `anguish`/`verve` are shared effects (see `./shared`) meant to be applied
 * by multiple equipables.
 */
const effects: EffectType[] = [
  anguish,
  combustionFx,
  eternalFlameFx,
  gossamerFx,
  headbuttFx,
  lacerateFx,
  sharpenTheBladeFx,
  verve,
  tallShadowFx,
];

export const effectMap = createCollectionMap<EffectName, EffectType>(effects);
