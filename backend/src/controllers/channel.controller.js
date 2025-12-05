import prisma from '../config/database.js';

export const getChannels = async (req, res) => {
    try {
        const channels = await prisma.channel.findMany({
            include: {
                createdBy: {
                    select: {
                        id: true,
                        username: true
                    }
                },
                _count: {
                    select: {
                        members: true
                    }
                }
            },
            orderBy: {
                createdAt: 'desc'
            }
        });

        res.json({ channels });
    } catch (error) {
        console.error('Get channels error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
};

export const createChannel = async (req, res) => {
    try {
        const { name, description } = req.body;
        const userId = req.user.userId;

        if (!name || name.trim().length === 0) {
            return res.status(400).json({ error: 'Channel name is required' });
        }

        const existingChannel = await prisma.channel.findUnique({
            where: { name: name.trim() }
        });

        if (existingChannel) {
            return res.status(400).json({ error: 'Channel name already exists' });
        }

        const channel = await prisma.channel.create({
            data: {
                name: name.trim(),
                description: description?.trim() || null,
                createdById: userId,
                members: {
                    create: {
                        userId
                    }
                }
            },
            include: {
                createdBy: {
                    select: {
                        id: true,
                        username: true
                    }
                }
            }
        });

        res.status(201).json({
            message: 'Channel created successfully',
            channel
        });
    } catch (error) {
        console.error('Create channel error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
};

export const joinChannel = async (req, res) => {
    try {
        const { channelId } = req.params;
        const userId = req.user.userId;

        const channel = await prisma.channel.findUnique({
            where: { id: channelId }
        });

        if (!channel) {
            return res.status(404).json({ error: 'Channel not found' });
        }

        const existingMembership = await prisma.channelMember.findUnique({
            where: {
                channelId_userId: {
                    channelId,
                    userId
                }
            }
        });

        if (existingMembership) {
            return res.status(400).json({ error: 'Already a member of this channel' });
        }

        const membership = await prisma.channelMember.create({
            data: {
                channelId,
                userId
            },
            include: {
                channel: {
                    select: {
                        id: true,
                        name: true,
                        description: true
                    }
                }
            }
        });

        const io = req.app.get('io');
        if (io) {
            io.emit('channel:member_joined', {
                channelId,
                userId,
                username: req.user.username,
                channel: membership.channel
            });
        }

        res.status(201).json({
            message: 'Joined channel successfully',
            membership
        });
    } catch (error) {
        console.error('Join channel error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
};

export const leaveChannel = async (req, res) => {
    try {
        const { channelId } = req.params;
        const userId = req.user.userId;

        const membership = await prisma.channelMember.findUnique({
            where: {
                channelId_userId: {
                    channelId,
                    userId
                }
            }
        });

        if (!membership) {
            return res.status(404).json({ error: 'Not a member of this channel' });
        }

        await prisma.channelMember.delete({
            where: {
                channelId_userId: {
                    channelId,
                    userId
                }
            }
        });

        const io = req.app.get('io');
        if (io) {
            io.emit('channel:member_left', {
                channelId,
                userId,
                username: req.user.username
            });
        }

        res.json({ message: 'Left channel successfully' });
    } catch (error) {
        console.error('Leave channel error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
};

export const getChannelMembers = async (req, res) => {
    try {
        const { channelId } = req.params;

        const channel = await prisma.channel.findUnique({
            where: { id: channelId }
        });

        if (!channel) {
            return res.status(404).json({ error: 'Channel not found' });
        }

        const members = await prisma.channelMember.findMany({
            where: { channelId },
            include: {
                user: {
                    select: {
                        id: true,
                        username: true,
                        email: true
                    }
                }
            },
            orderBy: {
                joinedAt: 'asc'
            }
        });

        res.json({ members });
    } catch (error) {
        console.error('Get channel members error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
};

export const deleteChannel = async (req, res) => {
    try {
        const { channelId } = req.params;
        const userId = req.user.userId;

        const channel = await prisma.channel.findUnique({
            where: { id: channelId }
        });

        if (!channel) {
            return res.status(404).json({ error: 'Channel not found' });
        }

        if (channel.createdById !== userId) {
            return res.status(403).json({ error: 'Only the channel creator can delete this channel' });
        }

        await prisma.channel.delete({
            where: { id: channelId }
        });

        const io = req.app.get('io');
        if (io) {
            io.emit('channel:deleted', {
                channelId,
                channelName: channel.name
            });
        }

        res.json({ message: 'Channel deleted successfully' });
    } catch (error) {
        console.error('Delete channel error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
};
