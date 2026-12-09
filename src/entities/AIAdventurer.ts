import * as THREE from 'three';
import { CHARACTER_PRESETS, CharacterPreset } from '../data/characters';
import { WEAPONS_BY_ID } from '../data/weapons';
import { CollisionWorld } from '../core/SpatialGrid';
import { getWalkableHeight, isSafeZone } from '../world/terrainMath';
import { AvatarAnimator } from './AvatarAnimator';
import { AvatarJoints, createAvatarRig } from './AvatarRig';
import { MonsterInstance } from './MonsterEntity';

export interface AIPlayerInstance {
  id: string;
  preset: CharacterPreset;
  level: number;
  hp: number;
  maxHp: number;
  joints: AvatarJoints;
  animator: AvatarAnimator;
  pos: THREE.Vector3;
  homeX: number;
  homeZ: number;
  patrolRadius: number;
  targetX: number;
  targetZ: number;
  waitTimer: number;
  yaw: number;
  inParty: boolean;
  switchCooldown: number;
  switchBuffTimer: number;
  attackCooldown: number;
  nameSprite: THREE.Sprite;
  chatLine: string;
}

export const AI_SPAWN_ROUTES: { homeX: number; homeZ: number; patrolR: number; level: number; line: string }[] = [
  { homeX: -10, homeZ: 6, patrolR: 16, level: 5, line: 'Checking the Blacksmith before heading to the Meadows.' },
  { homeX: 12, homeZ: -10, patrolR: 18, level: 7, line: 'Party up at the Tavern if you are hunting Kobolds!' },
  { homeX: 8, homeZ: 16, patrolR: 14, level: 8, line: 'Stay alert past the East Bridge—boars hit hard at Lv 1!' },
  { homeX: -20, homeZ: -8, patrolR: 14, level: 6, line: 'Looking for rare Forest Spirit artifacts today.' },
  { homeX: 28, homeZ: 8, patrolR: 15, level: 9, line: 'Lisbeth upgraded my sword to +4—feels razor sharp!' },
  { homeX: -16, homeZ: 28, patrolR: 12, level: 7, line: 'Town Safe Zone heals your HP steadily.' },
  { homeX: 88, homeZ: 12, patrolR: 22, level: 4, line: 'Clearing Frenzy Boars for Col and Annealed Blades!' },
  { homeX: 118, homeZ: -14, patrolR: 24, level: 5, line: 'Watch out for Dire Wolves near the eastern hills!' },
  { homeX: -95, homeZ: -12, patrolR: 22, level: 8, line: 'The Whispering Forest drops Vampiric Fang relics.' },
  { homeX: -48, homeZ: 102, patrolR: 16, level: 10, line: 'Crystal Lake island has a Fast-Travel Waystone!' },
  { homeX: 68, homeZ: 128, patrolR: 20, level: 12, line: 'Ruin Stone Golems guard the Sunken Ruins!' },
  { homeX: -8, homeZ: -145, patrolR: 20, level: 15, line: 'Preparing for Illfang the Kobold Lord in the Citadel!' },
  { homeX: 36, homeZ: -10, patrolR: 12, level: 6, line: 'Press [3] Overdrive in a party for an SAO Switch combo!' },
  { homeX: -36, homeZ: 10, patrolR: 12, level: 5, line: 'You can customize your avatar at the Wardrobe Mirror.' },
];

function createNameplateSprite(text: string, colorHex = '#e0f2fe'): THREE.Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 48;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = 'rgba(10, 18, 30, 0.72)';
    ctx.fillRect(16, 6, 224, 34);
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.55)';
    ctx.lineWidth = 2;
    ctx.strokeRect(16, 6, 224, 34);
    ctx.font = 'bold 18px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = colorHex;
    ctx.fillText(text, 128, 24);
  }
  const tex = new THREE.CanvasTexture(canvas);
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: true });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(2.4, 0.45, 1);
  sprite.position.set(0, 2.35, 0);
  return sprite;
}

export class AIAdventurerManager {
  readonly actors: AIPlayerInstance[] = [];
  private readonly tmpDir = new THREE.Vector3();

