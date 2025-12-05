import { useState, useEffect } from 'react';
import api from '../../services/api';
import { useSocket } from '../../context/SocketContext';
import { useAuth } from '../../context/AuthContext';
import './Channels.css';

const ChannelList = ({ currentChannel, onChannelSelect, onShowChannelInfo }) => {
    const { user } = useAuth();
    const { socket, onlineUsers } = useSocket();
    const [channels, setChannels] = useState([]);
    const [joinedChannelIds, setJoinedChannelIds] = useState(new Set());
    const [loading, setLoading] = useState(true);
    const [showCreateModal, setShowCreateModal] = useState(false);
    const [newChannelName, setNewChannelName] = useState('');
    const [newChannelDescription, setNewChannelDescription] = useState('');
    const [creating, setCreating] = useState(false);
    const [error, setError] = useState('');
    const [joiningChannelId, setJoiningChannelId] = useState(null);

    useEffect(() => {
        loadChannels();
    }, []);

    // Listen for real-time channel events
    useEffect(() => {
        if (!socket) return;

        const handleMemberJoined = (data) => {
            // If current user joined, add to joined channels
            if (data.userId === user.id) {
                setJoinedChannelIds(prev => new Set([...prev, data.channelId]));
            }
            // Reload channels to update member count
            loadChannels();
        };

        const handleMemberLeft = (data) => {
            // If current user left, remove from joined channels
            if (data.userId === user.id) {
                setJoinedChannelIds(prev => {
                    const newSet = new Set(prev);
                    newSet.delete(data.channelId);
                    return newSet;
                });
            }
            // Reload channels to update member count
            loadChannels();
        };

        const handleChannelDeleted = (data) => {
            // Remove channel from list
            setChannels(prev => prev.filter(ch => ch.id !== data.channelId));
            setJoinedChannelIds(prev => {
                const newSet = new Set(prev);
                newSet.delete(data.channelId);
                return newSet;
            });
            // If current channel was deleted, close it
            if (currentChannel?.id === data.channelId) {
                onChannelSelect(null);
            }
        };

        socket.on('channel:member_joined', handleMemberJoined);
        socket.on('channel:member_left', handleMemberLeft);
        socket.on('channel:deleted', handleChannelDeleted);

        return () => {
            socket.off('channel:member_joined', handleMemberJoined);
            socket.off('channel:member_left', handleMemberLeft);
            socket.off('channel:deleted', handleChannelDeleted);
        };
    }, [socket, user.id, currentChannel, onChannelSelect]);

    const loadChannels = async () => {
        try {
            const data = await api.getChannels();
            const allChannels = data.channels || [];
            setChannels(allChannels);

            // Get user's joined channels by checking membership
            const joined = new Set();
            for (const channel of allChannels) {
                try {
                    const membersData = await api.getChannelMembers(channel.id);
                    const isMember = membersData.members.some(m => m.user.id === user.id);
                    if (isMember) {
                        joined.add(channel.id);
                    }
                } catch (err) {
                    // Ignore errors for individual channels
                }
            }
            setJoinedChannelIds(joined);
        } catch (err) {
            console.error('Failed to load channels:', err);
        } finally {
            setLoading(false);
        }
    };

    const handleCreateChannel = async (e) => {
        e.preventDefault();
        setError('');

        if (!newChannelName.trim()) {
            setError('Channel name is required');
            return;
        }

        setCreating(true);

        try {
            const data = await api.createChannel(newChannelName.trim(), newChannelDescription.trim());
            setChannels([...channels, data.channel]);
            setJoinedChannelIds(new Set([...joinedChannelIds, data.channel.id]));
            setShowCreateModal(false);
            setNewChannelName('');
            setNewChannelDescription('');
            onChannelSelect(data.channel);
        } catch (err) {
            setError(err.message || 'Failed to create channel');
        } finally {
            setCreating(false);
        }
    };

    const handleJoinChannel = async (channel, e) => {
        e.stopPropagation();
        setJoiningChannelId(channel.id);

        try {
            await api.joinChannel(channel.id);
            setJoinedChannelIds(new Set([...joinedChannelIds, channel.id]));
        } catch (err) {
            console.error('Failed to join channel:', err);
        } finally {
            setJoiningChannelId(null);
        }
    };

    const handleChannelClick = (channel) => {
        // Only allow opening if user is a member
        if (joinedChannelIds.has(channel.id)) {
            onChannelSelect(channel);
        }
    };

    if (loading) {
        return (
            <div className="channel-list">
                <div className="channel-list-header">
                    <h2>Channels</h2>
                </div>
                <div className="loading-container">
                    <span className="spinner"></span>
                </div>
            </div>
        );
    }

    return (
        <div className="channel-list">
            <div className="channel-list-header">
                <h2>Channels</h2>
                <button
                    className="btn btn-primary btn-sm"
                    onClick={() => setShowCreateModal(true)}
                    title="Create Channel"
                >
                    + New
                </button>
            </div>

            <div className="channel-list-content">
                {channels.length === 0 ? (
                    <div className="empty-state">
                        <p>No channels yet</p>
                        <button
                            className="btn btn-secondary btn-sm"
                            onClick={() => setShowCreateModal(true)}
                        >
                            Create First Channel
                        </button>
                    </div>
                ) : (
                    channels.map((channel) => {
                        const isJoined = joinedChannelIds.has(channel.id);
                        const isActive = currentChannel?.id === channel.id;

                        return (
                            <div
                                key={channel.id}
                                className={`channel-item ${isActive ? 'active' : ''} ${!isJoined ? 'not-joined' : ''}`}
                                onClick={() => handleChannelClick(channel)}
                            >
                                <div className="channel-item-icon">#</div>
                                <div className="channel-item-content">
                                    <div className="channel-item-name">{channel.name}</div>
                                    {channel._count && (
                                        <div className="channel-item-meta">
                                            {channel._count.members} {channel._count.members === 1 ? 'member' : 'members'}
                                        </div>
                                    )}
                                </div>
                                {!isJoined && (
                                    <button
                                        className="btn btn-secondary btn-sm channel-join-btn"
                                        onClick={(e) => handleJoinChannel(channel, e)}
                                        disabled={joiningChannelId === channel.id}
                                    >
                                        {joiningChannelId === channel.id ? '...' : 'Join'}
                                    </button>
                                )}
                                {isJoined && (
                                    <button
                                        className="channel-info-btn"
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            onShowChannelInfo(channel);
                                        }}
                                        title="Channel Info"
                                    >
                                        ⓘ
                                    </button>
                                )}
                            </div>
                        );
                    })
                )}
            </div>

            <div className="channel-list-footer">
                <div className="online-status">
                    <span className="online-indicator"></span>
                    <span className="online-count">{onlineUsers.length} online</span>
                </div>
            </div>

            {showCreateModal && (
                <div className="modal-overlay" onClick={() => setShowCreateModal(false)}>
                    <div className="modal-content card-glass" onClick={(e) => e.stopPropagation()}>
                        <div className="modal-header">
                            <h3>Create New Channel</h3>
                            <button
                                className="modal-close"
                                onClick={() => setShowCreateModal(false)}
                            >
                                ×
                            </button>
                        </div>

                        <form onSubmit={handleCreateChannel} className="modal-form">
                            <div className="input-group">
                                <label htmlFor="channelName" className="input-label">
                                    Channel Name
                                </label>
                                <input
                                    type="text"
                                    id="channelName"
                                    className="input"
                                    placeholder="general"
                                    value={newChannelName}
                                    onChange={(e) => setNewChannelName(e.target.value)}
                                    autoFocus
                                />
                            </div>

                            <div className="input-group">
                                <label htmlFor="channelDescription" className="input-label">
                                    Description (optional)
                                </label>
                                <input
                                    type="text"
                                    id="channelDescription"
                                    className="input"
                                    placeholder="A place for general discussions"
                                    value={newChannelDescription}
                                    onChange={(e) => setNewChannelDescription(e.target.value)}
                                />
                            </div>

                            {error && <div className="error-message">{error}</div>}

                            <div className="modal-actions">
                                <button
                                    type="button"
                                    className="btn btn-secondary"
                                    onClick={() => setShowCreateModal(false)}
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    className="btn btn-primary"
                                    disabled={creating}
                                >
                                    {creating ? 'Creating...' : 'Create Channel'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};

export default ChannelList;
