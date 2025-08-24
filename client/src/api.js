const API_BASE = import.meta.env.VITE_API_BASE || 'http://localhost:4000';

export async function register(displayName) {
	const res = await fetch(`${API_BASE}/api/register`, {
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		body: JSON.stringify({ displayName })
	});
	if (!res.ok) throw new Error('register_failed');
	return res.json();
}

export async function fetchProfiles(userId) {
	const res = await fetch(`${API_BASE}/api/profiles?userId=${encodeURIComponent(userId)}`);
	if (!res.ok) throw new Error('profiles_failed');
	return res.json();
}

export async function swipe(userId, targetId, liked) {
	const res = await fetch(`${API_BASE}/api/swipe`, {
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		body: JSON.stringify({ userId, targetId, liked })
	});
	if (!res.ok) throw new Error('swipe_failed');
	return res.json();
}

export async function fetchMatches(userId) {
	const res = await fetch(`${API_BASE}/api/matches?userId=${encodeURIComponent(userId)}`);
	if (!res.ok) throw new Error('matches_failed');
	return res.json();
}

export async function fetchMessages(matchId) {
	const res = await fetch(`${API_BASE}/api/messages?matchId=${encodeURIComponent(matchId)}`);
	if (!res.ok) throw new Error('messages_failed');
	return res.json();
}