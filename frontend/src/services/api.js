const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';

class ApiService {
    constructor() {
        this.baseURL = `${API_URL}/api`;
    }

    async request(endpoint, options = {}) {
        const token = localStorage.getItem('token');

        const headers = {
            'Content-Type': 'application/json',
            ...options.headers,
        };

        if (token) {
            headers['Authorization'] = `Bearer ${token}`;
        }

        try {
            const response = await fetch(`${this.baseURL}${endpoint}`, {
                ...options,
                headers,
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.error || 'Request failed');
            }

            return data;
        } catch (error) {
            console.error('API Error:', error);
            throw error;
        }
    }

    // Auth endpoints
    async signup(username, email, password) {
        return this.request('/auth/signup', {
            method: 'POST',
            body: JSON.stringify({ username, email, password }),
        });
    }

    async login(email, password) {
        return this.request('/auth/login', {
            method: 'POST',
            body: JSON.stringify({ email, password }),
        });
    }

    async verifyToken() {
        return this.request('/auth/verify');
    }

    // Channel endpoints
    async getChannels() {
        return this.request('/channels');
    }

    async createChannel(name, description, isPrivate = false) {
        return this.request('/channels', {
            method: 'POST',
            body: JSON.stringify({ name, description, isPrivate }),
        });
    }

    async getChannel(channelId) {
        return this.request(`/channels/${channelId}`);
    }

    async joinChannel(channelId) {
        return this.request(`/channels/${channelId}/join`, {
            method: 'POST',
        });
    }

    async leaveChannel(channelId) {
        return this.request(`/channels/${channelId}/leave`, {
            method: 'DELETE',
        });
    }

    async getChannelMembers(channelId) {
        return this.request(`/channels/${channelId}/members`);
    }

    async deleteChannel(channelId) {
        return this.request(`/channels/${channelId}`, {
            method: 'DELETE',
        });
    }

    // Message endpoints
    async getMessages(channelId, cursor = null, limit = 50) {
        const params = new URLSearchParams({ limit: limit.toString() });
        if (cursor) {
            params.append('cursor', cursor);
        }
        return this.request(`/messages/${channelId}?${params.toString()}`);
    }

    async updateMessage(messageId, content) {
        return this.request(`/messages/${messageId}`, {
            method: 'PATCH',
            body: JSON.stringify({ content }),
        });
    }

    async deleteMessage(messageId) {
        return this.request(`/messages/${messageId}`, {
            method: 'DELETE',
        });
    }

    async searchMessages(query, channelId = null) {
        const params = new URLSearchParams({ query });
        if (channelId) {
            params.append('channelId', channelId);
        }
        return this.request(`/messages/search?${params.toString()}`);
    }
}

export default new ApiService();
