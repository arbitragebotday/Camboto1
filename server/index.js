import express from 'express';
import cors from 'cors';
import http from 'http';
import { Server as SocketIOServer } from 'socket.io';
import sqlite3 from 'sqlite3';
import { v4 as uuidv4 } from 'uuid';

// -------------------
// Database Setup
// -------------------
const db = new sqlite3.Database('./data.db');

function run(db, sql, params = []) {
	return new Promise((resolve, reject) => {
		db.run(sql, params, function (err) {
			if (err) return reject(err);
			resolve(this);
		});
	});
}

function all(db, sql, params = []) {
	return new Promise((resolve, reject) => {
		db.all(sql, params, (err, rows) => {
			if (err) return reject(err);
			resolve(rows);
		});
	});
}

function get(db, sql, params = []) {
	return new Promise((resolve, reject) => {
		db.get(sql, params, (err, row) => {
			if (err) return reject(err);
			resolve(row);
		});
	});
}

async function initializeDatabase() {
	await run(
		db,
		`CREATE TABLE IF NOT EXISTS users (
			id TEXT PRIMARY KEY,
			displayName TEXT,
			bio TEXT,
			avatarUrl TEXT,
			createdAt TEXT
		)`
	);

	await run(
		db,
		`CREATE TABLE IF NOT EXISTS swipes (
			id TEXT PRIMARY KEY,
			swiperId TEXT NOT NULL,
			targetId TEXT NOT NULL,
			liked INTEGER NOT NULL,
			createdAt TEXT
		)`
	);

	await run(
		db,
		`CREATE TABLE IF NOT EXISTS matches (
			id TEXT PRIMARY KEY,
			userA TEXT NOT NULL,
			userB TEXT NOT NULL,
			createdAt TEXT
		)`
	);

	await run(
		db,
		`CREATE TABLE IF NOT EXISTS chat_aliases (
			id TEXT PRIMARY KEY,
			matchId TEXT NOT NULL,
			userId TEXT NOT NULL,
			alias TEXT NOT NULL
		)`
	);

	await run(
		db,
		`CREATE TABLE IF NOT EXISTS messages (
			id TEXT PRIMARY KEY,
			matchId TEXT NOT NULL,
			userId TEXT NOT NULL,
			alias TEXT NOT NULL,
			text TEXT NOT NULL,
			createdAt TEXT
		)`
	);

	// Seed a few demo profiles if database is empty
	const count = await get(db, 'SELECT COUNT(*) as c FROM users');
	if (!count || count.c === 0) {
		const demoProfiles = [
			{
				displayName: 'Alex',
				bio: 'Amo trilhas, café e música ao vivo.',
				avatarUrl: 'https://api.dicebear.com/9.x/avataaars/svg?seed=Alex'
			},
			{
				displayName: 'Bia',
				bio: 'Leitora voraz e aprendiz de cozinheira.',
				avatarUrl: 'https://api.dicebear.com/9.x/avataaars/svg?seed=Bia'
			},
			{
				displayName: 'Caio',
				bio: 'Surf, sol e filmes cult.',
				avatarUrl: 'https://api.dicebear.com/9.x/avataaars/svg?seed=Caio'
			},
			{
				displayName: 'Duda',
				bio: 'Apaixonada por fotografia e cachorros.',
				avatarUrl: 'https://api.dicebear.com/9.x/avataaars/svg?seed=Duda'
			},
			{
				displayName: 'Enzo',
				bio: 'Chef amador e guitarrista nas horas vagas.',
				avatarUrl: 'https://api.dicebear.com/9.x/avataaars/svg?seed=Enzo'
			}
		];
		for (const p of demoProfiles) {
			await run(
				db,
				'INSERT INTO users (id, displayName, bio, avatarUrl, createdAt) VALUES (?, ?, ?, ?, ?)',
				[uuidv4(), p.displayName, p.bio, p.avatarUrl, new Date().toISOString()]
			);
		}
	}
}

