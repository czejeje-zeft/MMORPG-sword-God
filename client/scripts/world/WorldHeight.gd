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

const BRIDGE_WEST_MIN_X: float = -1110.0
const BRIDGE_WEST_MAX_X: float = -800.0
const BRIDGE_WEST_MIN_Z: float = -6.0
const BRIDGE_WEST_MAX_Z: float = 6.0

const BRIDGE_SOUTH_MIN_X: float = -1060.0
const BRIDGE_SOUTH_MAX_X: float = -910.0
const BRIDGE_SOUTH_MIN_Z: float = -466.0
const BRIDGE_SOUTH_MAX_Z: float = -454.0

const PIER_MIN_X: float = -844.0
const PIER_MAX_X: float = -796.0
const PIER_MIN_Z: float = -124.0
const PIER_MAX_Z: float = -116.0

const VILLAGE_GATES: Array[Vector2] = [
	Vector2(0.0, 500.0),
	Vector2(0.0, -500.0),
	Vector2(500.0, 0.0),
	Vector2(-500.0, 0.0),
]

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

	var hill_val: float = maxf(2.2, 5.2 + macro * 0.45 + mid * 0.65 + fine + north_ridge + east_quarry)

	var river_center_x: float = -880.0 + sin(z * 0.0032) * 110.0
	var river_dist: float = absf(x - river_center_x)
	var river_carve: float = (1.0 - _smoothstep(14.0, 68.0, river_dist)) * (hill_val + 4.5)

	var lake_dist: float = Vector2(x + 980.0, z + 120.0).length()
	var lake_carve: float = (1.0 - _smoothstep(95.0, 210.0, lake_dist)) * (hill_val + 5.2)

	var wild_y: float = hill_val - maxf(river_carve, lake_carve)
	var village_y: float = 2.0 + sin(x * 0.004) * 0.25 + cos(z * 0.004) * 0.25

	return village_y * (1.0 - village_blend) + wild_y * village_blend

static func is_inside_village(x: float, z: float) -> bool:
	return absf(x) <= VILLAGE_HALF_EXTENT and absf(z) <= VILLAGE_HALF_EXTENT

static func is_on_bridge(x: float, z: float) -> bool:
	if x >= BRIDGE_WEST_MIN_X and x <= BRIDGE_WEST_MAX_X and z >= BRIDGE_WEST_MIN_Z and z <= BRIDGE_WEST_MAX_Z:
		return true
	if x >= BRIDGE_SOUTH_MIN_X and x <= BRIDGE_SOUTH_MAX_X and z >= BRIDGE_SOUTH_MIN_Z and z <= BRIDGE_SOUTH_MAX_Z:
		return true
	return false

static func is_on_pier(x: float, z: float) -> bool:
	return x >= PIER_MIN_X and x <= PIER_MAX_X and z >= PIER_MIN_Z and z <= PIER_MAX_Z

static func bridge_deck_height_at(x: float, z: float) -> float:
	if x >= BRIDGE_WEST_MIN_X and x <= BRIDGE_WEST_MAX_X and z >= BRIDGE_WEST_MIN_Z and z <= BRIDGE_WEST_MAX_Z:
		var t: float = clampf((x - BRIDGE_WEST_MIN_X) / (BRIDGE_WEST_MAX_X - BRIDGE_WEST_MIN_X), 0.0, 1.0)
		var h0: float = maxf(height_at(BRIDGE_WEST_MIN_X, 0.0), WATER_LEVEL_METERS + 1.4)
		var h1: float = maxf(height_at(BRIDGE_WEST_MAX_X, 0.0), WATER_LEVEL_METERS + 1.4)
		return lerpf(h0, h1, t) + sin(PI * t) * 2.4
	if x >= BRIDGE_SOUTH_MIN_X and x <= BRIDGE_SOUTH_MAX_X and z >= BRIDGE_SOUTH_MIN_Z and z <= BRIDGE_SOUTH_MAX_Z:
		var t2: float = clampf((x - BRIDGE_SOUTH_MIN_X) / (BRIDGE_SOUTH_MAX_X - BRIDGE_SOUTH_MIN_X), 0.0, 1.0)
		var s0: float = maxf(height_at(BRIDGE_SOUTH_MIN_X, -460.0), WATER_LEVEL_METERS + 1.4)
		var s1: float = maxf(height_at(BRIDGE_SOUTH_MAX_X, -460.0), WATER_LEVEL_METERS + 1.4)
		return lerpf(s0, s1, t2) + sin(PI * t2) * 2.4
	return height_at(x, z)

static func pier_deck_height() -> float:
	return maxf(height_at(PIER_MAX_X, -120.0), WATER_LEVEL_METERS + 1.1)

static func surface_height_at(x: float, z: float) -> float:
	var h: float = height_at(x, z)
	if is_on_bridge(x, z):
		h = maxf(h, bridge_deck_height_at(x, z))
	if is_on_pier(x, z):
		h = maxf(h, pier_deck_height())
	return h

static func is_in_water(x: float, z: float) -> bool:
	if is_on_bridge(x, z) or is_on_pier(x, z):
		return false
	return height_at(x, z) < WATER_LEVEL_METERS

static func can_cross_village_wall(x0: float, z0: float, x1: float, z1: float) -> bool:
	if is_inside_village(x0, z0) == is_inside_village(x1, z1):
		return true
	var mid := Vector2((x0 + x1) * 0.5, (z0 + z1) * 0.5)
	for g in VILLAGE_GATES:
		if mid.distance_to(g) <= 15.0:
			return true
	return false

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
