package world

import "math"

// World physical constants shared identically with Godot 4 client (client/scripts/world/WorldHeight.gd).
const (
	WorldSizeMeters    = 3500.0
	WorldHalfSize      = 1750.0 // X, Z in [-1750, +1750]
	ChunkSizeMeters    = 250.0  // 14 x 14 = 196 client chunks
	SpatialCellMeters  = 100.0  // 35 x 35 = 1,225 server interest grid cells
	SpatialGridDim     = 35
	DefaultSyncRadius  = 120.0
	VillageHalfExtent  = 500.0 // Desa Pemula: 1,000m x 1,000m ([-500, +500])
	FarmOuterRadius    = 750.0 // Ring 1: Outer Farmlands & Pastures
	FrontierRadius     = 1100.0 // Ring 2: Frontier Forest, River & Foothills
	WaterLevelMeters   = -1.2
)

// Biome classifies each region of the 3.5km x 3.5km seamless world.
type Biome string

const (
	BiomeStarterVillage  Biome = "DESA_PEMULA"
	BiomeOuterFarmlands  Biome = "OUTER_FARMLANDS"
	BiomeBoarMeadows     Biome = "BOAR_MEADOWS"
	BiomeEmeraldRiver    Biome = "EMERALD_RIVER_LAKE"
	BiomePineWoods       Biome = "WHISPERING_PINE_WOODS"
	BiomeFoothillRuins   Biome = "FOOTHILL_RUINS_QUARRY"
	BiomeDeepForest      Biome = "DEEP_ANCIENT_FOREST"
	BiomeDungeonCatacomb Biome = "DUNGEON_MOSSY_CATACOMB"
	BiomeDungeonWarren   Biome = "DUNGEON_GOBLIN_WARREN"
	BiomeDungeonVault    Biome = "DUNGEON_SUNKEN_VAULT"
)

// Vec3 is a lightweight 3D coordinate in meters.
type Vec3 struct {
	X float64 `json:"x"`
	Y float64 `json:"y"`
	Z float64 `json:"z"`
}

// Rect2D defines an axis-aligned 2D world bounding box for buildings and districts.
type Rect2D struct {
	ID   string  `json:"id"`
	Name string  `json:"name"`
	MinX float64 `json:"min_x"`
	MaxX float64 `json:"max_x"`
	MinZ float64 `json:"min_z"`
	MaxZ float64 `json:"max_z"`
}

func (r Rect2D) Contains(x, z float64) bool {
	return x >= r.MinX && x <= r.MaxX && z >= r.MinZ && z <= r.MaxZ
}

// Center returns the horizontal center of the rectangle with exact terrain elevation.
func (r Rect2D) Center() Vec3 {
	cx := (r.MinX + r.MaxX) * 0.5
	cz := (r.MinZ + r.MaxZ) * 0.5
	return Vec3{X: cx, Y: HeightAt(cx, cz), Z: cz}
}

// PlazaCenterRect returns the bounding rectangle of the Central Town Square (Alun-Alun).
func PlazaCenterRect() Rect2D {
	return Rect2D{ID: "plaza", Name: "Central Town Square", MinX: -85, MaxX: 85, MinZ: -85, MaxZ: 85}
}

