package monster

import (
	"testing"

	"github.com/czejeje-zeft/MMORPG-sword-God/server/internal/world"
)

func Test24MonsterSpeciesEcologyBloodScentAndCorpses(t *testing.T) {
	if len(All24Species) != 24 {
		t.Fatalf("expected exactly 24 ecological monster species, got %d", len(All24Species))
	}

	grid := world.NewSpatialGrid()
	eco := NewEcosystem(grid)
	if eco.Count() < 180 {
		t.Fatalf("expected ~220 active wilderness & dungeon monsters, got %d", eco.Count())
	}

	// Verify ZERO monsters spawn inside the walled 1km x 1km Desa Pemula!
	for _, m := range eco.monsters {
		if world.IsInsideVillage(m.X, m.Z) {
			t.Fatalf("monster %s illegally spawned inside Starter Village at (%.1f, %.1f)", m.ID, m.X, m.Z)
		}
	}

	// Find a Gray Forest Wolf and test Blood-Scent 2x detection on a bleeding player!
	var wolf *Entity
	for _, m := range eco.monsters {
		if m.Spec.ID == "gray_wolf" {
			wolf = m
			break
		}
	}
	if wolf == nil {
		t.Fatal("expected gray_wolf in ecosystem")
	}

	// Place a bleeding player at 28m (outside normal 18m wolf aggro, INSIDE 36m blood-scent radius!).
	bleedingPlayer := &world.PlayerBody{
		CharID:    "bleed_test",
		X:         wolf.X + 28.0,
		Z:         wolf.Z,
		HP:        80,
		BleedRate: 1.5,
		Alive:     true,
	}
	clk := world.NewClock().Snapshot()
	eco.Tick(0.2, []*world.PlayerBody{bleedingPlayer}, clk)
	if wolf.State != StateFlank || wolf.TargetCharID != "bleed_test" {
		t.Fatalf("expected Gray Wolf to detect bleeding player via Blood Scent at 28m, state=%s target=%s", wolf.State, wolf.TargetCharID)
	}

	// Slay wolf -> spawns physical 36kg corpse -> Field-Butcher scales cleanly with Butchery skill!
	killed, corpse := eco.ApplyDamage(wolf.ID, wolf.HP+50)
	if !killed || corpse == nil || corpse.WeightKg != 36.0 {
		t.Fatalf("expected 36kg physical wolf corpse on death, killed=%v corpse=%+v", killed, corpse)
	}
	yieldID, qty, grade, err := eco.FieldButcher(corpse.ID, 65, true)
	if err != nil || yieldID != "wolf_pelt_intact" || qty < 2 || grade < 1.3 {
		t.Fatalf("unexpected field-butcher output: id=%s qty=%d grade=%.2f err=%v", yieldID, qty, grade, err)
	}
}
