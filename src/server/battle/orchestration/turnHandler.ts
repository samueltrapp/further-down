import { EnemyTurnType, PlayerTurnType } from "../../../types/events/turn.ts";
import { ConnectionType } from "../../../types/server.ts";
import { maneuverMap } from "../../../shared/definitions/maneuvers/sets.ts";
import { ActionCtx } from "../../../types/events/actionCtx.ts";
import { applyDamage, handleAttack } from "../resolution/damage.ts";
import { calcEvasion, handleMitigation } from "../resolution/mitigation.ts";
import { applyHeal, handleHeal } from "../resolution/heal.ts";
import { expendSpeed, restoreSpeed } from "../resolution/speed.ts";
import { sendGame } from "../../lobby/gameManagement.ts";
import { Victor } from "../../../types/game.ts";
import {
  applyDeath,
  checkBattleEnd,
  checkNextTurn,
  checkRoundEnd,
  finishTurn,
  switchWeapon,
} from "./core.ts";
import { toCaps } from "../../../client/utils/formatting.ts";
import { TeamType } from "../../../types/individual/characters.ts";
import { randEntry, validTargets } from "../../../shared/utils.ts";
import { applyEffect, removeEffects } from "../status/effect.ts";
import { processBurnDamage } from "../status/burn.ts";
import { processBleedDamage } from "../status/bleed.ts";
import { handleSideEffects } from "../status/sideEffects.ts";
import {
  StepType,
  TargetMethodType,
} from "../../../types/equipables/maneuvers.ts";
import { validateTurn } from "./turnValidator.ts";

type TurnProps = {
  sourceTeam: TeamType;
  targetIds: string[];
};

const assignTargets = (
  ctx: ActionCtx,
  turnProps: TurnProps,
  targetMethodOverride?: TargetMethodType,
) => {
  const { sourceTeam, targetIds } = turnProps;
  const { characters, maneuver } = ctx;
  const targetMethod = targetMethodOverride ?? maneuver.targetMethod;

  switch (targetMethod) {
    case "select":
      return targetIds;
    case "self":
      return [ctx.sourceId];
    case "all":
      return validTargets(characters, sourceTeam, maneuver.perspective);
    case "random":
      return [
        randEntry(validTargets(characters, sourceTeam, maneuver.perspective))
          .pick,
      ] as string[];
    default:
      return [];
  }
};

const resetCtxStep = (
  ctx: ActionCtx,
  turnProps: TurnProps,
  step: StepType,
): ActionCtx => {
  const targetIds = assignTargets(ctx, turnProps, step.targetOverride);
  const instance = new Map(
    targetIds.map((targetId) => [
      targetId,
      { damage: 0, mitigation: 0, heal: 0, evaded: false },
    ]),
  );

  return {
    ...ctx,
    targetIds,
    toHit: 0,
    accuracy: 0,
    instance,
    heal: 0,
  };
};

const turnLog = (
  sourceName: string,
  actionName: string,
  weaponName: string | undefined,
) => {
  const weaponClause = weaponName ? ` (${toCaps(weaponName)})` : "";
  return {
    headline: `${sourceName} used ${toCaps(actionName)}${weaponClause}.`,
    steps: [],
  };
};

const buildInitialCtx = (
  characters: ActionCtx["characters"],
  sourceId: string,
  maneuver: ActionCtx["maneuver"],
  weapon: string,
  speedElapsed: number,
  round: number,
): ActionCtx => {
  const source = characters[sourceId];

  return {
    characters,
    sourceId,
    maneuver,
    targetIds: [],
    speed: maneuver.speedCost,
    speedElapsed,
    messages: turnLog(source.name, maneuver.name, weapon),
    toHit: 0,
    accuracy: 0,
    instance: new Map(),
    heal: 0,
    round,
    previousResults: [],
  };
};

/* Pre-action: equip the weapon the player selected for this turn. */
const applyPreActionPhase = (
  ctx: ActionCtx,
  turn: PlayerTurnType | EnemyTurnType,
): ActionCtx => (turn.team === "player" ? switchWeapon(ctx, turn.weapon) : ctx);

/* Battle-start and round-start side effects only trigger on the very first turn of a fresh battle. */
const applyBattleStartPhase = (
  ctx: ActionCtx,
  isBattleStart: boolean,
): ActionCtx => {
  if (!isBattleStart) {
    return ctx;
  }
  ctx = handleSideEffects(ctx, "battle-start");
  return handleSideEffects(ctx, "round-start");
};

/* Turn-start blessings and enchantments, apply burn damage. */
const applyTurnStartPhase = (ctx: ActionCtx): ActionCtx => {
  ctx = handleSideEffects(ctx, "turn-start");
  ctx = processBurnDamage(ctx);
  return applyDeath(ctx);
};

