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
      transports: ['websocket', 'polling'],
      autoConnect: true,
      reconnection: true,
      reconnectionAttempts: 10,
      reconnectionDelay: 1000,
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

export const joinSocketRoom = (roomPayload = {}) => {
  if (socketInstance && socketInstance.connected) {
    socketInstance.emit('room:join', roomPayload);
  }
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
