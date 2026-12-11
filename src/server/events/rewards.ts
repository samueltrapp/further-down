import { sendGame } from "../lobby/gameManagement.ts";
import {
  ConnectionType,
  ServerGameType,
  VoteType,
} from "../../types/server.ts";
import {
  SetNameType,
  TakeRewardType,
  TakeStatsType,
} from "../../types/events/skill.ts";
import { LobbyStatus } from "../../types/game.ts";
import { randomizeCollection } from "../utils/character.ts";
import { pickEnemies, setBlankBattle } from "../battle/setup/generator.ts";
import { WeaponName } from "../../types/equipables/weapons.ts";
import { ArmorName } from "../../types/equipables/armors.ts";
import { EnchantmentName } from "../../types/equipables/enchantments.ts";
import { ManeuverName } from "../../types/equipables/maneuvers.ts";
import { PlayerType, RewardTypes } from "../../types/individual/characters.ts";
import { BlessingName } from "../../types/equipables/blessings.ts";
import { checkNextTurn } from "../battle/orchestration/core.ts";
import { validateStatAllocation } from "../utils/stats.ts";
import { SingleRewardType } from "../../types/equipables/aggregates.ts";

/* How a chosen reward is added to the character's loadout, keyed by
   `rewardType`. Each branch only differs in which loadout array is pushed to
   and how the reward name is shaped (enchantments need a socket binding). */
const addRewardToLoadout: Record<
  RewardTypes,
  (character: PlayerType, rewardName: string) => void
> = {
  armors: (character, rewardName) =>
    character.loadout.armors.push(rewardName as ArmorName),
  blessings: (character, rewardName) =>
    character.loadout.blessings.push(rewardName as BlessingName),
  enchantments: (character, rewardName) =>
    character.loadout.enchantments.push({
      name: rewardName as EnchantmentName,
      socket: null,
    }),
  maneuvers: (character, rewardName) =>
    character.loadout.maneuvers.push(rewardName as ManeuverName),
  weapons: (character, rewardName) =>
    character.loadout.weapons.push(rewardName as WeaponName),
};

export function submitName(
  connection: ConnectionType,
  { name, gameId, characterId }: SetNameType,
) {
  const game = connection.meta.games.get(gameId);
  if (game && game.characters) {
    /* Update character name */
    const character = game.characters?.[characterId];
    character.name = name;
    game.characters[characterId] = character;

    /* Update game with character changes */
    const updatedGame = {
      ...game,
      characters: game.characters,
    };

    connection.meta.games.set(gameId, updatedGame);
    sendGame(connection, gameId);
  }
}

export function takeReward(
  connection: ConnectionType,
  { rewardType, rewardName, gameId, characterId }: TakeRewardType,
) {
  const game = connection.meta.games.get(gameId);
  if (!game || !game.characters) return;

  const character = { ...game.characters[characterId] } as PlayerType;
  if (!character || character.team !== "player") return;

  if (
    character.pending[rewardType] <= 0 ||
    !character.private.queue[rewardType].includes(rewardName as never)
  ) {
    connection.socket.emit("error", { message: "Invalid reward" });
    return;
  }

  const reducedQueue = character.private.queue[rewardType].filter(
    (queueItem) => queueItem !== rewardName,
  );

  /* Add the chosen reward to the character's loadout, then re-shuffle the
     remaining queue for this reward type. */
  addRewardToLoadout[rewardType](character, rewardName);
  character.private.queue[rewardType] = randomizeCollection(
    reducedQueue as SingleRewardType,
  ) as never;
  character.pending[rewardType]--;

  /* Update game */
  game.characters[characterId] = character;
  connection.meta.games.set(gameId, game);
  sendGame(connection, gameId);
}

export function takeStats(
  connection: ConnectionType,
  payload: TakeStatsType,
) {
  if (!payload || typeof payload !== "object") {
    connection.socket.emit("error", { message: "Invalid stat allocation" });
    return;
  }
  const { newStats, category, gameId, characterId } = payload;
  const game = connection.meta.games.get(gameId);
  if (game && game.characters) {
    const character = { ...game.characters[characterId] };

    if (character && character.team === "player") {
      const playerCharacter = character as PlayerType;
      const pendingPoints = playerCharacter.pending[category];

      /* Guard against a client submitting an allocation it can't afford, or
         that touches stats outside the category it's currently spending on. */
      if (
        !validateStatAllocation(
          character.stats,
          newStats,
          category,
          pendingPoints,
        )
      ) {
        connection.socket.emit("error", { message: "Invalid stat allocation" });
        return;
      }

      character.stats = newStats;
      character.pending[category] = 0;

      const newGameState = {
        ...game,
        characters: {
          ...game.characters,
          [characterId]: character,
        },
      };
      connection.meta.games.set(gameId, newGameState);
      sendGame(connection, gameId);
    }
  }
}

export function finishSkilling(
  connection: ConnectionType,
  { gameId, userId }: VoteType,
) {
  const game = connection.meta.games.get(gameId);
  if (game) {
    const votes = [...game.lobby.votes];
    const alreadyVoted = votes.includes(userId);
    const totalVotes = alreadyVoted ? votes : [...votes, userId];
    const votedToAdvance = totalVotes.length === game.lobby.users.length;
    const enemiesExist = Object.values(game?.characters || {}).some(
      (char) => char.team === "enemy",
    ); // TODO: Move enemy set-up

    let battle = game.battle ? { ...game.battle } : null;
    const characters = { ...game.characters };
    if (votedToAdvance && characters && !enemiesExist) {
      const enemies = pickEnemies();
      enemies.forEach((enemy) => {
        characters[enemy[0]] = enemy[1];
      });
      battle = setBlankBattle(characters);
    }

    /* Skip preparation if all player characters are already prepared. */
    const allPrepared = Object.values(characters).every(
      (char) =>
        char.team !== "player" || (char as PlayerType).pending.prepare === 0,
    );

    const newGameState: ServerGameType = {
      ...game,
      battle,
      characters,
      lobby: {
        ...game.lobby,
        votes: votedToAdvance ? [] : totalVotes,
        status: votedToAdvance
          ? allPrepared
            ? LobbyStatus.BATTLE
            : LobbyStatus.PREPARE
          : game.lobby.status,
      },
    };
    connection.meta.games.set(gameId, newGameState);
    sendGame(connection, gameId);

    if (votedToAdvance && allPrepared) {
      checkNextTurn(connection, gameId, 5000); // TODO: Better delayed start
    }
  }
}
