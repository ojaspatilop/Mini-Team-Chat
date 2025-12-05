import { useState } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { SocketProvider } from './context/SocketContext';
import { ThemeProvider, useTheme } from './context/ThemeContext';
import Login from './components/Auth/Login';
import Signup from './components/Auth/Signup';
import ChannelList from './components/Channels/ChannelList';
import ChannelInfo from './components/Channels/ChannelInfo';
import ChatWindow from './components/Chat/ChatWindow';
import './App.css';

const AppContent = () => {
    const { user, loading, logout } = useAuth();
    const { theme, toggleTheme } = useTheme();
    const [showSignup, setShowSignup] = useState(false);
    const [currentChannel, setCurrentChannel] = useState(null);
    const [showChannelInfo, setShowChannelInfo] = useState(false);
    const [channelInfoData, setChannelInfoData] = useState(null);

    if (loading) {
        return (
            <div className="app-loading">
                <span className="spinner"></span>
                <p>Loading...</p>
            </div>
        );
    }

    if (!user) {
        return showSignup ? (
            <Signup onSwitchToLogin={() => setShowSignup(false)} />
        ) : (
            <Login onSwitchToSignup={() => setShowSignup(true)} />
        );
    }

    const handleShowChannelInfo = (channel) => {
        setChannelInfoData(channel);
        setShowChannelInfo(true);
    };

    const handleLeaveChannel = (channel) => {
        if (currentChannel?.id === channel.id) {
            setCurrentChannel(null);
        }
        setShowChannelInfo(false);
        window.location.reload();
    };

    const handleDeleteChannel = (channel) => {
        if (currentChannel?.id === channel.id) {
            setCurrentChannel(null);
        }
        setShowChannelInfo(false);
        window.location.reload();
    };

    return (
        <div className="app">
            <div className="app-sidebar">
                <div className="app-sidebar-header">
                    <h1 className="app-logo">Mini Team Chat</h1>
                </div>
                <ChannelList
                    currentChannel={currentChannel}
                    onChannelSelect={setCurrentChannel}
                    onShowChannelInfo={handleShowChannelInfo}
                />
            </div>

            <div className="app-main">
                <div className="app-topbar">
                    <div className="app-topbar-user">
                        <div className="user-avatar">
                            {user.username.charAt(0).toUpperCase()}
                        </div>
                        <div className="user-info">
                            <div className="user-name">{user.username}</div>
                            <div className="user-email">{user.email}</div>
                        </div>
                    </div>
                    <div className="app-topbar-actions">
                        <button
                            className="btn btn-ghost btn-sm theme-toggle"
                            onClick={toggleTheme}
                            title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
                        >
                            {theme === 'dark' ? '☀️' : '🌙'}
                        </button>
                        <button className="btn btn-ghost btn-sm" onClick={logout}>
                            Logout
                        </button>
                    </div>
                </div>

                <ChatWindow channel={currentChannel} />
            </div>

            {showChannelInfo && channelInfoData && (
                <ChannelInfo
                    channel={channelInfoData}
                    onClose={() => setShowChannelInfo(false)}
                    onLeave={handleLeaveChannel}
                    onDelete={handleDeleteChannel}
                />
            )}
        </div>
    );
};

function App() {
    return (
        <ThemeProvider>
            <AuthProvider>
                <SocketProvider>
                    <AppContent />
                </SocketProvider>
            </AuthProvider>
        </ThemeProvider>
    );
}

export default App;
