import { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useSocket } from '../../context/SocketContext';
import api from '../../services/api';
import './ChannelInfo.css';

const ChannelInfo = ({ channel, onClose, onLeave, onDelete }) => {
    const { user } = useAuth();
    const { socket, onlineUsers } = useSocket();
    const [members, setMembers] = useState([]);
    const [loading, setLoading] = useState(true);
    const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
    const [showLeaveConfirm, setShowLeaveConfirm] = useState(false);

    useEffect(() => {
        if (channel) {
            loadMembers();
        }
    }, [channel]);

    // Listen for real-time member changes
    useEffect(() => {
        if (!socket || !channel) return;

        const handleMemberJoined = (data) => {
            if (data.channelId === channel.id) {
                loadMembers(); // Reload members list
            }
        };

        const handleMemberLeft = (data) => {
            if (data.channelId === channel.id) {
                loadMembers(); // Reload members list
            }
        };

        socket.on('channel:member_joined', handleMemberJoined);
        socket.on('channel:member_left', handleMemberLeft);

        return () => {
            socket.off('channel:member_joined', handleMemberJoined);
            socket.off('channel:member_left', handleMemberLeft);
        };
    }, [socket, channel]);

    const loadMembers = async () => {
        try {
            setLoading(true);
            const data = await api.getChannelMembers(channel.id);
            setMembers(data.members || []);
        } catch (err) {
            console.error('Failed to load members:', err);
        } finally {
            setLoading(false);
        }
    };

    const handleLeave = async () => {
        try {
            await api.leaveChannel(channel.id);
            onLeave(channel);
            onClose();
        } catch (err) {
            console.error('Failed to leave channel:', err);
        }
    };

    const handleDelete = async () => {
        try {
            await api.deleteChannel(channel.id);
            onDelete(channel);
            onClose();
        } catch (err) {
            console.error('Failed to delete channel:', err);
            alert(err.message || 'Failed to delete channel');
        }
    };

    const isUserOnline = (userId) => {
        return onlineUsers.includes(userId);
    };

    const isCreator = channel?.createdBy?.id === user.id || channel?.createdById === user.id;

    if (!channel) return null;

    return (
        <div className="channel-info">
            <div className="channel-info-header">
                <h3>Channel Info</h3>
                <button className="channel-info-close" onClick={onClose}>
                    ×
                </button>
            </div>

            <div className="channel-info-content">
                <div className="channel-info-section">
                    <h4 className="channel-info-title"># {channel.name}</h4>
                    {channel.description && (
                        <p className="channel-info-description">{channel.description}</p>
                    )}
                </div>

                <div className="channel-info-section">
                    <div className="channel-info-label">
                        Members ({members.length})
                    </div>
                    {loading ? (
                        <div className="channel-info-loading">
                            <span className="spinner"></span>
                        </div>
                    ) : (
                        <div className="channel-members-list">
                            {members.map((member) => (
                                <div key={member.id} className="channel-member-item">
                                    <div className="channel-member-avatar">
                                        {member.user.username.charAt(0).toUpperCase()}
                                    </div>
                                    <div className="channel-member-info">
                                        <div className="channel-member-name">
                                            {member.user.username}
                                            {member.user.id === user.id && (
                                                <span className="channel-member-you"> (you)</span>
                                            )}
                                        </div>
                                        <div className="channel-member-status">
                                            <span
                                                className={`status-indicator ${isUserOnline(member.user.id) ? 'online' : 'offline'
                                                    }`}
                                            ></span>
                                            {isUserOnline(member.user.id) ? 'Online' : 'Offline'}
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>

                <div className="channel-info-actions">
                    <button
                        className="btn btn-secondary"
                        onClick={() => setShowLeaveConfirm(true)}
                    >
                        Leave Channel
                    </button>
                    {isCreator && (
                        <button
                            className="btn btn-danger"
                            onClick={() => setShowDeleteConfirm(true)}
                        >
                            Delete Channel
                        </button>
                    )}
                </div>
            </div>

            {showLeaveConfirm && (
                <div className="confirm-overlay" onClick={() => setShowLeaveConfirm(false)}>
                    <div className="confirm-dialog card-glass" onClick={(e) => e.stopPropagation()}>
                        <h3>Leave Channel?</h3>
                        <p>Are you sure you want to leave #{channel.name}?</p>
                        <div className="confirm-actions">
                            <button
                                className="btn btn-secondary"
                                onClick={() => setShowLeaveConfirm(false)}
                            >
                                Cancel
                            </button>
                            <button className="btn btn-primary" onClick={handleLeave}>
                                Leave
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {showDeleteConfirm && (
                <div className="confirm-overlay" onClick={() => setShowDeleteConfirm(false)}>
                    <div className="confirm-dialog card-glass" onClick={(e) => e.stopPropagation()}>
                        <h3>Delete Channel?</h3>
                        <p>
                            Are you sure you want to delete #{channel.name}? This action cannot be
                            undone and will remove all messages.
                        </p>
                        <div className="confirm-actions">
                            <button
                                className="btn btn-secondary"
                                onClick={() => setShowDeleteConfirm(false)}
                            >
                                Cancel
                            </button>
                            <button className="btn btn-danger" onClick={handleDelete}>
                                Delete
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default ChannelInfo;
