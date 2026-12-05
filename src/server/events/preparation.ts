import { ConnectionType } from "../../types/server.ts";
import { SubmitPrepareType } from "../../types/events/skill.ts";
import { PlayerType } from "../../types/individual/characters.ts";
import { EnchantmentName } from "../../types/equipables/enchantments.ts";
import { LobbyStatus } from "../../types/game.ts";
import { sendGame } from "../lobby/gameManagement.ts";
import { WeaponName } from "../../types/equipables/weapons.ts";
import { ArmorName } from "../../types/equipables/armors.ts";
import { BlessingName } from "../../types/equipables/blessings.ts";
import { armorMap } from "../../shared/definitions/armors/sets.ts";
import { weaponMap } from "../../shared/definitions/weapons/sets.ts";
import { enchantmentMap } from "../../shared/definitions/enchantments/sets.ts";
import { deriveArmorStats } from "../utils/stats.ts";
import { resolveTurnOrder } from "../utils/turnOrder.ts";
import { checkNextTurn } from "../battle/orchestration/core.ts";

/**
 * Validates socket map keys are valid weapon/armor names
 */
function validateSocketMapKeys(
  weaponSockets: Record<string, EnchantmentName[]>,
  armorSockets: Record<string, EnchantmentName[]>,
): boolean {
  // Validate weapon keys
  for (const key of Object.keys(weaponSockets)) {
    if (!weaponMap.has(key as WeaponName)) {
      return false;
    }
  }

  // Validate armor keys
  for (const key of Object.keys(armorSockets)) {
    if (!armorMap.has(key as ArmorName)) {
      return false;
    }
  }

  return true;
}

/**
 * Validates that enchantments are in the character's loadout
 */
function validateEnchantmentsInLoadout(
  enchantmentBindings: Array<{ name: EnchantmentName }>,
  loadoutEnchantments: Array<{ name: EnchantmentName }>,
): boolean {
  const loadoutNames = new Set(loadoutEnchantments.map((e) => e.name));
  return enchantmentBindings.every((binding) => loadoutNames.has(binding.name));
}

/**
 * Validates that each enchantment's socketType matches the item it's assigned to
 */
function validateEnchantmentSocketTypes(
  weaponSockets: Record<string, EnchantmentName[]>,
  armorSockets: Record<string, EnchantmentName[]>,
): boolean {
  // Validate weapon enchantments have "weapon" socketType
  for (const enchantmentNames of Object.values(weaponSockets)) {
    for (const enchantmentName of enchantmentNames) {
      const enchantment = enchantmentMap.get(enchantmentName);
      if (!enchantment || enchantment.socketType !== "weapon") {
        return false;
      }
    }
  }

  // Validate armor enchantments have "armor" socketType
  for (const enchantmentNames of Object.values(armorSockets)) {
    for (const enchantmentName of enchantmentNames) {
      const enchantment = enchantmentMap.get(enchantmentName);
      if (!enchantment || enchantment.socketType !== "armor") {
        return false;
      }
    }
  }

  return true;
}

/**
 * Validates that no item exceeds its socketSize capacity
 */
function validateSocketCapacity(
  weaponSockets: Record<string, EnchantmentName[]>,
  armorSockets: Record<string, EnchantmentName[]>,
): boolean {
  // Check weapon sockets
  for (const [weaponName, enchantmentNames] of Object.entries(weaponSockets)) {
    const weapon = weaponMap.get(weaponName as WeaponName);
    if (!weapon || enchantmentNames.length > weapon.socketSize) {
      return false;
    }
  }

  // Check armor sockets
  for (const [armorName, enchantmentNames] of Object.entries(armorSockets)) {
    const armor = armorMap.get(armorName as ArmorName);
    if (!armor || enchantmentNames.length > armor.socketSize) {
      return false;
    }
  }

  return true;
}

function validatePrepareSubmission(
  game: NonNullable<ReturnType<ConnectionType["meta"]["games"]["get"]>>,
  character: PlayerType,
  userId: string | undefined,
  weaponSockets: Record<string, EnchantmentName[]>,
  armorSockets: Record<string, EnchantmentName[]>,
): string | null {
  if (
    character?.team !== "player" ||
    game.lobby.status !== LobbyStatus.PREPARE ||
    character.pending.prepare <= 0 ||
    character.userId !== userId
  ) {
    return "Invalid preparation";
  }

  if (
    !validateSocketMapKeys(weaponSockets, armorSockets) ||
    !validateEnchantmentSocketTypes(weaponSockets, armorSockets) ||
    !validateSocketCapacity(weaponSockets, armorSockets)
  ) {
    return "Invalid socket assignments";
  }

  const allSocketedEnchantments = [
    ...Object.values(weaponSockets).flat(),
    ...Object.values(armorSockets).flat(),
  ];

  if (
    !validateEnchantmentsInLoadout(
      allSocketedEnchantments.map((name) => ({ name })),
      character.loadout.enchantments,
    )
  ) {
    return "Enchantments not in loadout";
  }

  return null;
}

/* Guard against a client sending more than the allowed cap or blessings outside the loadout.
   Consume matching entries from a copy to ensure each equipped copy is owned. */