// Key landmark coordinates inside Desa Pemula & Wilderness (exact parity with Godot 4 client).
var (
	PlazaCenter       = Vec3{X: 0, Y: 0, Z: 0}
	ChiefManorRect    = Rect2D{ID: "chief_manor", Name: "Village Chief's Manor & Mint", MinX: -70, MaxX: 70, MinZ: 110, MaxZ: 210}
	KnightDojoRect    = Rect2D{ID: "knight_dojo", Name: "Knight Garrison & Training Center", MinX: 140, MaxX: 360, MinZ: 130, MaxZ: 340}
	SchoolAcademyRect = Rect2D{ID: "school_academy", Name: "Village School & Academy", MinX: -360, MaxX: -140, MinZ: 130, MaxZ: 310}
	GrandMarketRect   = Rect2D{ID: "grand_market", Name: "Grand Market (Pasar)", MinX: 110, MaxX: 310, MinZ: -240, MaxZ: -70}
	RestaurantRect    = Rect2D{ID: "restaurant", Name: "The Golden Hearth Restaurant", MinX: -240, MaxX: -110, MinZ: -170, MaxZ: -75}
	MotelRect         = Rect2D{ID: "motel", Name: "Traveler's Rest Motel", MinX: -340, MaxX: -190, MinZ: -280, MaxZ: -185}
	ButcherRect       = Rect2D{ID: "butcher", Name: "Butcher Abattoir & Smokehouse", MinX: 310, MaxX: 390, MinZ: -105, MaxZ: -35}
	BlacksmithRect    = Rect2D{ID: "blacksmith", Name: "Blacksmith Forge & Smelter", MinX: 310, MaxX: 400, MinZ: 35, MaxZ: 115}
	CarpenterRect     = Rect2D{ID: "carpenter", Name: "Carpenter & Fletcher", MinX: 235, MaxX: 300, MinZ: 40, MaxZ: 100}
	AlchemistRect     = Rect2D{ID: "alchemist", Name: "Alchemist Apothecary & Clinic", MinX: -390, MaxX: -290, MinZ: 35, MaxZ: 115}
	MillBakeryRect    = Rect2D{ID: "mill_bakery", Name: "Windmill & Bakery", MinX: 340, MaxX: 420, MinZ: -245, MaxZ: -165}
	TannerTailorRect  = Rect2D{ID: "tanner_tailor", Name: "Tannery & Tailor Guild", MinX: 390, MaxX: 465, MinZ: -130, MaxZ: -50}

	// Scenic Emerald River bridges & Misty Lake Pier (dry shore-to-shore crossings clear of swimming penalty!).
	RiverBridgeWestRoad = Rect2D{ID: "bridge_west", Name: "Emerald River West Bridge", MinX: -1110, MaxX: -800, MinZ: -6, MaxZ: 6}
	RiverBridgeSouth    = Rect2D{ID: "bridge_south", Name: "Emerald River Caravan Bridge", MinX: -1060, MaxX: -910, MinZ: -466, MaxZ: -454}
	MistyLakePierRect   = Rect2D{ID: "misty_lake_pier", Name: "Misty Lake Fishing Pier", MinX: -844, MaxX: -796, MinZ: -124, MaxZ: -116}

	// Four fortified village gates (each 28m wide passage through the 6m palisade wall at ±500m).
	VillageGates = []Vec3{
		{X: 0, Y: 0, Z: 500},  // North Gate -> Wolf Ridge & Deep Forest
		{X: 0, Y: 0, Z: -500}, // South Gate -> Boar Meadows & Farm Road
		{X: 500, Y: 0, Z: 0},  // East Gate -> Quarry & Goblin Ruins
		{X: -500, Y: 0, Z: 0}, // West Gate -> Emerald River & Misty Lake
	}

	// Three Hidden Open-World Dungeon Entrances (unmarked on player mini-map!).
	DungeonCatacombEntrance = Vec3{X: -1340, Y: 0, Z: 1290} // NW Mossy Root-Catacomb
	DungeonWarrenEntrance   = Vec3{X: 1380, Y: 0, Z: -1220} // SE Goblin War-Warren
	DungeonVaultEntrance    = Vec3{X: 1260, Y: 0, Z: 1410}  // NE Sunken Silver Vault

	// Hidden Herbal Sanctuaries in Ring 3 Deep Forest.
	HerbalSanctuaries = []Vec3{
		{X: -1280, Y: 0, Z: -1160}, // SW Misty Marsh Sanctuary
		{X: -920, Y: 0, Z: 1380},   // North Twilight Glade
		{X: 980, Y: 0, Z: 1290},    // NE Waterfall Alcove
		{X: -1450, Y: 0, Z: 420},   // West Ancient Hollow
	}

	// Solid building occluders inside Desa Pemula used by Witness Line-of-Sight raycasts.
	VillageBuildings = []Rect2D{
		ChiefManorRect,
		KnightDojoRect,
		SchoolAcademyRect,
		RestaurantRect,
		MotelRect,
		ButcherRect,
		BlacksmithRect,
		CarpenterRect,
		AlchemistRect,
		MillBakeryRect,
		TannerTailorRect,
	}
)

