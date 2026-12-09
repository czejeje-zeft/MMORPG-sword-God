import * as THREE from 'three';
import { AvatarConfig, CHARACTER_PRESETS } from '../data/characters';
import { WEAPONS_BY_ID } from '../data/weapons';
import { AnimState, AvatarAnimator } from '../entities/AvatarAnimator';
import { AvatarJoints, createAvatarRig } from '../entities/AvatarRig';

interface RemotePlayerState {
  playerId: string;
  avatar: AvatarConfig;
  weaponId: string;
  level: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  anim: AnimState;
  joints: AvatarJoints;
  animator: AvatarAnimator;
  targetPos: THREE.Vector3;
}

export class MultiplayerClient {
  private ws: WebSocket | null = null;
  private connected = false;
  private readonly playerId = `p_${Math.random().toString(36).slice(2, 9)}`;
  private readonly remotes = new Map<string, RemotePlayerState>();
  private syncTimer = 0;

  constructor(
    private readonly scene: THREE.Scene,
    private readonly onChat: (sender: string, text: string) => void
  ) {}

  isConnected(): boolean {
    return this.connected;
  }

  getRemoteCount(): number {
    return this.remotes.size;
  }

  connect(
    avatar: AvatarConfig,
    weaponId: string,
    level: number,
    x: number,
    y: number,
    z: number,
    force = false
  ): void {
    const params = new URLSearchParams(window.location.search);
    const customUrl = params.get('server');
    const mpRequested = force || Boolean(customUrl) || params.get('mp') === '1';
    if (!mpRequested) return;

    const url = customUrl || 'ws://localhost:3001';

    try {
      this.ws = new WebSocket(url);
    } catch {
      this.connected = false;
      return;
    }

    this.ws.addEventListener('open', () => {
      this.connected = true;
      this.ws?.send(
        JSON.stringify({
          type: 'join',
          playerId: this.playerId,
          avatar,
          weaponId,
          level,
          x,
          y,
          z,
          yaw: 0,
        })
      );
    });

    this.ws.addEventListener('message', (ev) => {
      try {
        const msg = JSON.parse(String(ev.data));
        if (msg.type === 'snapshot' && Array.isArray(msg.players)) {
          msg.players.forEach((p: RemotePlayerState) => this.upsertRemote(p));
        } else if (msg.type === 'player_join' && msg.player) {
          this.upsertRemote(msg.player);
        } else if (msg.type === 'player_state') {
          const r = this.remotes.get(msg.playerId);
          if (r) {
            r.targetPos.set(msg.x, msg.y, msg.z);
            r.yaw = msg.yaw;
            r.anim = msg.anim || 'idle';
          }
        } else if (msg.type === 'player_leave') {
          this.removeRemote(msg.playerId);
        } else if (msg.type === 'chat') {
          this.onChat(msg.name, msg.text);
        }
      } catch {
        // ignore malformed packets
      }
    });

    this.ws.addEventListener('error', () => {
      this.connected = false;
    });

    this.ws.addEventListener('close', () => {
      this.connected = false;
    });
  }

  private upsertRemote(data: Partial<RemotePlayerState> & { playerId: string }): void {
    if (data.playerId === this.playerId || this.remotes.has(data.playerId)) return;
    const cfg = data.avatar || CHARACTER_PRESETS[0].avatar;
    const mw = WEAPONS_BY_ID[data.weaponId || 'iron_starter_blade'] || WEAPONS_BY_ID['iron_starter_blade'];
    const joints = createAvatarRig(cfg, mw, null, []);
    const pos = new THREE.Vector3(data.x || 0, data.y || 4, data.z || 14);
    joints.root.position.copy(pos);
    this.scene.add(joints.root);

    this.remotes.set(data.playerId, {
      playerId: data.playerId,
      avatar: cfg,
      weaponId: mw.id,
      level: data.level || 1,
      x: pos.x,
      y: pos.y,
      z: pos.z,
      yaw: data.yaw || 0,
      anim: 'idle',
      joints,
      animator: new AvatarAnimator(),
      targetPos: pos.clone(),
    });
  }

  private removeRemote(id: string): void {
    const r = this.remotes.get(id);
    if (!r) return;
    this.scene.remove(r.joints.root);
    r.joints.dispose();
    this.remotes.delete(id);
  }

  sendChat(name: string, text: string): void {
    if (this.connected && this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: 'chat', name, text }));
    }
  }

  update(
    dt: number,
    x: number,
    y: number,
    z: number,
    yaw: number,
    anim: AnimState,
    weaponId: string,
    level: number
  ): void {
    if (this.connected && this.ws?.readyState === WebSocket.OPEN) {
      this.syncTimer += dt;
      if (this.syncTimer >= 0.066) {
        this.syncTimer = 0;
        this.ws.send(
          JSON.stringify({ type: 'state', x, y, z, yaw, anim, weaponId, level })
        );
      }
    }

    for (const r of this.remotes.values()) {
      r.joints.root.position.lerp(r.targetPos, Math.min(1, dt * 12));
      r.joints.root.rotation.y = r.yaw;
      r.animator.update(r.joints, dt, r.anim, r.anim === 'idle' ? 0 : 0.7);
    }
  }
}
