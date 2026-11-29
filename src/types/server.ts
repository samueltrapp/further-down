import { GameType, SessionType } from "./game.ts";
import { Server, Socket } from "socket.io";

export type ConnectionType = {
  meta: MetaType;
  io: Server;
  socket: Socket;
};

/* The server keeps a `session` of internal timing data alongside each game's
   client-facing state. It is never sent to the client - see sendGame. */
export type ServerGameType = GameType & { session: SessionType };

export type MetaType = {
  games: Map<string, ServerGameType>;
};

export type JoinDataType = {
  gameId: string;
  userId: string;
};

export type VoteType = {
  gameId: string;
  vote?: boolean;
  userId: string;
};
