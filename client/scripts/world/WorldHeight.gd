class_name WorldHeight
extends RefCounted

## Exact bit-for-bit parity with server/internal/world/heightmap.go
## Seamless 3,500m x 3,500m open world (X, Z in [-1750, +1750])

const WORLD_SIZE_METERS: float = 3500.0
const WORLD_HALF_SIZE: float = 1750.0
const CHUNK_SIZE_METERS: float = 250.0
const VILLAGE_HALF_EXTENT: float = 500.0
const FARM_OUTER_RADIUS: float = 750.0
const FRONTIER_RADIUS: float = 1100.0
const WATER_LEVEL_METERS: float = -1.2

static func _smoothstep(edge0: float, edge1: float, x: float) -> float:
	var t: float = clampf((x - edge0) / (edge1 - edge0), 0.0, 1.0)
	return t * t * (3.0 - 2.0 * t)

static func height_at(x: float, z: float) -> float:
	var max_abs: float = maxf(absf(x), absf(z))
	var village_blend: float = _smoothstep(460.0, 560.0, max_abs)

	var macro: float = sin(x * 0.0024) * 6.5 + cos(z * 0.0021) * 6.0 + sin((x + z) * 0.0017) * 5.0
	var mid: float = sin(x * 0.0085 + 0.7) * 2.2 + cos(z * 0.0079 - 0.4) * 2.0
	var fine: float = sin(x * 0.025) * 0.45 + cos(z * 0.023) * 0.45

	var north_ridge: float = _smoothstep(650.0, 1650.0, z) * 26.0
	var east_quarry: float = _smoothstep(650.0, 1600.0, x) * 14.0

	var river_center_x: float = -880.0 + sin(z * 0.0032) * 110.0
	var river_dist: float = absf(x - river_center_x)
	var river_carve: float = (1.0 - _smoothstep(14.0, 68.0, river_dist)) * 5.2

	var lake_dist: float = Vector2(x + 980.0, z + 120.0).length()
	var lake_carve: float = (1.0 - _smoothstep(95.0, 210.0, lake_dist)) * 6.5

	var wild_y: float = 2.0 + macro + mid + fine + north_ridge + east_quarry - river_carve - lake_carve
	var village_y: float = 2.0 + sin(x * 0.004) * 0.25 + cos(z * 0.004) * 0.25

	return village_y * (1.0 - village_blend) + wild_y * village_blend

static func is_inside_village(x: float, z: float) -> bool:
	return absf(x) <= VILLAGE_HALF_EXTENT and absf(z) <= VILLAGE_HALF_EXTENT

static func is_in_water(x: float, z: float) -> bool:
	return height_at(x, z) < WATER_LEVEL_METERS

static func biome_at(x: float, z: float) -> String:
	if is_inside_village(x, z):
		return "DESA_PEMULA"
	if Vector2(x + 1340.0, z - 1290.0).length() <= 65.0:
		return "DUNGEON_MOSSY_CATACOMB"
	if Vector2(x - 1380.0, z + 1220.0).length() <= 65.0:
		return "DUNGEON_GOBLIN_WARREN"
	if Vector2(x - 1260.0, z - 1410.0).length() <= 65.0:
		return "DUNGEON_SUNKEN_VAULT"
	var r: float = Vector2(x, z).length()
	if r <= FARM_OUTER_RADIUS:
		return "OUTER_FARMLANDS"
	if r > FRONTIER_RADIUS:
		return "DEEP_ANCIENT_FOREST"
	if x < -650.0 and absf(z) < 750.0:
		return "EMERALD_RIVER_LAKE"
	if x > 620.0 and absf(z) < 680.0:
		return "FOOTHILL_RUINS_QUARRY"
	if z < -520.0:
		return "BOAR_MEADOWS"
	return "WHISPERING_PINE_WOODS"