// -------------------
// Helpers
// -------------------
const adjectives = ['Ágil', 'Feliz', 'Misterioso', 'Calmo', 'Veloz', 'Doce', 'Bravo', 'Radiante', 'Valente', 'Magnético'];
const animals = ['Lince', 'Panda', 'Falcão', 'Lobo', 'Raposa', 'Golfinho', 'Coruja', 'Tigre', 'Pantera', 'Leopardo'];
const colors = ['Azul', 'Vermelho', 'Verde', 'Roxo', 'Dourado', 'Prata', 'Ciano', 'Âmbar', 'Rosé', 'Índigo'];

function generateAlias() {
	const a = adjectives[Math.floor(Math.random() * adjectives.length)];
	const an = animals[Math.floor(Math.random() * animals.length)];
	const c = colors[Math.floor(Math.random() * colors.length)];
	return `${an} ${c}`; // ex: Lince Azul
}

function otherUser(matchRow, myUserId) {
	return matchRow.userA === myUserId ? matchRow.userB : matchRow.userA;
}

// -------------------
// Server Setup
// -------------------
const app = express();
app.use(cors({ origin: '*'}));
app.use(express.json());

const server = http.createServer(app);
const io = new SocketIOServer(server, {
	cors: { origin: '*' }
});

// -------------------
// REST API
// -------------------
app.get('/api/health', (_req, res) => {
	res.json({ ok: true });
});

app.post('/api/register', async (req, res) => {
	try {
		const id = uuidv4();
		const displayName = req.body?.displayName || `Usuário ${id.slice(0, 5)}`;
		const bio = req.body?.bio || '';
		const avatarUrl = req.body?.avatarUrl || `https://api.dicebear.com/9.x/avataaars/svg?seed=${encodeURIComponent(displayName)}`;
		await run(
			db,
			'INSERT INTO users (id, displayName, bio, avatarUrl, createdAt) VALUES (?, ?, ?, ?, ?)',
			[id, displayName, bio, avatarUrl, new Date().toISOString()]
		);
		res.json({ userId: id });
	} catch (e) {
		console.error(e);
		res.status(500).json({ error: 'failed_to_register' });
	}
});

app.get('/api/profiles', async (req, res) => {
	try {
		const userId = String(req.query.userId || '');
		if (!userId) return res.status(400).json({ error: 'missing_userId' });

		const swipedRows = await all(
			db,
			'SELECT targetId FROM swipes WHERE swiperId = ?',
			[userId]
		);
		const swipedIds = new Set(swipedRows.map(r => r.targetId));

		const profiles = await all(
			db,
			'SELECT id, displayName, bio, avatarUrl FROM users WHERE id != ? ORDER BY createdAt DESC LIMIT 50',
			[userId]
		);
		const filtered = profiles.filter(p => !swipedIds.has(p.id));
		res.json({ profiles: filtered });
	} catch (e) {
		console.error(e);
		res.status(500).json({ error: 'failed_to_list_profiles' });
	}
});

app.post('/api/swipe', async (req, res) => {
	try {
		const { userId, targetId, liked } = req.body || {};
		if (!userId || !targetId || typeof liked !== 'boolean') {
			return res.status(400).json({ error: 'invalid_body' });
		}
		const swipeId = uuidv4();
		await run(
			db,
			'INSERT INTO swipes (id, swiperId, targetId, liked, createdAt) VALUES (?, ?, ?, ?, ?)',
			[swipeId, userId, targetId, liked ? 1 : 0, new Date().toISOString()]
		);

		let matchCreated = false;
		let matchId = null;
		if (liked) {
			const reciprocal = await get(
				db,
				'SELECT id FROM swipes WHERE swiperId = ? AND targetId = ? AND liked = 1',
				[targetId, userId]
			);
			if (reciprocal) {
				// Check if match already exists
				const existing = await get(
					db,
					'SELECT id FROM matches WHERE (userA = ? AND userB = ?) OR (userA = ? AND userB = ?)',
					[userId, targetId, targetId, userId]
				);
				if (!existing) {
					matchId = uuidv4();
					await run(
						db,
						'INSERT INTO matches (id, userA, userB, createdAt) VALUES (?, ?, ?, ?)',
						[matchId, userId, targetId, new Date().toISOString()]
					);
					// Assign anonymous aliases for both
					const aliasA = generateAlias();
					const aliasB = generateAlias();
					await run(
						db,
						'INSERT INTO chat_aliases (id, matchId, userId, alias) VALUES (?, ?, ?, ?)',
						[uuidv4(), matchId, userId, aliasA]
					);
					await run(
						db,
						'INSERT INTO chat_aliases (id, matchId, userId, alias) VALUES (?, ?, ?, ?)',
						[uuidv4(), matchId, targetId, aliasB]
					);
					matchCreated = true;
				} else {
					matchId = existing.id;
				}
			}
		}

		res.json({ ok: true, matchCreated, matchId });
	} catch (e) {
		console.error(e);
		res.status(500).json({ error: 'failed_to_swipe' });
	}
});

