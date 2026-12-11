import { MetaType } from "../../types/server.ts";
import { Server } from "socket.io";

/* A lobby that nobody has started playing in yet is considered abandoned if
   it sits idle (no vote/join activity beyond creation) this long. */
const UNSTARTED_IDLE_LIMIT_MS = 10 * 60 * 1000;

/* A started game is force-ended once it's been running this long, regardless
   of recent activity, to bound worst-case memory growth. */
const STARTED_MAX_AGE_MS = 2 * 60 * 60 * 1000;

/* Removes stale games from `meta.games`:
   - unstarted lobbies idle for more than 10 minutes since creation
   - started games more than 2 hours old since they started

   TODO: also account for disconnected players and players who repeatedly
   Pass instead of playing - neither is handled yet. */
export const cleanupStaleSessions = (meta: MetaType, io: Server) => {
  const now = Date.now();

  for (const [gameId, game] of meta.games) {
    const { createdAt, startedAt } = game.session;

    const isStaleUnstarted =
      startedAt === null && now - createdAt > UNSTARTED_IDLE_LIMIT_MS;
    const isStaleStarted =
      startedAt !== null && now - startedAt > STARTED_MAX_AGE_MS;

    if (isStaleUnstarted || isStaleStarted) {
      io.to(gameId).emit("rejectPlayer", "This session has expired.");
      io.in(gameId).socketsLeave(gameId);
      meta.games.delete(gameId);
    }
  }
};
