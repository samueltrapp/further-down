import { ActionCtx } from "../../../types/events/actionCtx.ts";
import { PlayerType, TeamType } from "../../../types/individual/characters.ts";
import { WeaponName } from "../../../types/equipables/weapons.ts";
import { ConnectionType, ServerGameType } from "../../../types/server.ts";
import { decideEnemyTurn } from "../ai/enemyBehavior.ts";
import {
  BattleType,
  CharactersType,
  TurnLog,
  Victor,
} from "../../../types/game.ts";
import { resolveRoundCount, resolveTurnOrder } from "../../utils/turnOrder.ts";
import { EnemyTurnType, PlayerTurnType } from "../../../types/events/turn.ts";
import { handleTurn } from "./turnHandler.ts";

/* Mark characters with 0 Life as dead */
export const applyDeath = (ctx: ActionCtx) => {
  const { characters } = ctx;

  for (const character of Object.values(characters)) {
    if (!character.isDead && character.stats.core.life <= 0) {
      character.isDead = true;
      ctx.messages.steps.push(`${character.name} fell in battle!`);
    }
  }
  return ctx;
};

/* Update character's equipped weapon */
export const switchWeapon = (ctx: ActionCtx, weapon: WeaponName) => {
  const { characters, sourceId } = ctx;
  const source = characters[sourceId] as PlayerType | undefined;
  if (!source) {
    return ctx;
  }

  source.equipped.weapon = weapon;
  return ctx;
};

/* Check if it's now an enemy's turn, generating turn details if it is */
export const checkNextTurn = (
  connection: ConnectionType,
  gameId: string,
  loadDelay: number = 0,
) => {
  const game = connection.meta.games.get(gameId);
  if (game) {
    const turn = game.battle?.turnOrder[0];
    if (turn) {
      const character = game.characters?.[turn];
      const isEnemyTurn = character?.team === "enemy";
      if (isEnemyTurn && character) {
        const sourceId = character.id;
        setTimeout(() => {
          const currentGame = connection.meta.games.get(gameId);
          const currentCharacter = currentGame?.characters?.[sourceId];
          const isStillEnemyTurn =
            currentGame?.battle?.victor === Victor.NONE &&
            currentGame.battle.turnOrder[0] === sourceId &&
            currentCharacter?.team === "enemy" &&
            !currentCharacter.isDead;

          if (currentGame && isStillEnemyTurn) {
            decideEnemyTurn(connection, gameId, currentGame, sourceId);
          }
        }, loadDelay);
      }
    }
  }

  /* Independently of the above, arm the auto-pass safety net for whoever's
     turn it now is (enemy or player). */
  scheduleTurnTimeout(connection, gameId);
};

/* How long a character may hold up the battle before the server forces a
   Pass on their behalf. Enemy AI should decide almost immediately, so its
   timeout is only a safety net; players get a real window to act. */
const PASS_TIMEOUT_MS: Record<TeamType, number> = {
  enemy: 15_000,
  player: 60_000,
};

/* Builds a system-forced "pass" turn for a character. Characters don't need
   to own the Pass maneuver for the server to use it on their behalf - see
   turnValidator.ts, which special-cases it - it's only ever picked here. */
const buildForcedPassTurn = (
  gameId: string,
  character: CharactersType[string],
): PlayerTurnType | EnemyTurnType | undefined => {
  if (character.team === "enemy") {
    return {
      gameId,
      sourceId: character.id,
      maneuver: "pass",
      targetIds: [],
      team: "enemy",
    };
  }

  const playerCharacter = character as PlayerType;
  const weapon =
    playerCharacter.equipped.weapon ?? playerCharacter.loadout.weapons[0];
  if (!weapon) {
    return undefined;
  }

  return {
    gameId,
    sourceId: character.id,
    maneuver: "pass",
    targetIds: [],
    team: "player",
    weapon,
  };
};

/* Arms a timer that forces the current actor to Pass if their turn is still
   outstanding once the timeout elapses. Captures `lastTurnAt` at schedule
   time so the timer is a no-op if a real turn was already taken in the
   meantime (including an earlier-firing timer for the same turn). */
const scheduleTurnTimeout = (connection: ConnectionType, gameId: string) => {
  const game = connection.meta.games.get(gameId);
  const sourceId = game?.battle?.turnOrder[0];
  const character = sourceId ? game?.characters?.[sourceId] : undefined;

  if (!game || !game.battle || game.battle.victor !== Victor.NONE) {
    return;
  }
  if (!sourceId || !character || character.isDead) {
    return;
  }

  const scheduledLastTurnAt = game.session.lastTurnAt;

  setTimeout(() => {
    const currentGame = connection.meta.games.get(gameId);
    const currentCharacter = currentGame?.characters?.[sourceId];
    const isStillSameTurn =
      currentGame?.battle?.victor === Victor.NONE &&
      currentGame.battle.turnOrder[0] === sourceId &&
      currentGame.session.lastTurnAt === scheduledLastTurnAt &&
      currentCharacter &&
      !currentCharacter.isDead;

    if (currentGame && isStillSameTurn && currentCharacter) {
      const forcedTurn = buildForcedPassTurn(gameId, currentCharacter);
      if (forcedTurn) {
        handleTurn(connection, forcedTurn, true);
      }
    }
  }, PASS_TIMEOUT_MS[character.team]);
};

export const checkRoundEnd = (ctx: ActionCtx) => {
  const { characters } = ctx;
  return Object.values(characters).every(
    (character) => character.isDead || character.stats.core.speed <= 0,
  );
};

export const checkBattleEnd = (ctx: ActionCtx) => {
  const { characters } = ctx;

  /* Check end of turn statuses */
  let areEnemiesDead = true,
    arePlayersDead = true;

  for (const characterId in characters) {
    const character = characters[characterId];

    /* End early if both statuses are already known */
    if (!areEnemiesDead && !arePlayersDead) {
      break;
    }
    if (character.isDead) {
      continue;
    }
    if (character.team === "enemy") {
      areEnemiesDead = false;
    }
    if (character.team === "player") {
      arePlayersDead = false;
    }
  }

  if (areEnemiesDead && !arePlayersDead) {
    return Victor.PLAYER;
  } else if (arePlayersDead) {
    return Victor.ENEMY;
  } else {
    return Victor.NONE;
  }
};

/* Apply changes at end of turn */
export const finishTurn = (
  game: ServerGameType,
  characters: CharactersType,
  isRoundEnd: boolean,
  messages: TurnLog,
  victor: Victor,
): ServerGameType => {
  if (!game.characters || !game.battle) {
    return game;
  }

  const separatedMessages = game.battle.messages;
  separatedMessages.push(messages);
  if (victor === Victor.PLAYER) {
    separatedMessages.push({ headline: "VICTORY", steps: [] });
  } else if (victor === Victor.ENEMY) {
    separatedMessages.push({ headline: "DEFEAT", steps: [] });
  } else if (isRoundEnd) {
    separatedMessages.push({
      headline: `END OF ROUND ${game.battle.round}`,
      steps: [],
    });
  }

  /* Create new game state */
  return {
    ...game,
    battle: {
      ...(game.battle as BattleType),
      isFresh: false,
      messages: separatedMessages,
      round: resolveRoundCount(game.battle.round, isRoundEnd),
      turnOrder: resolveTurnOrder(game.characters),
      victor,
    },
    characters,
    session: {
      ...game.session,
      lastTurnAt: Date.now(),
    },
  };
};