app.get('/api/matches', async (req, res) => {
	try {
		const userId = String(req.query.userId || '');
		if (!userId) return res.status(400).json({ error: 'missing_userId' });
		const matches = await all(
			db,
			'SELECT id, userA, userB, createdAt FROM matches WHERE userA = ? OR userB = ? ORDER BY createdAt DESC',
			[userId, userId]
		);
		const results = [];
		for (const m of matches) {
			const partnerId = otherUser(m, userId);
			const partner = await get(db, 'SELECT id, avatarUrl FROM users WHERE id = ?', [partnerId]);
			const myAlias = await get(db, 'SELECT alias FROM chat_aliases WHERE matchId = ? AND userId = ?', [m.id, userId]);
			const partnerAlias = await get(db, 'SELECT alias FROM chat_aliases WHERE matchId = ? AND userId = ?', [m.id, partnerId]);
			results.push({
				matchId: m.id,
				partnerId,
				partnerAvatarUrl: partner?.avatarUrl || '',
				myAlias: myAlias?.alias || generateAlias(),
				partnerAlias: partnerAlias?.alias || generateAlias(),
				createdAt: m.createdAt
			});
		}
		res.json({ matches: results });
	} catch (e) {
		console.error(e);
		res.status(500).json({ error: 'failed_to_list_matches' });
	}
});

app.get('/api/messages', async (req, res) => {
	try {
		const matchId = String(req.query.matchId || '');
		if (!matchId) return res.status(400).json({ error: 'missing_matchId' });
		const rows = await all(
			db,
			'SELECT id, userId, alias, text, createdAt FROM messages WHERE matchId = ? ORDER BY datetime(createdAt) ASC',
			[matchId]
		);
		res.json({ messages: rows });
	} catch (e) {
		console.error(e);
		res.status(500).json({ error: 'failed_to_list_messages' });
	}
});

// -------------------
// WebSocket Chat
// -------------------
io.on('connection', (socket) => {
	// join a match room
	socket.on('join_match', async ({ matchId, userId }) => {
		try {
			if (!matchId || !userId) return;
			const match = await get(
				db,
				'SELECT id, userA, userB FROM matches WHERE id = ? AND (userA = ? OR userB = ?)',
				[matchId, userId, userId]
			);
			if (!match) return;
			socket.join(`match:${matchId}`);
			socket.emit('joined', { matchId });
		} catch (e) {
			console.error('join_match error', e);
		}
	});

	socket.on('send_message', async ({ matchId, userId, text }) => {
		try {
			if (!matchId || !userId || !text) return;
			const aliasRow = await get(db, 'SELECT alias FROM chat_aliases WHERE matchId = ? AND userId = ?', [matchId, userId]);
			if (!aliasRow) return;
			const id = uuidv4();
			const createdAt = new Date().toISOString();
			await run(
				db,
				'INSERT INTO messages (id, matchId, userId, alias, text, createdAt) VALUES (?, ?, ?, ?, ?, ?)',
				[id, matchId, userId, aliasRow.alias, text, createdAt]
			);
			io.to(`match:${matchId}`).emit('message', { id, matchId, userId, alias: aliasRow.alias, text, createdAt });
		} catch (e) {
			console.error('send_message error', e);
		}
	});
});

// -------------------
// Start
// -------------------
const PORT = process.env.PORT || 4000;

initializeDatabase()
	.then(() => {
		server.listen(PORT, () => {
			console.log(`Server listening on http://localhost:${PORT}`);
		});
	})
	.catch((err) => {
		console.error('Failed to initialize database', err);
		process.exit(1);
	});