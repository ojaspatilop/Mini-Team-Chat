import { useState, useEffect, useRef } from 'react';
import { useSocket } from '../../context/SocketContext';
import { useAuth } from '../../context/AuthContext';
import api from '../../services/api';
import './Chat.css';

const ChatWindow = ({ channel }) => {
    const { user } = useAuth();
    const { socket, sendMessage, joinChannel, leaveChannel, startTyping, stopTyping } = useSocket();
    const [messages, setMessages] = useState([]);
    const [newMessage, setNewMessage] = useState('');
    const [loading, setLoading] = useState(true);
    const [sending, setSending] = useState(false);
    const [typingUsers, setTypingUsers] = useState(new Set());
    const [replyingTo, setReplyingTo] = useState(null);
    const [editingMessage, setEditingMessage] = useState(null);
    const [editContent, setEditContent] = useState('');
    const [showSearch, setShowSearch] = useState(false);
    const [searchQuery, setSearchQuery] = useState('');
    const [searchResults, setSearchResults] = useState([]);
    const [searchAll, setSearchAll] = useState(false);

    const messagesEndRef = useRef(null);
    const messagesContainerRef = useRef(null);
    const typingTimeoutRef = useRef(null);

    useEffect(() => {
        if (!channel) return;

        joinChannel(channel.id);
        loadMessages();

        const handleNewMessage = (message) => {
            setMessages((prev) => [...prev, message]);
            setTimeout(scrollToBottom, 100);
        };

        const handleMessageUpdated = (updatedMessage) => {
            setMessages(prev => prev.map(msg =>
                msg.id === updatedMessage.id ? updatedMessage : msg
            ));
        };

        const handleMessageDeleted = ({ messageId }) => {
            setMessages(prev => prev.map(msg =>
                msg.id === messageId ? { ...msg, deletedAt: new Date().toISOString() } : msg
            ));
        };

        const handleTyping = ({ userId, username, isTyping }) => {
            if (userId === user.id) return;
            setTypingUsers((prev) => {
                const newSet = new Set(prev);
                if (isTyping) {
                    newSet.add(username);
                } else {
                    newSet.delete(username);
                }
                return newSet;
            });
        };

        if (socket) {
            socket.on('message:receive', handleNewMessage);
            socket.on('message:updated', handleMessageUpdated);
            socket.on('message:deleted', handleMessageDeleted);
            socket.on('typing:update', handleTyping);
        }

        return () => {
            if (socket) {
                socket.off('message:receive', handleNewMessage);
                socket.off('message:updated', handleMessageUpdated);
                socket.off('message:deleted', handleMessageDeleted);
                socket.off('typing:update', handleTyping);
            }
            leaveChannel(channel.id);
        };
    }, [channel, socket, user.id]);

    const loadMessages = async () => {
        try {
            setLoading(true);
            const data = await api.getMessages(channel.id);
            setMessages(data.messages || []);
            setTimeout(scrollToBottom, 100);
        } catch (error) {
            console.error('Failed to load messages:', error);
        } finally {
            setLoading(false);
        }
    };

    const handleSendMessage = () => {
        if (newMessage.trim() && !sending) {
            setSending(true);
            sendMessage(channel.id, newMessage.trim(), replyingTo?.id);
            setNewMessage('');
            setReplyingTo(null);
            setSending(false);
        }
    };

    const handleKeyPress = (e) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            handleSendMessage();
        }
    };

    const handleTyping = () => {
        startTyping(channel.id);
        if (typingTimeoutRef.current) {
            clearTimeout(typingTimeoutRef.current);
        }
        typingTimeoutRef.current = setTimeout(() => {
            stopTyping(channel.id);
        }, 2000);
    };

    const handleEdit = (message) => {
        setEditingMessage(message);
        setEditContent(message.content);
    };

    const handleSaveEdit = async () => {
        try {
            await api.updateMessage(editingMessage.id, editContent);
            setEditingMessage(null);
            setEditContent('');
        } catch (error) {
            alert(error.message || 'Failed to edit message');
        }
    };

    const handleDelete = async (messageId) => {
        if (confirm('Delete this message?')) {
            try {
                await api.deleteMessage(messageId);
            } catch (error) {
                alert('Failed to delete message');
            }
        }
    };

    const handleReply = (message) => {
        setReplyingTo(message);
    };

    const handleSearch = async () => {
        if (!searchQuery.trim()) return;
        try {
            const channelId = searchAll ? null : channel.id;
            const data = await api.searchMessages(searchQuery, channelId);
            setSearchResults(data.messages || []);
        } catch (error) {
            console.error('Search failed:', error);
        }
    };

    const canEdit = (message) => {
        const fifteenMinutesAgo = new Date(Date.now() - 15 * 60 * 1000);
        return new Date(message.createdAt) > fifteenMinutesAgo;
    };

    const scrollToBottom = () => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    };

    const formatTime = (timestamp) => {
        const date = new Date(timestamp);
        return date.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
    };

    if (!channel) {
        return (
            <div className="chat-empty">
                <div className="chat-empty-content">
                    <h2>Welcome to Mini Team Chat</h2>
                    <p>Select a channel to start messaging</p>
                </div>
            </div>
        );
    }

    return (
        <div className="chat-window">
            <div className="chat-header">
                <div className="chat-header-info">
                    <h2 className="chat-channel-name"># {channel.name}</h2>
                    {channel.description && (
                        <p className="chat-channel-description">{channel.description}</p>
                    )}
                </div>
                <button
                    className="btn btn-ghost btn-sm"
                    onClick={() => setShowSearch(!showSearch)}
                >
                    🔍 Search
                </button>
            </div>

            {showSearch && (
                <div className="message-search">
                    <div className="search-input-group">
                        <input
                            type="text"
                            className="input"
                            placeholder="Search messages..."
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            onKeyPress={(e) => e.key === 'Enter' && handleSearch()}
                        />
                        <button className="btn btn-primary btn-sm" onClick={handleSearch}>
                            Search
                        </button>
                    </div>
                    <label className="search-option">
                        <input
                            type="checkbox"
                            checked={searchAll}
                            onChange={(e) => setSearchAll(e.target.checked)}
                        />
                        Search all channels
                    </label>
                    {searchResults.length > 0 && (
                        <div className="search-results">
                            <h4>Results ({searchResults.length})</h4>
                            {searchResults.map(msg => (
                                <div key={msg.id} className="search-result">
                                    {searchAll && <span className="result-channel">#{msg.channel.name}</span>}
                                    <span className="result-author">{msg.user.username}</span>
                                    <span className="result-content">{msg.content}</span>
                                    <span className="result-time">{formatTime(msg.createdAt)}</span>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            )}

            <div className="chat-messages" ref={messagesContainerRef}>
                {loading ? (
                    <div className="chat-loading">
                        <span className="spinner"></span>
                        <p>Loading messages...</p>
                    </div>
                ) : messages.length === 0 ? (
                    <div className="chat-empty-messages">
                        <p>No messages yet. Start the conversation!</p>
                    </div>
                ) : (
                    messages.map((message) => (
                        <div
                            key={message.id}
                            className={`message ${message.user.id === user.id ? 'message-own' : ''}`}
                        >
                            {message.replyTo && (
                                <div className="message-reply-preview">
                                    <span className="reply-author">{message.replyTo.user.username}</span>
                                    <span className="reply-content">{message.replyTo.content}</span>
                                </div>
                            )}

                            <div className="message-header">
                                <span className="message-author">{message.user.username}</span>
                                <span className="message-time">{formatTime(message.createdAt)}</span>
                                {message.updatedAt && message.updatedAt !== message.createdAt && (
                                    <span className="message-edited">(edited)</span>
                                )}
                            </div>

                            <div className="message-content">
                                {message.deletedAt ? (
                                    <em className="message-deleted">Message deleted</em>
                                ) : (
                                    message.content
                                )}
                            </div>

                            {message.user.id === user.id && !message.deletedAt && (
                                <div className="message-actions">
                                    <div className="message-actions-menu">
                                        {canEdit(message) && (
                                            <button onClick={() => handleEdit(message)}>✏️ Edit</button>
                                        )}
                                        <button onClick={() => handleDelete(message.id)}>🗑️ Delete</button>
                                        <button onClick={() => handleReply(message)}>↩️ Reply</button>
                                    </div>
                                </div>
                            )}
                            {message.user.id !== user.id && !message.deletedAt && (
                                <div className="message-actions">
                                    <div className="message-actions-menu">
                                        <button onClick={() => handleReply(message)}>↩️ Reply</button>
                                    </div>
                                </div>
                            )}
                        </div>
                    ))
                )}
                <div ref={messagesEndRef} />
            </div>

            {typingUsers.size > 0 && (
                <div className="typing-indicator">
                    {Array.from(typingUsers).join(', ')} {typingUsers.size === 1 ? 'is' : 'are'} typing...
                </div>
            )}

            <div className="chat-input-container">
                {replyingTo && (
                    <div className="reply-preview-input">
                        <span>Replying to {replyingTo.user.username}: {replyingTo.content.substring(0, 50)}...</span>
                        <button onClick={() => setReplyingTo(null)}>×</button>
                    </div>
                )}

                <div className="chat-input">
                    <textarea
                        className="input message-input"
                        placeholder={`Message #${channel.name}`}
                        value={newMessage}
                        onChange={(e) => {
                            setNewMessage(e.target.value);
                            handleTyping();
                        }}
                        onKeyPress={handleKeyPress}
                        rows={1}
                        disabled={sending}
                    />
                    <button
                        className="btn btn-primary send-button"
                        onClick={handleSendMessage}
                        disabled={!newMessage.trim() || sending}
                    >
                        Send
                    </button>
                </div>
            </div>

            {editingMessage && (
                <div className="modal-overlay" onClick={() => setEditingMessage(null)}>
                    <div className="modal-content card-glass" onClick={(e) => e.stopPropagation()}>
                        <div className="modal-header">
                            <h3>Edit Message</h3>
                            <button className="modal-close" onClick={() => setEditingMessage(null)}>
                                ×
                            </button>
                        </div>
                        <textarea
                            className="input"
                            value={editContent}
                            onChange={(e) => setEditContent(e.target.value)}
                            rows={4}
                            autoFocus
                        />
                        <div className="modal-actions">
                            <button className="btn btn-secondary" onClick={() => setEditingMessage(null)}>
                                Cancel
                            </button>
                            <button className="btn btn-primary" onClick={handleSaveEdit}>
                                Save
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default ChatWindow;
