import prisma from '../config/database.js';

export const getMessages = async (req, res) => {
    try {
        const { channelId } = req.params;
        const { cursor, limit = 50 } = req.query;

        const parsedLimit = Math.min(parseInt(limit) || 50, 100);

        const where = {
            channelId,
            deletedAt: null
        };

        const messages = await prisma.message.findMany({
            where,
            take: parsedLimit + 1,
            ...(cursor && {
                cursor: {
                    id: cursor
                },
                skip: 1
            }),
            orderBy: {
                createdAt: 'desc'
            },
            include: {
                user: {
                    select: {
                        id: true,
                        username: true
                    }
                },
                replyTo: {
                    include: {
                        user: {
                            select: {
                                id: true,
                                username: true
                            }
                        }
                    }
                }
            }
        });

        const hasMore = messages.length > parsedLimit;
        const returnMessages = hasMore ? messages.slice(0, parsedLimit) : messages;

        const nextCursor = hasMore ? returnMessages[returnMessages.length - 1].id : null;

        res.json({
            messages: returnMessages.reverse(),
            nextCursor,
            hasMore
        });
    } catch (error) {
        console.error('Get messages error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
};

export const createMessage = async (req, res) => {
    try {
        const { channelId } = req.params;
        const { content, replyToId } = req.body;
        const userId = req.user.userId;

        if (!content || content.trim().length === 0) {
            return res.status(400).json({ error: 'Message content is required' });
        }

        const membership = await prisma.channelMember.findUnique({
            where: {
                channelId_userId: {
                    channelId,
                    userId
                }
            }
        });

        if (!membership) {
            return res.status(403).json({ error: 'You must be a member of this channel to send messages' });
        }

        if (replyToId) {
            const parentMessage = await prisma.message.findUnique({
                where: { id: replyToId }
            });

            if (!parentMessage || parentMessage.channelId !== channelId) {
                return res.status(400).json({ error: 'Invalid reply message' });
            }
        }

        const message = await prisma.message.create({
            data: {
                channelId,
                userId,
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

        res.status(201).json({
            message: 'Message sent successfully',
            data: message
        });
    } catch (error) {
        console.error('Create message error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
};

export const updateMessage = async (req, res) => {
    try {
        const { messageId } = req.params;
        const { content } = req.body;
        const userId = req.user.userId;

        if (!content || content.trim().length === 0) {
            return res.status(400).json({ error: 'Message content is required' });
        }

        const message = await prisma.message.findUnique({
            where: { id: messageId }
        });

        if (!message) {
            return res.status(404).json({ error: 'Message not found' });
        }

        if (message.userId !== userId) {
            return res.status(403).json({ error: 'You can only edit your own messages' });
        }

        if (message.deletedAt) {
            return res.status(400).json({ error: 'Cannot edit deleted message' });
        }

        const fifteenMinutesAgo = new Date(Date.now() - 15 * 60 * 1000);
        if (message.createdAt < fifteenMinutesAgo) {
            return res.status(403).json({ error: 'Messages can only be edited within 15 minutes of posting' });
        }

        const updatedMessage = await prisma.message.update({
            where: { id: messageId },
            data: {
                content: content.trim(),
                updatedAt: new Date()
            },
            include: {
                user: {
                    select: {
                        id: true,
                        username: true
                    }
                },
                replyTo: {
                    include: {
                        user: {
                            select: {
                                id: true,
                                username: true
                            }
                        }
                    }
                }
            }
        });

        const io = req.app.get('io');
        if (io) {
            io.to(message.channelId).emit('message:updated', updatedMessage);
        }

        res.json({
            message: 'Message updated successfully',
            data: updatedMessage
        });
    } catch (error) {
        console.error('Update message error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
};

export const deleteMessage = async (req, res) => {
    try {
        const { messageId } = req.params;
        const userId = req.user.userId;

        const message = await prisma.message.findUnique({
            where: { id: messageId }
        });

        if (!message) {
            return res.status(404).json({ error: 'Message not found' });
        }

        if (message.userId !== userId) {
            return res.status(403).json({ error: 'You can only delete your own messages' });
        }

        const deletedMessage = await prisma.message.update({
            where: { id: messageId },
            data: {
                deletedAt: new Date()
            }
        });

        const io = req.app.get('io');
        if (io) {
            io.to(message.channelId).emit('message:deleted', { messageId, channelId: message.channelId });
        }

        res.json({ message: 'Message deleted successfully' });
    } catch (error) {
        console.error('Delete message error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
};

export const searchMessages = async (req, res) => {
    try {
        const { query, channelId } = req.query;
        const userId = req.user.userId;

        if (!query || query.trim().length === 0) {
            return res.status(400).json({ error: 'Search query is required' });
        }

        const where = {
            content: {
                contains: query.trim(),
                mode: 'insensitive'
            },
            deletedAt: null
        };

        if (channelId) {
            where.channelId = channelId;

            const membership = await prisma.channelMember.findUnique({
                where: {
                    channelId_userId: {
                        channelId,
                        userId
                    }
                }
            });

            if (!membership) {
                return res.status(403).json({ error: 'Not a member of this channel' });
            }
        } else {
            const userChannels = await prisma.channelMember.findMany({
                where: { userId },
                select: { channelId: true }
            });

            where.channelId = {
                in: userChannels.map(m => m.channelId)
            };
        }

        const messages = await prisma.message.findMany({
            where,
            take: 50,
            orderBy: {
                createdAt: 'desc'
            },
            include: {
                user: {
                    select: {
                        id: true,
                        username: true
                    }
                },
                channel: {
                    select: {
                        id: true,
                        name: true
                    }
                }
            }
        });

        res.json({
            messages,
            count: messages.length
        });
    } catch (error) {
        console.error('Search messages error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
};