func init() {
	PlazaCenter.Y = HeightAt(PlazaCenter.X, PlazaCenter.Z)
	for i := range VillageGates {
		VillageGates[i].Y = HeightAt(VillageGates[i].X, VillageGates[i].Z)
	}
	DungeonCatacombEntrance.Y = HeightAt(DungeonCatacombEntrance.X, DungeonCatacombEntrance.Z)
	DungeonWarrenEntrance.Y = HeightAt(DungeonWarrenEntrance.X, DungeonWarrenEntrance.Z)
	DungeonVaultEntrance.Y = HeightAt(DungeonVaultEntrance.X, DungeonVaultEntrance.Z)
	for i := range HerbalSanctuaries {
		HerbalSanctuaries[i].Y = HeightAt(HerbalSanctuaries[i].X, HerbalSanctuaries[i].Z)
	}
}

// HouseholdPos returns the exact deterministic 3D coordinate for each of the 48 NPC family homes (1..48),
// shared identically with Godot's DesaPemulaBuilder._build_48_family_houses.
func HouseholdPos(hh int) Vec3 {
	if hh < 1 {
		hh = 1
	}
	idx := hh - 1
	row := idx / 12
	col := idx % 12
	x := -420.0 + float64(col)*76.0
	z := -435.0 + float64(row)*52.0
	if row >= 3 {
		z = 365.0 + float64(col%2)*48.0
	}
	return Vec3{X: x, Y: HeightAt(x, z), Z: z}
}

// HeightAt computes exact deterministic terrain elevation (in meters) at world (x, z).
// MUST remain bit-for-bit equivalent to client/scripts/world/WorldHeight.gd.
func HeightAt(x, z float64) float64 {
	// Village interior (1km x 1km) sits on a gently crowned elevated plateau (y ~ 2.0m).
	maxAbs := math.Max(math.Abs(x), math.Abs(z))
	villageBlend := smoothstep(460.0, 560.0, maxAbs)

	// Rolling anime-fantasy hills outside the palisade walls (safely above water level except carved river & lake).
	macro := math.Sin(x*0.0024)*6.5 + math.Cos(z*0.0021)*6.0 + math.Sin((x+z)*0.0017)*5.0
	mid := math.Sin(x*0.0085+0.7)*2.2 + math.Cos(z*0.0079-0.4)*2.0
	fine := math.Sin(x*0.025)*0.45 + math.Cos(z*0.023)*0.45

	// Northern Ridge & Eastern Quarry rise higher for dramatic vertical topography.
	northRidge := smoothstep(650.0, 1650.0, z) * 26.0
	eastQuarry := smoothstep(650.0, 1600.0, x) * 14.0

	hillVal := math.Max(2.2, 5.2+macro*0.45+mid*0.65+fine+northRidge+eastQuarry)

	// Western Emerald River & Misty Lake carved cleanly below water level (-1.2m).
	riverCenterX := -880.0 + math.Sin(z*0.0032)*110.0
	riverDist := math.Abs(x - riverCenterX)
	riverCarve := (1.0 - smoothstep(14.0, 68.0, riverDist)) * (hillVal + 4.5)

	lakeDist := math.Hypot(x-(-980.0), z-(-120.0))
	lakeCarve := (1.0 - smoothstep(95.0, 210.0, lakeDist)) * (hillVal + 5.2)

	wildY := hillVal - math.Max(riverCarve, lakeCarve)
	villageY := 2.0 + math.Sin(x*0.004)*0.25 + math.Cos(z*0.004)*0.25

	return villageY*(1.0-villageBlend) + wildY*villageBlend
}

