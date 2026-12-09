import * as THREE from 'three';
import { CITADEL_CENTER, LAKE_CENTER, WATERFALL_POS, getTerrainHeight } from './terrainMath';
import { InventorySystem } from '../systems/InventorySystem';
import { WEAPONS_BY_ID } from '../data/weapons';
import { ARTIFACTS_BY_ID } from '../data/artifacts';

export interface FloorSeal {
  id: 'seal_meadows' | 'seal_forest' | 'seal_ruins';
  name: string;
  x: number;
  z: number;
  y: number;
  color: string;
  requiredKills: number;
  currentKills: number;
  targetBiomes: string[];
  broken: boolean;
  rewardCol: number;
  rewardArtifactId: string;
  pillarMesh: THREE.Group;
  beamMesh: THREE.Mesh;
}

export interface WorldChest {
  id: string;
  label: string;
  x: number;
  y: number;
  z: number;
  opened: boolean;
  rewardCol: number;
  rewardWeaponId?: string;
  rewardArtifactId?: string;
  rewardPotionId?: string;
  group: THREE.Group;
  lid: THREE.Mesh;
  glow: THREE.Mesh;
}

export interface ActiveObjectiveInfo {
  title: string;
  sub: string;
  x: number;
  z: number;
  dist: number;
}

export class WorldObjectivesManager {
  readonly seals: FloorSeal[] = [];
  readonly chests: WorldChest[] = [];
  bossDefeated = false;

  private readonly disposables: { dispose: () => void }[] = [];

