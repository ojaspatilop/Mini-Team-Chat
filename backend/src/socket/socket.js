import { Server } from 'socket.io';
import jwt from 'jsonwebtoken';
import prisma from '../config/database.js';
import presenceManager from './presence.js';

export const initializeSocket = (server) => {
    const io = new Server(server, {
        cors: {
            origin: process.env.FRONTEND_URL || 'http://localhost:5173',
            methods: ['GET', 'POST'],
            credentials: true
        }
    });

    io.use((socket, next) => {
        const token = socket.handshake.auth.token;

        if (!token) {
            return next(new Error('Authentication error: Token required'));
        }

        jwt.verify(token, process.env.JWT_SECRET, (err, decoded) => {
            if (err) {
                return next(new Error('Authentication error: Invalid token'));
            }

            socket.userId = decoded.userId;
            socket.username = decoded.username;
            next();
        });
    });

    io.on('connection', (socket) => {
        console.log(`User connected: ${socket.username} (${socket.userId})`);

        presenceManager.addUser(socket.userId, socket.id);

        io.emit('presence:update', {
            onlineUsers: presenceManager.getOnlineUserIds()
        });

        socket.on('channel:join', async (channelId) => {
            try {
                const membership = await prisma.channelMember.findUnique({
                    where: {
                        channelId_userId: {
                            channelId,
                            userId: socket.userId
                        }
                    }
                });

                if (!membership) {
                    socket.emit('error', { message: 'Not a member of this channel' });
                    return;
                }

                socket.join(channelId);
                console.log(`${socket.username} joined channel: ${channelId}`);

                socket.to(channelId).emit('user:joined', {
                    userId: socket.userId,
                    username: socket.username,
                    channelId
                });
            } catch (error) {
                console.error('Channel join error:', error);
                socket.emit('error', { message: 'Failed to join channel' });
            }
        });

        socket.on('channel:leave', (channelId) => {
            socket.leave(channelId);
            console.log(`${socket.username} left channel: ${channelId}`);

            socket.to(channelId).emit('user:left', {
                userId: socket.userId,
                username: socket.username,
                channelId
            });
        });

        socket.on('message:send', async (data) => {
            try {
                const { channelId, content, replyToId } = data;

                if (!content || content.trim().length === 0) {
                    socket.emit('error', { message: 'Message content is required' });
                    return;
                }

                const membership = await prisma.channelMember.findUnique({
                    where: {
                        channelId_userId: {
                            channelId,
                            userId: socket.userId
                        }
                    }
                });

                if (!membership) {
                    socket.emit('error', { message: 'Not a member of this channel' });
                    return;
                }

                const message = await prisma.message.create({
                    data: {
                        channelId,
                        userId: socket.userId,
                        content: content.trim(),
                        replyToId: replyToId || null
                    },
                    include: {
                        user: {
                            select: {
                                id: true,
                                username: true
                            }
                        },
                        replyTo: replyToId ? {
                            include: {
                                user: {
                                    select: {
                                        id: true,
                                        username: true
                                    }
                                }
                            }
                        } : false
                    }
                });

                io.in(channelId).emit('message:receive', message);

                console.log(`Message sent in channel ${channelId} by ${socket.username}`);
            } catch (error) {
                console.error('Message send error:', error);
                socket.emit('error', { message: 'Failed to send message' });
            }
        });

        socket.on('typing:start', (channelId) => {
            socket.to(channelId).emit('typing:update', {
                userId: socket.userId,
                username: socket.username,
                isTyping: true
            });
        });

        socket.on('typing:stop', (channelId) => {
            socket.to(channelId).emit('typing:update', {
                userId: socket.userId,
                username: socket.username,
                isTyping: false
            });
        });

        socket.on('disconnect', () => {
            console.log(`User disconnected: ${socket.username}`);

            presenceManager.removeUser(socket.userId);

            io.emit('presence:update', {
                onlineUsers: presenceManager.getOnlineUserIds()
            });
        });
    });

    return io;
};