  constructor(private readonly scene: THREE.Scene, activePresetId: string) {
    // Spawn all non-selected base archetypes + extra customized roamers = 14 live AI adventurers!
    const pool = [
      ...CHARACTER_PRESETS.filter((p) => p.id !== activePresetId),
      ...CHARACTER_PRESETS.slice(0, 3),
    ];

    for (let i = 0; i < AI_SPAWN_ROUTES.length; i++) {
      const route = AI_SPAWN_ROUTES[i];
      const preset = pool[i % pool.length];
      const mainW = WEAPONS_BY_ID[preset.starterWeaponId] || WEAPONS_BY_ID['iron_starter_blade'];
      const offW = preset.starterOffhandId ? WEAPONS_BY_ID[preset.starterOffhandId] : null;
      const joints = createAvatarRig(preset.avatar, mainW, offW, []);
      const y = getWalkableHeight(route.homeX, route.homeZ);
      const pos = new THREE.Vector3(route.homeX, y, route.homeZ);
      joints.root.position.copy(pos);

      const tag = i >= 11 ? `${preset.name}_Alt` : preset.name;
      const sprite = createNameplateSprite(`[Lv.${route.level}] ${tag}`);
      joints.root.add(sprite);
      this.scene.add(joints.root);

      this.actors.push({
        id: `ai_${i}_${preset.id}`,
        preset,
        level: route.level,
        hp: 150 + route.level * 30,
        maxHp: 150 + route.level * 30,
        joints,
        animator: new AvatarAnimator(),
        pos,
        homeX: route.homeX,
        homeZ: route.homeZ,
        patrolRadius: route.patrolR,
        targetX: route.homeX + 4,
        targetZ: route.homeZ + 3,
        waitTimer: (i % 4) * 0.8,
        yaw: (i * 1.1) % (Math.PI * 2),
        inParty: false,
        switchCooldown: 0,
        switchBuffTimer: 0,
        attackCooldown: 0,
        nameSprite: sprite,
        chatLine: route.line,
      });
    }
  }

  getPartyMembers(): AIPlayerInstance[] {
    return this.actors.filter((a) => a.inParty);
  }

  togglePartyMember(id: string): { joined: boolean; member: AIPlayerInstance | null; reason?: string } {
    const target = this.actors.find((a) => a.id === id);
    if (!target) return { joined: false, member: null, reason: 'Adventurer not found' };
    if (target.inParty) {
      target.inParty = false;
      (target.nameSprite.material as THREE.SpriteMaterial).color.set('#ffffff');
      return { joined: false, member: target };
    }
    if (this.getPartyMembers().length >= 2) {
      return { joined: false, member: target, reason: 'Party is full (Max 2 AI Allies).' };
    }
    target.inParty = true;
    (target.nameSprite.material as THREE.SpriteMaterial).color.set('#34d399');
    return { joined: true, member: target };
  }

  /**
   * Executes SAO "Switch!" party lunge toward a target position.
   */
  triggerPartySwitch(targetX: number, targetZ: number): AIPlayerInstance | null {
    const party = this.getPartyMembers();
    const ready = party.find((m) => m.switchCooldown <= 0);
    if (!ready) return null;

    ready.switchCooldown = 10.0;
    ready.switchBuffTimer = 4.5;
    ready.targetX = targetX;
    ready.targetZ = targetZ;

    // Dash closer toward target
    const dx = targetX - ready.pos.x;
    const dz = targetZ - ready.pos.z;
    const dist = Math.hypot(dx, dz);
    if (dist > 2.2) {
      const step = Math.min(dist - 1.6, 8.5);
      ready.pos.x += (dx / dist) * step;
      ready.pos.z += (dz / dist) * step;
      ready.pos.y = getWalkableHeight(ready.pos.x, ready.pos.z);
    }
    ready.yaw = Math.atan2(dx, dz);
    ready.animator.triggerAction('skill', 0.45);
    return ready;
  }

