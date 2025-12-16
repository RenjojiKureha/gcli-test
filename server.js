const express = require('express');
const fs = require('fs');
const path = require('path');
const cors = require('cors');

const app = express();
const PORT = 3001;
const DB_FILE = path.join(__dirname, 'db.json');

app.use(cors());
app.use(express.json());

// Helper to read DB
const readDb = () => {
    try {
        const data = fs.readFileSync(DB_FILE, 'utf8');
        return JSON.parse(data);
    } catch (err) {
        return { users: [], scores: [] };
    }
};

// Helper to write DB
const writeDb = (data) => {
    fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2));
};

// Register
app.post('/api/register', (req, res) => {
    const { username, password } = req.body;
    if (!username || !password) return res.status(400).json({ error: 'Missing fields' });
    
    const db = readDb();
    if (db.users.find(u => u.username === username)) {
        return res.status(400).json({ error: 'User already exists' });
    }

    db.users.push({ username, password });
    writeDb(db);
    res.json({ success: true, username });
});

// Login
app.post('/api/login', (req, res) => {
    const { username, password } = req.body;
    const db = readDb();
    const user = db.users.find(u => u.username === username && u.password === password);
    
    if (user) {
        res.json({ success: true, username });
    } else {
        res.status(401).json({ error: 'Invalid credentials' });
    }
});

// Get Leaderboard
app.get('/api/leaderboard', (req, res) => {
    const db = readDb();
    // Sort by score desc, take top 10
    const topScores = db.scores
        .sort((a, b) => b.score - a.score)
        .slice(0, 10);
    res.json(topScores);
});

// Submit Score
app.post('/api/score', (req, res) => {
    const { username, score } = req.body;
    if (!username || score === undefined) return res.status(400).json({ error: 'Invalid data' });

    const db = readDb();
    const now = new Date();
    const dateStr = now.toLocaleDateString() + ' ' + now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    
    db.scores.push({
        username,
        score,
        date: dateStr,
        timestamp: Date.now()
    });
    
    writeDb(db);
    res.json({ success: true });
});

app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
});