const runManeuverStep = (
  ctx: ActionCtx,
  turnProps: TurnProps,
  step: StepType,
): ActionCtx => {
  ctx = resetCtxStep(ctx, turnProps, step);

  if (step.type === "hit") {
    ctx = handleAttack(ctx, step);
    if (step.hitFn) {
      ctx = step.hitFn(ctx);
    }
    ctx = calcEvasion(step, ctx);
    ctx = handleSideEffects(ctx, "attack", step);
    ctx = handleMitigation(ctx, step);
    ctx = handleSideEffects(ctx, "defend", step);
    ctx = applyDamage(ctx);
  } else if (step.type === "heal") {
    ctx = handleHeal(ctx, step);
    if (step.healFn) {
      ctx = step.healFn(ctx);
    }
    ctx = handleSideEffects(ctx, "heal", step);
    ctx = handleSideEffects(ctx, "heal-received", step);
    ctx = applyHeal(ctx);
  } else if (step.type === "effect") {
    ctx = applyEffect(ctx, ctx.sourceId, ctx.targetIds, step.effect, step);
  }

  /* Snapshot this step's outcome so later steps in the same maneuver
     can reference it (e.g. a heal step leeching off a prior hit). */
  return {
    ...ctx,
    previousResults: [
      ...ctx.previousResults,
      { step, targetIds: ctx.targetIds, instance: ctx.instance },
    ],
  };
};

/* Action: run each step of the maneuver in order, unless the source died pre-action. */
const runManeuverAction = (
  ctx: ActionCtx,
  maneuver: ActionCtx["maneuver"],
  turnProps: TurnProps,
): ActionCtx => {
  const isDead = ctx.characters[ctx.sourceId]?.isDead;
  if (isDead) {
    return ctx;
  }

  return maneuver.steps.reduce(
    (stepCtx, step) => runManeuverStep(stepCtx, turnProps, step),
    ctx,
  );
};

/* Post-action: pay the maneuver's speed cost, apply bleed, and check for deaths. */
const applyPostActionPhase = (ctx: ActionCtx): ActionCtx => {
  ctx = expendSpeed(ctx);
  ctx = processBleedDamage(ctx);
  return applyDeath(ctx);
};

/* End of turn: trigger turn-end effects and expire turn-scoped statuses. */
const applyEndOfTurnPhase = (ctx: ActionCtx): ActionCtx => {
  ctx = handleSideEffects(ctx, "turn-end");
  return removeEffects(ctx, "turns");
};

/* End of round: if the round just ended, trigger round-end effects, expire
   round-scoped statuses, restore speed, and re-trigger round-start effects. */
const applyRoundEndPhase = (ctx: ActionCtx, isRoundEnd: boolean): ActionCtx => {
  if (!isRoundEnd) {
    return ctx;
  }
  ctx = handleSideEffects(ctx, "round-end");
  ctx = removeEffects(ctx, "rounds");
  ctx = restoreSpeed(ctx);
  return handleSideEffects(ctx, "round-start");
};

/* End of battle: if a victor was decided, trigger battle-end effects and
   expire battle-scoped statuses. */
const applyBattleEndPhase = (ctx: ActionCtx, victor: Victor): ActionCtx => {
  if (victor === Victor.NONE) {
    return ctx;
  }
  ctx = handleSideEffects(ctx, "battle-end");
  return removeEffects(ctx, "battle");
};

export function handleTurn(
  connection: ConnectionType,
  turn: PlayerTurnType | EnemyTurnType,
  isSystemForced = false,
) {
  const game = connection.meta.games.get(turn.gameId);

  // Validate turn before processing
  const validationError = validateTurn(connection, turn, game, isSystemForced);
  if (validationError) {
    connection.socket.emit("error", { message: validationError });
    return;
  }

  if (!game || !game.characters) {
    return;
  }

  const source = game.characters[turn.sourceId];
  const maneuver = maneuverMap.get(turn.maneuver);

  if (!source || !maneuver || !game.battle) {
    return;
  }

  const sourceTeam = turn.team;
  const weapon = sourceTeam === "player" ? turn.weapon : "";
  const isBattleStart = game.battle.isFresh;
  const turnProps: TurnProps = { sourceTeam, targetIds: turn.targetIds };

  let ctx = buildInitialCtx(
    game.characters,
    turn.sourceId,
    maneuver,
    weapon,
    game.battle.speedElapsed,
    game.battle.round,
  );

  ctx = applyPreActionPhase(ctx, turn);
  ctx = applyBattleStartPhase(ctx, isBattleStart);
  ctx = applyTurnStartPhase(ctx);
  ctx = runManeuverAction(ctx, maneuver, turnProps);
  ctx = applyPostActionPhase(ctx);

  game.battle.speedElapsed += ctx.speed;

  ctx = applyEndOfTurnPhase(ctx);

  const isRoundEnd = checkRoundEnd(ctx);
  ctx = applyRoundEndPhase(ctx, isRoundEnd);
  ctx = applyDeath(ctx);

  const victor = checkBattleEnd(ctx);
  ctx = applyBattleEndPhase(ctx, victor);

  const updatedGame = finishTurn(
    game,
    ctx.characters,
    isRoundEnd,
    ctx.messages,
    victor,
  );
  connection.meta.games.set(turn.gameId, updatedGame);
  sendGame(connection, turn.gameId);

  /* Automatically take enemy turn if applicable */
  if (updatedGame.battle?.victor === Victor.NONE) {
    checkNextTurn(connection, turn.gameId);
  }
}
