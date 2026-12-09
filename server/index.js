import { WebSocketServer } from 'ws';

const PORT = Number(process.env.PORT || 3001);
const wss = new WebSocketServer({ port: PORT });

const players = new Map();

function broadcast(senderWs, payload) {
  const raw = JSON.stringify(payload);
  for (const client of wss.clients) {
    if (client !== senderWs && client.readyState === 1) {
      client.send(raw);
    }
  }
}

wss.on('connection', (ws) => {
  let playerId = null;

  ws.on('message', (data) => {
    let msg;
    try {
      msg = JSON.parse(data.toString());
    } catch {
      return;
    }

    if (msg.type === 'join' && typeof msg.playerId === 'string') {
      playerId = msg.playerId;
      players.set(playerId, {
        playerId,
        avatar: msg.avatar,
        weaponId: msg.weaponId,
        level: msg.level || 1,
        x: msg.x || 0,
        y: msg.y || 4,
        z: msg.z || 14,
        yaw: msg.yaw || 0,
        anim: 'idle',
      });

      // Send existing players snapshot to newcomer
      ws.send(
        JSON.stringify({
          type: 'snapshot',
          players: Array.from(players.values()).filter((p) => p.playerId !== playerId),
        })
      );

      broadcast(ws, { type: 'player_join', player: players.get(playerId) });
    } else if (msg.type === 'state' && playerId) {
      const p = players.get(playerId);
      if (p) {
        p.x = msg.x;
        p.y = msg.y;
        p.z = msg.z;
        p.yaw = msg.yaw;
        p.anim = msg.anim || 'idle';
        p.weaponId = msg.weaponId || p.weaponId;
        p.level = msg.level || p.level;
        broadcast(ws, { type: 'player_state', playerId, ...msg });
      }
    } else if (msg.type === 'chat' && playerId) {
      broadcast(ws, {
        type: 'chat',
        name: msg.name || 'Adventurer',
        text: String(msg.text || '').slice(0, 140),
      });
    }
  });

  ws.on('close', () => {
    if (playerId) {
      players.delete(playerId);
      broadcast(ws, { type: 'player_leave', playerId });
    }
  });
});

console.log(`Sword God Online WebSocket MP server running on ws://localhost:${PORT}`);
