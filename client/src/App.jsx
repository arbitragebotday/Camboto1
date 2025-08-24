import React, { useEffect, useMemo, useState } from 'react';
import SwipeDeck from './components/SwipeDeck.jsx';
import MatchList from './components/MatchList.jsx';
import Chat from './components/Chat.jsx';
import { register, fetchProfiles, swipe, fetchMatches } from './api.js';

export default function App() {
	const [userId, setUserId] = useState(localStorage.getItem('userId') || '');
	const [displayName, setDisplayName] = useState('');
	const [profiles, setProfiles] = useState([]);
	const [matches, setMatches] = useState([]);
	const [activeMatch, setActiveMatch] = useState(null);
	const [loading, setLoading] = useState(false);
	const [tab, setTab] = useState('descobrir');

	useEffect(() => {
		(async () => {
			if (!userId) return;
			await refreshData();
		})();
	}, [userId]);

	async function refreshData() {
		setLoading(true);
		try {
			const [{ profiles: ps }, { matches: ms }] = await Promise.all([
				fetchProfiles(userId),
				fetchMatches(userId)
			]);
			setProfiles(ps);
			setMatches(ms.map(m => ({ ...m, partnerAlias: m.partnerAlias, myAlias: m.myAlias })));
		} finally {
			setLoading(false);
		}
	}

	async function ensureRegistered() {
		if (userId) return;
		const name = displayName.trim() || undefined;
		const res = await register(name);
		setUserId(res.userId);
		localStorage.setItem('userId', res.userId);
	}

	async function handleSwipe(liked, targetId) {
		if (!userId) return;
		await swipe(userId, targetId, liked);
		setProfiles((prev) => prev.filter((p) => p.id !== targetId));
		// refresh matches in background
		fetchMatches(userId).then((r) => setMatches(r.matches));
	}

	const content = useMemo(() => {
		if (!userId) {
			return (
				<div className="card" style={{ maxWidth: 480, margin: '40px auto' }}>
					<h2>Crie seu perfil anônimo</h2>
					<p>Digite um nome (opcional). Um avatar será gerado automaticamente.</p>
					<input
						placeholder="Seu nome (opcional)"
						value={displayName}
						onChange={(e) => setDisplayName(e.target.value)}
						style={{ width: '100%', padding: 10, borderRadius: 10, border: '1px solid #2b3757', background: '#0b1220', color: '#e2e8f0' }}
					/>
					<div className="actions" style={{ justifyContent: 'flex-end' }}>
						<button className="button primary" onClick={ensureRegistered}>Começar</button>
					</div>
				</div>
			);
		}

		if (activeMatch) {
			return (
				<Chat match={activeMatch} userId={userId} onBack={() => setActiveMatch(null)} />
			);
		}

		if (tab === 'descobrir') {
			return (
				<div style={{ padding: 16 }}>
					<div className="card">
						<h2>Descobrir</h2>
						{profiles.length === 0 && <div style={{ opacity: 0.8, marginTop: 8 }}>Sem perfis no momento. Volte mais tarde.</div>}
						<SwipeDeck profiles={profiles} onSwipe={handleSwipe} />
						<div className="actions">
							<button className="button" onClick={() => refreshData()}>Atualizar</button>
						</div>
					</div>
				</div>
			);
		}

		return (
			<div style={{ padding: 16 }}>
				<div className="card">
					<h2>Matches</h2>
					<MatchList
						matches={matches.map(m => ({...m, partnerAlias: m.partnerAlias }))}
						onOpenChat={(m) => setActiveMatch(m)}
					/>
				</div>
			</div>
		);
	}, [userId, displayName, activeMatch, tab, profiles, matches]);

	return (
		<div className="app">
			<div className="header">
				<h1>AnonMatch</h1>
				{userId && (
					<div style={{ display: 'flex', gap: 8 }}>
						<button className={`button ${tab === 'descobrir' ? 'primary' : ''}`} onClick={() => setTab('descobrir')}>Descobrir</button>
						<button className={`button ${tab === 'matches' ? 'primary' : ''}`} onClick={() => setTab('matches')}>Matches</button>
						<button className="button" onClick={() => { localStorage.removeItem('userId'); setUserId(''); }}>Sair</button>
					</div>
				)}
			</div>
			<div className="container">
				{content}
			</div>
		</div>
	);
}