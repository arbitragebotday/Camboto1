import React from 'react';

export default function MatchList({ matches, onOpenChat }) {
	return (
		<div className="matches">
			{matches.length === 0 && <div style={{ opacity: 0.7 }}>Sem matches ainda.</div>}
			{matches.map((m) => (
				<div key={m.matchId} className="match" onClick={() => onOpenChat(m)}>
					<img src={m.partnerAvatarUrl} alt={m.partnerAlias} />
					<div>
						<div style={{ fontWeight: 600 }}>{m.partnerAlias}</div>
						<div style={{ opacity: 0.7, fontSize: 12 }}>Você é {m.myAlias}</div>
					</div>
				</div>
			))}
		</div>
	);
}