import React, { useMemo } from 'react';
import TinderCard from 'react-tinder-card';

export default function SwipeDeck({ profiles, onSwipe }) {
	const onSwipeHandler = (direction, profileId) => {
		onSwipe(direction === 'right', profileId);
	};

	const cards = useMemo(() => profiles, [profiles]);

	return (
		<div className="stack">
			{cards.map((p) => (
				<TinderCard
					className="profile"
					key={p.id}
					onSwipe={(dir) => onSwipeHandler(dir, p.id)}
					preventSwipe={['up', 'down']}
				>
					<img className="avatar" src={p.avatarUrl} alt={p.displayName} />
					<div className="info">
						<div style={{ fontWeight: 600 }}>{p.displayName}</div>
						<div style={{ opacity: 0.8, marginTop: 6 }}>{p.bio}</div>
					</div>
				</TinderCard>
			))}
		</div>
	);
}