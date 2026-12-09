export const WORLD_SIZE = 512;
export const HALF_WORLD = 256;
export const WORLD_PLAYABLE_LIMIT = 244;
export const WATER_LEVEL = 0.2;
export const SWIM_DEPTH_THRESHOLD = -0.55;
export const TOWN_FLAT_RADIUS = 45;
export const TOWN_SAFE_RADIUS = 50;
export const CITADEL_CENTER = { x: 0, z: -205 };
export const LAKE_CENTER = { x: -95, z: 120 };
export const WATERFALL_POS = { x: 88, z: -148 };

export type BiomeId =
  | 'TOWN'
  | 'MEADOWS'
  | 'FOREST'
  | 'LAKE'
  | 'RUINS'
  | 'HIGHLANDS'
  | 'CITADEL';

export interface BridgeSpec {
  id: string;
  x: number;
  z: number;
  length: number;
  width: number;
  yaw: number;
  deckY: number;
}

export interface InteriorFloorSpec {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  floorY: number;
  ceilingY: number;
}

export const BRIDGES: BridgeSpec[] = [
  {
    id: 'east_bridge',
    x: 59,
    z: 0,
    length: 20,
    width: 6.2,
    yaw: -Math.atan2(-0.7965, 1) * 0.45, // Roughly East-West perpendicular to river flow
    deckY: 3.9,
  },
  {
    id: 'south_bridge',
    x: -19.4,
    z: 72,
    length: 20,
    width: 5.8,
    yaw: -0.56,
    deckY: 3.4,
  },
];

export const INTERIOR_FLOORS: InteriorFloorSpec[] = [
  {
    id: 'player_house',
    minX: -33,
    maxX: -23,
    minZ: 17,
    maxZ: 27,
    floorY: 4.22,
    ceilingY: 8.2,
  },
  {
    id: 'guild_tavern',
    minX: 17,
    maxX: 31,
    minZ: -24,
    maxZ: -12,
    floorY: 4.22,
    ceilingY: 8.8,
  },
  {
    id: 'blacksmith_forge',
    minX: -29.5,
    maxX: -18.5,
    minZ: -25.5,
    maxZ: -14.5,
    floorY: 4.18,
    ceilingY: 8.0,
  },
];

export function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

export function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

// Fast deterministic 2D value noise
function hash2(ix: number, iz: number): number {
  let n = Math.imul(ix, 374761393) + Math.imul(iz, 668265263);
  n = (n ^ (n >>> 13)) >>> 0;
  n = Math.imul(n, 1274126177) >>> 0;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

export function valueNoise2D(x: number, z: number): number {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);

  const a = hash2(ix, iz);
  const b = hash2(ix + 1, iz);
  const c = hash2(ix, iz + 1);
  const d = hash2(ix + 1, iz + 1);

  return lerp(lerp(a, b, ux), lerp(c, d, ux), uz);
}

export function fbm2D(x: number, z: number, octaves = 4): number {
  let value = 0;
  let amp = 0.5;
  let freq = 1;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    value += amp * (valueNoise2D(x * freq, z * freq) * 2 - 1);
    norm += amp;
    amp *= 0.5;
    freq *= 2.03;
  }
  return value / norm;
}

/**
 * River centerline X coordinate for a given Z in [-148, 125].
 * Passes directly under East Bridge (59, 0) and South Bridge (-19.38, 72)
 * into Crystal Lake (-95, 120).
 */
export function getRiverCenterX(z: number): number {
  const base = 59 - 0.7965 * z - 0.004057 * z * z;
  const bridgeFade0 = Math.min(1, Math.abs(z) / 16);
  const bridgeFade72 = Math.min(1, Math.abs(z - 72) / 16);
  const meander = Math.sin(z * 0.045) * 3.0 * bridgeFade0 * bridgeFade72;
  return base + meander;
}

/**
 * Distance to the winding river channel (returns large value outside Z range).
 */
export function getDistanceToRiver(x: number, z: number): number {
  if (z < -154 || z > 130) {
    // Distance to start/end caps
    const cz = clamp(z, -148, 120);
    const cx = getRiverCenterX(cz);
    return Math.hypot(x - cx, z - cz);
  }
  // Approximate perpendicular distance using curve slope
  const rx = getRiverCenterX(z);
  const dx = x - rx;
  const slope = -0.7965 - 2 * 0.004057 * z;
  const perpFactor = 1 / Math.sqrt(1 + slope * slope);
  return Math.abs(dx) * perpFactor;
}

