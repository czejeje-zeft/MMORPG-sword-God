import * as THREE from 'three';
import { CollisionWorld } from '../core/SpatialGrid';
import { QualityPreset } from '../core/Engine';
import { MaterialBank } from './ProceduralTextures';
import {
  CITADEL_CENTER,
  WATER_LEVEL,
  getBiomeAt,
  getRoadFactor,
  getTerrainHeight,
} from './terrainMath';

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface FoliageSystem {
  setQuality: (q: QualityPreset) => void;
  update: (elapsed: number) => void;
  dispose: () => void;
}

export function buildFoliageInstancer(
  scene: THREE.Scene,
  collisions: CollisionWorld,
  materials: MaterialBank
): FoliageSystem {
  const rand = mulberry32(42019);
  const disposables: { dispose: () => void }[] = [];

  const dummy = new THREE.Object3D();
  const color = new THREE.Color();

  // Helper check to prevent spawning on water, roads, town center, or citadel
  const canPlaceNature = (x: number, z: number, marginFromTown = 56): boolean => {
    if (Math.hypot(x, z) < marginFromTown) return false;
    if (Math.hypot(x - CITADEL_CENTER.x, z - CITADEL_CENTER.z) < 42) return false;
    if (Math.hypot(x - 80, z - 145) < 16) return false; // Sunken ruins plaza
    if (Math.hypot(x + 115, z + 45) < 9) return false; // Forest outpost
    if (Math.hypot(x + 32, z - 88) < 10) return false; // Watermill
    if (getRoadFactor(x, z) > 0.24) return false;
    const y = getTerrainHeight(x, z);
    if (y < WATER_LEVEL + 0.5) return false;
    return true;
  };

  // =========================================================
  // 1. PINE TREES (Instanced Trunks + 2 Canopy Tiers = 3 Draw Calls for 360 trees!)
  // =========================================================
  const pineCoords: { x: number; y: number; z: number; s: number; rot: number }[] = [];
  for (let i = 0; i < 1600 && pineCoords.length < 360; i++) {
    const x = (rand() - 0.5) * 465;
    const z = (rand() - 0.5) * 465;
    if (!canPlaceNature(x, z, 56)) continue;
    const biome = getBiomeAt(x, z);
    // Higher density in Forest & Highlands slopes
    const keepChance = biome === 'FOREST' ? 0.92 : biome === 'HIGHLANDS' ? 0.45 : 0.22;
    if (rand() > keepChance) continue;

    const y = getTerrainHeight(x, z);
    const s = 0.8 + rand() * 0.85;
    pineCoords.push({ x, y, z, s, rot: rand() * Math.PI * 2 });
    collisions.addCircle({
      id: `pine_${pineCoords.length}`,
      x,
      z,
      radius: 0.65 * s,
      kind: 'tree',
    });
  }

  const pineTrunkGeo = new THREE.CylinderGeometry(0.28, 0.46, 3.4, 6);
  const pineTrunkMat = new THREE.MeshStandardMaterial({ color: '#4d3523', roughness: 0.9 });
  const pineConeLowGeo = new THREE.ConeGeometry(2.3, 4.4, 7);
  const pineConeTopGeo = new THREE.ConeGeometry(1.6, 3.8, 7);
  const pineLeafMat = new THREE.MeshStandardMaterial({ color: '#265c36', roughness: 0.85 });

  const pineTrunkInst = new THREE.InstancedMesh(pineTrunkGeo, pineTrunkMat, pineCoords.length);
  const pineLowInst = new THREE.InstancedMesh(pineConeLowGeo, pineLeafMat, pineCoords.length);
  const pineTopInst = new THREE.InstancedMesh(pineConeTopGeo, pineLeafMat, pineCoords.length);
  pineTrunkInst.castShadow = true;
  pineLowInst.castShadow = true;
  pineTopInst.castShadow = true;
  pineLowInst.receiveShadow = true;

  pineCoords.forEach((p, idx) => {
    dummy.position.set(p.x, p.y + 1.6 * p.s, p.z);
    dummy.rotation.set(0, p.rot, 0);
    dummy.scale.setScalar(p.s);
    dummy.updateMatrix();
    pineTrunkInst.setMatrixAt(idx, dummy.matrix);

    dummy.position.set(p.x, p.y + 4.3 * p.s, p.z);
    dummy.updateMatrix();
    pineLowInst.setMatrixAt(idx, dummy.matrix);

    dummy.position.set(p.x, p.y + 6.6 * p.s, p.z);
    dummy.updateMatrix();
    pineTopInst.setMatrixAt(idx, dummy.matrix);

    color.set('#275f37').offsetHSL((rand() - 0.5) * 0.04, 0, (rand() - 0.5) * 0.08);
    pineLowInst.setColorAt(idx, color);
    pineTopInst.setColorAt(idx, color.clone().offsetHSL(0, 0, 0.04));
  });
  scene.add(pineTrunkInst, pineLowInst, pineTopInst);
  disposables.push(pineTrunkGeo, pineTrunkMat, pineConeLowGeo, pineConeTopGeo, pineLeafMat);

  // =========================================================
  // 2. BROADLEAF OAKS & SPIRIT TREES (210 instances)
  // =========================================================
  const oakCoords: { x: number; y: number; z: number; s: number; spirit: boolean }[] = [];
  for (let i = 0; i < 1200 && oakCoords.length < 210; i++) {
    const x = (rand() - 0.5) * 455;
    const z = (rand() - 0.5) * 455;
    if (!canPlaceNature(x, z, 54)) continue;
    const biome = getBiomeAt(x, z);
    if (biome === 'HIGHLANDS' && rand() > 0.1) continue;

    const y = getTerrainHeight(x, z);
    const s = 0.85 + rand() * 0.7;
    const nearShrine = Math.hypot(x + 145, z + 15) < 28 || Math.hypot(x + 95, z - 120) < 16;
    oakCoords.push({ x, y, z, s, spirit: nearShrine && rand() < 0.65 });
    collisions.addCircle({
      id: `oak_${oakCoords.length}`,
      x,
      z,
      radius: 0.72 * s,
      kind: 'tree',
    });
  }

  const oakTrunkGeo = new THREE.CylinderGeometry(0.32, 0.58, 3.2, 7);
  const oakCrownGeo = new THREE.DodecahedronGeometry(2.35, 1);
  const oakLeafMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.82 });

  const oakTrunkInst = new THREE.InstancedMesh(oakTrunkGeo, pineTrunkMat, oakCoords.length);
  const oakCrownInst = new THREE.InstancedMesh(oakCrownGeo, oakLeafMat, oakCoords.length);
  oakTrunkInst.castShadow = true;
  oakCrownInst.castShadow = true;
  oakCrownInst.receiveShadow = true;

  oakCoords.forEach((o, idx) => {
    dummy.position.set(o.x, o.y + 1.5 * o.s, o.z);
    dummy.rotation.set(0, rand() * Math.PI * 2, 0);
    dummy.scale.setScalar(o.s);
    dummy.updateMatrix();
    oakTrunkInst.setMatrixAt(idx, dummy.matrix);

    dummy.position.set(o.x, o.y + 4.3 * o.s, o.z);
    dummy.scale.set(o.s * 1.15, o.s * 0.92, o.s * 1.15);
    dummy.updateMatrix();
    oakCrownInst.setMatrixAt(idx, dummy.matrix);

    if (o.spirit) {
      color.set('#5eead4'); // Luminous cyan-emerald spirit canopy!
    } else {
      color.set('#3d8b46').offsetHSL((rand() - 0.5) * 0.05, 0, (rand() - 0.5) * 0.1);
    }
    oakCrownInst.setColorAt(idx, color);
  });
  scene.add(oakTrunkInst, oakCrownInst);
  disposables.push(oakTrunkGeo, oakCrownGeo, oakLeafMat);

  // =========================================================
  // 3. BOULDERS & HIGHLAND ROCKS (220 instances)
  // =========================================================
  const rockCoords: { x: number; y: number; z: number; sx: number; sy: number; sz: number }[] = [];
  for (let i = 0; i < 900 && rockCoords.length < 220; i++) {
    const x = (rand() - 0.5) * 465;
    const z = (rand() - 0.5) * 465;
    if (!canPlaceNature(x, z, 55)) continue;
    const biome = getBiomeAt(x, z);
    if (biome === 'MEADOWS' && rand() > 0.25) continue;
    const y = getTerrainHeight(x, z);
    const sx = 0.8 + rand() * 1.8;
    const sy = 0.7 + rand() * 1.6;
    const sz = 0.8 + rand() * 1.8;
    rockCoords.push({ x, y, z, sx, sy, sz });
    collisions.addCircle({
      id: `rock_${rockCoords.length}`,
      x,
      z,
      radius: Math.max(sx, sz) * 0.85,
      kind: 'rock',
    });
  }

  const rockGeo = new THREE.DodecahedronGeometry(1.0, 0);
  const rockMat = new THREE.MeshStandardMaterial({ color: '#6b7280', roughness: 0.9 });
  const rockInst = new THREE.InstancedMesh(rockGeo, rockMat, rockCoords.length);
  rockInst.castShadow = true;
  rockInst.receiveShadow = true;
  rockCoords.forEach((r, idx) => {
    dummy.position.set(r.x, r.y + r.sy * 0.4, r.z);
    dummy.rotation.set(rand() * 0.6, rand() * Math.PI * 2, rand() * 0.6);
    dummy.scale.set(r.sx, r.sy, r.sz);
    dummy.updateMatrix();
    rockInst.setMatrixAt(idx, dummy.matrix);
    color.set('#6e747e').offsetHSL(0, 0, (rand() - 0.5) * 0.14);
    rockInst.setColorAt(idx, color);
  });
  scene.add(rockInst);
  disposables.push(rockGeo, rockMat);

  // =========================================================
  // 4. INSTANCED SWAYING GRASS TUFTS (1,600 instances — GPU Wind Shader!)
  // =========================================================
  const grassCountMax = 1600;
  const grassBladeGeo = new THREE.ConeGeometry(0.18, 0.75, 3);
  grassBladeGeo.translate(0, 0.375, 0);

  const windUniform = { value: 0 };
  const grassMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    roughness: 0.88,
  });
  grassMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = windUniform;
    shader.vertexShader = `uniform float uTime;\n` + shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
       float sway = sin(uTime * 2.2 + instanceMatrix[3][0] * 0.25 + instanceMatrix[3][2] * 0.2) * 0.16 * position.y;
       transformed.x += sway;
      `
    );
  };

  const grassInst = new THREE.InstancedMesh(grassBladeGeo, grassMat, grassCountMax);
  let placedGrass = 0;
  for (let i = 0; i < 4500 && placedGrass < grassCountMax; i++) {
    const x = (rand() - 0.5) * 430;
    const z = (rand() - 0.5) * 430;
    if (!canPlaceNature(x, z, 52)) continue;
    const biome = getBiomeAt(x, z);
    if (biome === 'HIGHLANDS') continue;
    const y = getTerrainHeight(x, z);
    dummy.position.set(x, y - 0.05, z);
    dummy.rotation.set(0, rand() * Math.PI * 2, 0);
    const gs = 0.75 + rand() * 0.75;
    dummy.scale.set(gs, gs, gs);
    dummy.updateMatrix();
    grassInst.setMatrixAt(placedGrass, dummy.matrix);
    color.set(biome === 'FOREST' ? '#3f8a48' : '#5db452').offsetHSL((rand() - 0.5) * 0.04, 0, (rand() - 0.5) * 0.08);
    grassInst.setColorAt(placedGrass, color);
    placedGrass++;
  }
  grassInst.count = placedGrass;
  scene.add(grassInst);
  disposables.push(grassBladeGeo, grassMat);

  // =========================================================
  // 5. TOWN LANTERN POSTS (16 Instanced Posts + Glowing Lanterns)
  // =========================================================
  const lanternPoints: [number, number][] = [
    [12, 12], [-12, 12], [12, -12], [-12, -12],
    [32, 4], [-32, 4], [4, 32], [4, -32],
    [40, -6], [-40, 6], [-21, 14], [18, -8],
    [66, 4], [74, -4], [-48, 108], [6, -155],
  ];
  const postGeo = new THREE.CylinderGeometry(0.1, 0.14, 3.2, 6);
  const bulbGeo = new THREE.BoxGeometry(0.45, 0.55, 0.45);
  const postInst = new THREE.InstancedMesh(postGeo, materials.ironMetal, lanternPoints.length);
  const bulbInst = new THREE.InstancedMesh(bulbGeo, materials.windowGlow, lanternPoints.length);
  lanternPoints.forEach(([lx, lz], i) => {
    const ly = getTerrainHeight(lx, lz);
    dummy.position.set(lx, ly + 1.6, lz);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    postInst.setMatrixAt(i, dummy.matrix);

    dummy.position.set(lx, ly + 3.35, lz);
    dummy.updateMatrix();
    bulbInst.setMatrixAt(i, dummy.matrix);
    collisions.addCircle({ id: `lamp_${i}`, x: lx, z: lz, radius: 0.35, kind: 'prop' });
  });
  scene.add(postInst, bulbInst);
  disposables.push(postGeo, bulbGeo);

  return {
    setQuality(q: QualityPreset): void {
      if (q === 'low') {
        grassInst.count = Math.floor(placedGrass * 0.25);
      } else if (q === 'medium') {
        grassInst.count = Math.floor(placedGrass * 0.65);
      } else {
        grassInst.count = placedGrass;
      }
    },
    update(elapsed: number): void {
      windUniform.value = elapsed;
    },
    dispose(): void {
      disposables.forEach((d) => d.dispose());
    },
  };
}
