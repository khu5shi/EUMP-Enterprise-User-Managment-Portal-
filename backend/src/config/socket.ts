import { Server as HttpServer } from 'http';
import { Server, Socket } from 'socket.io';
import { verifyAccessToken } from '../utils/generateTokens';
import { User } from '../models/user.model';
import { logger } from '../utils/logger';

let io: Server | null = null;

const parseCookies = (cookieHeader?: string) => {
  if (!cookieHeader) return {};
  const list: Record<string, string> = {};
  cookieHeader.split(';').forEach((cookie) => {
    const parts = cookie.split('=');
    const name = parts.shift()?.trim();
    if (name) {
      list[name] = decodeURIComponent(parts.join('='));
    }
  });
  return list;
};

export const initSocket = (server: HttpServer) => {
  io = new Server(server, {
    cors: {
      origin: process.env.FRONTEND_URL || 'http://localhost:3000',
      credentials: true,
    },
  });

  io.use(async (socket: Socket, next) => {
    try {
      const cookies = parseCookies(socket.handshake.headers.cookie);
      const token = cookies.accessToken;
      if (!token) {
        return next(new Error('Authentication error: Token missing'));
      }
      const decoded = verifyAccessToken(token);
      const user = await User.findById(decoded.userId);
      if (!user || user.isDeleted || user.employeeStatus === 'temporary_blocked' || user.employeeStatus === 'permanent_blocked') {
        return next(new Error('Authentication error: Access denied'));
      }
      socket.data.user = user;
      next();
    } catch (err) {
      next(new Error('Authentication error: Invalid session'));
    }
  });

  io.on('connection', (socket: Socket) => {
    const userId = socket.data.user?._id.toString();
    if (userId) {
      socket.join(userId);
      logger.info(`User connected to socket room: ${userId}`);
    }

    socket.on('disconnect', () => {
      logger.info(`User disconnected from socket room: ${userId}`);
    });
  });

  return io;
};

export const getIO = (): Server => {
  if (!io) {
    throw new Error('Socket.io has not been initialized yet!');
  }
  return io;
};

export const emitToUser = (userId: string, eventName: string, payload: any) => {
  if (io) {
    io.to(userId).emit(eventName, payload);
    logger.info(`Emitted ${eventName} to user room: ${userId}`);
  }
};

export const disconnectUserSockets = async (userId: string) => {
  if (io) {
    const sockets = await io.in(userId).fetchSockets();
    for (const socket of sockets) {
      socket.disconnect(true);
    }
    logger.info(`Forced disconnect on all sockets for user room: ${userId}`);
  }
};