/**
 * Distance to main Crystal Lake basin (with natural noisy shoreline & central shrine island).
 */
export function getLakeInfluence(x: number, z: number): {
  inBasin: number;
  islandMask: number;
} {
  const dx = x - LAKE_CENTER.x;
  const dz = z - LAKE_CENTER.z;
  const dist = Math.hypot(dx, dz);
  const angle = Math.atan2(dz, dx);
  const shoreRadius =
    56 +
    Math.sin(angle * 3 + 0.6) * 5.5 +
    Math.cos(angle * 5 - 1.1) * 3.2;

  const inBasin = 1 - smoothstep(shoreRadius - 14, shoreRadius + 4, dist);
  // Central Shrine Island at (-95, 120) radius ~11m
  const islandMask = 1 - smoothstep(8, 14, dist);
  return { inBasin, islandMask };
}

/**
 * Road network blend factor in [0, 1] for rendering cobblestone/dirt trails and suppressing grass.
 */
export function getRoadFactor(x: number, z: number): number {
  const rTown = Math.hypot(x, z);
  if (rTown <= 45) return rTown <= 24 ? 1.0 : 0.7;

  // Helper: distance from point to segment
  const distToSeg = (ax: number, az: number, bx: number, bz: number): number => {
    const vx = bx - ax;
    const vz = bz - az;
    const wx = x - ax;
    const wz = z - az;
    const lenSq = vx * vx + vz * vz;
    const t = lenSq > 0 ? clamp((wx * vx + wz * vz) / lenSq, 0, 1) : 0;
    return Math.hypot(x - (ax + t * vx), z - (az + t * vz));
  };

  let minD = 999;
  // East Road: Town -> East Bridge -> Meadows
  minD = Math.min(minD, distToSeg(40, 0, 59, 0));
  minD = Math.min(minD, distToSeg(59, 0, 130, 10));
  // West Road: Town -> Whispering Forest Shrine
  minD = Math.min(minD, distToSeg(-40, 0, -145, -15));
  // North Road: Town -> Highlands -> Grand Citadel
  minD = Math.min(minD, distToSeg(0, -40, -18, -125));
  minD = Math.min(minD, distToSeg(-18, -125, 0, -180));
  // South Road: Town -> South Bridge -> Lake Pier & Sunken Ruins
  minD = Math.min(minD, distToSeg(0, 40, -19.4, 72));
  minD = Math.min(minD, distToSeg(-19.4, 72, -52, 110));
  minD = Math.min(minD, distToSeg(-19.4, 72, 75, 140));

  return 1 - smoothstep(2.4, 4.6, minD);
}

/**
 * Deterministic Terrain Heightfield Y(x, z).
 */
