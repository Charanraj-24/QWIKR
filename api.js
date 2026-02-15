

const API_URL = process.env.REACT_APP_API_URL || 'http://localhost:5000/api';

// ===================================================================
// AUTH API
// ===================================================================

export const authAPI = {
    async register(username, email, password) {
        const response = await fetch(`${API_URL}/auth/register`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, email, password })
        });

        if (!response.ok) {
            const error = await response.json();
            throw new Error(error.error || 'Registration failed');
        }

        const data = await response.json();
        localStorage.setItem('token', data.token);
        localStorage.setItem('user', JSON.stringify(data.user));
        return data;
    },

    async login(username, password) {
        const response = await fetch(`${API_URL}/auth/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, password })
        });

        if (!response.ok) {
            const error = await response.json();
            throw new Error(error.error || 'Login failed');
        }

        const data = await response.json();
        localStorage.setItem('token', data.token);
        localStorage.setItem('user', JSON.stringify(data.user));
        return data;
    },

    logout() {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
    },

    getCurrentUser() {
        const user = localStorage.getItem('user');
        return user ? JSON.parse(user) : null;
    }
};

// ===================================================================
// PROGRESS API
// ===================================================================

export const progressAPI = {
    async save(progressData) {
        const response = await fetch(`${API_URL}/progress/save`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${localStorage.getItem('token')}`
            },
            body: JSON.stringify(progressData)
        });

        if (!response.ok) {
            throw new Error('Failed to save progress');
        }

        return response.json();
    },

    async load(pdfHash) {
        const response = await fetch(`${API_URL}/progress/load/${pdfHash}`, {
            headers: {
                'Authorization': `Bearer ${localStorage.getItem('token')}`
            }
        });

        if (!response.ok) {
            if (response.status === 404) {
                return null;
            }
            throw new Error('Failed to load progress');
        }

        return response.json();
    },

    async check(text) {
        const response = await fetch(`${API_URL}/progress/check`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${localStorage.getItem('token')}`
            },
            body: JSON.stringify({ text })
        });

        if (!response.ok) {
            throw new Error('Failed to check progress');
        }

        return response.json();
    }
};

// ===================================================================
// PDF API
// ===================================================================

export const pdfAPI = {
    async upload(file) {
        const formData = new FormData();
        formData.append('pdf', file);

        const response = await fetch(`${API_URL}/pdf/upload`, {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${localStorage.getItem('token')}`
            },
            body: formData
        });

        if (!response.ok) {
            throw new Error('Failed to upload PDF');
        }

        return response.json();
    },

    async getUrl(pdfHash) {
        const response = await fetch(`${API_URL}/pdf/url/${pdfHash}`, {
            headers: {
                'Authorization': `Bearer ${localStorage.getItem('token')}`
            }
        });

        if (!response.ok) {
            if (response.status === 404) {
                return null;
            }
            throw new Error('Failed to get PDF URL');
        }

        return response.json();
    },

    async list() {
        const response = await fetch(`${API_URL}/pdf/list`, {
            headers: {
                'Authorization': `Bearer ${localStorage.getItem('token')}`
            }
        });

        if (!response.ok) {
            throw new Error('Failed to list PDFs');
        }

        return response.json();
    },

    async delete(pdfHash) {
        const response = await fetch(`${API_URL}/pdf/delete/${pdfHash}`, {
            method: 'DELETE',
            headers: {
                'Authorization': `Bearer ${localStorage.getItem('token')}`
            }
        });

        if (!response.ok) {
            throw new Error('Failed to delete PDF');
        }

        return response.json();
    }
};

// ===================================================================
// CANVAS LMS API
// ===================================================================

export const canvasAPI = {
    async saveToken(token) {
        const response = await fetch(`${API_URL}/canvas/token`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${localStorage.getItem('token')}`
            },
            body: JSON.stringify({ token })
        });

        if (!response.ok) {
            const error = await response.json();
            throw new Error(error.error || 'Failed to save token');
        }

        return response.json();
    },

    async getCourses() {
        const response = await fetch(`${API_URL}/canvas/courses`, {
            headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` }
        });

        if (!response.ok) {
            throw new Error('Failed to fetch courses');
        }

        return response.json();
    },

    async getModulePDFs(courseId) {
        const response = await fetch(`${API_URL}/canvas/courses/${courseId}/modules`, {
            headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` }
        });

        if (!response.ok) {
            throw new Error('Failed to fetch modules');
        }

        return response.json();
    },

    async disconnect() {
        const response = await fetch(`${API_URL}/canvas/disconnect`, {
            method: 'DELETE',
            headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` }
        });
        return response.json();
    }
};


// ===================================================================
// GROQ API (via Backend Proxy - Secure)
// ===================================================================

export const groqAPI = {
    async generateCards(prompt, maxTokens = 2000) {
        const response = await fetch(`${API_URL}/groq/generate`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${localStorage.getItem('token')}`
            },
            body: JSON.stringify({ prompt, maxTokens })
        });

        if (!response.ok) {
            const error = await response.json();
            throw new Error(error.error || 'Failed to generate cards');
        }

        return response.json();
    }
};