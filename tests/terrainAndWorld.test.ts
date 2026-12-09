import { describe, expect, it } from 'vitest';
import {
  BRIDGES,
  CITADEL_CENTER,
  LAKE_CENTER,
  TOWN_SAFE_RADIUS,
  WATER_LEVEL,
  getBiomeAt,
  getRiverCenterX,
  getTerrainHeight,
  getWalkableHeight,
  isSafeZone,
} from '../src/world/terrainMath';
import { CollisionWorld } from '../src/core/SpatialGrid';
import { WORLD_SPAWNS } from '../src/entities/MonsterEntity';
import { MONSTERS_BY_ID } from '../src/data/monsters';
import { AI_SPAWN_ROUTES } from '../src/entities/AIAdventurer';

describe('Schedule 1: Terrain Math & Spatial Collisions', () => {
  it('keeps Town of Beginnings flat at 4.0m inside safe zone', () => {
    expect(isSafeZone(0, 0)).toBe(true);
    expect(isSafeZone(49, 0)).toBe(true);
    expect(isSafeZone(55, 0)).toBe(false);

    expect(getTerrainHeight(0, 0)).toBeCloseTo(4.0, 2);
    expect(getTerrainHeight(-28, 22)).toBeCloseTo(4.0, 2); // Player house
    expect(getTerrainHeight(24, -18)).toBeCloseTo(4.0, 2); // Guild tavern
  });

  it('carves river under both East and South bridges below water level while bridge deck stays dry', () => {
    const rx0 = getRiverCenterX(0);
    expect(rx0).toBeCloseTo(59, 1);
    expect(getTerrainHeight(rx0, 0)).toBeLessThan(WATER_LEVEL);
    expect(getWalkableHeight(BRIDGES[0].x, BRIDGES[0].z)).toBeGreaterThan(3.5);

    const rx72 = getRiverCenterX(72);
    expect(rx72).toBeCloseTo(-19.38, 1);
    expect(getTerrainHeight(rx72, 72)).toBeLessThan(WATER_LEVEL);
    expect(getWalkableHeight(BRIDGES[1].x, BRIDGES[1].z)).toBeGreaterThan(3.5);
  });

  it('creates Crystal Lake below water level with dry Central Shrine Island', () => {
    // Deep lake ring ~25m from center
    expect(getTerrainHeight(LAKE_CENTER.x + 25, LAKE_CENTER.z)).toBeLessThan(WATER_LEVEL - 1.0);
    // Central shrine island rises above water
    expect(getTerrainHeight(LAKE_CENTER.x, LAKE_CENTER.z)).toBeGreaterThan(WATER_LEVEL + 1.5);
  });

  it('places Grand Citadel plateau at 20.0m and resolves biome lookups accurately', () => {
    expect(getTerrainHeight(CITADEL_CENTER.x, CITADEL_CENTER.z)).toBeCloseTo(20.0, 1);
    expect(getBiomeAt(0, 0)).toBe('TOWN');
    expect(getBiomeAt(130, 10)).toBe('MEADOWS');
    expect(getBiomeAt(-145, -15)).toBe('FOREST');
    expect(getBiomeAt(LAKE_CENTER.x, LAKE_CENTER.z)).toBe('LAKE');
    expect(getBiomeAt(0, -205)).toBe('CITADEL');
  });

  it('allows walking straight into Player House doorway without blocking, while walls collide', () => {
    const cw = new CollisionWorld();
    // Simulate Player House segmented front wall at (-28, 17) leaving X in [-29.4..-26.6] open
    cw.addBox({ id: 'ph_front_l', minX: -33.2, maxX: -29.4, minZ: 16.7, maxZ: 17.3 });
    cw.addBox({ id: 'ph_front_r', minX: -26.6, maxX: -22.8, minZ: 16.7, maxZ: 17.3 });

    // Doorway center (-28, 17) should stay unobstructed
    const doorPos = { x: -28, y: 4.22, z: 17 };
    cw.resolveMovement(doorPos, 0.45);
    expect(doorPos.x).toBeCloseTo(-28, 4);
    expect(doorPos.z).toBeCloseTo(17, 4);

    // Wall collision pushes actor cleanly outside
    const wallPos = { x: -31, y: 4.22, z: 16.9 };
    cw.resolveMovement(wallPos, 0.45);
    expect(wallPos.z).not.toBeCloseTo(16.9, 2);

    // Interior floor elevates cleanly above ground
    expect(getWalkableHeight(-28, 22)).toBeCloseTo(4.22, 2);
  });

  it('places all 48 monster spawns safely outside Town and keeps non-aquatic mobs & AI on dry ground', () => {
    for (const sp of WORLD_SPAWNS) {
      const def = MONSTERS_BY_ID[sp.monsterId];
      expect(def).toBeDefined();
      expect(Math.hypot(sp.x, sp.z)).toBeGreaterThan(TOWN_SAFE_RADIUS + 15);
      const isAquatic = def.archetype === 'turtle' || def.archetype === 'slime' || def.archetype === 'serpent';
      if (!isAquatic) {
        expect(getTerrainHeight(sp.x, sp.z)).toBeGreaterThan(WATER_LEVEL - 0.1);
      }
    }
    for (const route of AI_SPAWN_ROUTES) {
      expect(getWalkableHeight(route.homeX, route.homeZ)).toBeGreaterThan(WATER_LEVEL);
    }
  });
});
