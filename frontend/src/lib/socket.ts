import { io, Socket } from 'socket.io-client';

let socket: Socket | null = null;

export const getSocket = (): Socket => {
  if (!socket) {
    const socketUrl = process.env.NEXT_PUBLIC_SOCKET_URL || 'http://localhost:5000';
    const token = typeof window !== 'undefined' ? sessionStorage.getItem('token') : null;

    socket = io(socketUrl, {
      auth: {
        token: token || ''
      },
      autoConnect: true,
      reconnection: true,
      reconnectionAttempts: 10,
      reconnectionDelay: 1000,
      transports: ['websocket', 'polling']
    });

    socket.on('connect', () => {
      // If token is in sessionStorage, ensure socket is authenticated
      const currentToken = typeof window !== 'undefined' ? sessionStorage.getItem('token') : null;
      if (currentToken) {
        socket?.emit('authenticate', currentToken);
      }
    });

    socket.on('connect_error', (err) => {
      console.warn('Socket connection error:', err.message);
    });
  }

  return socket;
};

export const disconnectSocket = () => {
  if (socket) {
    socket.disconnect();
    socket = null;
  }
};
