import * as THREE from 'three';
import { ItemRarity, RARITY_COLORS, WEAPONS_BY_ID } from '../data/weapons';
import { ARTIFACTS_BY_ID } from '../data/artifacts';
import { CONSUMABLES, InventorySystem, MATERIALS } from '../systems/InventorySystem';
import { getWalkableHeight } from '../world/terrainMath';

export interface GroundLootItem {
  id: string;
  kind: 'col' | 'weapon' | 'artifact' | 'material' | 'potion';
  itemId: string;
  amount: number;
  label: string;
  rarity: ItemRarity;
  x: number;
  y: number;
  z: number;
  age: number;
  mesh: THREE.Group;
}

interface ShatterShard {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
}

export class LootAndVfxManager {
  readonly drops: GroundLootItem[] = [];
  private readonly shards: ShatterShard[] = [];
  private nextLootId = 1;

  private readonly crystalGeo = new THREE.OctahedronGeometry(0.32, 0);
  private readonly beamGeo = new THREE.CylinderGeometry(0.06, 0.22, 2.2, 6);
  private readonly shardGeo = new THREE.TetrahedronGeometry(0.24, 0);
  private readonly shatterMats = new Map<string, THREE.MeshBasicMaterial>();

  constructor(private readonly scene: THREE.Scene) {}