  constructor(scene: THREE.Scene) {
    const baseGeo = new THREE.CylinderGeometry(1.4, 1.8, 1.0, 6);
    const crystalGeo = new THREE.OctahedronGeometry(1.1, 0);
    const beamGeo = new THREE.CylinderGeometry(0.32, 0.72, 68, 8, 1, true);
    const baseMat = new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.75 });
    this.disposables.push(baseGeo, crystalGeo, beamGeo, baseMat);

    const sealSpecs: {
      id: FloorSeal['id'];
      name: string;
      x: number;
      z: number;
      color: string;
      requiredKills: number;
      targetBiomes: string[];
      rewardCol: number;
      rewardArtifactId: string;
    }[] = [
      {
        id: 'seal_meadows',
        name: 'Emerald Meadow Seal',
        x: 136,
        z: 10,
        color: '#34d399',
        requiredKills: 3,
        targetBiomes: ['MEADOWS'],
        rewardCol: 400,
        rewardArtifactId: 'windstrider_feather',
      },
      {
        id: 'seal_forest',
        name: 'Whispering Forest Seal',
        x: -150,
        z: -15,
        color: '#a855f7',
        requiredKills: 4,
        targetBiomes: ['FOREST'],
        rewardCol: 750,
        rewardArtifactId: 'vampiric_fang_relic',
      },
      {
        id: 'seal_ruins',
        name: 'Lake & Ruins Seal',
        x: 78,
        z: 145,
        color: '#38bdf8',
        requiredKills: 4,
        targetBiomes: ['LAKE', 'RUINS'],
        rewardCol: 1200,
        rewardArtifactId: 'phoenix_tear',
      },
    ];

    for (const s of sealSpecs) {
      const y = getTerrainHeight(s.x, s.z);
      const grp = new THREE.Group();
      grp.position.set(s.x, y, s.z);

      const base = new THREE.Mesh(baseGeo, baseMat);
      base.position.y = 0.5;
      grp.add(base);

      const cMat = new THREE.MeshStandardMaterial({
        color: s.color,
        emissive: s.color,
        emissiveIntensity: 0.9,
        roughness: 0.15,
      });
      const crystal = new THREE.Mesh(crystalGeo, cMat);
      crystal.position.y = 2.8;
      grp.add(crystal);

      const bMat = new THREE.MeshBasicMaterial({
        color: s.color,
        transparent: true,
        opacity: 0.22,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const beam = new THREE.Mesh(beamGeo, bMat);
      beam.position.y = 35;
      grp.add(beam);

      scene.add(grp);
      this.disposables.push(cMat, bMat);

      this.seals.push({
        ...s,
        y,
        currentKills: 0,
        broken: false,
        pillarMesh: grp,
        beamMesh: beam,
      });
    }

    // 8 Hidden 3D World Treasure Chests
    const chestGeo = new THREE.BoxGeometry(1.2, 0.72, 0.82);
    const lidGeo = new THREE.BoxGeometry(1.24, 0.24, 0.86);
    const glowGeo = new THREE.OctahedronGeometry(0.28, 0);
    const chestMat = new THREE.MeshStandardMaterial({ color: '#6b4226', roughness: 0.7 });
    const trimMat = new THREE.MeshStandardMaterial({ color: '#fbbf24', metalness: 0.75, roughness: 0.25 });
    const glowMat = new THREE.MeshBasicMaterial({ color: '#fde047' });
    this.disposables.push(chestGeo, lidGeo, glowGeo, chestMat, trimMat, glowMat);

    const chestSpecs: Omit<WorldChest, 'y' | 'opened' | 'group' | 'lid' | 'glow'>[] = [
      { id: 'ch_town_garden', label: 'Adventurer Starter Chest', x: -18, z: 26, rewardCol: 180, rewardWeaponId: 'annealed_iron_blade', rewardPotionId: 'hp_potion_s' },
      { id: 'ch_east_hill', label: 'Meadow Overlook Chest', x: 94, z: -22, rewardCol: 260, rewardArtifactId: 'heart_of_aincrad' },
      { id: 'ch_waterfall', label: 'Waterfall Cove Treasure', x: WATERFALL_POS.x - 10, z: WATERFALL_POS.z + 16, rewardCol: 480, rewardWeaponId: 'lambent_light' },
      { id: 'ch_forest_outpost', label: 'Ranger Outpost Chest', x: -115, z: -38, rewardCol: 380, rewardWeaponId: 'shadow_fang', rewardPotionId: 'hp_potion_m' },
      { id: 'ch_lake_island', label: 'Crystal Lake Relic Chest', x: LAKE_CENTER.x - 4, z: LAKE_CENTER.z + 5, rewardCol: 520, rewardArtifactId: 'crystal_of_the_lake' },
      { id: 'ch_ruins', label: 'Sunken Sanctum Chest', x: 88, z: 152, rewardCol: 650, rewardArtifactId: 'aegis_prism' },
      { id: 'ch_highlands', label: 'Obsidian Ridge Chest', x: -34, z: -136, rewardCol: 880, rewardWeaponId: 'dark_repulser' },
      { id: 'ch_citadel', label: 'Vanguard Citadel Chest', x: 16, z: -176, rewardCol: 1100, rewardArtifactId: 'chrono_hourglass' },
    ];

    for (const cs of chestSpecs) {
      const y = getTerrainHeight(cs.x, cs.z);
      const grp = new THREE.Group();
      grp.position.set(cs.x, y, cs.z);

      const base = new THREE.Mesh(chestGeo, chestMat);
      base.position.y = 0.36;
      base.castShadow = true;
      const lid = new THREE.Mesh(lidGeo, trimMat);
      lid.position.set(0, 0.82, 0);
      const glow = new THREE.Mesh(glowGeo, glowMat);
      glow.position.set(0, 1.45, 0);
      grp.add(base, lid, glow);
      scene.add(grp);

      this.chests.push({ ...cs, y, opened: false, group: grp, lid, glow });
    }
  }

  recordBiomeKill(biome: string, inventory: InventorySystem): string[] {
    const messages: string[] = [];
    for (const seal of this.seals) {
      if (seal.broken) continue;
      if (seal.targetBiomes.includes(biome)) {
        seal.currentKills = Math.min(seal.requiredKills, seal.currentKills + 1);
        if (seal.currentKills >= seal.requiredKills) {
          seal.broken = true;
          seal.beamMesh.visible = false;
          inventory.col += seal.rewardCol;
          inventory.addArtifact(seal.rewardArtifactId);
          const artName = ARTIFACTS_BY_ID[seal.rewardArtifactId]?.name || seal.rewardArtifactId;
          messages.push(
            `FLOOR SEAL BROKEN: ${seal.name}! (+${seal.rewardCol} Col & Artifact: ${artName})`
          );
        }
      }
    }
    return messages;
  }

  tryOpenNearestChest(px: number, pz: number, inventory: InventorySystem): string | null {
    for (const ch of this.chests) {
      if (ch.opened) continue;
      if (Math.hypot(px - ch.x, pz - ch.z) <= 3.2) {
        ch.opened = true;
        ch.lid.rotation.x = -1.1;
        ch.lid.position.set(0, 0.96, -0.35);
        ch.glow.visible = false;

        inventory.col += ch.rewardCol;
        const lootParts = [`+${ch.rewardCol} Col`];
        if (ch.rewardWeaponId) {
          inventory.addWeapon(ch.rewardWeaponId, 0);
          lootParts.push(WEAPONS_BY_ID[ch.rewardWeaponId]?.name || ch.rewardWeaponId);
        }
        if (ch.rewardArtifactId) {
          inventory.addArtifact(ch.rewardArtifactId);
          lootParts.push(`[Artifact] ${ARTIFACTS_BY_ID[ch.rewardArtifactId]?.name || ch.rewardArtifactId}`);
        }
        if (ch.rewardPotionId) {
          inventory.addConsumable(ch.rewardPotionId, 2);
          lootParts.push('2× Potion');
        }
        return `Opened ${ch.label}: ${lootParts.join(', ')}!`;
      }
    }
    return null;
  }

  getNearestClosedChest(px: number, pz: number): WorldChest | null {
    for (const ch of this.chests) {
      if (!ch.opened && Math.hypot(px - ch.x, pz - ch.z) <= 3.2) {
        return ch;
      }
    }
    return null;
  }

  getBrokenSealCount(): number {
    return this.seals.filter((s) => s.broken).length;
  }

  getNextObjective(px: number, pz: number): ActiveObjectiveInfo {
    const nextSeal = this.seals.find((s) => !s.broken);
    if (nextSeal) {
      const dist = Math.round(Math.hypot(nextSeal.x - px, nextSeal.z - pz));
      return {
        title: `Break ${nextSeal.name} (${this.getBrokenSealCount()}/3)`,
        sub: `Defeat Biome Guardians ${nextSeal.currentKills}/${nextSeal.requiredKills} · Follow the ${nextSeal.id === 'seal_meadows' ? 'Emerald' : nextSeal.id === 'seal_forest' ? 'Violet' : 'Azure'} Sky Beam`,
        x: nextSeal.x,
        z: nextSeal.z,
        dist,
      };
    }
    const bossDist = Math.round(Math.hypot(CITADEL_CENTER.x - px, CITADEL_CENTER.z - pz));
    if (!this.bossDefeated) {
      return {
        title: 'FINAL GOAL: Conquer Illfang the Kobold Lord',
        sub: 'All 3 Seals Broken! Ascend Northern Highlands to the Grand Citadel',
        x: CITADEL_CENTER.x,
        z: CITADEL_CENTER.z,
        dist: bossDist,
      };
    }
    return {
      title: 'Floor 1 Liberated — Freeplay Exploration',
      sub: `Hidden Chests Found: ${this.chests.filter((c) => c.opened).length}/${this.chests.length}`,
      x: 0,
      z: 0,
      dist: Math.round(Math.hypot(px, pz)),
    };
  }

  update(dt: number, elapsed: number): void {
    for (let i = 0; i < this.seals.length; i++) {
      const s = this.seals[i];
      const crystal = s.pillarMesh.children[1];
      if (crystal) {
        crystal.rotation.y += dt * (s.broken ? 0.3 : 1.5);
        crystal.position.y = 2.8 + Math.sin(elapsed * 2.2 + i) * 0.28;
      }
    }
    for (let i = 0; i < this.chests.length; i++) {
      const c = this.chests[i];
      if (!c.opened) {
        c.glow.rotation.y += dt * 2.4;
        c.glow.position.y = 1.42 + Math.sin(elapsed * 2.8 + i) * 0.16;
      }
    }
  }

  serialize(): { seals: Record<string, { k: number; b: boolean }>; chests: string[]; bossDefeated: boolean } {
    const seals: Record<string, { k: number; b: boolean }> = {};
    for (const s of this.seals) seals[s.id] = { k: s.currentKills, b: s.broken };
    return {
      seals,
      chests: this.chests.filter((c) => c.opened).map((c) => c.id),
      bossDefeated: this.bossDefeated,
    };
  }

  hydrate(data?: { seals?: Record<string, { k: number; b: boolean }>; chests?: string[]; bossDefeated?: boolean }): void {
    if (!data) return;
    if (data.seals) {
      for (const s of this.seals) {
        const saved = data.seals[s.id];
        if (saved) {
          s.currentKills = saved.k || 0;
          s.broken = Boolean(saved.b);
          if (s.broken) s.beamMesh.visible = false;
        }
      }
    }
    if (Array.isArray(data.chests)) {
      for (const c of this.chests) {
        if (data.chests.includes(c.id)) {
          c.opened = true;
          c.lid.rotation.x = -1.1;
          c.lid.position.set(0, 0.96, -0.35);
          c.glow.visible = false;
        }
      }
    }
    this.bossDefeated = Boolean(data.bossDefeated);
  }
}
