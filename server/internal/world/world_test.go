package world

import (
	"fmt"
	"math"
	"testing"
	"time"
)

func TestHeightmapAndBiomes(t *testing.T) {
	// Starter village center is gently terraced around ~2.0m above sea level.
	yCenter := HeightAt(0, 0)
	if yCenter < 1.5 || yCenter > 2.6 {
		t.Fatalf("expected village center near 2.0m, got %.3f", yCenter)
	}
	if BiomeAt(0, 0) != BiomeStarterVillage {
		t.Fatalf("expected DESA_PEMULA at (0,0), got %s", BiomeAt(0, 0))
	}
	if BiomeAt(0, -620) != BiomeOuterFarmlands {
		t.Fatalf("expected OUTER_FARMLANDS just outside South Gate, got %s", BiomeAt(0, -620))
	}
	if BiomeAt(0, -900) != BiomeBoarMeadows {
		t.Fatalf("expected BOAR_MEADOWS in southern Ring 2, got %s", BiomeAt(0, -900))
	}
	if BiomeAt(-980, -120) != BiomeEmeraldRiver || !IsInWater(-980, -120) {
		t.Fatalf("expected submerged Misty Lake at (-980,-120), height=%.2f biome=%s", HeightAt(-980, -120), BiomeAt(-980, -120))
	}
	if BiomeAt(0, 1450) != BiomeDeepForest {
		t.Fatalf("expected DEEP_ANCIENT_FOREST in Ring 3, got %s", BiomeAt(0, 1450))
	}
	if BiomeAt(DungeonCatacombEntrance.X, DungeonCatacombEntrance.Z) != BiomeDungeonCatacomb {
		t.Fatalf("expected DUNGEON_MOSSY_CATACOMB at catacomb entrance")
	}
}

func TestVillageWallAndGateEnforcement(t *testing.T) {
	// Cannot phase straight through the palisade wall at x=200, z=500.
	if CanCrossVillageWall(200, 498, 200, 502) {
		t.Fatal("player should NOT cross palisade wall away from gates")
	}
	// CAN walk cleanly through the North Gate at (0, 500).
	if !CanCrossVillageWall(0, 498, 0, 502) {
		t.Fatal("player should be able to pass through North Gate")
	}
}

func TestBuildingLineOfSightOcclusion(t *testing.T) {
	// Chief Manor spans X[-70..70], Z[110..210] — blocks sight between (0, 90) and (0, 230).
	if HasLineOfSight(0, 90, 0, 230) {
		t.Fatal("expected Chief Manor to block horizontal witness line of sight")
	}
	// Open plaza view from (-20, 0) to (20, 0) is unobstructed.
	if !HasLineOfSight(-20, 0, 20, 0) {
		t.Fatal("expected unobstructed sight across Town Square")
	}
}

func Test100BotSpatialMovementTickPerformance(t *testing.T) {
	grid := NewSpatialGrid()
	clk := NewClock()
	bots := make([]*PlayerBody, 100)
	for i := 0; i < 100; i++ {
		angle := float64(i) * (2.0 * math.Pi / 100.0)
		x := math.Cos(angle) * 280.0
		z := math.Sin(angle) * 280.0
		bots[i] = &PlayerBody{
			CharID:     fmt.Sprintf("bot-%03d", i),
			Name:       fmt.Sprintf("Adventurer_%03d", i),
			X:          x,
			Y:          HeightAt(x, z),
			Z:          z,
			HP:         100,
			MaxHP:      100,
			Stamina:    100,
			MaxStamina: 100,
			Energy:     100,
			Hunger:     90,
			Thirst:     90,
			Warmth:     100,
			Alive:      true,
		}
		grid.Upsert(bots[i].CharID, EntityPlayer, x, z)
	}

	// Simulate 40 ticks (2 full seconds at 20 Hz) with full 120m radius interest queries per bot!
	start := time.Now()
	const ticks = 40
	totalNeighbors := 0
	for tick := 0; tick < ticks; tick++ {
		clk.Advance(0.05)
		snap := clk.Snapshot()
		for i, b := range bots {
			ang := float64(tick)*0.1 + float64(i)*0.2
			b.StepSimulation(0.05, MoveInput{DirX: math.Cos(ang), DirZ: math.Sin(ang), Yaw: ang, Sprint: i%3 == 0}, snap, grid)
			totalNeighbors += len(grid.QueryRadius(b.X, b.Z, DefaultSyncRadius, 0))
		}
	}
	elapsed := time.Since(start)
	avgTick := elapsed / ticks
	t.Logf("100-bot 20Hz simulation: avg tick = %v (budget 50ms), neighbor matches = %d", avgTick, totalNeighbors)
	if avgTick > 10*time.Millisecond {
		t.Fatalf("average 100-bot tick too slow: %v (limit 10ms)", avgTick)
	}
	if totalNeighbors == 0 {
		t.Fatal("expected spatial neighbors within 120m")
	}
}

