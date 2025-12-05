import { createContext, useContext, useEffect, useState } from 'react';
import { io } from 'socket.io-client';

const SocketContext = createContext(null);

export const useSocket = () => {
    const context = useContext(SocketContext);
    if (!context) {
        throw new Error('useSocket must be used within SocketProvider');
    }
    return context;
};

export const SocketProvider = ({ children }) => {
    const [socket, setSocket] = useState(null);
    const [connected, setConnected] = useState(false);
    const [onlineUsers, setOnlineUsers] = useState([]);

    useEffect(() => {
        const token = localStorage.getItem('token');

        if (!token) {
            return;
        }

        const WS_URL = import.meta.env.VITE_WS_URL || 'http://localhost:5000';

        const newSocket = io(WS_URL, {
            auth: { token },
            autoConnect: true,
        });

        newSocket.on('connect', () => {
            console.log('Socket connected');
            setConnected(true);
        });

        newSocket.on('disconnect', () => {
            console.log('Socket disconnected');
            setConnected(false);
        });

        newSocket.on('connect_error', (error) => {
            console.error('Socket connection error:', error.message);
            setConnected(false);
        });

        // Presence updates
        newSocket.on('presence:update', (data) => {
            setOnlineUsers(data.onlineUsers || []);
        });

        setSocket(newSocket);

        return () => {
            newSocket.close();
        };
    }, []);

    const joinChannel = (channelId) => {
        if (socket && connected) {
            socket.emit('channel:join', channelId);
        }
    };

    const leaveChannel = (channelId) => {
        if (socket && connected) {
            socket.emit('channel:leave', channelId);
        }
    };

    const sendMessage = (channelId, content, replyToId = null) => {
        if (socket && connected) {
            socket.emit('message:send', { channelId, content, replyToId });
        }
    };

    const startTyping = (channelId) => {
        if (socket && connected) {
            socket.emit('typing:start', channelId);
        }
    };

    const stopTyping = (channelId) => {
        if (socket && connected) {
            socket.emit('typing:stop', channelId);
        }
    };

    const value = {
        socket,
        connected,
        onlineUsers,
        joinChannel,
        leaveChannel,
        sendMessage,
        startTyping,
        stopTyping,
    };

    return (
        <SocketContext.Provider value={value}>
            {children}
        </SocketContext.Provider>
    );
};
