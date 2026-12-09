import * as THREE from 'three';
import { MONSTERS_BY_ID, MonsterDef } from '../data/monsters';
import { CollisionWorld } from '../core/SpatialGrid';
import {
  CITADEL_CENTER,
  LAKE_CENTER,
  TOWN_SAFE_RADIUS,
  WATER_LEVEL,
  getTerrainHeight,
  isSafeZone,
} from '../world/terrainMath';

export type MonsterAIState = 'idle' | 'chase' | 'windup' | 'staggered' | 'leash' | 'dead';

export interface MonsterInstance {
  uid: string;
  def: MonsterDef;
  hp: number;
  maxHp: number;
  state: MonsterAIState;
  pos: THREE.Vector3;
  homePos: THREE.Vector3;
  yaw: number;
  root: THREE.Group;
  bodyGroup: THREE.Group;
  telegraphRing: THREE.Mesh;
  hitFlashTimer: number;
  stateTimer: number;
  cooldownTimer: number;
  chillTimer: number;
  respawnTimer: number;
  bossPhase: 1 | 2 | 3;
  bossWeaponRight?: THREE.Mesh;
  bossKatanaBlade?: THREE.Mesh;
}

export interface SpawnSpot {
  monsterId: string;
  x: number;
  z: number;
}

// 48 deterministic spawn placements covering all 24 Monster Species across all 5 Biomes!
// Every spot strictly honors distance > 68m from Town (0,0) so Town is never invaded.
export const WORLD_SPAWNS: SpawnSpot[] = [
  // Meadows (Lv 1-4)
  { monsterId: 'frenzy_boar', x: 85, z: 8 },
  { monsterId: 'frenzy_boar', x: 96, z: -12 },
  { monsterId: 'frenzy_boar', x: 105, z: 22 },
  { monsterId: 'frenzy_boar', x: 76, z: 32 },
  { monsterId: 'meadow_dire_wolf', x: 118, z: -8 },
  { monsterId: 'meadow_dire_wolf', x: 128, z: 26 },
  { monsterId: 'meadow_dire_wolf', x: 110, z: -36 },
  { monsterId: 'horned_stag', x: 145, z: 12 },
  { monsterId: 'horned_stag', x: 138, z: -30 },
  { monsterId: 'little_nepenthes', x: 104, z: 48 },
  { monsterId: 'little_nepenthes', x: 148, z: 44 },
  { monsterId: 'goblin_scavenger', x: 158, z: -12 },
  { monsterId: 'goblin_scavenger', x: 165, z: 18 },

  // Whispering Forest (Lv 5-9 + Mini-Boss)
  { monsterId: 'shadow_lynx', x: -82, z: -14 },
  { monsterId: 'shadow_lynx', x: -102, z: 24 },
  { monsterId: 'treant_sapling', x: -122, z: -32 },
  { monsterId: 'treant_sapling', x: -138, z: 18 },
  { monsterId: 'venom_spider', x: -112, z: -55 },
  { monsterId: 'venom_spider', x: -156, z: -6 },
  { monsterId: 'kobold_sentinel', x: -132, z: -64 },
  { monsterId: 'kobold_sentinel', x: -168, z: -35 },
  { monsterId: 'mossback_bear', x: -175, z: 10 },
  { monsterId: 'mossback_bear', x: -158, z: 38 },
  { monsterId: 'mist_wraith', x: -190, z: -22 },
  { monsterId: 'mist_wraith', x: -182, z: -58 },
  { monsterId: 'nepenthes_queen', x: -195, z: 16 }, // Forest Mini-Boss!

  // Lake & Sunken Ruins (Lv 8-13 + Mini-Boss)
  { monsterId: 'river_turtle', x: -38, z: 122 },
  { monsterId: 'river_turtle', x: LAKE_CENTER.x + 48, z: LAKE_CENTER.z + 20 },
  { monsterId: 'azure_slime', x: -148, z: 112 },
  { monsterId: 'azure_slime', x: -130, z: 165 },
  { monsterId: 'lake_serpent', x: -70, z: 175 },
  { monsterId: 'lake_serpent', x: -115, z: 178 },
  { monsterId: 'ruin_golem', x: 56, z: 124 },
  { monsterId: 'ruin_golem', x: 96, z: 132 },
  { monsterId: 'siren_harpy', x: 64, z: 172 },
  { monsterId: 'siren_harpy', x: 118, z: 158 },
  { monsterId: 'nicholas_frost', x: 80, z: 145 }, // Sunken Ruins Mini-Boss!

  // Obsidian Highlands (Lv 14-18)
  { monsterId: 'obsidian_gargoyle', x: -45, z: -118 },
  { monsterId: 'obsidian_gargoyle', x: 38, z: -125 },
  { monsterId: 'ashland_minotaur', x: -64, z: -155 },
  { monsterId: 'ashland_minotaur', x: 52, z: -162 },
  { monsterId: 'flame_drake', x: -95, z: -142 },
  { monsterId: 'flame_drake', x: 85, z: -120 },
  { monsterId: 'dread_knight', x: -42, z: -178 },
  { monsterId: 'dread_knight', x: 42, z: -178 },
  { monsterId: 'crystal_chimera', x: -92, z: -188 },
  { monsterId: 'crystal_chimera', x: 82, z: -188 },

  // Floor 1 Boss in Grand Labyrinth Citadel
  { monsterId: 'illfang_kobold_lord', x: CITADEL_CENTER.x, z: CITADEL_CENTER.z - 8 },
];

