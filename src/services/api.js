// src/services/api.js

export const api = {
    async login(username, password) {
        const res = await fetch('/api/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, password })
        })
        return res.json()
    },

    async register(username, password) {
        const res = await fetch('/api/register', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, password })
        })
        return res.json()
    },

    async getLeaderboard() {
        const res = await fetch('/api/leaderboard')
        return res.json()
    },

    async submitScore(username, score) {
        await fetch('/api/score', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, score })
        })
    }
}