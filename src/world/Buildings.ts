import * as THREE from 'three';
import { CollisionWorld } from '../core/SpatialGrid';
import { MaterialBank } from './ProceduralTextures';
import { WeaponDef, WEAPONS_BY_ID } from '../data/weapons';
import { buildWeaponMesh, disposeObjectTree } from '../entities/WeaponMesh';
import {
  BRIDGES,
  CITADEL_CENTER,
  LAKE_CENTER,
  getTerrainHeight,
} from './terrainMath';

export interface WorldInteractable {
  id: string;
  label: string;
  action:
    | 'bed_rest'
    | 'house_chest'
    | 'wardrobe_mirror'
    | 'blacksmith'
    | 'merchant'
    | 'guild_board'
    | 'waystone'
    | 'fountain_heal';
  x: number;
  y: number;
  z: number;
  radius: number;
}

export interface BuiltArchitecture {
  interactables: WorldInteractable[];
  waterwheel: THREE.Group;
  safeZoneRing: THREE.Mesh;
  updateTrophyWeapon: (weapon: WeaponDef, upgradeLevel?: number) => void;
  update: (dt: number, elapsed: number) => void;
  dispose: () => void;
}

export function buildWorldArchitecture(
  scene: THREE.Scene,
  collisions: CollisionWorld,
  materials: MaterialBank
): BuiltArchitecture {
  const root = new THREE.Group();
  const geos: THREE.BufferGeometry[] = [];
  const interactables: WorldInteractable[] = [];
  const track = <T extends THREE.BufferGeometry>(g: T): T => {
    geos.push(g);
    return g;
  };

  // Helper to add a box mesh + optional AABB collision
  const addPart = (
    parent: THREE.Object3D,
    w: number,
    h: number,
    d: number,
    mat: THREE.Material,
    x: number,
    y: number,
    z: number,
    castShadow = true,
    receiveShadow = true
  ): THREE.Mesh => {
    const geo = track(new THREE.BoxGeometry(w, h, d));
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = castShadow;
    m.receiveShadow = receiveShadow;
    parent.add(m);
    return m;
  };

  // Register Axis-Aligned World Wall Collider
  const registerBox = (id: string, cx: number, cz: number, w: number, d: number, minY?: number, maxY?: number): void => {
    collisions.addBox({
      id,
      minX: cx - w * 0.5,
      maxX: cx + w * 0.5,
      minZ: cz - d * 0.5,
      maxZ: cz + d * 0.5,
      minY,
      maxY,
    });
  };

  // =========================================================
  // 1. TOWN PLAZA & MONUMENT OF LIFE FOUNTAIN (0, 0)
  // =========================================================
  const plazaBaseGeo = track(new THREE.CylinderGeometry(23, 23.5, 0.24, 36));
  const plazaBase = new THREE.Mesh(plazaBaseGeo, materials.cobble);
  plazaBase.position.set(0, 4.02, 0);
  plazaBase.receiveShadow = true;
  root.add(plazaBase);

  const fountainPoolGeo = track(new THREE.CylinderGeometry(4.8, 5.2, 0.7, 24));
  const fountainPool = new THREE.Mesh(fountainPoolGeo, materials.stoneWall);
  fountainPool.position.set(0, 4.35, 0);
  fountainPool.castShadow = true;
  fountainPool.receiveShadow = true;
  root.add(fountainPool);

  const fountainWaterGeo = track(new THREE.CylinderGeometry(4.3, 4.3, 0.15, 24));
  const fountainWaterMat = new THREE.MeshStandardMaterial({
    color: '#38bdf8',
    emissive: '#0ea5e9',
    emissiveIntensity: 0.4,
    roughness: 0.1,
    transparent: true,
    opacity: 0.85,
  });
  const fountainWater = new THREE.Mesh(fountainWaterGeo, fountainWaterMat);
  fountainWater.position.set(0, 4.68, 0);
  root.add(fountainWater);

  const obeliskGeo = track(new THREE.CylinderGeometry(0.45, 0.95, 5.8, 6));
  const obelisk = new THREE.Mesh(obeliskGeo, materials.stoneWall);
  obelisk.position.set(0, 7.2, 0);
  obelisk.castShadow = true;
  root.add(obelisk);

  const monumentCrystalGeo = track(new THREE.OctahedronGeometry(1.1, 0));
  const monumentCrystal = new THREE.Mesh(monumentCrystalGeo, materials.cyanCrystal);
  monumentCrystal.position.set(0, 11.2, 0);
  root.add(monumentCrystal);

  collisions.addCircle({ id: 'fountain_center', x: 0, z: 0, radius: 5.0, kind: 'pillar' });
  interactables.push({
    id: 'fountain_heal',
    label: 'Monument of Life (Restore HP/SP & Save)',
    action: 'fountain_heal',
    x: 0,
    y: 4.0,
    z: 0,
    radius: 7.2,
  });

  // Safe Zone Subtle Holographic Border Ring (r = 50m)
  const safeRingGeo = track(new THREE.RingGeometry(49.6, 50.2, 96));
  safeRingGeo.rotateX(-Math.PI / 2);
  const safeRingMat = new THREE.MeshBasicMaterial({
    color: '#38bdf8',
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.28,
  });
  const safeZoneRing = new THREE.Mesh(safeRingGeo, safeRingMat);
  safeZoneRing.position.set(0, 4.14, 0);
  root.add(safeZoneRing);

  // =========================================================
  // 2. TOWN WALLS & 4 CARDINAL GATES
  // =========================================================
  const gateRadius = 46;
  const gateAngles = [0, Math.PI / 2, Math.PI, (Math.PI * 3) / 2];
  for (let i = 0; i < 4; i++) {
    const ang = gateAngles[i];
    const gx = Math.cos(ang) * gateRadius;
    const gz = Math.sin(ang) * gateRadius;
    const gate = new THREE.Group();
    gate.position.set(gx, 4.0, gz);
    gate.rotation.y = -ang + Math.PI / 2;

    addPart(gate, 2.2, 6.2, 2.2, materials.stoneWall, -4.2, 3.1, 0);
    addPart(gate, 2.2, 6.2, 2.2, materials.stoneWall, 4.2, 3.1, 0);
    addPart(gate, 11.0, 1.4, 2.6, materials.stoneWall, 0, 6.4, 0);
    addPart(gate, 0.7, 1.1, 0.7, materials.cyanCrystal, -4.2, 6.8, 0, false);
    addPart(gate, 0.7, 1.1, 0.7, materials.cyanCrystal, 4.2, 6.8, 0, false);
    root.add(gate);

    // Colliders for gate pillars
    const px1 = gx + Math.cos(ang + Math.PI / 2) * 4.2;
    const pz1 = gz + Math.sin(ang + Math.PI / 2) * 4.2;
    const px2 = gx - Math.cos(ang + Math.PI / 2) * 4.2;
    const pz2 = gz - Math.sin(ang + Math.PI / 2) * 4.2;
    collisions.addCircle({ id: `gate_${i}_a`, x: px1, z: pz1, radius: 1.5, kind: 'pillar' });
    collisions.addCircle({ id: `gate_${i}_b`, x: px2, z: pz2, radius: 1.5, kind: 'pillar' });
  }

  // Curved perimeter wall posts (8 watchtowers + wall segments between gates)
  for (let i = 0; i < 16; i++) {
    const ang = (i / 16) * Math.PI * 2 + Math.PI / 16;
    // Leave clean gap near the 4 gates
    const nearestGateDist = Math.min(
      Math.abs(Math.sin(ang * 2)),
      1
    );
    if (nearestGateDist < 0.28) continue;
    const wx = Math.cos(ang) * gateRadius;
    const wz = Math.sin(ang) * gateRadius;
    const seg = new THREE.Group();
    seg.position.set(wx, 4.0, wz);
    seg.rotation.y = -ang + Math.PI / 2;
    addPart(seg, 11.5, 3.6, 1.5, materials.stoneWall, 0, 1.8, 0);
    addPart(seg, 2.4, 5.2, 2.4, materials.stoneWall, 0, 2.6, 0);
    root.add(seg);
    collisions.addCircle({ id: `wall_post_${i}`, x: wx, z: wz, radius: 4.5, kind: 'wall' });
  }

  // =========================================================
  // 3. PLAYER'S ENTERABLE HOUSE (-28, 22)
  // =========================================================
  const trophyMount = new THREE.Group();
  const buildEnterablePlayerHouse = (): void => {
    const cx = -28;
    const cz = 22;
    const y0 = 4.0;
    const g = new THREE.Group();
    g.position.set(cx, y0, cz);

    // Floor & stone porch
    addPart(g, 10.4, 0.22, 10.4, materials.woodFloor, 0, 0.11, 0, false, true);
    addPart(g, 4.4, 0.18, 2.2, materials.stoneWall, 0, 0.09, -6.1, false, true);

    // Back wall (Z = +5)
    addPart(g, 10.4, 4.2, 0.45, materials.plasterWall, 0, 2.2, 5.0);
    // Left wall (X = -5)
    addPart(g, 0.45, 4.2, 10.4, materials.plasterWall, -5.0, 2.2, 0);
    // Right wall (X = +5)
    addPart(g, 0.45, 4.2, 10.4, materials.plasterWall, 5.0, 2.2, 0);
    // Front wall facing Plaza (Z = -5) with 2.8m wide center doorway!
    addPart(g, 3.8, 4.2, 0.45, materials.plasterWall, -3.3, 2.2, -5.0);
    addPart(g, 3.8, 4.2, 0.45, materials.plasterWall, 3.3, 2.2, -5.0);
    addPart(g, 2.8, 1.0, 0.45, materials.darkTimber, 0, 3.8, -5.0);

    // Corner Timber Beams & Windows
    addPart(g, 0.55, 4.3, 0.55, materials.darkTimber, -5.0, 2.2, -5.0);
    addPart(g, 0.55, 4.3, 0.55, materials.darkTimber, 5.0, 2.2, -5.0);
    addPart(g, 0.55, 4.3, 0.55, materials.darkTimber, -5.0, 2.2, 5.0);
    addPart(g, 0.55, 4.3, 0.55, materials.darkTimber, 5.0, 2.2, 5.0);
    addPart(g, 1.4, 1.2, 0.55, materials.windowGlow, -3.3, 2.3, -5.02, false);
    addPart(g, 1.4, 1.2, 0.55, materials.windowGlow, 3.3, 2.3, -5.02, false);
    addPart(g, 0.55, 1.2, 1.6, materials.windowGlow, -5.02, 2.3, 0, false);
    addPart(g, 0.55, 1.2, 1.6, materials.windowGlow, 5.02, 2.3, 0, false);

    // Pitched Crimson Roof & Chimney
    const roofGeo = track(new THREE.ConeGeometry(8.2, 4.0, 4));
    roofGeo.rotateY(Math.PI / 4);
    const roof = new THREE.Mesh(roofGeo, materials.roofRed);
    roof.position.set(0, 6.2, 0);
    roof.castShadow = true;
    g.add(roof);
    addPart(g, 1.1, 3.2, 1.1, materials.stoneWall, 3.2, 6.2, 2.8);

    // Interior Furnishings (Bed, Storage Chest, Wardrobe Mirror, Hearth, Trophy Sword Wall)
    // Hearth on back wall
    addPart(g, 2.2, 2.4, 1.1, materials.stoneWall, 3.2, 1.3, 4.2);
    addPart(g, 1.1, 0.6, 0.6, materials.emberGlow, 3.2, 0.6, 3.9, false);
    // Trophy Plaque & Dynamic 3D Best Weapon Mount above Hearth
    addPart(g, 1.9, 0.45, 0.1, materials.darkTimber, 3.2, 2.85, 3.63, false);
    trophyMount.position.set(3.85, 2.85, 3.52);
    trophyMount.rotation.z = Math.PI / 2;
    g.add(trophyMount);

    // Bed (left back corner)
    addPart(g, 2.1, 0.55, 3.2, materials.darkTimber, -3.4, 0.45, 3.1);
    addPart(g, 1.9, 0.25, 2.8, materials.roofRed, -3.4, 0.78, 3.1, false);
    addPart(g, 1.3, 0.22, 0.6, materials.plasterWall, -3.4, 0.92, 4.1, false);

    // Storage Chest (right side)
    addPart(g, 1.5, 0.85, 0.9, materials.darkTimber, 3.6, 0.62, -1.2);
    addPart(g, 1.55, 0.14, 0.94, materials.goldTrim, 3.6, 0.88, -1.2, false);

    // Wardrobe Mirror (left front corner)
    addPart(g, 1.5, 2.6, 0.6, materials.darkTimber, -3.8, 1.5, -1.6);
    addPart(g, 1.1, 2.0, 0.1, materials.cyanCrystal, -3.8, 1.6, -1.32, false);

    // Porch Lantern
    addPart(g, 0.35, 0.45, 0.35, materials.windowGlow, 1.7, 3.1, -5.4, false);

    root.add(g);

    // Segmented Wall Colliders (Leave doorway X in [-1.4..+1.4] open!) + Interior Furniture Colliders
    registerBox('ph_back', cx, cz + 5.0, 10.4, 0.55);
    registerBox('ph_left', cx - 5.0, cz, 0.55, 10.4);
    registerBox('ph_right', cx + 5.0, cz, 0.55, 10.4);
    registerBox('ph_front_l', cx - 3.3, cz - 5.0, 3.8, 0.55);
    registerBox('ph_front_r', cx + 3.3, cz - 5.0, 3.8, 0.55);
    registerBox('ph_hearth', cx + 3.2, cz + 4.2, 2.1, 1.0);
    registerBox('ph_bed', cx - 3.4, cz + 3.1, 1.9, 3.0);
    registerBox('ph_chest', cx + 3.6, cz - 1.2, 1.4, 0.85);
    registerBox('ph_mirror', cx - 3.8, cz - 1.6, 1.4, 0.55);

    interactables.push(
      { id: 'player_bed', label: 'Player Bed (Rest, Full Heal & Save)', action: 'bed_rest', x: cx - 3.4, y: y0 + 0.2, z: cz + 3.1, radius: 3.1 },
      { id: 'player_chest', label: 'House Storage Chest (Stash Gear & Relics)', action: 'house_chest', x: cx + 3.6, y: y0 + 0.2, z: cz - 1.2, radius: 2.8 },
      { id: 'wardrobe_mirror', label: 'Wardrobe Mirror (Customize Avatar)', action: 'wardrobe_mirror', x: cx - 3.8, y: y0 + 0.2, z: cz - 1.6, radius: 2.9 }
    );
  };
  buildEnterablePlayerHouse();

  // =========================================================
  // 4. ADVENTURER GUILD TAVERN (24, -18) — ENTERABLE
  // =========================================================
  const buildGuildTavern = (): void => {
    const cx = 24;
    const cz = -18;
    const g = new THREE.Group();
    g.position.set(cx, 4.0, cz);

    addPart(g, 14.4, 0.22, 12.4, materials.woodFloor, 0, 0.11, 0, false, true);
    // Back wall (Z = -6)
    addPart(g, 14.4, 4.6, 0.5, materials.plasterWall, 0, 2.4, -6.0);
    // Left & Right walls
    addPart(g, 0.5, 4.6, 12.4, materials.plasterWall, -7.0, 2.4, 0);
    addPart(g, 0.5, 4.6, 12.4, materials.plasterWall, 7.0, 2.4, 0);
    // Front wall facing Plaza (Z = +6) with 3.0m open doorway
    addPart(g, 5.7, 4.6, 0.5, materials.plasterWall, -4.35, 2.4, 6.0);
    addPart(g, 5.7, 4.6, 0.5, materials.plasterWall, 4.35, 2.4, 6.0);
    addPart(g, 3.0, 1.2, 0.5, materials.darkTimber, 0, 4.1, 6.0);

    addPart(g, 2.0, 1.3, 0.55, materials.windowGlow, -4.3, 2.5, 6.02, false);
    addPart(g, 2.0, 1.3, 0.55, materials.windowGlow, 4.3, 2.5, 6.02, false);

    const roofGeo = track(new THREE.ConeGeometry(10.8, 4.4, 4));
    roofGeo.rotateY(Math.PI / 4);
    const roof = new THREE.Mesh(roofGeo, materials.roofBlue);
    roof.position.set(0, 6.8, 0);
    roof.castShadow = true;
    g.add(roof);

    // Tavern Counter & Quest Board inside/outside
    addPart(g, 6.5, 1.15, 1.2, materials.darkTimber, 0, 0.7, -3.5);
    addPart(g, 2.2, 0.85, 1.4, materials.darkTimber, -4.0, 0.55, 1.2);
    addPart(g, 2.2, 0.85, 1.4, materials.darkTimber, 4.0, 0.55, 1.2);
    // Quest Noticeboard outside entrance
    addPart(g, 2.4, 2.2, 0.25, materials.darkTimber, -3.4, 1.5, 7.1);
    addPart(g, 2.0, 1.4, 0.28, materials.plasterWall, -3.4, 1.7, 7.12, false);

    root.add(g);

    registerBox('gt_back', cx, cz - 6.0, 14.4, 0.6);
    registerBox('gt_left', cx - 7.0, cz, 0.6, 12.4);
    registerBox('gt_right', cx + 7.0, cz, 0.6, 12.4);
    registerBox('gt_front_l', cx - 4.35, cz + 6.0, 5.7, 0.6);
    registerBox('gt_front_r', cx + 4.35, cz + 6.0, 5.7, 0.6);
    registerBox('gt_counter', cx, cz - 3.5, 6.5, 1.2);
    registerBox('gt_table_l', cx - 4.0, cz + 1.2, 2.2, 1.4);
    registerBox('gt_table_r', cx + 4.0, cz + 1.2, 2.2, 1.4);

    interactables.push({
      id: 'guild_board',
      label: 'Adventurer Guild Quest Board & Party Hall',
      action: 'guild_board',
      x: cx - 3.4,
      y: 4.0,
      z: cz + 7.6,
      radius: 4.5,
    });
  };
  buildGuildTavern();

  // =========================================================
  // 5. LISBETH'S BLACKSMITH FORGE (-24, -20) — OPEN PAVILION
  // =========================================================
  const buildBlacksmith = (): void => {
    const cx = -24;
    const cz = -20;
    const g = new THREE.Group();
    g.position.set(cx, 4.0, cz);

    addPart(g, 11, 0.18, 11, materials.cobble, 0, 0.09, 0, false, true);
    // 4 Corner Support Pillars (open sides!)
    for (const sx of [-4.8, 4.8]) {
      for (const sz of [-4.8, 4.8]) {
        addPart(g, 0.6, 4.0, 0.6, materials.darkTimber, sx, 2.0, sz);
      }
    }
    const roofGeo = track(new THREE.ConeGeometry(8.5, 3.2, 4));
    roofGeo.rotateY(Math.PI / 4);
    const roof = new THREE.Mesh(roofGeo, materials.roofRed);
    roof.position.set(0, 5.5, 0);
    roof.castShadow = true;
    g.add(roof);

    // Furnace Hearth & Glowing Embers + Anvil
    addPart(g, 3.2, 3.4, 2.2, materials.stoneWall, -2.8, 1.7, -3.2);
    addPart(g, 1.4, 0.8, 0.8, materials.emberGlow, -2.8, 0.8, -2.3, false);
    addPart(g, 1.2, 0.9, 0.7, materials.ironMetal, 0.4, 0.55, 0.2);
    addPart(g, 1.6, 0.35, 0.9, materials.ironMetal, 0.4, 1.05, 0.2);

    root.add(g);
    registerBox('bs_furnace', cx - 2.8, cz - 3.2, 3.3, 2.3);
    collisions.addCircle({ id: 'bs_anvil', x: cx + 0.4, z: cz + 0.2, radius: 1.0, kind: 'prop' });

    interactables.push({
      id: 'blacksmith',
      label: "Lisbeth's Blacksmith Forge (Upgrade Weapons +1..+10)",
      action: 'blacksmith',
      x: cx + 0.4,
      y: 4.0,
      z: cz + 0.2,
      radius: 4.5,
    });
  };
  buildBlacksmith();

  // =========================================================
  // 6. POTION & RELIC MERCHANT SHOP (26, 20)
  // =========================================================
  const buildMerchantShop = (): void => {
    const cx = 26;
    const cz = 20;
    const g = new THREE.Group();
    g.position.set(cx, 4.0, cz);
    addPart(g, 9.2, 4.0, 8.2, materials.plasterWall, 0, 2.0, 0);
    addPart(g, 9.5, 0.4, 8.5, materials.darkTimber, 0, 3.9, 0);
    const roofGeo = track(new THREE.ConeGeometry(7.2, 3.5, 4));
    roofGeo.rotateY(Math.PI / 4);
    const roof = new THREE.Mesh(roofGeo, materials.roofGreen);
    roof.position.set(0, 5.7, 0);
    roof.castShadow = true;
    g.add(roof);
    // Awning & Market Stall Facing Center
    addPart(g, 5.6, 0.18, 2.6, materials.roofRed, 0, 2.8, -5.0);
    addPart(g, 4.8, 1.0, 1.2, materials.darkTimber, 0, 0.5, -5.2);
    addPart(g, 0.4, 0.55, 0.4, materials.cyanCrystal, -1.2, 1.28, -5.2, false);
    addPart(g, 0.4, 0.55, 0.4, materials.emberGlow, 1.0, 1.28, -5.2, false);
    root.add(g);

    registerBox('shop_body', cx, cz, 9.4, 8.4);
    registerBox('stall_counter', cx, cz - 5.2, 4.8, 1.3);

    interactables.push({
      id: 'merchant_shop',
      label: 'Item & Relic Merchant (Buy Potions, TP Crystals & Sell Loot)',
      action: 'merchant',
      x: cx,
      y: 4.0,
      z: cz - 6.8,
      radius: 4.0,
    });
  };
  buildMerchantShop();

  // =========================================================
  // 7-10. 4 TOWN CITIZEN COTTAGES (Solid Exterior Houses)
  // =========================================================
  const cottages = [
    { x: -12, z: 33, yaw: Math.PI, roof: materials.roofBlue },
    { x: 14, z: 32, yaw: Math.PI, roof: materials.roofRed },
    { x: -34, z: -3, yaw: Math.PI / 2, roof: materials.roofGreen },
    { x: 34, z: 3, yaw: -Math.PI / 2, roof: materials.roofBlue },
  ];
  cottages.forEach((ct, idx) => {
    const g = new THREE.Group();
    g.position.set(ct.x, 4.0, ct.z);
    g.rotation.y = ct.yaw;
    addPart(g, 7.6, 3.8, 6.8, materials.plasterWall, 0, 1.9, 0);
    addPart(g, 7.8, 0.35, 7.0, materials.darkTimber, 0, 3.7, 0);
    addPart(g, 1.4, 2.2, 0.2, materials.darkTimber, 0, 1.1, 3.45);
    addPart(g, 1.3, 1.1, 0.2, materials.windowGlow, -2.1, 2.1, 3.45, false);
    addPart(g, 1.3, 1.1, 0.2, materials.windowGlow, 2.1, 2.1, 3.45, false);
    const rGeo = track(new THREE.ConeGeometry(6.0, 3.2, 4));
    rGeo.rotateY(Math.PI / 4);
    const rm = new THREE.Mesh(rGeo, ct.roof);
    rm.position.set(0, 5.4, 0);
    rm.castShadow = true;
    g.add(rm);
    root.add(g);
    registerBox(`cottage_${idx}`, ct.x, ct.z, 7.8, 7.8);
  });

  // =========================================================
  // 11. RIVERSIDE WATERMILL HOUSE (-32, 88) + ROTATING WATERWHEEL
  // =========================================================
  const wmY = Math.max(1.8, getTerrainHeight(-32, 88));
  const wmGroup = new THREE.Group();
  wmGroup.position.set(-32, wmY, 88);
  addPart(wmGroup, 7.2, 4.0, 7.2, materials.woodFloor, 0, 2.0, 0);
  const wmRoofGeo = track(new THREE.ConeGeometry(6.0, 3.4, 4));
  wmRoofGeo.rotateY(Math.PI / 4);
  const wmRoof = new THREE.Mesh(wmRoofGeo, materials.roofGreen);
  wmRoof.position.set(0, 5.6, 0);
  wmRoof.castShadow = true;
  wmGroup.add(wmRoof);
  addPart(wmGroup, 1.2, 1.1, 0.2, materials.windowGlow, 0, 2.2, -3.65, false);

  // Rotating Waterwheel dipping toward river channel (-X side)
  const waterwheel = new THREE.Group();
  waterwheel.position.set(-4.3, 1.1, 0);
  const wheelRimGeo = track(new THREE.TorusGeometry(2.6, 0.22, 6, 16));
  wheelRimGeo.rotateY(Math.PI / 2);
  const wheelRim = new THREE.Mesh(wheelRimGeo, materials.darkTimber);
  waterwheel.add(wheelRim);
  for (let i = 0; i < 6; i++) {
    const spoke = addPart(waterwheel, 0.5, 5.2, 0.35, materials.woodFloor, 0, 0, 0);
    spoke.rotation.x = (i / 6) * Math.PI;
  }
  wmGroup.add(waterwheel);
  root.add(wmGroup);
  registerBox('watermill_house', -32, 88, 7.8, 7.8);

  // =========================================================
  // 12. CRYSTAL LAKE FISHING PIER & ROWBOAT (-52, 112)
  // =========================================================
  const pierGroup = new THREE.Group();
  pierGroup.position.set(-52, 0.9, 112);
  pierGroup.rotation.y = -0.35;
  addPart(pierGroup, 11.0, 0.25, 3.4, materials.woodFloor, -3.0, 0, 0);
  for (const px of [-7.5, -3.5, 0.5]) {
    addPart(pierGroup, 0.35, 2.5, 0.35, materials.darkTimber, px, -0.8, -1.4);
    addPart(pierGroup, 0.35, 2.5, 0.35, materials.darkTimber, px, -0.8, 1.4);
  }
  // Wooden Rowboat moored beside pier
  addPart(pierGroup, 3.6, 0.55, 1.5, materials.darkTimber, -6.2, -0.55, 2.8);
  addPart(pierGroup, 0.3, 0.4, 0.3, materials.windowGlow, -7.8, 1.4, -1.4, false);
  root.add(pierGroup);

  // Forest Ranger Outpost (-115, -45) & Sunken Ruins Keep (80, 145)
  const fpY = getTerrainHeight(-115, -45);
  const forestOutpost = new THREE.Group();
  forestOutpost.position.set(-115, fpY, -45);
  addPart(forestOutpost, 6.2, 3.4, 6.2, materials.woodFloor, 0, 2.2, 0);
  addPart(forestOutpost, 0.5, 1.6, 0.5, materials.darkTimber, -2.6, 0.6, -2.6);
  addPart(forestOutpost, 0.5, 1.6, 0.5, materials.darkTimber, 2.6, 0.6, -2.6);
  addPart(forestOutpost, 0.5, 1.6, 0.5, materials.darkTimber, -2.6, 0.6, 2.6);
  addPart(forestOutpost, 0.5, 1.6, 0.5, materials.darkTimber, 2.6, 0.6, 2.6);
  const fpRoofGeo = track(new THREE.ConeGeometry(5.2, 2.8, 4));
  fpRoofGeo.rotateY(Math.PI / 4);
  const fpRoof = new THREE.Mesh(fpRoofGeo, materials.roofGreen);
  fpRoof.position.set(0, 5.2, 0);
  fpRoof.castShadow = true;
  forestOutpost.add(fpRoof);
  root.add(forestOutpost);
  registerBox('forest_outpost', -115, -45, 6.4, 6.4);

  // Sunken Ruins Pillars at (80, 145)
  const ruinsY = getTerrainHeight(80, 145);
  const ruinsGroup = new THREE.Group();
  ruinsGroup.position.set(80, ruinsY, 145);
  addPart(ruinsGroup, 18, 0.4, 18, materials.stoneWall, 0, 0.2, 0, false, true);
  for (let i = 0; i < 6; i++) {
    const ang = (i / 6) * Math.PI * 2;
    const rx = Math.cos(ang) * 7.5;
    const rz = Math.sin(ang) * 7.5;
    const h = i % 2 === 0 ? 5.2 : 3.1;
    addPart(ruinsGroup, 1.3, h, 1.3, materials.stoneWall, rx, h * 0.5, rz);
    collisions.addCircle({ id: `ruins_p_${i}`, x: 80 + rx, z: 145 + rz, radius: 1.0, kind: 'pillar' });
  }
  root.add(ruinsGroup);

  // =========================================================
  // STONE ARCH BRIDGES (East & South River Crossings)
  // =========================================================
  BRIDGES.forEach((b) => {
    const bg = new THREE.Group();
    bg.position.set(b.x, b.deckY, b.z);
    bg.rotation.y = b.yaw;
    addPart(bg, b.length, 0.55, b.width, materials.stoneWall, 0, 0.1, 0, true, true);
    // Low stone railings along sides
    addPart(bg, b.length, 0.85, 0.45, materials.stoneWall, 0, 0.75, -b.width * 0.46);
    addPart(bg, b.length, 0.85, 0.45, materials.stoneWall, 0, 0.75, b.width * 0.46);
    // Bridge support piers into riverbed
    addPart(bg, 1.8, 5.5, b.width * 0.9, materials.stoneWall, -b.length * 0.32, -2.6, 0);
    addPart(bg, 1.8, 5.5, b.width * 0.9, materials.stoneWall, b.length * 0.32, -2.6, 0);
    root.add(bg);
  });

  // =========================================================
  // GRAND LABYRINTH BOSS CITADEL (0, -205)
  // =========================================================
  const buildCitadel = (): void => {
    const cx = CITADEL_CENTER.x;
    const cz = CITADEL_CENTER.z;
    const y0 = 20.0;
    const g = new THREE.Group();
    g.position.set(cx, y0, cz);

    // Arena Paving Floor
    const floorGeo = track(new THREE.CylinderGeometry(28, 30, 0.5, 24));
    const floor = new THREE.Mesh(floorGeo, materials.citadelStone);
    floor.position.set(0, 0.15, 0);
    floor.receiveShadow = true;
    g.add(floor);

    // Towering Citadel Spires & Colosseum Ring Wall (open entrance facing South Z = +26)
    for (let i = 0; i < 12; i++) {
      const ang = (i / 12) * Math.PI * 2;
      // Leave Southern entrance open (ang ~ Math.PI/2)
      if (Math.abs(ang - Math.PI / 2) < 0.42) continue;
      const px = Math.cos(ang) * 26.5;
      const pz = Math.sin(ang) * 26.5;
      addPart(g, 3.6, 13.5, 3.6, materials.citadelStone, px, 6.75, pz);
      addPart(g, 1.0, 1.8, 1.0, materials.emberGlow, px, 14.3, pz, false);
      collisions.addCircle({ id: `citadel_col_${i}`, x: cx + px, z: cz + pz, radius: 2.3, kind: 'pillar' });
    }

    // Massive North Throne Spire behind Illfang
    addPart(g, 14, 24, 8, materials.citadelStone, 0, 12, -25);
    const spireRoofGeo = track(new THREE.ConeGeometry(10, 14, 4));
    spireRoofGeo.rotateY(Math.PI / 4);
    const spireRoof = new THREE.Mesh(spireRoofGeo, materials.citadelStone);
    spireRoof.position.set(0, 31, -25);
    g.add(spireRoof);

    // Gate Arch Pillars at South Entrance + Glowing Boss Braziers
    addPart(g, 3.2, 11, 3.2, materials.citadelStone, -6.5, 5.5, 26);
    addPart(g, 3.2, 11, 3.2, materials.citadelStone, 6.5, 5.5, 26);
    addPart(g, 16.5, 2.2, 3.4, materials.citadelStone, 0, 11.4, 26);
    addPart(g, 1.1, 1.6, 1.1, materials.emberGlow, -6.5, 11.8, 26, false);
    addPart(g, 1.1, 1.6, 1.1, materials.emberGlow, 6.5, 11.8, 26, false);
    addPart(g, 11.0, 0.14, 0.5, materials.emberGlow, 0, 0.42, 26, false);
    collisions.addCircle({ id: 'citadel_gate_l', x: cx - 6.5, z: cz + 26, radius: 2.0, kind: 'pillar' });
    collisions.addCircle({ id: 'citadel_gate_r', x: cx + 6.5, z: cz + 26, radius: 2.0, kind: 'pillar' });

    root.add(g);
  };
  buildCitadel();

  // =========================================================
  // FAST-TRAVEL WAYSTONE PYLONS (5 across world)
  // =========================================================
  const waystoneCoords = [
    { id: 'ws_town', label: 'Waystone: Sword Haven Plaza', x: 8, z: -12 },
    { id: 'ws_meadow', label: 'Waystone: Emerald Meadows', x: 112, z: 8 },
    { id: 'ws_forest', label: 'Waystone: Spirit Forest Shrine', x: -145, z: -15 },
    { id: 'ws_lake', label: 'Waystone: Crystal Lake Island', x: LAKE_CENTER.x + 4, z: LAKE_CENTER.z - 4 },
    { id: 'ws_citadel', label: 'Waystone: Citadel Approach', x: 0, z: -162 },
  ];
  const wayCrystals: THREE.Mesh[] = [];
  const baseGeo = track(new THREE.CylinderGeometry(1.1, 1.4, 0.8, 6));
  const crystalGeo = track(new THREE.OctahedronGeometry(0.65, 0));

  waystoneCoords.forEach((ws) => {
    const wy = getTerrainHeight(ws.x, ws.z);
    const wg = new THREE.Group();
    wg.position.set(ws.x, wy, ws.z);
    const b = new THREE.Mesh(baseGeo, materials.stoneWall);
    b.position.y = 0.4;
    b.castShadow = true;
    wg.add(b);
    const cr = new THREE.Mesh(crystalGeo, materials.cyanCrystal);
    cr.position.y = 2.0;
    wg.add(cr);
    wayCrystals.push(cr);
    root.add(wg);
    collisions.addCircle({ id: ws.id, x: ws.x, z: ws.z, radius: 1.3, kind: 'pillar' });
    interactables.push({
      id: ws.id,
      label: `${ws.label} (Fast Travel)`,
      action: 'waystone',
      x: ws.x,
      y: wy,
      z: ws.z,
      radius: 3.4,
    });
  });

  scene.add(root);

  const updateTrophyWeapon = (weapon: WeaponDef, upgradeLevel = 0): void => {
    while (trophyMount.children.length > 0) {
      const c = trophyMount.children[0];
      trophyMount.remove(c);
      disposeObjectTree(c);
    }
    const mesh = buildWeaponMesh(weapon, upgradeLevel);
    mesh.scale.setScalar(1.25);
    trophyMount.add(mesh);
  };
  updateTrophyWeapon(WEAPONS_BY_ID['iron_starter_blade'], 0);

  return {
    interactables,
    waterwheel,
    safeZoneRing,
    updateTrophyWeapon,
    update(dt: number, elapsed: number): void {
      monumentCrystal.rotation.y += dt * 0.9;
      monumentCrystal.position.y = 11.2 + Math.sin(elapsed * 1.8) * 0.25;
      waterwheel.rotation.x -= dt * 1.35;
      for (let i = 0; i < wayCrystals.length; i++) {
        wayCrystals[i].rotation.y += dt * 1.4;
        wayCrystals[i].position.y = 2.0 + Math.sin(elapsed * 2.1 + i) * 0.18;
      }
    },
    dispose(): void {
      fountainWaterMat.dispose();
      safeRingMat.dispose();
      disposeObjectTree(trophyMount);
      geos.forEach((g) => g.dispose());
    },
  };
}
