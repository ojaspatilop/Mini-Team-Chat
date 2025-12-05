class PresenceManager {
    constructor() {
        this.userSockets = new Map();
    }

    addUser(userId, socketId) {
        if (!this.userSockets.has(userId)) {
            this.userSockets.set(userId, new Set());
        }
        this.userSockets.get(userId).add(socketId);
    }

    removeUser(userId) {
        this.userSockets.delete(userId);
    }

    removeSocket(userId, socketId) {
        const sockets = this.userSockets.get(userId);
        if (sockets) {
            sockets.delete(socketId);
            if (sockets.size === 0) {
                this.userSockets.delete(userId);
            }
        }
    }

    isUserOnline(userId) {
        return this.userSockets.has(userId);
    }

    getOnlineUserIds() {
        return Array.from(this.userSockets.keys());
    }

    getOnlineCount() {
        return this.userSockets.size;
    }
}

export default new PresenceManager();