function buildMonsterVisual(def: MonsterDef): {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  telegraphRing: THREE.Mesh;
  bossWeaponRight?: THREE.Mesh;
  bossKatanaBlade?: THREE.Mesh;
} {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const mMain = new THREE.MeshStandardMaterial({ color: def.primaryColor, roughness: 0.72 });
  const mSec = new THREE.MeshStandardMaterial({ color: def.secondaryColor, roughness: 0.58 });
  const mGlow = new THREE.MeshBasicMaterial({ color: def.glowColor });
  const eyeMat = new THREE.MeshBasicMaterial({ color: '#ef4444' });

  const s = def.scale;
  const arch = def.archetype;

  let bossWeaponRight: THREE.Mesh | undefined;
  let bossKatanaBlade: THREE.Mesh | undefined;

  if (
    arch === 'quadruped_boar' ||
    arch === 'quadruped_wolf' ||
    arch === 'quadruped_stag' ||
    arch === 'quadruped_cat' ||
    arch === 'bear'
  ) {
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.8 * s, 0.72 * s, 1.35 * s), mMain);
    torso.position.y = 0.75 * s;
    torso.castShadow = true;
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.56 * s, 0.52 * s, 0.62 * s), mMain);
    head.position.set(0, 0.9 * s, 0.82 * s);
    head.castShadow = true;
    bodyGroup.add(torso, head);

    for (const sx of [-0.14 * s, 0.14 * s]) {
      const eye = new THREE.Mesh(new THREE.BoxGeometry(0.09 * s, 0.08 * s, 0.06 * s), eyeMat);
      eye.position.set(sx, 0.98 * s, 1.13 * s);
      bodyGroup.add(eye);
    }
    // 4 legs
    for (const lx of [-0.28 * s, 0.28 * s]) {
      for (const lz of [-0.45 * s, 0.45 * s]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.2 * s, 0.5 * s, 0.2 * s), mSec);
        leg.position.set(lx, 0.25 * s, lz);
        bodyGroup.add(leg);
      }
    }
    if (arch === 'quadruped_boar') {
      for (const sx of [-0.18 * s, 0.18 * s]) {
        const tusk = new THREE.Mesh(new THREE.ConeGeometry(0.06 * s, 0.34 * s, 5), mSec);
        tusk.position.set(sx, 0.8 * s, 1.18 * s);
        tusk.rotation.x = 0.8;
        bodyGroup.add(tusk);
      }
    } else if (arch === 'quadruped_stag') {
      for (const sx of [-0.24 * s, 0.24 * s]) {
        const antler = new THREE.Mesh(new THREE.ConeGeometry(0.08 * s, 0.65 * s, 5), mSec);
        antler.position.set(sx, 1.35 * s, 0.76 * s);
        antler.rotation.z = sx > 0 ? -0.35 : 0.35;
        bodyGroup.add(antler);
      }
    }
  } else if (arch === 'plant_flower') {
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.22 * s, 0.35 * s, 1.0 * s, 7), mMain);
    stem.position.y = 0.5 * s;
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.62 * s, 10, 8), mSec);
    bulb.position.y = 1.2 * s;
    bulb.castShadow = true;
    const maw = new THREE.Mesh(new THREE.TorusGeometry(0.55 * s, 0.12 * s, 6, 12), mGlow);
    maw.rotation.x = Math.PI / 2;
    maw.position.y = 1.48 * s;
    bodyGroup.add(stem, bulb, maw);
  } else if (arch === 'spider') {
    const ab = new THREE.Mesh(new THREE.SphereGeometry(0.58 * s, 10, 8), mMain);
    ab.position.set(0, 0.55 * s, -0.38 * s);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.35 * s, 8, 8), mSec);
    head.position.set(0, 0.5 * s, 0.38 * s);
    bodyGroup.add(ab, head);
    for (let i = 0; i < 4; i++) {
      for (const side of [-1, 1]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.75 * s, 0.08 * s, 0.08 * s), mMain);
        leg.position.set(side * 0.58 * s, 0.34 * s, (i - 1.5) * 0.32 * s);
        leg.rotation.z = side * -0.4;
        bodyGroup.add(leg);
      }
    }
  } else if (arch === 'slime') {
    const slimeMat = new THREE.MeshStandardMaterial({
      color: def.primaryColor,
      transparent: true,
      opacity: 0.78,
      roughness: 0.12,
    });
    const jelly = new THREE.Mesh(new THREE.DodecahedronGeometry(0.78 * s, 1), slimeMat);
    jelly.position.y = 0.72 * s;
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.28 * s, 0), mGlow);
    core.position.y = 0.72 * s;
    bodyGroup.add(jelly, core);
  } else if (arch === 'turtle') {
    const shell = new THREE.Mesh(new THREE.SphereGeometry(0.8 * s, 10, 8), mMain);
    shell.scale.set(1.1, 0.65, 1.25);
    shell.position.y = 0.55 * s;
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.36 * s, 0.32 * s, 0.45 * s), mSec);
    head.position.set(0, 0.45 * s, 0.95 * s);
    bodyGroup.add(shell, head);
  } else if (arch === 'serpent') {
    for (let i = 0; i < 5; i++) {
      const seg = new THREE.Mesh(new THREE.SphereGeometry((0.46 - i * 0.06) * s, 8, 8), i % 2 === 0 ? mMain : mSec);
      seg.position.set(Math.sin(i * 0.8) * 0.35 * s, 0.55 * s + (4 - i) * 0.14 * s, (1 - i) * 0.48 * s);
      bodyGroup.add(seg);
    }
  } else if (arch === 'wraith') {
    const cloak = new THREE.Mesh(new THREE.ConeGeometry(0.65 * s, 1.8 * s, 8), mMain);
    cloak.position.y = 1.2 * s;
    const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.34 * s, 0), mGlow);
    orb.position.set(0, 1.75 * s, 0.15 * s);
    bodyGroup.add(cloak, orb);
  } else if (arch === 'harpy' || arch === 'gargoyle' || arch === 'drake' || arch === 'chimera') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.75 * s, 0.95 * s, 1.0 * s), mMain);
    body.position.y = 1.2 * s;
    body.castShadow = true;
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.5 * s, 0.45 * s, 0.65 * s), mSec);
    head.position.set(0, 1.75 * s, 0.52 * s);
    for (const sx of [-1, 1]) {
      const wing = new THREE.Mesh(new THREE.BoxGeometry(1.35 * s, 0.65 * s, 0.12 * s), mSec);
      wing.position.set(sx * 0.95 * s, 1.55 * s, -0.1 * s);
      wing.rotation.z = sx * 0.35;
      bodyGroup.add(wing);
    }
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.24 * s, 0), mGlow);
    core.position.set(0, 1.3 * s, 0.54 * s);
    bodyGroup.add(body, head, core);
  } else if (arch === 'golem' || arch === 'treant') {
    const torso = new THREE.Mesh(new THREE.DodecahedronGeometry(0.78 * s, 0), mMain);
    torso.position.y = 1.45 * s;
    torso.castShadow = true;
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.5 * s, 0.5 * s, 0.5 * s), mSec);
    head.position.y = 2.28 * s;
    for (const sx of [-1, 1]) {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.42 * s, 1.1 * s, 0.42 * s), mMain);
      arm.position.set(sx * 1.0 * s, 1.3 * s, 0.15 * s);
      bodyGroup.add(arm);
    }
    const rune = new THREE.Mesh(new THREE.OctahedronGeometry(0.26 * s, 0), mGlow);
    rune.position.set(0, 1.45 * s, 0.65 * s);
    bodyGroup.add(torso, head, rune);
  } else {
    // Humanoid Warriors: Goblin, Kobold Sentinel, Minotaur, Dread Knight, & Boss Illfang!
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.85 * s, 1.05 * s, 0.5 * s), mMain);
    torso.position.y = 1.25 * s;
    torso.castShadow = true;
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.5 * s, 0.52 * s, 0.52 * s), mSec);
    head.position.y = 2.02 * s;
    for (const sx of [-0.14 * s, 0.14 * s]) {
      const eye = new THREE.Mesh(new THREE.BoxGeometry(0.1 * s, 0.08 * s, 0.06 * s), eyeMat);
      eye.position.set(sx, 2.04 * s, 0.27 * s);
      bodyGroup.add(eye);
    }
    for (const sx of [-0.24 * s, 0.24 * s]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.32 * s, 0.72 * s, 0.34 * s), mMain);
      leg.position.set(sx, 0.36 * s, 0);
      bodyGroup.add(leg);
    }
    // Giant Axe / Weapon in right hand
    bossWeaponRight = new THREE.Mesh(new THREE.BoxGeometry(0.28 * s, 1.45 * s, 0.18 * s), mSec);
    bossWeaponRight.position.set(0.65 * s, 1.35 * s, 0.5 * s);
    bossWeaponRight.rotation.x = 0.75;
    bodyGroup.add(torso, head, bossWeaponRight);

    if (arch === 'boss_illfang' || arch === 'minotaur') {
      for (const sx of [-0.28 * s, 0.28 * s]) {
        const horn = new THREE.Mesh(new THREE.ConeGeometry(0.12 * s, 0.55 * s, 5), mGlow);
        horn.position.set(sx, 2.38 * s, 0);
        horn.rotation.z = sx > 0 ? -0.45 : 0.45;
        bodyGroup.add(horn);
      }
    }
    if (arch === 'boss_illfang') {
      // Phase 3 Nodachi Katana (hidden until HP < 33%)
      bossKatanaBlade = new THREE.Mesh(new THREE.BoxGeometry(0.12 * s, 2.6 * s, 0.18 * s), mGlow);
      bossKatanaBlade.position.set(0.7 * s, 1.65 * s, 0.85 * s);
      bossKatanaBlade.rotation.x = 0.85;
      bossKatanaBlade.visible = false;
      bodyGroup.add(bossKatanaBlade);
    }
  }

  // Telegraph Danger Ring on the ground
  const ringGeo = new THREE.RingGeometry(def.attackRange * 0.75, def.attackRange, 24);
  ringGeo.rotateX(-Math.PI / 2);
  const ringMat = new THREE.MeshBasicMaterial({
    color: '#ef4444',
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const telegraphRing = new THREE.Mesh(ringGeo, ringMat);
  telegraphRing.position.y = 0.08;
  root.add(telegraphRing);

  return { root, bodyGroup, telegraphRing, bossWeaponRight, bossKatanaBlade };
}

function getMonsterGroundY(def: MonsterDef, x: number, z: number): number {
  const h = getTerrainHeight(x, z);
  if (def.archetype === 'turtle' || def.archetype === 'slime' || def.archetype === 'serpent') {
    return Math.max(h, WATER_LEVEL - 0.45);
  }
  return h;
}

export class MonsterManager {
  readonly monsters: MonsterInstance[] = [];
  private readonly tmpVec = new THREE.Vector3();

  constructor(private readonly scene: THREE.Scene) {
    WORLD_SPAWNS.forEach((sp, idx) => {
      const def = MONSTERS_BY_ID[sp.monsterId];
      if (!def) return;
      // Enforce Town Safe Buffer strictly
      let sx = sp.x;
      let sz = sp.z;
      const distTown = Math.hypot(sx, sz);
      if (distTown < TOWN_SAFE_RADIUS + 18) {
        const scale = (TOWN_SAFE_RADIUS + 18) / Math.max(1, distTown);
        sx *= scale;
        sz *= scale;
      }

      const sy = getMonsterGroundY(def, sx, sz);
      const vis = buildMonsterVisual(def);
      vis.root.position.set(sx, sy, sz);
      scene.add(vis.root);

      this.monsters.push({
        uid: `mob_${idx}_${def.id}`,
        def,
        hp: def.maxHp,
        maxHp: def.maxHp,
        state: 'idle',
        pos: new THREE.Vector3(sx, sy, sz),
        homePos: new THREE.Vector3(sx, sy, sz),
        yaw: (idx * 1.4) % (Math.PI * 2),
        root: vis.root,
        bodyGroup: vis.bodyGroup,
        telegraphRing: vis.telegraphRing,
        hitFlashTimer: 0,
        stateTimer: 0,
        cooldownTimer: 0,
        chillTimer: 0,
        respawnTimer: 0,
        bossPhase: 1,
        bossWeaponRight: vis.bossWeaponRight,
        bossKatanaBlade: vis.bossKatanaBlade,
      });
    });
  }

  getActiveMonsters(): MonsterInstance[] {
    return this.monsters;
  }

  update(
    dt: number,
    playerPos: THREE.Vector3,
    playerDead: boolean,
    collisions: CollisionWorld,
    onMonsterStrike: (mob: MonsterInstance) => void,
    onBossPhase3: (mob: MonsterInstance) => void
  ): void {
    const playerInSafe = isSafeZone(playerPos.x, playerPos.z);

    for (let i = 0; i < this.monsters.length; i++) {
      const m = this.monsters[i];

      if (m.state === 'dead') {
        m.respawnTimer -= dt;
        if (m.respawnTimer <= 0) {
          m.state = 'idle';
          m.hp = m.maxHp;
          m.bossPhase = 1;
          if (m.bossWeaponRight) m.bossWeaponRight.visible = true;
          if (m.bossKatanaBlade) m.bossKatanaBlade.visible = false;
          m.pos.copy(m.homePos);
          m.root.position.copy(m.pos);
          m.root.visible = true;
        }
        continue;
      }

      const distToPlayer = m.pos.distanceTo(playerPos);
      // Distance LOD Cull (> 95m) & clean reset if player fast-traveled away mid-fight
      if (distToPlayer > 95) {
        if (m.state !== 'idle') {
          m.state = 'idle';
          m.hp = m.maxHp;
          m.bossPhase = 1;
          if (m.bossWeaponRight) m.bossWeaponRight.visible = true;
          if (m.bossKatanaBlade) m.bossKatanaBlade.visible = false;
          m.pos.copy(m.homePos);
          m.root.position.copy(m.pos);
          (m.telegraphRing.material as THREE.MeshBasicMaterial).opacity = 0;
        }
        m.root.visible = false;
        continue;
      }
      m.root.visible = true;

      if (m.cooldownTimer > 0) m.cooldownTimer -= dt;
      if (m.chillTimer > 0) m.chillTimer -= dt;
      if (m.hitFlashTimer > 0) {
        m.hitFlashTimer -= dt;
        m.bodyGroup.scale.setScalar(m.hitFlashTimer > 0 ? 1.07 : 1.0);
      }

      // Boss Phase transitions (Illfang)
      if (m.def.tier === 'boss') {
        const ratio = m.hp / m.maxHp;
        if (ratio <= 0.66 && m.bossPhase === 1) m.bossPhase = 2;
        if (ratio <= 0.33 && m.bossPhase < 3) {
          m.bossPhase = 3;
          if (m.bossWeaponRight) m.bossWeaponRight.visible = false;
          if (m.bossKatanaBlade) m.bossKatanaBlade.visible = true;
          onBossPhase3(m);
        }
      }

      const speedMult = (m.chillTimer > 0 ? 0.68 : 1.0) * (m.bossPhase === 3 ? 1.25 : 1.0);
      const ringMat = m.telegraphRing.material as THREE.MeshBasicMaterial;

      // Safe zone leash or max tether
      const distHome = m.pos.distanceTo(m.homePos);
      if ((playerInSafe || playerDead || distHome > 42) && (m.state === 'chase' || m.state === 'windup')) {
        m.state = 'leash';
        ringMat.opacity = 0;
      }

      if (m.state === 'staggered') {
        m.stateTimer -= dt;
        ringMat.opacity = 0;
        m.bodyGroup.rotation.z = Math.sin(m.stateTimer * 22) * 0.14;
        if (m.stateTimer <= 0) {
          m.bodyGroup.rotation.z = 0;
          m.state = 'chase';
        }
      } else if (m.state === 'leash') {
        ringMat.opacity = 0;
        const dx = m.homePos.x - m.pos.x;
        const dz = m.homePos.z - m.pos.z;
        const d = Math.hypot(dx, dz);
        if (d < 1.2) {
          m.state = 'idle';
          m.hp = m.maxHp;
        } else {
          m.pos.x += (dx / d) * m.def.moveSpeed * 1.4 * dt;
          m.pos.z += (dz / d) * m.def.moveSpeed * 1.4 * dt;
          m.pos.y = getMonsterGroundY(m.def, m.pos.x, m.pos.z);
          m.yaw = Math.atan2(dx, dz);
        }
      } else if (m.state === 'idle') {
        ringMat.opacity = 0;
        m.bodyGroup.position.y = Math.sin(performance.now() * 0.003 + i) * 0.06;
        if (m.def.aggressive && !playerInSafe && !playerDead && distToPlayer <= m.def.aggroRadius) {
          m.state = 'chase';
        }
      } else if (m.state === 'chase') {
        ringMat.opacity = 0;
        const dx = playerPos.x - m.pos.x;
        const dz = playerPos.z - m.pos.z;
        m.yaw = Math.atan2(dx, dz);

        if (distToPlayer <= m.def.attackRange && m.cooldownTimer <= 0) {
          m.state = 'windup';
          m.stateTimer = m.def.windupTime / speedMult;
        } else if (distToPlayer > m.def.attackRange * 0.8) {
          this.tmpVec.set(dx / distToPlayer, 0, dz / distToPlayer);
          m.pos.x += this.tmpVec.x * m.def.moveSpeed * speedMult * dt;
          m.pos.z += this.tmpVec.z * m.def.moveSpeed * speedMult * dt;
          collisions.resolveMovement(m.pos, 0.55 * m.def.scale);
          m.pos.y = getMonsterGroundY(m.def, m.pos.x, m.pos.z);
          m.bodyGroup.position.y = Math.abs(Math.sin(performance.now() * 0.01 + i)) * 0.14;
        }
      } else if (m.state === 'windup') {
        m.stateTimer -= dt;
        const prog = 1 - Math.max(0, m.stateTimer) / (m.def.windupTime / speedMult);
        ringMat.opacity = 0.25 + prog * 0.55;
        m.telegraphRing.scale.setScalar(0.75 + prog * 0.3);
        m.bodyGroup.rotation.x = -0.25 * prog;

        if (m.stateTimer <= 0) {
          ringMat.opacity = 0;
          m.bodyGroup.rotation.x = 0;
          m.cooldownTimer = m.def.attackCooldown / speedMult;
          m.state = 'chase';
          onMonsterStrike(m);
        }
      }

      m.root.position.copy(m.pos);
      m.root.rotation.y = m.yaw;
    }
  }

  dispose(): void {
    const mats = new Set<THREE.Material>();
    const geos = new Set<THREE.BufferGeometry>();
    for (const m of this.monsters) {
      this.scene.remove(m.root);
      m.root.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (mesh.geometry) geos.add(mesh.geometry);
        if (mesh.material) {
          if (Array.isArray(mesh.material)) mesh.material.forEach((x) => mats.add(x));
          else mats.add(mesh.material);
        }
      });
    }
    geos.forEach((g) => g.dispose());
    mats.forEach((mt) => mt.dispose());
    this.monsters.length = 0;
  }
}