// ClampWorld bounds coordinates cleanly inside the 3.5km x 3.5km world.
func ClampWorld(x, z float64) (float64, float64) {
	if x < -WorldHalfSize+5 {
		x = -WorldHalfSize + 5
	} else if x > WorldHalfSize-5 {
		x = WorldHalfSize - 5
	}
	if z < -WorldHalfSize+5 {
		z = -WorldHalfSize + 5
	} else if z > WorldHalfSize-5 {
		z = WorldHalfSize - 5
	}
	return x, z
}

// IsInsideVillage returns true when (x, z) lies inside the walled 1km x 1km Desa Pemula.
func IsInsideVillage(x, z float64) bool {
	return math.Abs(x) <= VillageHalfExtent && math.Abs(z) <= VillageHalfExtent
}

// IsOnBridge returns true if (x, z) stands atop one of the Emerald River crossings.
func IsOnBridge(x, z float64) bool {
	return RiverBridgeWestRoad.Contains(x, z) || RiverBridgeSouth.Contains(x, z)
}

// IsOnPier returns true if (x, z) stands atop the Misty Lake Fishing Pier.
func IsOnPier(x, z float64) bool {
	return MistyLakePierRect.Contains(x, z)
}

func clamp01(t float64) float64 {
	if t < 0 {
		return 0
	}
	if t > 1 {
		return 1
	}
	return t
}

// BridgeDeckHeightAt computes the exact arched bridge deck elevation matching Godot's DesaPemulaBuilder.
func BridgeDeckHeightAt(x, z float64) float64 {
	if RiverBridgeWestRoad.Contains(x, z) {
		t := clamp01((x - RiverBridgeWestRoad.MinX) / (RiverBridgeWestRoad.MaxX - RiverBridgeWestRoad.MinX))
		h0 := math.Max(HeightAt(RiverBridgeWestRoad.MinX, 0.0), WaterLevelMeters+1.4)
		h1 := math.Max(HeightAt(RiverBridgeWestRoad.MaxX, 0.0), WaterLevelMeters+1.4)
		return h0 + (h1-h0)*t + math.Sin(math.Pi*t)*2.4
	}
	if RiverBridgeSouth.Contains(x, z) {
		t := clamp01((x - RiverBridgeSouth.MinX) / (RiverBridgeSouth.MaxX - RiverBridgeSouth.MinX))
		s0 := math.Max(HeightAt(RiverBridgeSouth.MinX, -460.0), WaterLevelMeters+1.4)
		s1 := math.Max(HeightAt(RiverBridgeSouth.MaxX, -460.0), WaterLevelMeters+1.4)
		return s0 + (s1-s0)*t + math.Sin(math.Pi*t)*2.4
	}
	return HeightAt(x, z)
}

// PierDeckHeight returns the authoritative top deck elevation of Misty Lake Pier.
func PierDeckHeight() float64 {
	return math.Max(HeightAt(MistyLakePierRect.MaxX, -120.0), WaterLevelMeters+1.1)
}

// SurfaceHeightAt returns the walkable surface height including arched bridges and Misty Lake Pier.
func SurfaceHeightAt(x, z float64) float64 {
	h := HeightAt(x, z)
	if IsOnBridge(x, z) {
		if bh := BridgeDeckHeightAt(x, z); bh > h {
			h = bh
		}
	}
	if IsOnPier(x, z) {
		if ph := PierDeckHeight(); ph > h {
			h = ph
		}
	}
	return h
}

