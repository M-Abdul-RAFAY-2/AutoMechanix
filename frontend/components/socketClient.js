import { io } from 'socket.io-client';
import { normalizeApiBaseUrl } from './apiClient';

/**
 * Socket.IO Singleton Client for AutoMechanix Frontend
 * Connects to NEXT_PUBLIC_SOCKET_URL (or derives base URL from NEXT_PUBLIC_API_URL).
 */

let socketInstance = null;

export const getSocketUrl = () => {
  if (process.env.NEXT_PUBLIC_SOCKET_URL) {
    return normalizeApiBaseUrl(process.env.NEXT_PUBLIC_SOCKET_URL);
  }
  if (process.env.NEXT_PUBLIC_API_URL) {
    return normalizeApiBaseUrl(process.env.NEXT_PUBLIC_API_URL).replace(/\/api$/, '');
  }
  return 'http://localhost:5000';
};

export const connectSocket = ({ userId, workshopId } = {}) => {
  if (typeof window === 'undefined') return null;

  if (!socketInstance) {
    socketInstance = io(getSocketUrl(), {
      transports: ['polling', 'websocket'],
      autoConnect: true,
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
      auth: {
        userId: userId || '',
        workshopId: workshopId || '',
      },
    });
  } else {
    socketInstance.auth = {
      userId: userId || '',
      workshopId: workshopId || '',
    };
    if (!socketInstance.connected) {
      socketInstance.connect();
    } else if (userId || workshopId) {
      socketInstance.emit('room:join', { userId, workshopId });
    }
  }

  return socketInstance;
};

export const getSocket = () => socketInstance;

export const joinSocketRoom = (roomPayload = {}, ackCallback) => {
  if (!socketInstance) return () => {};
  const emitJoin = () => {
    if (typeof ackCallback === 'function') {
      socketInstance.emit('room:join', roomPayload, ackCallback);
    } else {
      socketInstance.emit('room:join', roomPayload);
    }
  };

  if (socketInstance.connected) {
    emitJoin();
    return () => {};
  }

  const onConnect = () => {
    emitJoin();
  };
  socketInstance.once('connect', onConnect);
  return () => {
    socketInstance?.off?.('connect', onConnect);
  };
};

export const leaveSocketRoom = (roomPayload = {}) => {
  if (socketInstance && socketInstance.connected) {
    socketInstance.emit('room:leave', roomPayload);
  }
};

export const disconnectSocket = () => {
  if (socketInstance) {
    socketInstance.disconnect();
    socketInstance = null;
  }
};