func TestSurfaceHeightBridgesPierHouseholdPosAndZeroVillageOverlap(t *testing.T) {
	if !IsOnBridge(-900, 0) || IsInWater(-900, 0) || SurfaceHeightAt(-900, 0) <= WaterLevelMeters {
		t.Fatalf("expected West Bridge deck (-900,0) dry and above water: onBridge=%v inWater=%v surf=%.2f", IsOnBridge(-900, 0), IsInWater(-900, 0), SurfaceHeightAt(-900, 0))
	}
	if !IsOnPier(-820, -120) || IsInWater(-820, -120) || SurfaceHeightAt(-820, -120) <= WaterLevelMeters {
		t.Fatalf("expected Misty Lake Pier (-820,-120) dry and above water: onPier=%v inWater=%v surf=%.2f", IsOnPier(-820, -120), IsInWater(-820, -120), SurfaceHeightAt(-820, -120))
	}

	dryPoints := []struct {
		name string
		x, z float64
	}{
		{"WestBridgeWestEnd", RiverBridgeWestRoad.MinX, 0},
		{"WestBridgeEastEnd", RiverBridgeWestRoad.MaxX, 0},
		{"SouthBridgeWestEnd", RiverBridgeSouth.MinX, -460},
		{"SouthBridgeEastEnd", RiverBridgeSouth.MaxX, -460},
		{"PierEastShore", MistyLakePierRect.MaxX, -120},
		{"BoarMeadows", -300, -900},
		{"DungeonCatacomb", DungeonCatacombEntrance.X, DungeonCatacombEntrance.Z},
		{"DungeonWarren", DungeonWarrenEntrance.X, DungeonWarrenEntrance.Z},
		{"DungeonVault", DungeonVaultEntrance.X, DungeonVaultEntrance.Z},
	}
	for i, sc := range HerbalSanctuaries {
		dryPoints = append(dryPoints, struct {
			name string
			x, z float64
		}{name: "Sanctuary_" + string(rune('1'+i)), x: sc.X, z: sc.Z})
	}
	for _, pt := range dryPoints {
		if h := HeightAt(pt.x, pt.z); h < WaterLevelMeters {
			t.Fatalf("expected dry terrain at %s (%.1f, %.1f), got %.2fm < %.2fm", pt.name, pt.x, pt.z, h, WaterLevelMeters)
		}
	}

	// Ensure village buildings have no bounding-box overlaps with each other.
	allDistricts := append(append([]Rect2D{}, VillageBuildings...), GrandMarketRect)
	for i := 0; i < len(allDistricts); i++ {
		for j := i + 1; j < len(allDistricts); j++ {
			a, b := allDistricts[i], allDistricts[j]
			overlapX := a.MinX < b.MaxX && a.MaxX > b.MinX
			overlapZ := a.MinZ < b.MaxZ && a.MaxZ > b.MinZ
			if overlapX && overlapZ {
				t.Fatalf("village districts %s and %s overlap!", a.ID, b.ID)
			}
		}
	}

	// Ensure all 48 family homes sit cleanly outside village buildings & market.
	for hh := 1; hh <= 48; hh++ {
		pos := HouseholdPos(hh)
		if !IsInsideVillage(pos.X, pos.Z) {
			t.Fatalf("household %d out of village bounds: %+v", hh, pos)
		}
		for _, r := range allDistricts {
			if r.Contains(pos.X, pos.Z) {
				t.Fatalf("household %d at (%.1f, %.1f) overlaps district %s", hh, pos.X, pos.Z, r.ID)
			}
		}
	}
}