  update(
    dt: number,
    playerPos: THREE.Vector3,
    playerYaw: number,
    collisions: CollisionWorld,
    activeTarget?: MonsterInstance | null,
    onAllyStrike?: (ally: AIPlayerInstance, mob: MonsterInstance) => void
  ): void {
    let partySlot = 0;

    for (let i = 0; i < this.actors.length; i++) {
      const a = this.actors[i];
      if (a.switchCooldown > 0) a.switchCooldown = Math.max(0, a.switchCooldown - dt);
      if (a.switchBuffTimer > 0) a.switchBuffTimer = Math.max(0, a.switchBuffTimer - dt);
      if (a.attackCooldown > 0) a.attackCooldown = Math.max(0, a.attackCooldown - dt);

      const distToPlayerSq = a.pos.distanceToSquared(playerPos);
      // Distance LOD: hide & freeze far away non-party AI actors (> 110m)
      if (!a.inParty && distToPlayerSq > 110 * 110) {
        a.joints.root.visible = false;
        continue;
      }
      a.joints.root.visible = true;
      a.nameSprite.visible = distToPlayerSq < 42 * 42;

      let engagingTarget = false;
      if (a.inParty) {
        const sideOffset = partySlot === 0 ? -2.2 : 2.2;
        partySlot++;

        const validTarget =
          activeTarget &&
          activeTarget.state !== 'dead' &&
          !isSafeZone(playerPos.x, playerPos.z) &&
          activeTarget.pos.distanceToSquared(playerPos) <= 22 * 22;

        if (validTarget) {
          engagingTarget = true;
          const offAng = sideOffset * 0.45;
          a.targetX = activeTarget.pos.x + Math.sin(offAng) * 2.1;
          a.targetZ = activeTarget.pos.z + Math.cos(offAng) * 2.1;
          const distMob = Math.hypot(activeTarget.pos.x - a.pos.x, activeTarget.pos.z - a.pos.z);
          if (distMob <= 2.9 + activeTarget.def.scale * 0.5 && a.attackCooldown <= 0) {
            a.attackCooldown = 1.65;
            a.yaw = Math.atan2(activeTarget.pos.x - a.pos.x, activeTarget.pos.z - a.pos.z);
            a.animator.triggerAction('attack1', 0.35);
            onAllyStrike?.(a, activeTarget);
          }
        } else {
          const followX = playerPos.x - Math.sin(playerYaw) * 2.6 + Math.cos(playerYaw) * sideOffset;
          const followZ = playerPos.z - Math.cos(playerYaw) * 2.6 - Math.sin(playerYaw) * sideOffset;
          if (a.switchBuffTimer <= 0) {
            a.targetX = followX;
            a.targetZ = followZ;
          }
          // Warp party companion if very far behind (e.g. Fast Travel)
          if (distToPlayerSq > 48 * 48) {
            a.pos.set(followX, getWalkableHeight(followX, followZ), followZ);
          }
        }
      }

      const dx = a.targetX - a.pos.x;
      const dz = a.targetZ - a.pos.z;
      const dist = Math.hypot(dx, dz);
      let moving = false;

      if (dist > (engagingTarget ? 0.65 : a.inParty ? 1.1 : 0.8)) {
        moving = true;
        this.tmpDir.set(dx / dist, 0, dz / dist);
        const speed = a.inParty ? (dist > 6 || engagingTarget ? 9.8 : 6.8) : 3.1;
        a.pos.x += this.tmpDir.x * speed * dt;
        a.pos.z += this.tmpDir.z * speed * dt;
        collisions.resolveMovement(a.pos, 0.42);
        a.pos.y = getWalkableHeight(a.pos.x, a.pos.z);

        const tyaw = Math.atan2(this.tmpDir.x, this.tmpDir.z);
        let diff = tyaw - a.yaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        a.yaw += diff * Math.min(1, dt * 10);
      } else if (!a.inParty) {
        a.waitTimer -= dt;
        if (a.waitTimer <= 0) {
          a.waitTimer = 2.0 + ((i * 1.37) % 3.5);
          const ang = (Date.now() * 0.001 + i * 2.1) % (Math.PI * 2);
          const r = 3 + ((i * 5.3) % Math.max(4, a.patrolRadius));
          a.targetX = a.homeX + Math.cos(ang) * r;
          a.targetZ = a.homeZ + Math.sin(ang) * r;
        }
      }

      a.joints.root.position.copy(a.pos);
      a.joints.root.rotation.y = a.yaw;
      a.animator.update(a.joints, dt, moving ? (a.inParty && dist > 6 ? 'sprint' : 'walk') : 'idle', moving ? 0.6 : 0);
    }
  }

  dispose(): void {
    this.actors.forEach((a) => {
      this.scene.remove(a.joints.root);
      a.joints.dispose();
      const mat = a.nameSprite.material as THREE.SpriteMaterial;
      mat.map?.dispose();
      mat.dispose();
    });
    this.actors.length = 0;
  }
}
