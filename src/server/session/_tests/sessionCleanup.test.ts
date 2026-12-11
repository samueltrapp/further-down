import { describe, expect, it, vi } from "vitest";
import { Server } from "socket.io";
import {
  makeEnemy,
  makeGame,
  makePlayer,
} from "../../../shared/_tests/testUtils.ts";
import { cleanupStaleSessions } from "../sessionCleanup.ts";

describe("cleanupStaleSessions", () => {
  it("notifies and removes sockets only from expired rooms", () => {
    const now = Date.now();
    const staleLobby = makeGame(makeEnemy("enemy"), makePlayer("player"));
    staleLobby.session = {
      createdAt: now - 11 * 60_000,
      startedAt: null,
      lastTurnAt: now,
    };
    const staleGame = makeGame(makeEnemy("enemy"), makePlayer("player"));
    staleGame.session.startedAt = now - 121 * 60_000;
    const activeGame = makeGame(makeEnemy("enemy"), makePlayer("player"));
    const meta = {
      games: new Map([
        ["lobby", staleLobby],
        ["game", staleGame],
        ["active", activeGame],
      ]),
    };
    const emit = vi.fn();
    const socketsLeave = vi.fn();
    const io = {
      to: vi.fn(() => ({ emit })),
      in: vi.fn(() => ({ socketsLeave })),
    } as unknown as Server;

    cleanupStaleSessions(meta, io);

    expect(io.to).toHaveBeenCalledTimes(2);
    expect(emit).toHaveBeenCalledTimes(2);
    expect(emit).toHaveBeenCalledWith(
      "rejectPlayer",
      "This session has expired.",
    );
    expect(io.in).toHaveBeenCalledTimes(2);
    expect(io.in).toHaveBeenCalledWith("lobby");
    expect(io.in).toHaveBeenCalledWith("game");
    expect(socketsLeave).toHaveBeenCalledTimes(2);
    expect(socketsLeave).toHaveBeenCalledWith("lobby");
    expect(socketsLeave).toHaveBeenCalledWith("game");
    expect(emit.mock.invocationCallOrder[0]).toBeLessThan(
      socketsLeave.mock.invocationCallOrder[0],
    );
    expect([...meta.games.keys()]).toEqual(["active"]);
  });
});