  spawnPolygonShatter(x: number, y: number, z: number, colorHex = '#38bdf8', count = 14): void {
    let mat = this.shatterMats.get(colorHex);
    if (!mat) {
      mat = new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.9 });
      this.shatterMats.set(colorHex, mat);
    }
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(this.shardGeo, mat);
      m.position.set(x, y + 0.9, z);
      const ang = (i / count) * Math.PI * 2 + Math.random() * 0.4;
      const spd = 2.5 + Math.random() * 4.5;
      const vel = new THREE.Vector3(Math.cos(ang) * spd, 2.5 + Math.random() * 4.0, Math.sin(ang) * spd);
      this.scene.add(m);
      this.shards.push({ mesh: m, vel, life: 0.9, maxLife: 0.9 });
    }
  }

  spawnLootDrop(
    x: number,
    z: number,
    kind: GroundLootItem['kind'],
    itemId: string,
    amount = 1
  ): void {
    const spreadAng = Math.random() * Math.PI * 2;
    const spreadR = kind === 'col' ? 0.5 : 0.9 + Math.random() * 0.9;
    const dx = x + Math.cos(spreadAng) * spreadR;
    const dz = z + Math.sin(spreadAng) * spreadR;
    const dy = getWalkableHeight(dx, dz);

    let rarity: ItemRarity = 'common';
    let label = itemId;

    if (kind === 'col') {
      rarity = 'uncommon';
      label = `${amount} Col`;
    } else if (kind === 'weapon') {
      const w = WEAPONS_BY_ID[itemId];
      if (w) {
        rarity = w.rarity;
        label = w.name;
      }
    } else if (kind === 'artifact') {
      const a = ARTIFACTS_BY_ID[itemId];
      if (a) {
        rarity = a.rarity;
        label = `[Artifact] ${a.name}`;
      }
    } else if (kind === 'material') {
      const m = MATERIALS[itemId];
      if (m) {
        rarity = m.rarity;
        label = m.name;
      }
    } else if (kind === 'potion') {
      const c = CONSUMABLES[itemId];
      if (c) {
        rarity = 'uncommon';
        label = c.name;
      }
    }

    const colHex = kind === 'col' ? '#fbbf24' : RARITY_COLORS[rarity];
    const g = new THREE.Group();
    g.position.set(dx, dy + 0.4, dz);

    const crystalMat = new THREE.MeshStandardMaterial({
      color: colHex,
      emissive: colHex,
      emissiveIntensity: 0.65,
      roughness: 0.2,
    });
    const crystal = new THREE.Mesh(this.crystalGeo, crystalMat);
    crystal.scale.setScalar(kind === 'col' ? 0.72 : 1.0);
    g.add(crystal);

    if (kind === 'weapon' || kind === 'artifact') {
      const beamMat = new THREE.MeshBasicMaterial({
        color: colHex,
        transparent: true,
        opacity: 0.28,
        depthWrite: false,
      });
      const beam = new THREE.Mesh(this.beamGeo, beamMat);
      beam.position.y = 1.0;
      g.add(beam);
    }

    this.scene.add(g);
    this.drops.push({
      id: `loot_${this.nextLootId++}`,
      kind,
      itemId,
      amount,
      label,
      rarity,
      x: dx,
      y: dy,
      z: dz,
      age: 0,
      mesh: g,
    });
  }

  pickupNearest(
    px: number,
    pz: number,
    inventory: InventorySystem,
    maxDist = 3.2
  ): GroundLootItem | null {
    let bestIdx = -1;
    let bestD = maxDist;
    for (let i = 0; i < this.drops.length; i++) {
      const d = Math.hypot(this.drops[i].x - px, this.drops[i].z - pz);
      if (d < bestD) {
        bestD = d;
        bestIdx = i;
      }
    }
    if (bestIdx === -1) return null;
    const item = this.drops[bestIdx];
    this.collectItem(bestIdx, inventory);
    return item;
  }

  private removeDropMesh(idx: number): void {
    const item = this.drops[idx];
    this.scene.remove(item.mesh);
    item.mesh.traverse((child) => {
      const m = child as THREE.Mesh;
      if (m.material) {
        if (Array.isArray(m.material)) m.material.forEach((x) => x.dispose());
        else m.material.dispose();
      }
    });
    this.drops.splice(idx, 1);
  }

  private collectItem(idx: number, inventory: InventorySystem): void {
    const item = this.drops[idx];
    if (item.kind === 'col') inventory.col += item.amount;
    else if (item.kind === 'weapon') inventory.addWeapon(item.itemId, 0);
    else if (item.kind === 'artifact') inventory.addArtifact(item.itemId);
    else if (item.kind === 'material') inventory.addMaterial(item.itemId, item.amount);
    else if (item.kind === 'potion') inventory.addConsumable(item.itemId, item.amount);
    this.removeDropMesh(idx);
  }

  update(
    dt: number,
    playerPos: THREE.Vector3,
    inventory: InventorySystem,
    onAutoPickup: (item: GroundLootItem) => void
  ): void {
    // Update polygon shatter shards
    for (let i = this.shards.length - 1; i >= 0; i--) {
      const s = this.shards[i];
      s.life -= dt;
      if (s.life <= 0) {
        this.scene.remove(s.mesh);
        this.shards.splice(i, 1);
        continue;
      }
      s.vel.y -= 9.5 * dt;
      s.mesh.position.addScaledVector(s.vel, dt);
      s.mesh.rotation.x += dt * 7;
      s.mesh.rotation.y += dt * 9;
      s.mesh.scale.setScalar(s.life / s.maxLife);
    }

    // Animate drops + smooth Auto-Loot Magnet for ALL dropped items within 3.8m!
    for (let i = this.drops.length - 1; i >= 0; i--) {
      const d = this.drops[i];
      d.age += dt;
      d.mesh.rotation.y += dt * 2.1;
      d.mesh.position.y = d.y + 0.45 + Math.sin(d.age * 3.0) * 0.14;

      const dx = playerPos.x - d.x;
      const dz = playerPos.z - d.z;
      const dist = Math.hypot(dx, dz);
      if (d.age > 0.35 && dist < 4.2) {
        // Glide smoothly toward player
        const pull = Math.min(1, dt * 8.5);
        d.x += dx * pull;
        d.z += dz * pull;
        d.mesh.position.x = d.x;
        d.mesh.position.z = d.z;
        if (dist < 1.35) {
          onAutoPickup(d);
          this.collectItem(i, inventory);
          continue;
        }
      } else if (d.age > 120) {
        this.removeDropMesh(i);
      }
    }
  }

  dispose(): void {
    this.crystalGeo.dispose();
    this.beamGeo.dispose();
    this.shardGeo.dispose();
    this.shatterMats.forEach((m) => m.dispose());
    this.shatterMats.clear();
  }
}