function selectValidBlessings(
  loadoutBlessings: BlessingName[],
  requestedBlessings: BlessingName[],
): BlessingName[] {
  const remainingBlessings = [...loadoutBlessings];
  const validBlessings: BlessingName[] = [];

  for (const name of requestedBlessings) {
    const index = remainingBlessings.indexOf(name);
    if (index !== -1) {
      remainingBlessings.splice(index, 1);
      validBlessings.push(name);
      if (validBlessings.length >= 3) break;
    }
  }

  return validBlessings;
}

/* Assigns each loadout enchantment binding to whichever socket map (if any)
   requested it, consuming copies of the socket maps to correctly handle
   duplicate enchantment names. */
function assignEnchantmentSockets(
  loadoutEnchantments: PlayerType["loadout"]["enchantments"],
  weaponSockets: Record<string, EnchantmentName[]>,
  armorSockets: Record<string, EnchantmentName[]>,
): PlayerType["loadout"]["enchantments"] {
  const remainingWeapon: Record<string, EnchantmentName[]> = Object.fromEntries(
    Object.entries(weaponSockets).map(([key, names]) => [
      key,
      [...(names ?? [])],
    ]),
  );
  const remainingArmor: Record<string, EnchantmentName[]> = Object.fromEntries(
    Object.entries(armorSockets).map(([key, names]) => [
      key,
      [...(names ?? [])],
    ]),
  );

  return loadoutEnchantments.map((binding) => {
    for (const [weaponName, names] of Object.entries(remainingWeapon)) {
      const index = names.indexOf(binding.name);
      if (index !== -1) {
        names.splice(index, 1);
        return { ...binding, socket: weaponName as WeaponName };
      }
    }
    for (const [armorName, names] of Object.entries(remainingArmor)) {
      const index = names.indexOf(binding.name);
      if (index !== -1) {
        names.splice(index, 1);
        return { ...binding, socket: armorName as ArmorName };
      }
    }
    return { ...binding, socket: null };
  });
}

/* Applies a validated prepare submission to the character: equips the chosen
   weapon/armor/blessings/enchantments, re-derives armor-based stats, and
   clears their pending prepare point. */
function applyPreparationToCharacter(
  character: PlayerType,
  {
    weapon,
    armor,
    blessings,
    weaponSockets,
    armorSockets,
  }: Pick<SubmitPrepareType, "weapon" | "armor" | "blessings"> & {
    weaponSockets: Record<string, EnchantmentName[]>;
    armorSockets: Record<string, EnchantmentName[]>;
  },
): PlayerType {
  const validBlessings = selectValidBlessings(
    character.loadout.blessings,
    blessings,
  );
  const updatedEnchantments = assignEnchantmentSockets(
    character.loadout.enchantments,
    weaponSockets,
    armorSockets,
  );

  character.loadout.enchantments = updatedEnchantments;
  character.equipped = {
    weapon,
    armor,
    blessings: validBlessings,
    /* Collect enchantments whose socket matches either equipped item. */
    enchantments: updatedEnchantments
      .filter(
        (binding) => binding.socket === weapon || binding.socket === armor,
      )
      .map((binding) => binding.name),
  };
  character.stats = deriveArmorStats(
    character.stats,
    armor ? (armorMap.get(armor) ?? null) : null,
  );
  character.pending.prepare = 0;

  return character;
}

/* Transitions the lobby out of PREPARE once every player has locked in their
   equipment, recalculating turn order first (equipping armor can change
   speed) and kicking off the enemy's first turn if the battle just started. */
function finalizePreparationTransition(
  connection: ConnectionType,
  gameId: string,
  game: NonNullable<ReturnType<ConnectionType["meta"]["games"]["get"]>>,
) {
  if (!game.characters) return;

  /* Equipping armor can change a character's speed, so the turn order
     needs to be recalculated to reflect it, especially before the first
     turn of the battle is taken. */
  if (game.battle) {
    game.battle.turnOrder = resolveTurnOrder(game.characters);
  }

  const finished = Object.values(game.characters).every(
    (char) =>
      char.team !== "player" || (char as PlayerType).pending.prepare === 0,
  );

  if (finished) {
    game.lobby.status = LobbyStatus.BATTLE;
  }

  connection.meta.games.set(gameId, game);
  sendGame(connection, gameId);

  /* Now that every player has locked in their equipment (and turn order
     reflects final speed stats), take an enemy's first turn if applicable. */
  if (finished && game.battle?.isFresh) {
    checkNextTurn(connection, gameId, 5000);
  }
}

export function submitPrepare(
  connection: ConnectionType,
  {
    gameId,
    characterId,
    weaponSockets,
    armorSockets,
    weapon,
    armor,
    blessings,
  }: SubmitPrepareType,
) {
  const game = connection.meta.games.get(gameId);
  if (!game?.characters) return;

  const character = { ...game.characters[characterId] } as PlayerType;
  const userId = connection.socket.data.userId;

  const validationError = validatePrepareSubmission(
    game,
    character,
    userId,
    weaponSockets,
    armorSockets,
  );
  if (validationError) {
    connection.socket.emit("error", { message: validationError });
    return;
  }

  game.characters[characterId] = applyPreparationToCharacter(character, {
    weapon,
    armor,
    blessings,
    weaponSockets,
    armorSockets,
  });

  finalizePreparationTransition(connection, gameId, game);
}
