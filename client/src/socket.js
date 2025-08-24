import { io } from 'socket.io-client';

const WS_BASE = import.meta.env.VITE_API_BASE || 'http://localhost:4000';

let socket;

export function getSocket() {
	if (!socket) {
		socket = io(WS_BASE, { transports: ['websocket'] });
	}
	return socket;
}