// IsInWater returns true if terrain height at (x, z) is submerged beneath Emerald River / Misty Lake (unless on a bridge or pier).
func IsInWater(x, z float64) bool {
	if IsOnBridge(x, z) || IsOnPier(x, z) {
		return false
	}
	return HeightAt(x, z) < WaterLevelMeters
}

// CanCrossVillageWall validates whether movement from (x0,z0) to (x1,z1) illegally phases through
// the 6m palisade walls instead of using one of the 4 fortified gates.
func CanCrossVillageWall(x0, z0, x1, z1 float64) bool {
	in0 := IsInsideVillage(x0, z0)
	in1 := IsInsideVillage(x1, z1)
	if in0 == in1 {
		return true
	}
	// Must pass through one of the 4 gates (28m clear opening around each gate center).
	mx := (x0 + x1) * 0.5
	mz := (z0 + z1) * 0.5
	for _, g := range VillageGates {
		if math.Hypot(mx-g.X, mz-g.Z) <= 15.0 {
			return true
		}
	}
	return false
}

// BiomeAt returns the authoritative concentric biome at world (x, z).
func BiomeAt(x, z float64) Biome {
	if IsInsideVillage(x, z) {
		return BiomeStarterVillage
	}
	if math.Hypot(x-DungeonCatacombEntrance.X, z-DungeonCatacombEntrance.Z) <= 65.0 {
		return BiomeDungeonCatacomb
	}
	if math.Hypot(x-DungeonWarrenEntrance.X, z-DungeonWarrenEntrance.Z) <= 65.0 {
		return BiomeDungeonWarren
	}
	if math.Hypot(x-DungeonVaultEntrance.X, z-DungeonVaultEntrance.Z) <= 65.0 {
		return BiomeDungeonVault
	}

	r := math.Hypot(x, z)
	if r <= FarmOuterRadius {
		return BiomeOuterFarmlands
	}
	if r > FrontierRadius {
		return BiomeDeepForest
	}

	// Ring 2 directional sub-biomes.
	if x < -650.0 && math.Abs(z) < 750.0 {
		return BiomeEmeraldRiver
	}
	if x > 620.0 && math.Abs(z) < 680.0 {
		return BiomeFoothillRuins
	}
	if z < -520.0 {
		return BiomeBoarMeadows
	}
	return BiomePineWoods
}

// HasLineOfSight checks whether any major solid village building blocks horizontal sight
// between (x0,z0) and (x1,z1). Used by the Witness Perception Engine.
func HasLineOfSight(x0, z0, x1, z1 float64) bool {
	for _, b := range VillageBuildings {
		// If either observer or subject is inside the same building, they can see each other.
		if b.Contains(x0, z0) && b.Contains(x1, z1) {
			continue
		}
		if segmentIntersectsRect(x0, z0, x1, z1, b) {
			return false
		}
	}
	return true
}

func segmentIntersectsRect(x0, z0, x1, z1 float64, r Rect2D) bool {
	dx := x1 - x0
	dz := z1 - z0
	tMin, tMax := 0.0, 1.0

	checkAxis := func(p, q float64) bool {
		if math.Abs(p) < 1e-9 {
			return q >= 0
		}
		t := q / p
		if p < 0 {
			if t > tMax {
				return false
			}
			if t > tMin {
				tMin = t
			}
		} else {
			if t < tMin {
				return false
			}
			if t < tMax {
				tMax = t
			}
		}
		return true
	}

	if !checkAxis(-dx, x0-r.MinX) {
		return false
	}
	if !checkAxis(dx, r.MaxX-x0) {
		return false
	}
	if !checkAxis(-dz, z0-r.MinZ) {
		return false
	}
	if !checkAxis(dz, r.MaxZ-z0) {
		return false
	}
	return tMin <= tMax
}

func smoothstep(edge0, edge1, x float64) float64 {
	t := (x - edge0) / (edge1 - edge0)
	if t < 0 {
		t = 0
	} else if t > 1 {
		t = 1
	}
	return t * t * (3 - 2*t)
}