export function getTerrainHeight(x: number, z: number): number {
  const n1 = fbm2D(x * 0.011 + 12.3, z * 0.011 - 7.1, 4);
  const n2 = fbm2D(x * 0.032 - 4.7, z * 0.032 + 19.4, 2);

  // Base undulating meadow elevation
  let h = 5.4 + n1 * 4.4 + n2 * 1.1;

  // Forest western rolling hills
  const forestMask = smoothstep(-55, -135, x) * (1 - smoothstep(45, 95, Math.abs(z + 15)));
  h += forestMask * (2.6 + Math.max(0, n1) * 3.5);

  // Northern Highlands & Citadel ramp (z < -75)
  const highlandRamp = smoothstep(-70, -155, z);
  h += highlandRamp * (12.5 + Math.max(0, n2) * 3.0);

  // Waterfall cliff elevation boost around (88, -148) for z < -150
  const wfDist = Math.hypot(x - WATERFALL_POS.x, z - (WATERFALL_POS.z - 18));
  const wfCliff = (1 - smoothstep(14, 34, wfDist)) * smoothstep(-147, -156, z);
  h += wfCliff * 6.5;

  // Flatten Grand Citadel Courtyard at (0, -205) to Y = 20.0m
  const citadelDist = Math.hypot(x - CITADEL_CENTER.x, z - CITADEL_CENTER.z);
  const citadelFlat = 1 - smoothstep(28, 46, citadelDist);
  h = lerp(h, 20.0, citadelFlat);

  // Flatten Sunken Ruins Plaza lightly around (80, 145)
  const ruinsDist = Math.hypot(x - 80, z - 145);
  const ruinsFlat = 1 - smoothstep(14, 28, ruinsDist);
  h = lerp(h, 4.6, ruinsFlat);

  // Flatten Town of Beginnings plateau around (0, 0) to exact 4.0m
  const townDist = Math.hypot(x, z);
  const townFlat = 1 - smoothstep(TOWN_FLAT_RADIUS, 56, townDist);
  h = lerp(h, 4.0, townFlat);

  // Carve River Channel (gentle banks for swim exit, depth -1.4m)
  const dRiver = getDistanceToRiver(x, z);
  if (z >= -151 && z <= 128) {
    const riverProfile = 1 - smoothstep(3.5, 11.5, dRiver);
    const waterfallPlunge = 1 - smoothstep(-151, -144, z);
    const targetBed = lerp(-1.45, -1.65, waterfallPlunge);
    h = lerp(h, targetBed, riverProfile);
  }

  // Carve Crystal Lake Basin (-95, 120) + raise central Shrine Island
  const { inBasin, islandMask } = getLakeInfluence(x, z);
  if (inBasin > 0.001) {
    h = lerp(h, -2.75, inBasin);
    if (islandMask > 0.001) {
      h = lerp(h, 2.8, islandMask);
    }
  }

  // Outer world rim rocky ridge beyond 238m
  const edgeDist = Math.max(Math.abs(x), Math.abs(z));
  if (edgeDist > 234) {
    const rim = smoothstep(234, 254, edgeDist);
    h += rim * 16.0;
  }

  return h;
}

/**
 * Returns effective walkable ground height at (x, z), accounting for Bridges and Building Interior Floors.
 */
export function getWalkableHeight(x: number, z: number): number {
  let y = getTerrainHeight(x, z);

  // Check Bridges
  for (const b of BRIDGES) {
    const dx = x - b.x;
    const dz = z - b.z;
    const cos = Math.cos(-b.yaw);
    const sin = Math.sin(-b.yaw);
    const localX = dx * cos - dz * sin;
    const localZ = dx * sin + dz * cos;
    if (Math.abs(localX) <= b.length * 0.5 && Math.abs(localZ) <= b.width * 0.5) {
      // Gentle arched bridge camber
      const normX = localX / (b.length * 0.5);
      const archY = b.deckY + (1 - normX * normX) * 0.85;
      if (archY > y) y = archY;
    }
  }

  // Check Enterable Building Floors
  for (const f of INTERIOR_FLOORS) {
    if (x >= f.minX && x <= f.maxX && z >= f.minZ && z <= f.maxZ) {
      if (f.floorY > y) y = f.floorY;
    }
  }

  return y;
}

export function getInsideInterior(x: number, z: number): InteriorFloorSpec | null {
  for (const f of INTERIOR_FLOORS) {
    if (x >= f.minX && x <= f.maxX && z >= f.minZ && z <= f.maxZ) {
      return f;
    }
  }
  return null;
}

export function isSafeZone(x: number, z: number): boolean {
  return x * x + z * z <= TOWN_SAFE_RADIUS * TOWN_SAFE_RADIUS;
}

export function getBiomeAt(x: number, z: number): BiomeId {
  if (isSafeZone(x, z)) return 'TOWN';
  if (Math.hypot(x - CITADEL_CENTER.x, z - CITADEL_CENTER.z) < 42) return 'CITADEL';
  if (z < -92) return 'HIGHLANDS';
  if (Math.hypot(x - LAKE_CENTER.x, z - LAKE_CENTER.z) < 68) return 'LAKE';
  if (x > 20 && z > 85) return 'RUINS';
  if (x < -48 && z > -92 && z < 75) return 'FOREST';
  return 'MEADOWS';
}

export function getBiomeDisplayName(biome: BiomeId): string {
  switch (biome) {
    case 'TOWN':
      return 'Safe Zone — Sword Haven';
    case 'MEADOWS':
      return 'Emerald Starter Meadows';
    case 'FOREST':
      return 'Whispering Pine Forest';
    case 'LAKE':
      return 'Crystal Lake & Riverbanks';
    case 'RUINS':
      return 'Sunken Stone Ruins';
    case 'HIGHLANDS':
      return 'Obsidian Highlands';
    case 'CITADEL':
      return 'Grand Labyrinth Citadel';
  }
}
