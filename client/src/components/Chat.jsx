import React, { useEffect, useRef, useState } from 'react';
import { getSocket } from '../socket.js';
import { fetchMessages } from '../api.js';

export default function Chat({ match, userId, onBack }) {
	const [messages, setMessages] = useState([]);
	const [text, setText] = useState('');
	const messagesEndRef = useRef(null);

	useEffect(() => {
		let mounted = true;
		(async () => {
			const initial = await fetchMessages(match.matchId);
			if (mounted) setMessages(initial.messages || []);
		})();
		return () => { mounted = false; };
	}, [match.matchId]);

	useEffect(() => {
		const socket = getSocket();
		socket.emit('join_match', { matchId: match.matchId, userId });
		const handler = (msg) => {
			if (msg.matchId === match.matchId) {
				setMessages((prev) => [...prev, msg]);
			}
		};
		socket.on('message', handler);
		return () => { socket.off('message', handler); };
	}, [match.matchId, userId]);

	useEffect(() => {
		messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
	}, [messages]);

	const send = () => {
		const trimmed = text.trim();
		if (!trimmed) return;
		getSocket().emit('send_message', { matchId: match.matchId, userId, text: trimmed });
		setText('');
	};

	return (
		<div className="chat">
			<div className="header">
				<button className="button" onClick={onBack}>Voltar</button>
				<h1>Chat com {match.partnerAlias}</h1>
				<div style={{ width: 64 }} />
			</div>
			<div className="messages">
				{messages.map((m) => {
					const isMe = m.userId === userId;
					return (
						<div key={m.id} className={`bubble ${isMe ? 'me' : 'other'}`}>
							<div style={{ fontWeight: 600, marginBottom: 4 }}>{m.alias}</div>
							<div>{m.text}</div>
						</div>
					);
				})}
				<div ref={messagesEndRef} />
			</div>
			<div className="input">
				<input
					placeholder={`Mensagem como ${match.myAlias}`}
					value={text}
					onChange={(e) => setText(e.target.value)}
					onKeyDown={(e) => { if (e.key === 'Enter') send(); }}
				/>
				<button className="button primary" onClick={send}>Enviar</button>
			</div>
		</div>
	);
}